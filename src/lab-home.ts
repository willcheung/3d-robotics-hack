import './labs.css';
import './rover-home.css';
import {roverMarkup,attachHomeRover} from './rover-home.ts';
import {labHeader,attachLabAccount} from './lab-account.ts';
import {placeTitle,placeUrl,prefixFor,readPlace} from './lab-navigation.ts';
import {starterPreview,playerName,MAX_SAMPLES,type Sample} from './circuit-model.ts';
import {boardView} from './board-view.ts';
import {bindSwitches} from './switch-input.ts';
import {command,tick,initialState,reached,targets} from './model.ts';
document.title='RoboLab · Drive it. Then code it.';
document.querySelector('#app')!.innerHTML=`
${labHeader()}
<main class="lab-page home-page">
${roverMarkup}
<section class="other-labs" aria-labelledby="other-title">
<div class="library-heading"><h2 id="other-title">What else can you make?</h2><nav class="library-nav" aria-label="Exercise library">
  <span id="last-opened" class="last-opened" hidden>Last opened <a id="continue"></a></span>
  <a href="/?lab=robot&amp;curriculum=1" id="open-library">Explore all exercises ↗</a>
</nav></div>
<div class="lab-cards"><article class="lab-card" id="circuit-card"><div class="card-scene mini-board" id="mini-board">${boardView(true,2)}</div>
<div class="card-copy"><h3>Build a fair buzzer</h3><p>Press Blue, then Red. Can the second player steal the point?</p><div class="demo-line"><button class="switch blue" data-switch="1">Blue</button><button class="switch red" data-switch="2">Red</button><output id="home-winner" aria-live="polite">No winner</output></div>
<a class="entry-link" id="open-circuit" href="/?lab=circuit&exercise=buzzer">Make the first press win <span>↗</span></a></div></article><article class="lab-card" id="robot-card"><div class="card-scene rescue fallback" id="station-mini"></div>
<div class="card-copy"><h3>Find the stranded crew</h3><p>Aim the searchlight at the crew. In the robot course, use a sensor to decide which way the light should turn.</p>
<div class="demo-line"><button id="aim">Aim searchlight ↻</button><output id="aim-state">0° / 60°</output></div>
<a class="entry-link" href="/?lab=robot&exercise=L01&target=beacon">Program the searchlight <span>↗</span></a></div></article>
</div></section></main>`;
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
if('IntersectionObserver' in window){
  const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();void initScene();}},{rootMargin:'200px'});
  observer.observe(sceneRoot);
}else void initScene();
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

const rover=attachHomeRover();
let homeProfile:string|null|undefined;
function showContinue(profile:string|null){
  if(homeProfile!==undefined&&homeProfile!==profile)rover.reset();
  homeProfile=profile;
  const link=document.querySelector<HTMLAnchorElement>('#continue')!;
  const place=readPlace(prefixFor(profile));
  document.querySelector<HTMLElement>('#last-opened')!.hidden=!place;
  if(place){
    link.href=placeUrl(place);
    link.textContent=placeTitle(place);
  }else{
    link.removeAttribute('href');
    link.textContent='';
  }
}
attachLabAccount(showContinue);
window.addEventListener('storage',e=>{
  if(homeProfile!==undefined&&e.key===prefixFor(homeProfile)+'.place')showContinue(homeProfile);
});
