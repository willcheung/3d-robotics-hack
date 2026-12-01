import {getLesson,type Language} from './lessons.ts';
import {routes,tileIndex,wheelNames,type WheelLevel,type WheelState} from './wheel-model.ts';
const el=(id:string)=>document.getElementById(id)!;
const set=(selector:string,text:string)=>{document.querySelector(selector)!.textContent=text;};
export const wheelMissions=Object.fromEntries((Object.keys(routes) as WheelLevel[]).map(id=>[id,{
  location:wheelNames[id],job:getLesson(id).job,waiting:'Crew waiting for supplies',found:'Supplies delivered to the crew',
}]));
export function wheelUI(id:WheelLevel){
  const corner=id==='wheel-corner';
  document.querySelector('.intro')!.innerHTML='<div><div class="eyebrow">WHEEL LAB / DELIVERY '+(corner?'2 OF 2':'1 OF 2')+'</div><h1>'+wheelNames[id]+'<span>.</span></h1></div>';
  set('.mission-copy h2',corner?'Take the turn':'Deliver the crate');el('mission-job').textContent=getLesson(id).job;
  set('.world-panel .panel-heading>span','DELIVERY BRIDGE');
  document.querySelector('.scene-tag')!.innerHTML='';
  el('target').innerHTML='<option value="'+id+'">'+wheelNames[id]+'</option>';
  el('value-guide').innerHTML='<h3>Driving distance</h3><p>Use a whole number from 1 to 8. The rover counts from its current tile and stops when it reaches that distance. Every new run starts at the dock.</p>';
  document.querySelector('.real-world')!.innerHTML='<div><h2 id="real-world-title">How a rover turns</h2><p>To turn in place, the wheels on one side roll forward while the wheels on the other side roll backward. After the turn, driving forward takes the crate in a new direction.</p></div>';
  set('.motion-key',corner?'The bridge turns left at tile 2.':'The green tile is the delivery stop.');
  set('.execution-controls small','Step runs one line. A drive or turn finishes its motion before the next line starts.');
}
export function wheelLanguage(id:WheelLevel,language:Language){
  const java=language==='java',corner=id==='wheel-corner';
  el('language-badge').textContent=(java?'Java':'Python')+' · Wheel Lab';
  el('file-name').innerHTML=java?'<i>Jv</i> Main.java':'<i>Py</i> delivery.py';
  document.querySelector('.api-table')!.innerHTML='<code>'+(java?'Robot.drive(1);':'await drive(1)')+'</code><span>Roll forward one tile and stop.</span>'+(corner?'<code>'+(java?'Robot.turnLeft();':'await turn_left()')+'</code><span>Turn a quarter turn to the left, on the same tile.</span>':'');
  el('await-guide').textContent=java?'Java finishes each drive or turn before starting the next line.':'await gives the rover time to finish this movement before the next line runs.';
}
export function wheelFeedback(w:WheelState,lang:Language,source:string){
  const i=tileIndex(w),corner=w.level==='wheel-corner',starter=getLesson(w.level).starters[lang]===source;
  if(!corner){
    const title=w.edge?'The rover braked at the edge.':i===0?'The rover is at the dock.':'The rover stopped on tile '+i+'.';
    const text=starter?'Two tiles to go. Change the 1 in drive to 3, then press Run code.':'The crew is on tile 3. Start at the dock and drive three tiles straight to deliver.';
    return {title,text};
  }
  if(starter){
    const mark=lang==='java'?'//':'#';
    return {title:'The rover braked at the bend.',text:'The rover skipped the turn line because it starts with '+mark+'. Delete '+mark+' from that line, then press Run code.'};
  }
  if(w.edge)return {title:'The rover braked before open water.',text:'Find tile 2. Drive there first, turn left, then drive the last two tiles.'};
  return {title:i===0?'The rover is at the dock.':'The rover stopped on tile '+i+'.',text:i===2?'Turn left here and drive two more tiles. Run again from the dock.':'Follow the numbers to tile 2, turn left, then drive to tile 4.'};
}
// Select only what the learner needs to type over or delete.
export function focusWheelEdit(code:HTMLTextAreaElement,level:WheelLevel){
  const match=level==='wheel-straight'?/^[ \t]*(?:await drive|Robot\.drive)\(\s*(\d+)\s*\)/m.exec(code.value):
    /^[ \t]*((?:#|\/\/) ?)(?:await turn_left|Robot\.turnLeft)\(/m.exec(code.value);
  code.focus();
  if(!match)return false;
  const at=match.index+match[0].indexOf(match[1]);
  code.setSelectionRange(at,at+match[1].length);
  code.scrollTop=Math.max(0,(code.value.slice(0,at).split('\n').length-3)*parseFloat(getComputedStyle(code).lineHeight));code.dispatchEvent(new Event('scroll'));
  return true;
}
