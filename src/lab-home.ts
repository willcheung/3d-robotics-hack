import './labs.css';
import {isWheelLevel} from './wheel-model.ts';
import {isWalkingLevel} from './walking-levels.ts';
import {labHeader,attachLabAccount} from './lab-account.ts';
import {placeUrl,prefixFor,readPlace} from './lab-navigation.ts';
import {starterPreview,playerName,MAX_SAMPLES,type Sample} from './circuit-model.ts';
import {boardView} from './board-view.ts';
import {bindSwitches} from './switch-input.ts';
import {command,tick,initialState,reached,targets} from './model.ts';
document.title='RoboLab · Choose a lab';
document.querySelector('#app')!.innerHTML=`
${labHeader()}
<main class="lab-page home-page"><div class="home-intro"><h1>What do you want<br> to <em>make?</em></h1><div><p>Try a machine. Then open its code and make it work your way.</p><a id="continue" class="continue" hidden></a></div></div>
<nav class="mobile-labs" aria-label="Jump to a lab"><a href="#robot-card">Robot Missions</a><a href="#wheel-card">Wheel Lab</a><a href="#walking-card">Walking Lab</a><a href="#circuit-card">Circuit Lab</a></nav><div class="lab-cards">
<article class="lab-card" id="robot-card"><div class="card-scene rescue" id="station-mini"></div>
<div class="card-copy"><h2>Robot Missions</h2><p>Turn the Signal Station searchlight until it finds the crew on the ridge.</p>
<div class="demo-line"><button id="aim">Aim searchlight ↻</button><output id="aim-state">0° / 60°</output></div>
<a class="entry-link" href="/?lab=robot&exercise=L01&target=beacon">Open robot course <span>↗</span></a></div></article>
<article class="lab-card" id="wheel-card"><div class="card-scene walking"><img src="/curriculum/wheel-lab.png" alt="Supply rover on a numbered bridge"></div><div class="card-copy"><h2>Wheel Lab</h2><p>Deliver a crate, then steer the rover through a gate by changing its wheel speeds.</p><a class="entry-link" href="/?lab=wheel-straight">Open Wheel Lab <span>↗</span></a></div></article>
<article class="lab-card" id="walking-card"><div class="card-scene walking"><img src="/walking-review.png" alt="Relay, the four-legged bridge robot, in the separate Walking Lab review"></div>
<div class="card-copy"><h2>Walking Lab</h2><p>Take one step with Relay, the four-legged robot carrying supplies across a bridge.</p><a class="entry-link" href="/?lab=walk-route">Open Walking Lab <span>↗</span></a></div></article>
<article class="lab-card" id="circuit-card"><div class="card-scene mini-board" id="mini-board">${boardView(true,2)}</div>
<div class="card-copy"><h2>Circuit Lab</h2><p>Press Blue, then Red. Can the second player steal the point?</p><div class="demo-line"><button class="switch blue" data-switch="1">Blue</button><button class="switch red" data-switch="2">Red</button><output id="home-winner" aria-live="polite">No winner</output></div>
<a class="entry-link" id="open-circuit" href="/?lab=circuit&exercise=buzzer">Open buzzer code <span>↗</span></a></div></article></div></main>`;
const mini=document.querySelector<HTMLElement>('#mini-board')!;
mini.querySelectorAll('[data-part]').forEach(el=>{el.removeAttribute('tabindex');el.removeAttribute('role');el.removeAttribute('data-part');});
const root=document.querySelector<HTMLElement>('.lab-cards')!;
let tape:Sample[]=[];
const switches=bindSwitches(root,sample=>{
  if(tape.length>=MAX_SAMPLES){
    document.querySelector('#home-winner')!.textContent='Recording full. Open the replay.';
    return;
  }
  tape.push(sample);
  const rounds=starterPreview('buzzer',2,tape),row=rounds.at(-1)!;
  const steal=rounds.some((next,i)=>i>0 && rounds[i-1].winner!==0 && next.winner!==rounds[i-1].winner && next.winner===row.winner);
  mini.dataset.lit=playerName(row.winner);
  document.querySelector('#home-winner')!.textContent=steal?playerName(row.winner)+' stole the point!':row.winner?playerName(row.winner)+' leads':'No winner';
  document.querySelector<HTMLAnchorElement>('#open-circuit')!.href='/?lab=circuit&exercise=buzzer&tape='+tape.join('');
});
document.querySelector('#open-circuit')!.addEventListener('click',()=>switches.flush());
let state=initialState();
const sceneRoot=document.querySelector<HTMLElement>('#station-mini')!;
let scene:import('./scene.ts').StationScene|undefined;
async function initScene(){try{const {StationScene}=await import('./scene.ts');scene=new StationScene(sceneRoot);scene.update(state,targets.beacon,reached(state,targets.beacon));}catch{sceneRoot.classList.add('fallback');}}
void initScene();
document.querySelector<HTMLButtonElement>('#aim')!.onclick=()=>{
  if(reached(state,targets.beacon))state=initialState();
  state=command(state,{op:'motor',value:1}).state;
  state=command(state,{op:'servo',value:120}).state;
  for(let i=0;i<25;i++)state=tick(state);
  state=command(state,{op:'motor',value:0}).state;
  const found=reached(state,targets.beacon);
  scene?.update(state,targets.beacon,found);
  document.querySelector('#aim-state')!.textContent=found?'60° · Crew lit!':Math.round(state.angle)+'° / 60°';
};

let homeProfile:string|null|undefined;
function showContinue(profile:string|null){
  homeProfile=profile;
  const link=document.querySelector<HTMLAnchorElement>('#continue')!;
  const place=readPlace(prefixFor(profile));
  link.hidden=!place&&!profile;
  link.href=place?placeUrl(place):'/?lab=robot';
  link.textContent='Continue '+(place?.lab==='circuit'?'Circuit Lab':place&&isWheelLevel(place.exercise)?'Wheel Lab':place&&isWalkingLevel(place.exercise)?'Walking Lab':'Robot Missions')+' →';
}
attachLabAccount(showContinue);
window.addEventListener('storage',e=>{
  if(homeProfile!==undefined&&e.key===prefixFor(homeProfile)+'.place')showContinue(homeProfile);
});
