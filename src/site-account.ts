import {arenaSummary,type ArenaSummary,type ArenaParticipant} from './arena.ts';
import {arenaMarkup} from './arena-view.ts';
import {progressRows,challengeLabels} from './progress-view.ts';
import {attachOnboarding,type OnboardingFamily} from './onboarding.ts';
import type {RunValues} from './run-values.ts';
import type {LessonId} from './model.ts';
import './account.css';
type Language='python'|'java';
type Draft={source:string;revision:number;target?:string};
export type Attempt={id:string;source:string;language:Language;target:string;outcome:string;seconds:number|null;error?:string;verified?:boolean;at?:string;values?:Partial<RunValues>;output?:string;owner?:string|null};
export type Family=Omit<OnboardingFamily,'students'> & {recoveryEmail?:string|null;profile:{id:string;name:string;role:string};drafts:Partial<Record<string,Draft>>;history:Attempt[];students:{id:string;name:string;completed:string[];experiments:number;lastActivity?:string|null;missionCompleted?:Record<string,string>;recent?:{target:string;outcome:string;verified:boolean;at:string}[]}[];completed:string[];arena?:ArenaSummary;checkRevision?:number;participants?:ArenaParticipant[]};
const hosted=import.meta.env.VITE_HOSTED==='1';
const escape=(v:string)=>v.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));

type AccountHooks = {
 beforeSwitch?: () => Promise<boolean>;
 session: (next:Family|null, changed:boolean, passive:boolean) => void;
 ready?: (available:boolean) => void;
 draftConflict?: () => void;
 continueMission: (lesson?:LessonId, target?:string) => void;
};
const sessionSignal = 'robolab.session-change';
export function attachAccount(nav:HTMLElement, hooks:AccountHooks){
 let family:Family|null=null, identity=0, refreshVersion=0, retiredRecoveryLink=false;
 function readRecoveryLink(){
  if(/^#(?:verify-email|recover-family)=/.test(location.hash)){
   retiredRecoveryLink=true;history.replaceState(null,'',location.pathname+location.search);
  }
  try{if(sessionStorage.getItem('robolab-recovery-link'))retiredRecoveryLink=true;sessionStorage.removeItem('robolab-recovery-link');}catch{}
 }
 readRecoveryLink();
 nav.insertAdjacentHTML('beforeend',`<div class="account-nav"><button id="family-open" aria-haspopup="dialog" aria-controls="family-dialog">Sign in / Sign up</button><div id="signin-options" class="signin-options" hidden><button id="student-signin-open">Student sign in</button><button id="parent-signin-open">Parent sign in</button><button id="parent-signup-open">Create a family account</button></div></div><span id="profile-label">Guest practice</span>`);
 const shell=document.createElement('div');shell.innerHTML=`
 <dialog id="family-dialog" class="learning-dialog" aria-labelledby="family-title"><div class="dialog-heading"><h2 id="family-title">Family & progress</h2><button data-close aria-label="Close family progress">Close ✕</button></div><p>One family account works across RoboLab. Each student uses their own code and has their own saved work.</p><section id="email-verification-notice" class="verification-notice" role="status" aria-live="polite" aria-atomic="true" hidden></section><p id="family-message" role="status" aria-live="polite"></p><div id="student-link-flow"></div><div id="recovery-flow"></div><div id="setup-receipt"></div><div id="family-content"></div></dialog>`;
 document.body.append(shell);
 const q=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
 const dialog=(id:string)=>q<HTMLDialogElement>(id);
 shell.querySelectorAll<HTMLButtonElement>('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog')!.close());
 const accountNav=q('family-open').parentElement!;
 function closeSignIn(focus=false){
  q('signin-options').hidden=true;
  if(hosted&&!family)q('family-open').setAttribute('aria-expanded','false');
  if(focus)q('family-open').focus();
 }
 function openSignIn(){q('signin-options').hidden=false;q('family-open').setAttribute('aria-expanded','true');}
 q('family-open').onclick=()=>{
  if(hosted&&!family){if(q('signin-options').hidden)openSignIn();else closeSignIn();return;}
  render();dialog('family-dialog').showModal();if(family)void refresh().catch(e=>say(e.message));
 };
 // A disclosure keeps ordinary Tab navigation; Escape and outside clicks dismiss it.
 accountNav.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!q('signin-options').hidden){e.preventDefault();e.stopPropagation();closeSignIn(true);}
  if(hosted&&!family&&(e.key==='ArrowDown'||e.key==='ArrowUp')){
   e.preventDefault();openSignIn();
   const buttons=[q('student-signin-open'),q('parent-signin-open'),q('parent-signup-open')],index=buttons.indexOf(document.activeElement as HTMLElement);
   const step=e.key==='ArrowDown'?1:-1;
   buttons[index<0?(step===1?0:buttons.length-1):(index+step+buttons.length)%buttons.length].focus();
  }
 });
 accountNav.addEventListener('focusout',e=>{if(!accountNav.contains(e.relatedTarget as Node|null))closeSignIn();});
 document.addEventListener('click',e=>{if(!accountNav.contains(e.target as Node))closeSignIn();});
 function openAccount(mode:'parent'|'student'){
  // The persistent trigger receives focus back when the modal closes.
  closeSignIn(true);say('');onboarding.open(mode);render();dialog('family-dialog').showModal();q(mode==='parent'?'parent-signin-email':'access-code')?.focus();
 }
 for(const mode of ['parent','student'] as const)q(mode+'-signin-open').onclick=()=>openAccount(mode);
 q('parent-signup-open').onclick=()=>openAccount('parent');
 const say=(text:string)=>{q('family-message').textContent=text;};

 function signalChange(){
  try{localStorage.setItem(sessionSignal,crypto.randomUUID());}catch{}
 }
 function setGuest(passive=false){
  identity++;refreshVersion++;family=null;
  onboarding.clear();say('');hooks.session(null,true,passive);render();
 }
 async function request(path:string,data?:unknown,signal?:AbortSignal,profileHeader=true){
  const requestedIdentity=identity;
  const response=await fetch('/api/family'+path,{method:data===undefined?'GET':'POST',headers:{...(data===undefined?{}:{'Content-Type':'application/json'}),...(profileHeader&&family&&path!=='/login'?{'X-RoboLab-Profile':family.profile.id}:{})},cache:'no-store',credentials:'same-origin',body:data===undefined?undefined:JSON.stringify(data),signal});

  const result=await response.json().catch(()=>({}));
  if(!response.ok){
   const mismatched=response.status===409 && result.error==='The signed-in profile changed in another tab. Sign in again before saving or running.';
   if(requestedIdentity===identity && family && path!=='/login' && !path.startsWith('/auth') && (response.status===401 || mismatched))setGuest();
   if(response.status===409 && path==='/draft')hooks.draftConflict?.();
   throw Object.assign(Error(result.error||'Family service unavailable. Please try again.'),{status:response.status,code:result.code});
  }
  if(path==='/authfinish'||path==='/login'||path==='/logout')signalChange();
  return result;
 }
 async function signIn(code:string){
  await hooks.beforeSwitch?.();
  await request('/login',{code});await refresh(true);
  say('Signed in. Your saved code and progress are ready.');
 }
 const onboarding=attachOnboarding({request,refresh:()=>refresh(),say,render,close:()=>dialog('family-dialog').close(),signIn});
 async function refresh(switchProfile=false, quiet=false){
  const before=identity,version=quiet?refreshVersion:++refreshVersion;
  const next:Family=await request('',undefined,undefined,!switchProfile&&!quiet);
  if(typeof next.profile?.id!=='string')throw Error('Reconnect to open your saved work.');
  if(before!==identity||version!==refreshVersion)return;
  const changed=switchProfile||family?.profile.id!==next.profile.id;
  if(!changed&&quiet)return;
  if(!changed&&family)next.drafts=family.drafts;
  if(changed){
   identity++;say('');
   if(family)onboarding.clear();
  }
  family=next;
  hooks.session(next,changed,quiet);
  render();
 }
 function renderVerificationNotice(){
  const notice=q('email-verification-notice');
  // Show only the server-confirmed address for this parent. A pending link must
  // not borrow a previous address's verified status, even if that link fails.
  const email=family?.profile.role==='parent'&&!retiredRecoveryLink?family.recoveryEmail:null;
  if(!email){notice.hidden=true;notice.replaceChildren();return;}
  // Keep an unchanged live region intact so ordinary re-renders do not announce it again.
  if(notice.querySelector('[data-verified-email]')?.textContent!==email){
   notice.innerHTML=`<span class="verification-icon" aria-hidden="true">✓</span><div><h3>Email verified</h3><p><strong data-verified-email>${escape(email)}</strong> is your verified parent email. Return with a fresh email code whenever you need to manage your family.</p></div>`;
  }
  notice.hidden=false;
 }
 function renderRecovery(){
  const host=q('recovery-flow');host.replaceChildren();if(!retiredRecoveryLink)return;
  host.innerHTML='<section class="code-receipt"><h3>Parents now sign in by email</h3><p>This older recovery link is no longer used. Continue with your verified parent email. Your students and saved work are kept.</p><button id="recovery-dismiss">Continue</button></section>';
  q('recovery-dismiss').onclick=()=>{retiredRecoveryLink=false;render();};
 }
 function render(){
  renderVerificationNotice();renderRecovery();onboarding.link(q('student-link-flow'),family);
  document.documentElement.dataset.profile=family?.profile.id??'';
  const guestEntry=hosted&&!family;
  closeSignIn();
  q('family-open').innerHTML=guestEntry?'Sign in / Sign up <span aria-hidden="true">⌄</span>':family?.profile.role==='parent'?'Parent dashboard':family?'My progress':'Family & progress';
  q('family-open').setAttribute('aria-controls',guestEntry?'signin-options':'family-dialog');
  if(guestEntry)q('family-open').removeAttribute('aria-haspopup');
  else{q('family-open').removeAttribute('aria-expanded');q('family-open').setAttribute('aria-haspopup','dialog');}
  q('family-dialog').querySelector('h2')!.textContent=family?.profile.role==='parent'?'Parent dashboard':family?'My progress':hosted?'Sign in / Sign up':'Family & progress';
  q('profile-label').textContent=family?`${family.profile.name} · private family`:'Guest practice';
  if(!hosted){q('family-content').innerHTML='<p>Family accounts are available on the hosted release. This local workshop keeps anonymous practice drafts on this device.</p>';return;}
  if(!family){
   q('family-content').innerHTML='<div id="onboarding-entry"></div><div class="family-entry" id="student-entry"><section><h3>Student sign-in</h3><p>Enter the code your parent gave you. If you’ve lost it, ask your parent for a replacement. Your progress stays with your account.</p><form id="family-login"><label>Student code<input id="access-code" type="password" autocomplete="off" maxlength="32" required></label><button class="primary">Sign in</button></form></section></div><p>You can explore as a guest. Sign in to return to your own work.</p><button id="guest-practice">Continue as guest</button>';
   q<HTMLFormElement>('family-login').onsubmit=async e=>{e.preventDefault();const button=q('family-login').querySelector<HTMLButtonElement>('button')!;button.disabled=true;try{await signIn(q<HTMLInputElement>('access-code').value.trim());}catch(e){say((e as Error).message);}finally{button.disabled=false;}};
   onboarding.entry(q('onboarding-entry'),q('student-entry'));q('guest-practice').onclick=()=>dialog('family-dialog').close();return;
  }

  q('family-content').innerHTML=`<div class="family-heading"><h3>${escape(family.profile.name)}</h3><button id="family-refresh">Refresh progress</button><button id="family-logout">Sign out</button></div>
  <div id="parent-onboarding"></div>
  ${arenaMarkup(family.participants??[{...family.profile,role:family.profile.role==='parent'?'parent':'student',rank:null,arena:arenaSummary(family.completed)}],family.profile.id,family.arena??arenaSummary(family.completed))}
  ${family.profile.role==='parent'?'<details class="arena-admin"><summary>Parent controls & student details</summary>':''}
  ${family.profile.role==='parent'?'<h3>Student details & login management</h3><p>Each participant keeps their own code and progress. Managing a login never changes points.</p>':''}
  <div class="family-results" ${family.profile.role==='parent'?'':'hidden'}>${family.students.map(p=>{const rows=progressRows(p.completed),next=rows.find(r=>!r.complete);return `<article><strong>${escape(p.name)}</strong><span>${rows.filter(r=>r.complete).length} of ${rows.length} missions complete · ${p.experiments} runs</span><p>${next?`Next: ${escape(next.title)} · ${next.count}/3 challenges complete`:'All four missions complete. Try a changed case or revisit a favorite.'}</p>${family!.profile.role==='parent'?`<small>${p.lastActivity?'Last activity: '+escape(new Date(p.lastActivity).toLocaleString()):'No recorded activity yet'}</small><details><summary>View ${escape(p.name)}’s progress</summary>${progressMarkup(p.completed)}<p>Completion shows the robot met the objective. Ask your child to explain what changed and why.</p>${p.recent?.length?`<h4>Recent activity</h4><ul>${p.recent.map(a=>`<li>${escape(challengeLabels[a.target]??a.target)} · ${a.verified&&a.outcome==='reached'?'Completed':a.outcome==='reached'?'Practice passed':a.outcome==='missed'?'Tried again':escape(a.outcome)} · ${escape(new Date(a.at).toLocaleDateString())}</li>`).join('')}</ul>`:''}</details><details><summary>Manage student login</summary><small>${({waiting:'Waiting for first sign-in',ready:'Ready · student has signed in',existing:'Existing student'} as Record<string,string>)[family!.studentSignIns?.[p.id]??'existing']}</small>${family!.emailLogin?`<button data-code="${p.id}">New access code</button><button data-revoke="${p.id}">Revoke access</button>`:''}</details>`:''}</article>`;}).join('')||'<p>Add a student below to see their progress here.</p>'}</div>${family.profile.role==='parent'?'</details>':''}`;
  // Keep setup secondary once a family has students.
  if(family.profile.role==='parent'&&family.students.length)q('family-content').append(q('parent-onboarding'));
  q('arena-continue').onclick=()=>{const button=q('arena-continue');dialog('family-dialog').close();hooks.continueMission(button.dataset.arenaLesson as LessonId|undefined,button.dataset.arenaTarget);};
  q('family-refresh').onclick=()=>void refresh().catch(e=>say(e.message));
  q('family-logout').onclick=async()=>{try{const synced=await hooks.beforeSwitch?.();await request('/logout',{});setGuest();say(synced===false?'Signed out. Unsynced edits are kept on this device.':'Signed out.');}catch(e){say((e as Error).message);}};
  if(family.profile.role==='parent'){
   if(family.emailLogin)onboarding.parent(q('parent-onboarding'),family);
   else q('parent-onboarding').textContent='Parent access now uses email. Student logins and saved work are kept.';
   shell.querySelectorAll<HTMLButtonElement>('[data-code],[data-revoke]').forEach(b=>b.onclick=async()=>{const revoke=!!b.dataset.revoke;if(revoke&&!confirm('Revoke this student’s sign-in access? Their saved work will be retained.'))return;try{if(!revoke){await onboarding.replace(b.dataset.code!);return;}await request('/access',{id:b.dataset.revoke,revoke:true});await refresh();say('Student access revoked.');}catch(e){say((e as Error).message);}});
  }
 }
 function progressMarkup(completed:string[]){return progressRows(completed).map(row=>`<section class="mission-progress"><h4>${escape(row.title)} · ${row.complete?'✓ Complete':`${row.count}/3 challenges`}</h4><p>${escape(row.concept)}</p><ul class="rescue-checklist">${row.challenges.map(c=>`<li>${c.complete?'✓':'○'} ${escape(c.label)}</li>`).join('')}</ul></section>`).join('');}

 function reconcile(){
  if(!hosted)return;
  void refresh(false,true).catch(()=>{});
 }
 window.addEventListener('storage',e=>{
  if(e.key!==sessionSignal)return;
  if(family)setGuest(true);
  reconcile();
 });
 window.addEventListener('focus',reconcile);
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
 window.addEventListener('hashchange',()=>{readRecoveryLink();onboarding.readLink();if(retiredRecoveryLink||onboarding.hasLink()){render();if(!dialog('family-dialog').open)dialog('family-dialog').showModal();}});

 async function start(){
  const entry=q<HTMLButtonElement>('family-open');
  entry.disabled=true;
  let available=true;
  if(hosted){
   try{await refresh();}catch(error){const status=(error as {status?:number}).status;available=status===401||status===404;render();}
  }else render();
  entry.disabled=false;
  hooks.ready?.(available);
  if((retiredRecoveryLink||onboarding.hasLink())&&!dialog('family-dialog').open)dialog('family-dialog').showModal();
 }
 return {start,request,refresh,openAccount,say};
}
