import {gateTick,isGateLevel,yard,type GateLevel} from './gate-model.ts';
import {getLesson,type Language} from './lessons.ts';
import {initialWheel,wheelDelivered,type WheelState} from './wheel-model.ts';
import {wheelFeedback} from './wheel-ui.ts';

function speedCall(language:Language){
  const prefix=language==='java'?'Robot\\.steer':'await steer',number='[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)';
  return new RegExp('^([ \\t]*'+prefix+'\\(\\s*)('+number+'\\s*,\\s*'+number+')(\\s*\\)'+(language==='java'?';':'')+'[ \\t]*)$','m');
}
// Only edit the literal arguments of the lesson's single-call program. Other programs stay editable by hand.
export function gateSpeedEdit(level:GateLevel,lang:Language,source:string){
  const pattern=speedCall(lang),match=pattern.exec(source);
  if(!match)return;
  const structure=(text:string)=>text.replace(pattern,'$1SPEEDS$3').split('\n').map(l=>l.trim()).filter(l=>l&&!l.startsWith(lang==='java'?'//':'#')).join('\n');
  if(structure(source)!==structure(getLesson(level).starters[lang]))return;
  const values=match[2].split(',').map(Number);
  return {values,write:(left:number,right:number)=>source.replace(pattern,(_,before,_args,after)=>before+left+', '+right+after)};
}
export function gateControls(anchor:HTMLElement,code:HTMLTextAreaElement,paint:(w:WheelState)=>void,restore:()=>void){
  const panel=document.createElement('section');
  panel.className='gate-controls';panel.hidden=true;panel.setAttribute('aria-label','Wheel experiment');
  panel.innerHTML=`<fieldset class="gate-predict" hidden><legend>Driving forward, which side should roll faster for this gate?</legend><label><input type="radio" name="gate-guess" value="left"> Left</label><label><input type="radio" name="gate-guess" value="right"> Right</label></fieldset>
  <div class="gate-speeds">${['left','right'].map(s=>`<label for="gate-${s}"><span>${s==='left'?'Left':'Right'} wheels <output for="gate-${s}">60%</output></span><input id="gate-${s}" type="range" min="-100" max="100" step="1" value="60"></label>`).join('')}</div>
  <p class="gate-scale">−100% reverse · 0 stopped · 100% forward</p>
  <div class="gate-buttons"><button type="button" data-try>Try wheels</button><button type="button" data-use>Use speeds in code</button></div><p class="gate-note" role="status"></p>`;
  anchor.after(panel);
  const inputs=Array.from(panel.querySelectorAll<HTMLInputElement>('input[type=range]'));
  const outputs=Array.from(panel.querySelectorAll('output')),note=panel.querySelector<HTMLElement>('.gate-note')!;
  const trial=panel.querySelector<HTMLButtonElement>('[data-try]')!,use=panel.querySelector<HTMLButtonElement>('[data-use]')!;
  let level:GateLevel|undefined,language:Language='python',frame=0,mixed=false,disabled=false;
  const speeds=()=>inputs.map(i=>Number(i.value));
  const showNumbers=()=>inputs.forEach((input,i)=>{outputs[i].value=input.value+'%';input.setAttribute('aria-valuetext',input.value+' percent');});
  function cancel(){cancelAnimationFrame(frame);frame=0;trial.textContent='Try wheels';}
  function open(id:string,lang:Language){
    cancel();panel.hidden=!isGateLevel(id);level=isGateLevel(id)?id:undefined;language=lang;if(!level)return;
    const pair=gateSpeedEdit(level,language,code.value)?.values??[60,60];
    inputs.forEach((input,i)=>{input.value=String(pair[i]);});showNumbers();
    panel.querySelector('fieldset')!.hidden=id!=='wheel-gate-right';
    panel.querySelectorAll<HTMLInputElement>('input[type=radio]').forEach(r=>r.checked=false);
    note.textContent='Test from START for 3 seconds. Then put your speeds in the program.';
  }
  inputs.forEach(i=>i.oninput=()=>{showNumbers();if(frame)mixed=true;});
  trial.onclick=()=>{
    if(!level)return;
    if(frame){cancel();note.textContent='Wheel test stopped. Adjust either side and try again from START.';return;}
    let pose=initialWheel(level),elapsed=0,last=performance.now();
    const id=level;
    mixed=false;trial.textContent='Stop wheel test';note.textContent='Wheel test running. Watch the trail or adjust a side.';paint(pose);
    function move(time:number){
      elapsed+=Math.min(100,time-last);last=time;
      const [left,right]=speeds();
      while(elapsed>=20&&pose.ticks<yard.ticks&&!pose.gate!.hit){pose=gateTick(pose,id,left,right);elapsed-=20;}
      paint(pose);
      if(pose.ticks<yard.ticks&&!pose.gate!.hit){frame=requestAnimationFrame(move);return;}
      cancel();
      const outcome=wheelDelivered(pose)?'Gate cleared in the wheel test.':wheelFeedback(pose,language,'').title;
      note.textContent=outcome+' '+(mixed?'You changed speeds while moving. Try the final pair from START before copying it.':wheelDelivered(pose)?'Use these speeds in code, then press Run code.':'Change one speed and try again.');
    }
    frame=requestAnimationFrame(move);
  };
  use.onclick=()=>{
    if(!level)return;
    cancel();const [left,right]=speeds(),edit=gateSpeedEdit(level,language,code.value);
    if(edit){
      code.value=edit.write(left,right);code.dispatchEvent(new Event('input'));
      note.textContent='Copied '+left+'%, '+right+'%. Press Run code to drive from START with this pair.';
    }else{
      const snippet=(language==='java'?'Robot.steer(':'await steer(')+left+', '+right+(language==='java'?');':')');
      note.textContent='Your custom program is in the editor. To use this pair, enter '+snippet+' in the editor.';
      code.focus({preventScroll:true});
    }
  };
  return {open,offerHomePair:(left:number,right:number)=>{
    inputs[0].value=String(left);inputs[1].value=String(right);showNumbers();
    note.textContent='The wheel test has your homepage speeds. Your saved program is open in the editor.';
  },beginRun:()=>{cancel();if(level)note.textContent='Running your program from START.';},
    finishRun:()=>{if(level)note.textContent='Try another pair here, or edit your program directly.';},focus:()=>inputs[0].focus(),clear:()=>{cancel();if(level){note.textContent='Try a pair of speeds from START.';restore();}},
    lock:(locked:boolean)=>{if(locked===disabled)return;disabled=locked;for(const element of panel.querySelectorAll<HTMLInputElement|HTMLButtonElement>('input,button'))element.disabled=locked;
      if(locked&&frame){cancel();note.textContent='Wheel test ended.';restore();}}};
}
