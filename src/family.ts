import {isGateLevel} from './gate-model.ts';
import {isWheelLevel} from './wheel-model.ts';
import {isWalkingLevel,walkingTargets} from './walking-levels.ts';
import {attachAccount,type Family,type Attempt} from './site-account.ts';
import {draftSync,readDraftBase} from './draft-sync.ts';
import {getLesson} from './lessons.ts';
import {challengeLabels} from './progress-view.ts';
import {valuesText} from './run-values.ts';
import {curriculumHeader,curriculumRows,bindCurriculumPreviews} from './curriculum-view.ts';
import {draftLessonIds as lessonIds,lessonTargets,targetLesson,draftKey,type LessonId} from './model.ts';
type Language='python'|'java';
type Hooks={ready?:(available:boolean)=>void;draft:()=>{source:string;language:Language;target:string;lesson:LessonId};lesson:()=>LessonId;openLesson:(lesson:LessonId,target?:string)=>void;draftFor:(language:Language,lesson?:LessonId)=>string;targetFor:(language:Language,lesson?:LessonId)=>string;load:(language:Language,source:string,lesson?:LessonId,target?:string)=>void;profile:(id:string|null,drafts:Family['drafts'],completed:string[],passive:boolean)=>void;progress:(completed:string[],signedIn:boolean,pending?:string[])=>void;running:()=>boolean;checking:(active:boolean)=>void;canEdit:(lesson?:LessonId)=>boolean;stop:()=>void};
const hosted=import.meta.env.VITE_HOSTED==='1';
const escape=(v:string)=>v.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function attachFamily(hooks:Hooks){
 let family:Family|null=null,checking=false,identity=0,conflictLanguage:Language|undefined,conflictLesson:LessonId|undefined;
 let switching=false;
 let draftRetry=false;
 let pending:Attempt[]=[],syncing=false,attemptRetries=0,attemptTimer:ReturnType<typeof setTimeout>|undefined;
 const readList=(key:string):Attempt[]=>{try{const rows=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(rows)?rows.filter(a=>a&&typeof a.id==='string'&&typeof a.source==='string').slice(0,12):[];}catch{return [];}};
 let localHistory:Attempt[]=readList('robolab.guest.history');
 const persist=(key:string,rows:Attempt[])=>{try{localStorage.setItem(key,JSON.stringify(rows.slice(0,12)));}catch{q('save-help').textContent='History is in this tab only. Device storage is unavailable.';}};
 const shell=document.createElement('div');shell.innerHTML=`
 <nav class="learning-nav" aria-label="Learning and family"><button id="curriculum-open" aria-haspopup="dialog" aria-controls="curriculum-dialog">Curriculum & unlocks</button></nav>
 <dialog id="curriculum-dialog" class="learning-dialog" aria-labelledby="curriculum-title">${curriculumHeader()}<p class="build-status">Run real Python or Java. Separate drafts; free retries and hints.</p></dialog>`;
 document.body.append(shell);
 document.querySelector('#language-badge')!.before(shell.querySelector('.learning-nav')!);
 const q=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
 const dialog=(id:string)=>q<HTMLDialogElement>(id);
 shell.querySelectorAll<HTMLButtonElement>('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog')!.close());
 q('curriculum-open').onclick=()=>{renderCurriculum();dialog('curriculum-dialog').showModal();q('curriculum-dialog').scrollTop=0;};
 shell.querySelectorAll<HTMLAnchorElement>('[data-chapter]').forEach(link=>link.onclick=e=>{e.preventDefault();const heading=q('curriculum-'+link.dataset.chapter);heading.scrollIntoView({block:'start',behavior:'instant'});heading.focus({preventScroll:true});});
 const toolbar=document.createElement('section');toolbar.className='family-tools';toolbar.hidden=!hosted;
 toolbar.innerHTML='<div><strong>Code & progress</strong><p id="save-help" role="status" aria-live="polite">Guest drafts stay on this device. Sign in to keep progress.</p><p id="progress-sync" role="status" aria-live="polite"></p></div><button id="verify-cloud" class="primary">Check &amp; save progress</button><button id="history-open">Run history</button><button id="stop-check" hidden>Stop check</button><button id="retry-sync" hidden>Retry sync</button><button id="resolve-conflict" hidden>Compare saved versions</button>';
 toolbar.hidden=false;document.querySelector('.workbench')!.after(toolbar);
 const historyDialog=document.createElement('dialog');historyDialog.id='run-history';historyDialog.className='learning-dialog';historyDialog.setAttribute('aria-label','Run history');document.body.append(historyDialog);
 function clearPrivateViews(){historyDialog.close();historyDialog.replaceChildren();document.querySelectorAll('[data-draft-comparison]').forEach(node=>node.remove());}
 q('history-open').onclick=()=>{renderHistory();historyDialog.showModal();};
 let checkAbort:AbortController|undefined,checkId='',checkRevision=0,cancelPromise:Promise<unknown>|undefined;
 const progressMessage=(text:string)=>{q('progress-sync').textContent=text;};
 const saves=draftSync({request:draft=>request('/draft',draft),status:(text,conflicts)=>{q('save-help').textContent=text;draftRetry=text.includes('waiting to sync');q('retry-sync').hidden=!draftRetry&&!pending.length;q('resolve-conflict').hidden=!conflicts.length;if(conflicts[0]){conflictLanguage=conflicts[0].language;conflictLesson=conflicts[0].lesson;}}});
 function notifyProgress(){hooks.progress(family?.completed??[],!!family,[]);}
 function retainPending(){if(family)persist(`robolab.profile.${family.profile.id}.pending`,pending);notifyProgress();q('retry-sync').hidden=!draftRetry&&!pending.length;}
 function retireCheck(){checkAbort?.abort();checkAbort=undefined;checkId='';checking=false;hooks.checking(false);q('stop-check').hidden=true;}
 async function stopCheck(){if(!checking||!checkAbort)return;const id=checkId;checkAbort.abort();pending=pending.filter(a=>a.id!==id);retainPending();cancelPromise=(async()=>{const result=await request('/cancel',{id,checkRevision}) as {completed:boolean;stale?:boolean};if(!result.stale)await refresh();progressMessage(result.completed?'The check already finished. Progress refreshed.':result.stale?'Result not confirmed. Refresh progress.':'Check not counted. Practice with Run, then check when ready.');})();await cancelPromise;}

 const account=attachAccount(document.querySelector<HTMLElement>('.learning-nav')!,{
  ready:hosted?hooks.ready:undefined,
  beforeSwitch:async()=>{await stopCheck();hooks.stop();return saves.flush().then(()=>true,()=>false);},
  draftConflict:()=>{q('resolve-conflict').hidden=false;},
  continueMission:(lesson,target)=>{if(lesson)hooks.openLesson(lesson,target);else q('curriculum-open').click();},
  session:(next,changed,passive)=>{
   if(changed&&family&&next){retireCheck();hooks.stop();}
   family=next;
   if(changed&&!next){
    identity++;retireCheck();progressMessage('Sign in again to check progress. Your code is kept on this device.');
    switching=true;hooks.stop();pending=[];localHistory=readList('robolab.guest.history');clearPrivateViews();
    saves.profile('',{},[]);hooks.profile(null,{},[],passive);switching=false;
   }
   if(changed&&next){
   identity++;switching=true;clearPrivateViews();pending=readList(`robolab.profile.${next.profile.id}.pending`).filter(a=>a.owner===next.profile.id);localHistory=readList(`robolab.profile.${next.profile.id}.history`);hooks.profile(next.profile.id,next.drafts,next.completed,passive);switching=false;
   const local=lessonIds.flatMap(lesson=>(['python','java'] as const).map(language=>({lesson,language,source:hooks.draftFor(language,lesson),target:hooks.targetFor(language,lesson)})));
   saves.profile(next.profile.id,next.drafts,local.filter(d=>next.drafts[draftKey(d.lesson,d.language)]||readDraftBase(next.profile.id,draftKey(d.lesson,d.language))||d.source!==getLesson(d.lesson).starters[d.language]||d.target!==lessonTargets[d.lesson][0]));attemptRetries=0;
   }
   notifyProgress();updateCheckButton();renderCurriculum();if(historyDialog.open)renderHistory();if(pending.length)scheduleAttempts();
  }
 });
 const {request,refresh,openAccount,say}=account;
 function renderCurriculum(){
  q('curriculum-list').innerHTML=curriculumRows(family?.completed??[]);
  bindCurriculumPreviews(q('curriculum-list'));
  shell.querySelectorAll<HTMLButtonElement>('[data-lab]').forEach(b=>b.onclick=()=>{hooks.openLesson(b.dataset.lab as LessonId);dialog('curriculum-dialog').close();q('code').focus({preventScroll:true});});
  shell.querySelectorAll<HTMLButtonElement>('[data-lesson]').forEach(b=>b.onclick=()=>{hooks.openLesson(b.dataset.lesson as LessonId);dialog('curriculum-dialog').close();q(hooks.canEdit()?'code':'preview-title').focus({preventScroll:true});});
 }
 function renderHistory(){
  const rows=[...localHistory,...(family?.history??[])];const unique=[...new Map(rows.map(a=>[a.id,a])).values()].sort((a,b)=>(b.at??'').localeCompare(a.at??'')).slice(0,12);
  historyDialog.innerHTML=`<div class="dialog-heading"><h2>Run history</h2><button id="history-close">Close ✕</button></div><p>Latest 12 runs ${family?'for your profile':'on this device'}. Code contains the values you tried; final robot measurements appear below. Console output keeps up to 4,000 characters. Arbitrary variables are not recorded.</p><div class="experiment-list">${unique.map((a,i)=>`<article><div><strong>${escape(challengeLabels[a.target]??a.target)} · ${a.language==='java'?'Java':'Python'}</strong><span>${a.verified&&a.outcome==='reached'?(a.target.startsWith('walk-')?'✓ Checked load delivery':'✓ Challenge complete'):a.outcome==='reached'?'Practice passed · '+(pending.some(row=>row.id===a.id)?'waiting to sync':family?.completed.includes(a.target)?'challenge already complete':family?'not server confirmed':'on this device'):a.outcome==='missed'?(!a.verified&&a.target.startsWith('walk-route-')&&a.values?.parcel==='on tray'?'Practice walk':'Not yet'):escape(a.outcome)}${a.seconds!==null?` · ${a.seconds.toFixed(2)} simulated seconds`:''}</span><small>${a.at?escape(new Date(a.at).toLocaleString()):''}</small><p>${escape(valuesText(a.values??{}))}</p><details><summary>Code & console from this run</summary><pre class="history-code">${escape(a.source)}</pre><h4>Console output</h4><pre>${escape(a.output||a.error||'No printed output.')}</pre></details></div><button data-history="${i}">Restore this code</button></article>`).join('')||'<p>Your runs will appear here after you Run.</p>'}</div>`;
  q('history-close').onclick=()=>historyDialog.close();
  historyDialog.querySelectorAll<HTMLButtonElement>('[data-history]').forEach(button=>button.onclick=async()=>{
   const a=unique[Number(button.dataset.history)],who=identity,id=targetLesson(a.target),before=hooks.draft();if(!hooks.canEdit(id)){progressMessage('Finish the previous mission before restoring this run.');return;}
   try{if(family)await saves.flush();if(who!==identity)return;const now=hooks.draft();if(now.source!==before.source||now.language!==before.language||now.lesson!==before.lesson||now.target!==before.target){progressMessage('Your draft changed while saving. Restore again when ready.');return;}
    hooks.stop();hooks.load(a.language,a.source,id,a.target);historyDialog.close();progressMessage('Earlier code restored with a return copy of your draft. Run when ready.');
   }catch(e){progressMessage((e as Error).message);}
  });
 }
 function draftChanged(){if(!switching&&family&&hooks.canEdit())saves.change(hooks.draft());updateCheckButton();}
 q('resolve-conflict').onclick=async()=>{
  if(!family||!hooks.canEdit(conflictLesson))return;const who=identity,currentDraft=hooks.draft();if(conflictLanguage){currentDraft.language=conflictLanguage;currentDraft.lesson=conflictLesson??currentDraft.lesson;currentDraft.source=hooks.draftFor(conflictLanguage,currentDraft.lesson);currentDraft.target=hooks.targetFor(conflictLanguage,currentDraft.lesson);}
  try{
   const latest:Family=await request('');if(who!==identity)return;
   const key=draftKey(currentDraft.lesson,currentDraft.language),cloud=latest.drafts[key];if(!cloud){say('No saved draft found. Keep your editor and try again.');return;}
   const compare=document.createElement('dialog');compare.className='learning-dialog';compare.dataset.draftComparison='';
   compare.innerHTML='<div class="dialog-heading"><h2>Choose which draft to keep</h2><button id="conflict-cancel">Cancel</button></div><p>Another tab saved a newer version. Compare before replacing either version.</p><label>Your editor<textarea id="conflict-editor" readonly rows="8"></textarea></label><label>Saved on the server<textarea id="conflict-cloud" readonly rows="8"></textarea></label><div class="learning-nav"><button id="conflict-save">Keep editor & replace saved draft</button><button id="conflict-load">Use saved draft</button></div>';
   document.body.append(compare);q<HTMLTextAreaElement>('conflict-editor').value=currentDraft.source;q<HTMLTextAreaElement>('conflict-cloud').value=cloud.source;
   const contexts=document.createElement('p');contexts.textContent=`Editor challenge: ${currentDraft.target}. Saved challenge: ${cloud.target??'not recorded in this older save'}.`;compare.querySelector('p')!.after(contexts);
   const close=()=>{compare.close();compare.remove();};q('conflict-cancel').onclick=close;
   q('conflict-save').onclick=async()=>{try{if(who!==identity)return close();const saved=await request('/draft',{...currentDraft,revision:cloud.revision});if(who!==identity)return close();saves.resolve(key,saved);close();draftChanged();say('Your chosen editor version is saved.');}catch(e){close();say((e as Error).message);}};
   q('conflict-load').onclick=()=>{if(who!==identity)return close();if((hooks.draftFor(currentDraft.language,currentDraft.lesson)!==currentDraft.source || hooks.targetFor(currentDraft.language,currentDraft.lesson)!==currentDraft.target)){close();say('Your draft changed while comparing. Compare again to protect your latest edits.');return;}saves.resolve(key,cloud);hooks.load(currentDraft.language,cloud.source,currentDraft.lesson,cloud.target);q('resolve-conflict').hidden=true;close();say('Saved version loaded.');};
   compare.showModal();
  }catch(e){say((e as Error).message);}
 };
 function updateCheckButton(){
  const button=q<HTMLButtonElement>('verify-cloud');if(!button)return;
  button.hidden=!hosted;
  const target=hooks.draft().target,score=family?.arena?.missions.flatMap(m=>m.challenges).find(c=>c.target===target);
  button.disabled=checking||!hooks.canEdit()||score?.points!==null&&score?.points!==undefined;
  button.textContent=score?.points!==null&&score?.points!==undefined?'Challenge checked ✓':'Check & save progress';
  let guide=document.getElementById('score-guide');if(!guide){guide=document.createElement('p');guide.id='score-guide';q('progress-sync').after(guide);}
  if(isWalkingLevel(hooks.lesson())||isWheelLevel(hooks.lesson())){
   button.textContent=hooks.lesson()==='walk-adapt'?'Check both loads':isGateLevel(hooks.lesson())?'Check gate':'Check delivery';
   guide.textContent=isGateLevel(hooks.lesson())?'Checked gate crossings save to your profile. Wheel Lab awards no family points.':isWheelLevel(hooks.lesson())?'Checked deliveries save to your profile. Wheel Lab awards no family points.':'Checked lab deliveries save to your profile. Walking Lab awards no family points.';
   return;
  }
  guide.textContent=family?score?.points!==null&&score?.points!==undefined?'Earned points stay yours. Run is free practice.':`Run is free practice. ${score?.checks??0} scored checks · ${score?.available??100} points available on your next check. Checks 1–10 earn 100, then 10 fewer every ten, down to 50. Help is free.`:'Sign in to score. Run is free practice.';
 }
 q('verify-cloud').onclick=async()=>{
  if(checking||!hooks.canEdit())return;if(!family){openAccount('student');return;}
  if(hooks.running()){progressMessage('Finish or stop your practice run before checking.');return;}
  const draft={...hooks.draft()},who=identity,beforeBadges=family.arena?.badges.length??0;
  checking=true;hooks.checking(true);checkId=crypto.randomUUID();checkRevision=(family.checkRevision??0)+1;cancelPromise=undefined;checkAbort=new AbortController();q('stop-check').hidden=false;updateCheckButton();
  let submittedId=checkId;
  progressMessage(isWalkingLevel(draft.lesson)||isWheelLevel(draft.lesson)?'Checking this delivery…':'Checking this code for points… Your draft is kept.');
  try{
   let result=await request('/verify',{...draft,id:checkId,checkRevision:checkRevision-1},checkAbort.signal);if(who!==identity)return;
   await refresh();if(who!==identity)return;
   if(isWalkingLevel(draft.lesson)||isWheelLevel(draft.lesson)){
    if(checkAbort?.signal.aborted)return;
    if(draft.lesson==='walk-adapt'&&result.outcome==='reached'&&!checkAbort?.signal.aborted){
     const other=walkingTargets[draft.lesson].find(t=>t!==draft.target)!;
     checkId=crypto.randomUUID();submittedId=checkId;checkRevision=(family!.checkRevision??0)+1;
     progressMessage('Checking the other load with the same source…');
     result=await request('/verify',{...draft,target:other,id:checkId,checkRevision:checkRevision-1},checkAbort.signal);
     if(who!==identity)return;
     await refresh();if(who!==identity)return;
    }
    if(checkAbort?.signal.aborted)return;
    const confirmed=draft.lesson==='walk-adapt'?walkingTargets[draft.lesson].every(t=>family!.completed.includes(t)):family!.completed.includes(draft.target);
    progressMessage(result.outcome==='reached'&&confirmed?(draft.lesson==='walk-adapt'?'Same controller delivered both loads. Lab completion saved.':isGateLevel(draft.lesson)?'Gate crossing checked and saved.':'Delivery checked and saved.'):(isGateLevel(draft.lesson)?'Gate unconfirmed. ':'Delivery unconfirmed. ')+(result.error||(isGateLevel(draft.lesson)?'Try a new pair of speeds and inspect the trail.':isWheelLevel(draft.lesson)?'Run again and check the tile where the rover stopped.':'Inspect the contact timeline in practice.')));
    return;
   }
   const bonus=(family!.arena?.badges.length??0)>beforeBadges?200:0,earned=result.pointsEarned??0;
   const score=family!.arena?.missions.flatMap(m=>m.challenges).find(c=>c.target===draft.target);
   progressMessage(result.outcome==='reached'?earned?`Challenge complete · +${earned-bonus} points.${bonus?' Mission badge earned · +200 bonus.':''}`:'Challenge already recorded. No extra points.':result.outcome==='missed'?`Check counted. ${score?.checks??''} scored checks · ${score?.available??''} points available. Practice with Run and try again.`:`Check not counted. ${result.error||'Fix the code and try again.'}`);
  }catch(error){
   if(who!==identity||checkAbort?.signal.aborted)return;
   const status=(error as {status?:number}).status;
   progressMessage(status===409?'Scored checks changed. Refresh progress, then submit again.':status&&status<500?`Check not counted. ${(error as Error).message}`:'Result not confirmed. Refresh progress to see whether this check finished. Your code is safe.');
   if(status===409)await refresh().catch(()=>{});
  }finally{
   await Promise.resolve(cancelPromise).catch(()=>{});if(checkId===submittedId){retireCheck();updateCheckButton();}
  }
 };
 q('stop-check').onclick=()=>void stopCheck().catch(e=>progressMessage(e.message));
 q('retry-sync').onclick=()=>{saves.retry();attemptRetries=0;scheduleAttempts(0);};
 function scheduleAttempts(delay=500){clearTimeout(attemptTimer);attemptTimer=setTimeout(()=>void syncAttempts(),delay);}
 async function syncAttempts(){
  if(syncing||!family||!pending.length)return;if(hooks.running()){scheduleAttempts(1000);return;}
  const a=pending[0],who=identity;syncing=true;let failed=false;
  try{
   await request('/attempt',a);if(who!==identity)return;
   pending=pending.filter(row=>row.id!==a.id);retainPending();attemptRetries=0;await refresh();
  }catch(error){
   if(who===identity&&!checkAbort?.signal.aborted){failed=true;progressMessage('Your run is kept on this device. Run history is waiting to sync. '+(error as Error).message);
    const status=(error as {status?:number}).status;
    if(status===400||status===403){pending=pending.filter(row=>row.id!==a.id);retainPending();progressMessage((error as Error).message+' Your code remains in Run history.');}
    else if(status!==429&&status!==401&&attemptRetries<3)scheduleAttempts([2000,8000,30000][attemptRetries++]);
   }
  }finally{
   syncing=false;
   if(who===identity)retainPending();if(pending.length&&(!failed||who!==identity))scheduleAttempts();
  }
 }
 async function record(a:Attempt){
  if((a.owner??null)!==(family?.profile.id??null))return;
  a={...a,at:new Date().toISOString(),output:a.output?.slice(0,4000)};
  localHistory=[a,...localHistory.filter(row=>row.id!==a.id)].slice(0,12);persist(family?`robolab.profile.${family.profile.id}.history`:'robolab.guest.history',localHistory);if(historyDialog.open)renderHistory();
  updateCheckButton();
  if(!family)return;
  if(pending.length>=12){progressMessage('Twelve runs are waiting to sync. Reconnect before saving more progress. Your latest code is kept.');return;}
  pending.push(a);retainPending();scheduleAttempts(0);
 }
 function onReturn(){if(document.visibilityState==='hidden')return;saves.retry();attemptRetries=0;scheduleAttempts();if(family&&(dialog('family-dialog').open||historyDialog.open))void refresh().catch(e=>say(e.message));}
 window.addEventListener('online',onReturn);window.addEventListener('focus',onReturn);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&family)void saves.flush().catch(()=>{});});
 void account.start();
 return {record,draftChanged,profileId:()=>family?.profile.id??null,isChecking:()=>checking};
}
