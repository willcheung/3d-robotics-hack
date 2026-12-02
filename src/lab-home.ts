import './labs.css';
import './rover-home.css';
import {roverMarkup,attachHomeRover} from './rover-home.ts';
import {labHeader,attachLabAccount} from './lab-account.ts';
import {placeTitle,placeUrl,prefixFor,readPlace} from './lab-navigation.ts';
import {homeLabsMarkup, attachHomeLabs} from './home-labs.ts';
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
${homeLabsMarkup}
</section></main>`;
const resetLabs = attachHomeLabs();
const rover=attachHomeRover();
// The activity rows are inserted after the browser's initial fragment lookup.
if (['#circuit-card', '#robot-card'].includes(location.hash)) {
  document.getElementById(location.hash.slice(1))?.scrollIntoView({block:'start'});
}
let homeProfile:string|null|undefined;
function showContinue(profile:string|null){
  if(homeProfile!==undefined&&homeProfile!==profile){rover.reset();resetLabs();}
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
