import {yardFallback} from './yard-fallback.ts';
import {initialState,reached,targets,type State} from './model.ts';
import {gateTick,yard,type GateLevel} from './gate-model.ts';
import {gatePrograms} from './wheel-lesson.ts';
import {wheelFeedback} from './wheel-ui.ts';
import {Runner} from './runner.ts';
import type {StationScene} from './scene.ts';
import type {Language} from './lessons.ts';

const driveGate:GateLevel='wheel-gate-left', codeGate:GateLevel='wheel-gate-right';
export const roverMarkup=`
<header class="rover-intro">
  <h1 id="home-title">Drive it. <em>Then code it.</em></h1>
  <p>Steer the rover through the left gate. Then change one line of Python or Java to reach the gate on the right.</p>
</header>
<section class="rover-workbench" aria-label="Rover challenge">
  <section class="rover-view" id="rover-view" aria-labelledby="drive-title">
    <div class="rover-deck"><h2 id="drive-title">Drive the rover</h2><span id="home-gate">Left gate</span></div>
    <div id="home-yard" class="home-yard"></div>
    <div class="drive-controls">
      <div class="result-row">
        <p class="rover-result" role="status" id="rover-result">Which wheels will you boost to turn left?</p>
        <button id="yard-stop" type="button" hidden>Stop</button>
        <a id="back-to-speeds" href="#first-code" hidden>Edit speeds ↓</a>
      </div>
      <div class="boost-buttons"><button type="button" id="boost-left">Boost left wheels</button><button type="button" id="boost-right">Boost right wheels</button></div>
    </div>
  </section>
  <section class="first-code" id="first-code" aria-labelledby="code-title">
    <div class="code-intro"><h2 id="code-title">Can you turn the other way?</h2>
      <p id="code-goal">Each number sets one side’s wheel speed. Which side should go faster to turn right?</p>
    </div>
    <form id="home-program" class="home-program">
      <div class="code-toolbar"><label for="home-language">Language</label>
        <select id="home-language"><option value="python">Python</option><option value="java">Java</option></select>
      </div>
      <div class="steer-line"><code id="steer-start">await steer(</code><label>Left wheels<input id="home-left" aria-label="Left wheel speed in percent" type="number" min="-100" max="100" step="1" required value="40"></label><code>,</code><label>Right wheels<input id="home-right" aria-label="Right wheel speed in percent" type="number" min="-100" max="100" step="1" required value="75"></label><code id="steer-end">)</code></div>
      <p class="speed-guide">Wheel speed in % · 100 forward · 0 stopped · −100 reverse</p>
      <button id="home-run" type="submit">Run my code</button>
    </form>
    <div class="editor-handoff">
      <a id="open-rover-editor" href="/?lab=wheel-gate-right">Open full editor ↗</a>
      <p>In the IDE, you can pause your program and step through it one line at a time.</p>
    </div>
  </section>
</section>`;

export function attachHomeRover(){
  const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
  const stage=el('rover-view'),yardRoot=el('home-yard'),result=el('rover-result');
  const form=el<HTMLFormElement>('home-program'),language=el<HTMLSelectElement>('home-language');
  const left=el<HTMLInputElement>('home-left'),right=el<HTMLInputElement>('home-right');
  const run=el<HTMLButtonElement>('home-run'),editor=el<HTMLAnchorElement>('open-rover-editor');
  const yardStop=el<HTMLButtonElement>('yard-stop'),editSpeeds=el<HTMLAnchorElement>('back-to-speeds');
  const codeGoal=el('code-goal'),initialGoal=codeGoal.textContent,initialPrompt=result.textContent;
  const boostLeft=el<HTMLButtonElement>('boost-left'),boostRight=el<HTMLButtonElement>('boost-right');
  let level:GateLevel=driveGate,state=initialState(level),scene:StationScene|undefined;
  let frame=0,runner:Runner|undefined,version=0;
  function paint(next:State){
    state=next;
    scene?.update(state,targets[level],reached(state,targets[level]));
    if(!scene)fallback?.draw(state.wheel!);
  }
  const fallback=yardFallback(yardRoot);
  paint(state);
  void import('./scene.ts').then(({StationScene})=>{
    try{
      scene=new StationScene(yardRoot);scene.setInteractive(false);
      const canvas=yardRoot.querySelector('canvas:last-child');canvas?.removeAttribute('tabindex');
      fallback.remove();paint(state);
    }catch{paint(state);}
  }).catch(()=>paint(state));

  function startAt(gate:GateLevel){
    level=gate;editSpeeds.hidden=true;el('home-gate').textContent=gate===driveGate?'Left gate':'Right gate';
    paint(initialState(level));
  }
  function cancel(){
    version++;cancelAnimationFrame(frame);frame=0;
    runner?.stop();runner=undefined;lock(false);
  }
  function lock(active:boolean){
    run.disabled=active;yardStop.hidden=!active;editSpeeds.hidden=active||level!==codeGate;
    left.disabled=right.disabled=language.disabled=active;
    boostLeft.disabled=boostRight.disabled=active;
  }
  function unlockProgram(){
    const restoreFocus=document.activeElement===yardStop;
    lock(false);
    if(restoreFocus)(editSpeeds.offsetWidth?editSpeeds:run).focus({preventScroll:true});
  }
  function updateLink(){
    const lang=language.value as Language;
    el('steer-start').textContent=lang==='java'?'Robot.steer(':'await steer(';
    el('steer-end').textContent=lang==='java'?');':')';
    const params=new URLSearchParams({lab:codeGate,lang});
    if(left.validity.valid&&right.validity.valid){params.set('left',String(left.valueAsNumber));params.set('right',String(right.valueAsNumber));}
    editor.href='/?'+params;
  }
  function showYard(){
    const box=stage.getBoundingClientRect();
    if(box.top<0||box.bottom>innerHeight)stage.scrollIntoView({block:'center'});
  }
  function boost(leftSpeed:number,rightSpeed:number){
    cancel();startAt(driveGate);
    left.value=String(leftSpeed);right.value=String(rightSpeed);updateLink();
    result.textContent=(leftSpeed>rightSpeed?'Left':'Right')+' wheels boosted. Watch the trail.';
    const began=performance.now();
    function move(now:number){
      const until=Math.min(yard.ticks,Math.floor((now-began)/20));
      let wheel=state.wheel!;
      while(wheel.ticks<until&&!wheel.gate!.hit)wheel=gateTick(wheel,driveGate,leftSpeed,rightSpeed);
      paint({...state,wheel,ticks:wheel.ticks});
      if(wheel.ticks<yard.ticks&&!wheel.gate!.hit){frame=requestAnimationFrame(move);return;}
      frame=0;
      codeGoal.textContent=leftSpeed>rightSpeed?'Your rover curved right. Run those speeds in code to try the right gate.':'Those speeds turned the rover left. What will you change to reach the right gate?';
      result.textContent=reached(state,targets[level])?'Gate cleared! The faster right wheels carried the rover left. Try the other gate in code.':'The rover curved right. The cones are on the left. Try boosting the other side.';
    }
    frame=requestAnimationFrame(move);
  }
  function codeView(){
    if(level===codeGate||runner)return;
    cancel();startAt(codeGate);result.textContent='The gate moved to the right. What will your two speeds do?';
  }
  editSpeeds.onclick=()=>requestAnimationFrame(()=>left.focus({preventScroll:true}));
  boostLeft.onclick=()=>boost(75,40);boostRight.onclick=()=>boost(40,75);
  form.addEventListener('focusin',e=>{if([language,left,right].includes(e.target as HTMLInputElement))codeView();});
  form.addEventListener('input',updateLink);language.onchange=updateLink;
  editor.onclick=e=>{if(!form.reportValidity())e.preventDefault();};
  form.onsubmit=e=>{
    e.preventDefault();if(run.disabled||!form.reportValidity())return;
    cancel();startAt(codeGate);showYard();lock(true);yardStop.focus({preventScroll:true});
    const current=version,lang=language.value as Language,source=gatePrograms(left.valueAsNumber,right.valueAsNumber)[lang];
    try{
      runner=new Runner(source,{
        snapshot:next=>{if(current===version)paint(next);},output:()=>{},
        status:(status,detail)=>{
          if(current!==version)return;
          if(status==='loading'){result.textContent=lang==='java'?'Compiling your Java program…':'Loading Python…';return;}
          if(status==='running'){result.textContent='Running your wheel speeds from START.';return;}
          unlockProgram();runner=undefined;
          if(status==='finished'){
            result.textContent=reached(state,targets[level])?'Gate cleared by your code! Open the full editor to keep experimenting.':wheelFeedback(state.wheel!,lang,source).text;
          }else if(status==='error')result.textContent=detail||'The program could not start. Try running it again.';
          else result.textContent='Stopped. Your wheel speeds are ready to edit.';
        }
      },lang,codeGate);
      runner.setSpeed(1);
    }catch(error){unlockProgram();result.textContent=error instanceof Error?error.message:'The program could not start.';}
  };
  yardStop.onclick=()=>runner?.stop();
  function reset(){
    cancel();startAt(driveGate);language.value='python';left.value='40';right.value='75';updateLink();
    codeGoal.textContent=initialGoal;result.textContent=initialPrompt;
  }
  updateLink();window.addEventListener('pagehide',cancel);
  return {reset};
}
