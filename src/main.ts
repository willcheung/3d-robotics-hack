import {gatePrograms} from './wheel-lesson.ts';
import {gateControls} from './gate-controls.ts';
import {isGateLevel} from './gate-model.ts';
import {wheelNames,isWheelLevel,tileIndex} from './wheel-model.ts';
import {wheelMissions,wheelUI,wheelLanguage,wheelFeedback,focusWheelEdit} from './wheel-ui.ts';
import {beginnerTurnExample} from './walking-lesson.ts';
import {beginnerFeedback,walkingMissions,walkingUI,walkLanguage,walkingDiagnostics} from './walking-ui.ts';
import {isWalkingLevel,walkingLevels,levelNames,walkingTargets} from './walking-levels.ts';
import './style.css';
import {remember,langOf,readLocal,placeUrl} from './lab-navigation.ts';
const entry = new URLSearchParams(location.search);
const turnTicks = entry.get('turnTicks');
const homeTurnTicks = entry.get('lab') === 'robot' && entry.get('exercise') === 'L01' &&
  entry.get('lang') === 'python' && entry.get('target') === 'beacon' &&
  turnTicks !== null && ['25', '50', '75', '100', '125', '150'].includes(turnTicks) ? turnTicks : null;
let entryPending = true;
let openingAccount = entry.get('account')==='1';
let loadingBackgroundProfile=false;
let identityReady = import.meta.env.VITE_HOSTED !== '1';
function syncLocation(){
  if(entryPending)return;
  const url=placeUrl({lab:'robot',exercise:lesson,lang:language,target:selected});
  if(location.pathname+location.search!==url)history.replaceState(null,'',url+location.hash);
}
function openingLesson(saved:LessonId, savedLang:Language) {
  const lab=entry.get('lab')??'';
  const requested = (isWheelLevel(lab)||isWalkingLevel(lab)?lab:entry.get('exercise')) as LessonId;
  const direct = entryPending && lessonIds.includes(requested);
  // Resolve the saved code and target as a pair before offering a Quick Play starter.
  return {id:direct?requested:saved,lang:direct&&entry.has('lang')?langOf(entry.get('lang')):savedLang,target:direct&&!homeTurnTicks?entry.get('target'):null};
}
import {runValues} from './run-values.ts';
import {chooseDraft,readDraftBase,hasPendingDraft} from './draft-sync.ts';
import { initialState, reached, targets, draftLessonIds as lessonIds, lessonTargets, targetLesson, draftKey, type LessonId, type State } from './model.ts';
import {missionAccess} from './progression.ts';
import { Runner, type RunStatus } from './runner.ts';
import { StationScene } from './scene.ts';
import { attachEditor } from './editor.ts';
import { executionView } from './execution-view.ts';
import { attachHighlighting } from './highlighting.ts';
import { attachFamily } from './family.ts';
import {getLesson} from './lessons.ts';
import {armMissions,armUI,armLanguage,armProgress,armFailure} from './arm-ui.ts';
import {patrolMissions, patrolUI, patrolProgress} from './patrol-ui.ts';
import {readExperiment, type Experiment} from './experiment.ts';
import {renderTeaching, patrolFailure} from './teaching.ts';
import {explainSuccess} from './run-explanation.ts';
type Language = 'python' | 'java';
let lesson: LessonId = 'L01';
let checked:readonly string[] = [];
let signedIn = false, checkActive = false;
let pendingTargets:readonly string[]=[];
let draftChanged=()=>{};
const access=(id=lesson)=>missionAccess(id,checked);
const locked=()=>!!access().required;
let starters = getLesson(lesson).starters;
const missions: Record<string, { location: string; job: string; waiting: string; found: string }> = {
  beacon: { location: 'North ridge', job: 'Two hikers are stranded on the north ridge. Aim and hold the searchlight on them so the rescue team can find their pickup point.', waiting: 'North ridge crew · waiting for light', found: 'North ridge crew located · pickup point lit' },
  farther: { location: 'East lookout', job: 'A second crew is waiting at the east lookout. Turn the same searchlight farther to mark their pickup point for the rescue team.', waiting: 'East lookout crew · waiting for light', found: 'East lookout crew located · pickup point lit' },
  reverse: { location: 'Lower cove', job: 'This crew is below the station, in the lower cove. Turn left and tilt the searchlight down to show the rescue team where they are.', waiting: 'Lower cove crew · waiting for light', found: 'Lower cove crew located · pickup point lit' },
};
Object.assign(missions, {
  'sensor-left': {location:'Recover from 30°',job:'The light starts at 30°. Read its direction and choose a correction to reach the north ridge crew at 60°.',waiting:'North ridge crew · light needs recovery',found:'North ridge crew located · recovery from 30° complete'},
  'sensor-right': {location:'Recover from 90°',job:'Same crew, opposite starting side. Use the SAME program to recover from 90° to 60°.',waiting:'North ridge crew · light needs recovery',found:'North ridge crew located · recovery from 90° complete'},
  'sensor-transfer': {location:'Lower cove transfer',job:'A crew now waits below the station. Start at −30°, turn to −60° and tilt to 60°. Adapt the comparison value and tilt while keeping your decision rule.',waiting:'Lower cove crew · waiting for your adapted program',found:'Lower cove crew located · transfer rescue complete'},
});
Object.assign(missions,patrolMissions,armMissions,walkingMissions,wheelMissions);
const missionNumber=()=>Number(lesson.slice(1));
const icons = {
 play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m8 5 12 7-12 7z"/></svg>',
 stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
 reset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/></svg>',
 cube: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m12 3 9 5v9l-9 5-9-5V8zm0 10 9-5M3 8l9 5v9"/></svg>',
};
document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
<header class="header"><a class="brand" href="/" aria-label="RoboLab home"><span class="brand-mark">${icons.cube}</span>Robo<span>Lab</span></a><span class="preview-badge" id="language-badge"><span></span>Python · Mission 1</span><a class="lab-switch-link" href="/">Switch lab</a><a class="help-link" href="#play-guide">Help <span>↓</span></a></header>
<main>
<div class="workspace-heading"><div class="intro"><div><div class="eyebrow">MISSION 01 <span>/</span> NUMBERS → MOVEMENT</div><h1>Signal Station<span>.</span></h1></div></div>
<nav class="lesson-picker" aria-label="Choose a challenge"><label class="target-select"><span id="target-label">WHERE IS THE CREW?</span><select id="target" aria-label="Challenge target"><option value="beacon">01 · North ridge / 60°</option><option value="farther">02 · East lookout / 90°</option><option value="reverse">03 · Lower cove / −60°</option></select></label></nav></div>
<section id="mission-access" class="mission-access" aria-labelledby="preview-title" hidden><div><strong id="preview-title" tabindex="-1">Read-only preview</strong><p id="unlock-help"></p></div><button id="return-mission"></button></section>
<section class="practice-nav" aria-label="Practice progress"><strong id="practice-current">Practice · Rescue 1 of 3</strong><div id="practice-badges" class="practice-badges" aria-label="Challenge status"></div><p id="practice-progress">0 of 3 completed this visit</p><p id="checked-progress" hidden></p></section>
<section class="mission-card" aria-label="Your mission"><div class="mission-copy"><h2>Put the stranded crew in the light</h2><p id="mission-job">${missions.beacon.job}</p><a class="wheel-entry" href="?lab=wheel-straight">Start with the wheeled rover →</a><a class="walk-go-code" href="#code-panel">Go to code ↓</a><p class="mission-instruction">Turn to <strong id="goal-angle">60°</strong> · Tilt servo to <strong id="goal-scanner">120°</strong> · Hold still. Change <code>turn_ticks</code> to control how long the motor turns.</p></div></section>
<div id="walk-actions" class="walk-actions" hidden><button id="walk-copy">Copy my turn into Advanced</button><button id="walk-pair">Run both loads</button><span id="walk-pair-status" role="status"></span></div><div class="workbench">
<section class="world-panel" aria-label="Robot workbench"><div class="panel-heading"><span><span class="live-dot"></span> RESCUE STATION</span><span id="graphics-label" class="tiny-label">LIVE 3D</span></div><div id="scene" class="scene"><div class="scene-tag"><span>SS—01</span><strong>SIGNAL STATION</strong><small>Motor turns · servo tilts</small></div>
<svg class="component-lines" aria-hidden="true"><g data-part="motor"><line/><circle r="5"/></g><g data-part="servo"><line/><circle r="5"/></g><g data-part="gripper"><line/><circle r="5" cx="0" cy="0"/></g></svg>
<div class="component-label motor-label" id="motor-label"><strong>1 · MOTOR</strong><span>Base turns left / right</span><code>motor(power)</code></div>
<div class="component-label servo-label" id="servo-label"><strong>2 · SERVO</strong><span>Joint tilts lamp up / down</span><code>servo(degrees)</code></div><div class="component-label gripper-label" id="gripper-label" hidden><strong>3 · GRIPPER</strong><span>Opens / closes the jaws</span><code>grip(millimetres)</code></div><div class="camera-tools"><button id="zoom-in" aria-label="Zoom in">+</button><button id="zoom-out" aria-label="Zoom out">−</button><button id="top-view" aria-label="Top view">${icons.cube}</button><button id="view-reset" aria-label="Reset camera">${icons.reset}</button></div><div class="scene-caption">DRAG TO ORBIT <span>·</span> SCROLL TO ZOOM <span>·</span> RIGHT-DRAG TO PAN</div></div><p class="motion-key"><code>motor</code> turns the tower + pointer. <code>servo</code> tilts the lamp.<br><code>wait(ticks)</code> lets both movements advance. <code>motor(0)</code> stops the turn.</p><div id="crew-status" class="crew-status" role="status" aria-live="polite">${missions.beacon.waiting}</div><section id="patrol-progress" class="patrol-progress" aria-label="Route checkpoint progress" hidden></section><details id="walk-tools" hidden><summary>Explore foot balance</summary><section id="walk-diagnostics" class="walk-diagnostics"></section></details><section id="arm-progress" class="arm-progress" aria-label="Parcel and joint state" hidden></section><div class="telemetry"><div><span>LIGHT DIRECTION</span><strong id="pointer-value">0.0<em>°</em></strong><small id="pointer-target">target 60°</small></div><div><span>TILT SERVO</span><strong id="scanner-value">90.0<em>°</em></strong><small id="scanner-target">target 120°</small></div><div><span>SIMULATED TIME</span><strong id="time-value">0.00<em>s</em></strong><small>50 ticks / second</small></div></div></section>
<section id="code-panel" class="code-panel" aria-label="Python editor"><div class="panel-heading"><span id="file-name" class="file-name"><i>Py</i> signal.py</span><label class="language-control">LANGUAGE <select id="language" aria-label="Programming language"><option value="python">Python</option><option value="java">Java</option></select></label></div><p class="editor-help" id="editor-help"># lines are notes. <code>await</code> waits for a robot call to return. <a href="#commands-help" data-help="commands-help">Commands & numbers</a></p><div class="experiment-tools"><div class="first-edit"><button id="find-edit">Find first edit</button><p id="next-edit"></p><button id="walk-start-simple" hidden>Try one step</button><a href="#hints-help" data-help="hints-help">Hints</a></div><p class="predict-line"><strong>Before Run</strong> <span id="predict-prompt"></span></p></div><div class="editor-wrap"><pre id="line-numbers" aria-hidden="true"></pre><div class="editor-surface"><div id="execution-line" class="execution-line" hidden aria-hidden="true"></div><pre class="code-highlight" aria-hidden="true"><code id="highlighted-code"></code></pre><textarea id="code" aria-label="Python code" aria-describedby="editor-shortcuts" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off"></textarea></div></div><p id="editor-shortcuts" class="editor-shortcuts">Tab: indent · Shift+Tab: unindent · Esc, then Tab: leave editor</p><div class="editor-footer"><span id="draft-status">Draft saved on this device</span><button id="restore">${icons.reset} Restore example</button><button id="return-draft" hidden>Return to my draft</button></div><div class="execution-controls" role="group" aria-label="Execution playback"><label>Speed <select id="execution-speed" aria-label="Execution speed"><option value="0.25">0.25× · slowest</option><option value="0.5" selected>0.5× · slow</option><option value="1">1× · normal</option><option value="2">2× · fast</option></select></label><button id="pause" disabled>Pause</button><button id="step" disabled>Step one line</button><p id="execution-status" role="status" aria-live="polite">Follow code and robot together. Pause to inspect, then Step one line.</p><small>Step finishes one source line. A wait line moves the robot; setting a motor or joint alone does not. Practice playback ends after 5 minutes, including Pause.</small></div><div class="run-bar"><button id="run" class="primary">${icons.play} Run code <kbd>⌘ ↵</kbd></button><button id="stop" disabled>${icons.stop} Stop</button><button id="reset" aria-label="Reset robot">${icons.reset} Reset</button></div><details id="output-panel"><summary class="console-heading"><span>Console output</span><span id="runtime-label">Printed messages and errors</span><b>+</b></summary><pre id="console" tabindex="0" aria-label="Python console">Your print() output will appear here.</pre></details></section>
</div>
<section id="feedback" class="feedback" role="status" aria-live="polite"><div class="feedback-icon">↗</div><div class="feedback-copy"><p id="result-label" hidden>✓ Challenge complete</p><h2 id="feedback-title">Ready to run</h2><p id="feedback-text"></p><button id="walk-continue" class="walk-continue" hidden></button> <button id="wheel-show-how" class="walk-continue" hidden>Show me how</button><div id="run-explanation" hidden><p id="run-observation"></p><h3>Why it worked</h3><p id="run-reason"></p><small>From the last run · editing your draft does not change this result.</small></div></div><span id="status-pill">READY</span></section>
<div id="run-followup" hidden><p id="reflect-prompt"></p><div class="next-actions"><p id="next-help"></p><button id="next-rescue" disabled>Next rescue →</button></div></div>
<section id="play-guide" class="help-hub" aria-labelledby="help-title"><h2 id="help-title">Help when you need it</h2><details id="hints-help" class="support-section"><summary>Hints <span>Find your next edit</span><b>+</b></summary><div id="hints-content"></div></details><details id="commands-help" class="support-section"><summary>Commands & numbers <span>Understand the code</span><b>+</b></summary>
<section id="value-guide" class="value-guide" aria-labelledby="value-title"><h3 id="value-title">What does each value do?</h3><div class="value-cards"><article><h3><code>motor(0.5)</code> · turning power</h3><p><strong>Allowed: −1 to 1, including both ends.</strong> Decimals work. Positive turns right; negative turns left; 0 stops.</p><p>0.5 means half power: 30° each simulated second. 1 means full power: 60° each second. Power chooses speed and direction, not a destination angle.</p></article><article><h3><code>servo(120)</code> · tilt position</h3><p><strong>Allowed: 0° to 180°, including both ends.</strong> Decimals work. 90° is level, 120° points 30° up, and 60° points 30° down.</p><p>This sets the angle to move toward. The head moves as time advances with <code>wait</code>.</p></article><article><h3><code>wait(turn_ticks)</code> · movement time</h3><p><strong>Allowed: 1 to 600 whole ticks per call.</strong> A tick is one small step of the simulation: 0.02 seconds.</p><p>50 ticks = 1 second. 100 = 2 seconds. 600 = 12 seconds. <code>turn_ticks = 50</code> stores that count in a variable; <code>wait(turn_ticks)</code> uses it.</p></article></div><div class="range-notes"><p><strong>Outside the range?</strong> <code>motor(2)</code>, <code>servo(200)</code> or <code>wait(0)</code> stops the run with an error. A fraction such as <code>wait(2.5)</code> also fails. Your draft stays; fix the value and Run again. The robot checks ranges when you call a command. Python also checks types at runtime; Java checks declared types during compilation. In Java, waitTicks takes an int (a whole number).</p><p><strong>Valid numbers can still miss.</strong> That is an experiment, not a code error. The direction dial has travel stops at −150° and 150°; reaching a stop clamps movement instead of raising a range error. Stop the motor with <code>motor(0)</code>. A run also stops if it exceeds 30 simulated seconds or its runtime limits.</p><p><strong>Reading and printing:</strong> <code>angle()</code> reads the light’s current direction. <code>round</code> rounds that reading to a whole degree for display; <code>print</code> writes it in the console. These do not move the robot.</p></div></section>
<div id="robot-help"><h3>Robot calls</h3><div class="api-table"><code>await motor(0.5)</code><span>Power −1 to 1. Negative turns left; 0 stops.</span><code>await servo(120)</code><span>Tilt the light: 90° is level; 120° points 30° up; 60° points 30° down.</span><code>await wait(50)</code><span>Advance 50 ticks, or 1 simulated second.</span><code>await angle()</code><span>Read the direction dial: where the light faces.</span><code>await scanner()</code><span>Read the tilt servo’s angle (the API calls it scanner).</span></div><p id="await-guide"><strong>What does await mean?</strong> Pause this program until the robot call returns; the page can still respond. <code>await motor(0.5)</code> and <code>await servo(120)</code> return when the setting is accepted, before movement. They do not wait for a part to reach its goal. <code>await wait(50)</code> lets both parts move for 50 ticks (1 simulated second), then continues. <code>await angle()</code> gets the current sensor reading. Calculations, <code>round</code> and <code>print</code> do not need await.</p><p>Time advances only when you wait. A short wait may leave the servo still moving toward its goal. The motor travels from −150° to 150°.</p></div></details><details id="recovery-help" class="support-section"><summary>Reset & recovery <span>Keep your work safe</span><b>+</b></summary><dl class="recovery-guide"><dt>Run / Reset</dt><dd>Start this challenge again. Your code stays.</dd><dt>Stop</dt><dd>End the run. Edit your code, then try again.</dd><dt>Restore example</dt><dd>Load the starter and keep one return copy. Use “Return to my draft” to recover your code and challenge.</dd><dt>Code error?</dt><dd>Read the error in Console output, fix the line, then Run. Your draft stays.</dd><dt>Save</dt><dd>Drafts save on this device immediately. Signed-in code and challenges save to your account automatically. Compare versions if another device has newer work.</dd></dl></details></section>
<details class="support-section real-world-help"><summary>Real life machines / robots <span>Use this idea beyond the mission</span><b>+</b></summary><section class="real-world" aria-labelledby="real-world-title"><div><span class="eyebrow">WHY THIS MATTERS</span><h2 id="real-world-title">You’re programming where a machine looks.</h2><p>The pointer is the searchlight’s direction dial. Turning it moves the whole light. Tilting the head changes how high it looks. When you aim both and stop, the crew’s pickup point lights up.</p></div><div class="real-world-example"><span class="eyebrow">REAL LIFE MACHINES / ROBOTS</span><h3>Point a camera at a doorway.</h3><p>A camera on a pan-and-tilt mount uses the same two movements: turn toward the door, then tilt to see who is there. Your code would give a real controller those movement instructions.</p><a href="https://learn.adafruit.com/mini-pan-tilt-kit-assembly?view=all" target="_blank" rel="noopener noreferrer">See a real pan-and-tilt mechanism ↗</a><p class="model-note">This game uses a simplified motor. Real hardware needs its own driver code, measured speeds and position checks; these programs run in the game.</p></div></section></details>
<footer><span>RoboLab <i>/</i> Small experiments. Real understanding.</span><span>Python + Java · Private family progress</span></footer>
</main>`;
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const code = el<HTMLTextAreaElement>('code');
// Keep Run and help above the long commented program.
const runBar=document.querySelector('.run-bar')!;
el('code-panel').insertBefore(runBar,document.querySelector('.editor-wrap'));
// Keep the controls in the existing Run row so code stays in the laptop
// viewport; the live line status and teaching explanation stay below the editor.
const playbackControls=document.querySelector('.execution-controls')!;
runBar.append(playbackControls.querySelector('label')!,el('pause'),el('step'));
runBar.setAttribute('role','group');runBar.setAttribute('aria-label','Run and execution controls');
runBar.after(el('feedback'),el('run-followup'));
const wheelBench=document.createElement('div');
wheelBench.className='wheel-bench';
el('crew-status').after(wheelBench);
const wheelPlayback=document.createElement('details');
wheelPlayback.className='wheel-playback';
wheelPlayback.innerHTML='<summary>Playback controls</summary>';
const speedControl=runBar.querySelector('label')!;
const mobileEditRun=document.createElement('button');
mobileEditRun.className='wheel-edit-run';mobileEditRun.textContent='Run my edit';
mobileEditRun.onclick=()=>{run();el('scene').scrollIntoView({block:'start'});};
el('code-panel').insertBefore(mobileEditRun,document.querySelector('.editor-wrap'));
const narrowScreen=matchMedia('(max-width:650px)');
function placeRunControls(){
  const wheel=isWheelLevel(lesson);
  if(wheel){
    wheelPlayback.append(speedControl,el('pause'),el('step'));
    runBar.after(wheelPlayback);
  }else{
    runBar.append(speedControl,el('pause'),el('step'));wheelPlayback.remove();
  }
  if(wheel&&narrowScreen.matches){
    wheelBench.append(runBar,el('feedback'),wheelPlayback);
  }else{
    const before=el('run-followup');
    before.before(runBar,el('feedback'));
    if(wheel)before.before(wheelPlayback);
  }
}
narrowScreen.addEventListener('change',placeRunControls);
// Links open the relevant disclosure and move keyboard focus to its destination.
document.addEventListener('click',event=>{
  const link=(event.target as Element).closest<HTMLElement>('[data-help]');if(!link)return;
  event.preventDefault();
  const destination=link.dataset.help!;
  el<HTMLDetailsElement>(destination).open=true;
  el(destination).querySelector('summary')!.focus();
});
const experiments=new Map<string,Experiment>();
function experimentFor(lang=language,id=lesson):Experiment {
  const key=storageKey(lang,id), source=lessonDrafts[id][lang];
  if(!experiments.has(key)){let raw=null;try{raw=localStorage.getItem(key+'.experiment');}catch{}experiments.set(key,readExperiment(raw,source,id));}
  return experiments.get(key)!;
}
function beginnerGuide(){
  const beginner=lesson==='walk-route';
  const unchangedCount=code.value.replace(/(walk_forward|Robot\.walkForward)\(\d+\)/,'$1(1)');
  const warmup=beginner&&unchangedCount===getLesson('walk-route').starters[language];
  document.documentElement.classList.toggle('walking-first-steps',warmup);
  el('walk-start-simple').hidden=!beginner||!/^\s*(?:int )?approach\s*=/m.test(code.value);
  if(!beginner)return;
  const first=code.value===getLesson('walk-route').starters[language];
  document.querySelector('.mission-copy h2')!.textContent=warmup?(first?'Take one step':'Walk to the stripe'):'Walk to the crew';
  el('mission-job').textContent=warmup?'Carry the crate toward the crew. The yellow stripe is your first stop.':missions[selected].job;
  el('next-edit').textContent=first?'Press Run code to take one step.':'Run your code and watch where Relay stops.';
}
function renderCoach(){
  renderTeaching(lesson,language);
  el('find-edit').textContent=lesson==='walk-route'?'Find step count':'Find first edit';
  beginnerGuide();
  if(isWheelLevel(lesson)){
    el('find-edit').textContent=isGateLevel(lesson)?'Find wheel speeds':lesson==='wheel-straight'?'Find tile count':'Find turn line';
    el('next-edit').textContent=isGateLevel(lesson)?'Try the wheel speeds, then use them in code.':lesson==='wheel-straight'?'Press Run code and watch where the rover stops.':'Press Run code and watch what happens at tile 2.';
  }
  el('return-draft').hidden=!experimentFor().previous;renderAccess();
}

let language: Language = 'python';
let draftPrefix = 'robolab.s01';
const lessonDrafts=Object.fromEntries(lessonIds.map(id=>[id,{...getLesson(id).starters}])) as Record<LessonId,Record<Language,string>>;
let drafts = lessonDrafts[lesson];
function storageKey(lang:Language,id=lesson){return `${draftPrefix}.${draftKey(id,lang)}`;}
try {
  if(localStorage.getItem('robolab.s01.language') === 'java') language='java';
  for(const id of lessonIds)for(const lang of ['python','java'] as const)lessonDrafts[id][lang]=localStorage.getItem(storageKey(lang,id))??getLesson(id).starters[lang];
} catch { /* Keep both drafts in memory when storage is unavailable. */ }
code.value = drafts[language];
const highlight = attachHighlighting(code, el('highlighted-code'));
const execution = executionView(code, el('execution-line'), el('execution-status'));
let playbackPaused = false, traceAvailable = false;
const pythonHelp = el('editor-help').innerHTML;
const pythonApi = document.querySelector('.api-table')!.innerHTML;
const pythonAwait = el('await-guide').innerHTML;
function languageUI() {
  const java=language==='java', name=java?'Java':'Python';
  el<HTMLSelectElement>('language').value=language;
  el('language-badge').textContent=`${name} · Mission ${missionNumber()}`;
  el('code-panel').setAttribute('aria-label',`${name} editor`);
  code.setAttribute('aria-label',`${name} code`);
  el('console').setAttribute('aria-label',`${name} console`);
  if(status==='idle') el('console').textContent=java?'Your System.out.println output will appear here.':'Your print() output will appear here.';
  el('file-name').innerHTML=java?'<i>Jv</i> Main.java':'<i>Py</i> signal.py';
  el('editor-help').innerHTML=java?'// lines are notes. Robot calls wait for a reply; use <code>Robot.waitTicks</code> to advance motion. <a href="#commands-help" data-help="commands-help">Commands & numbers</a>':pythonHelp;
  document.querySelector('.api-table')!.innerHTML=java?'<code>Robot.motor(0.5);</code><span>Power −1 to 1. Negative turns left; 0 stops.</span><code>Robot.servo(120);</code><span>Tilt 0° to 180°. 90° is level.</span><code>Robot.waitTicks(50);</code><span>Advance 50 ticks: 1 simulated second.</span><code>Robot.angle();</code><span>Read the current direction.</span><code>Robot.scanner();</code><span>Read the tilt servo angle.</span>':pythonApi;
  el('await-guide').innerHTML=java?'<strong>Why is there no await?</strong> These Java calls block this program until the robot replies; the page stays responsive. Setting motor power or servo position does not advance time or wait for arrival. <code>Robot.waitTicks(50)</code> advances both parts for 1 simulated second. <code>Robot.clock()</code> reads simulated seconds. Java checks types before running: <code>int</code> holds whole numbers, <code>double</code> allows decimals. A semicolon ends a statement; braces group the class and method. Keep <code>public class Main</code> and its <code>main</code> method; put your commands inside the method.':pythonAwait;
  const examples: Record<string,string> = {'decision_angle':'decisionAngle', 'motor(0.5)':'Robot.motor(0.5)', 'servo(120)':'Robot.servo(120)', 'wait(turn_ticks)':'Robot.waitTicks(turn_ticks)', 'wait(50)':'Robot.waitTicks(50)', 'turn_ticks = 50':'int turn_ticks = 50;', 'motor(2)':'Robot.motor(2)', 'servo(200)':'Robot.servo(200)', 'wait(0)':'Robot.waitTicks(0)', 'wait(2.5)':'Robot.waitTicks(2.5)', 'motor(0)':'Robot.motor(0)', 'angle()':'Robot.angle()', 'round':'Math.round', 'print':'System.out.println', 'wait(ticks)':'Robot.waitTicks(ticks)'};
  document.querySelectorAll<HTMLElement>('#value-guide code, .motion-key code').forEach(node=>{
    const py=node.dataset.python ?? node.textContent!; node.dataset.python=py; node.textContent=java?(examples[py]??py):py;
  });
  if(isWheelLevel(lesson))wheelLanguage(lesson,language);
  if(lesson==='L04')armLanguage(java);
  if(isWalkingLevel(lesson)){
    walkLanguage(java);
    el('language-badge').textContent=name+' · '+levelNames[lesson];
  }
}
let state: State = initialState(), status: RunStatus | 'idle' = 'idle', runner: Runner | undefined;
const completedLocations = new Set<string>();
let locationOrder: readonly string[] = lessonTargets[lesson];
let success = false, selected = 'beacon', generation = 0;
let scene: StationScene | undefined;
try { scene = new StationScene(el('scene')); } catch {
  const warning = document.createElement('p'); warning.className = 'webgl-warning'; warning.textContent = '3D needs WebGL. Enable hardware acceleration or try a current desktop browser. The code and angle readouts still work.'; el('scene').append(warning);
}
let successfulGateSource:string|undefined;
const wheelTest=gateControls(el('crew-status'),code,w=>{
  scene?.update({...state,wheel:w,ticks:w.ticks},targets[selected],false);
  el('crew-status').textContent='Wheel test · '+(w.gate?.hit?'stopped at '+w.gate.hit:w.gate?.cleared?'gate crossed':(w.ticks*.02).toFixed(1)+' s');
},()=>showState());
let line:number|null=null;
const diagnostics=walkingDiagnostics(el('walk-diagnostics'),showState);
function showState() {
  const goal = targets[selected];
  const reviewed=state.walking?.failure?diagnostics.reviewedPose:undefined;
  const visible=reviewed?{...state,walking:reviewed,ticks:reviewed.ticks}:state;
  el('pointer-value').innerHTML = `${state.angle.toFixed(1)}<em>°</em>`;
  el('scanner-value').innerHTML = `${state.scanner.toFixed(1)}<em>°</em>`;
  el('time-value').innerHTML = `${(visible.ticks * .02).toFixed(2)}<em>s</em>`;
  const wheel=visible.wheel, tile=wheel?tileIndex(wheel):-1;
  const crewStatus = wheel?.gate?(success?'Rover cleared the gate':wheel.gate.hit?'Stopped at '+(wheel.gate.hit==='cone'?'a cone':'the yard edge'):wheel.ticks===0?'Rover at START':status==='running'?'Program driving · '+(wheel.ticks*.02).toFixed(1)+' s':'Program ended · '+(wheel.ticks*.02).toFixed(1)+' s'):wheel&&!success?(tile<0?'Rover moving':tile===0?'Rover at the dock':'Rover on tile '+tile)+' · crew on tile '+(wheel.level==='wheel-straight'?3:4) : success ? missions[displayTarget()].found : missions[displayTarget()].waiting;
  if (el('crew-status').textContent !== crewStatus) el('crew-status').textContent = crewStatus;
  el('crew-status').classList.toggle('located', success);
  patrolProgress(state,selected,success);
  armProgress(state.arm,selected);
  if(visible.walking){
    el('pointer-value').textContent=visible.walking.heading+'°';
    el('scanner-value').textContent=String(visible.walking.feet.filter(f=>f.contact).length);
  }
  updatePractice();
  scene?.update(visible, goal, success);
}
function updatePractice() {
  renderAccess();
  if(isWheelLevel(lesson)){
    el('run-followup').hidden=true;el('next-lesson').hidden=true;
    el('result-label').hidden=true;
    return;
  }
  const index = locationOrder.indexOf(selected);
  const kind=lesson==='L04'?'Delivery':lesson==='L03'?'Patrol':'Rescue';
  el('practice-current').textContent=access().complete?`Mission ${missionNumber()} complete`:`Practice · ${kind} ${index+1} of 3`;
  const badges=el('practice-badges');
  const content=locationOrder.map((target,i)=>{const done=signedIn?checked.includes(target):completedLocations.has(target),pending=signedIn&&pendingTargets.includes(target)&&!done,current=target===selected,label=`${missions[target].location}: ${done?'completed':pending?'saving progress':'not completed'}${current?', current':''}`;return `<span class="${done?'earned':pending?'pending':''}" ${current?'aria-current="step"':''} aria-label="${label}" title="${label}">${done?'✓':pending?'…':i+1}</span>`;}).join('');
  if(badges.innerHTML!==content)badges.innerHTML=content;
  el('practice-progress').textContent=signedIn?`${locationOrder.filter(t=>checked.includes(t)).length} of 3 challenges complete${pendingTargets.some(t=>locationOrder.includes(t))?' · saving progress…':''}`:`${locationOrder.filter(t=>completedLocations.has(t)).length} of 3 passed in this practice visit`;
  el('checked-progress').hidden=true;
  el('checked-progress').textContent=`Checked: ${locationOrder.filter(t=>checked.includes(t)).length}/3`;
  if(success)el('result-label').textContent=signedIn?(checked.includes(selected)?'✓ Challenge complete':pendingTargets.includes(selected)?'Challenge passed · saving progress…':'Practice passed · progress not confirmed'):'✓ Practice passed · this device';
  const next = el<HTMLButtonElement>('next-rescue');
  next.hidden = index === locationOrder.length - 1 || !(completedLocations.has(selected)||checked.includes(selected));
  next.disabled = !(completedLocations.has(selected)||checked.includes(selected)) || status === 'loading' || status === 'running';
  next.textContent = `${lesson==='L04'?'Next delivery':lesson==='L03'?'Next patrol':'Next rescue'}: ${missions[locationOrder[index + 1] ?? selected].location} →`;
  if(isWalkingLevel(lesson)){
    const count=locationOrder.filter(t=>signedIn?checked.includes(t):completedLocations.has(t)).length;
    el('practice-current').textContent=levelNames[lesson]+' · '+missions[selected].location;
    el('practice-progress').textContent=count+' of '+locationOrder.length+(signedIn?' loads checked':' loads passed this visit');
    el('next-help').textContent='Compare the weight and contacts in the other load case.';
    el('run-followup').hidden=status!=='finished'||(lesson==='walk-route'&&!success);el('reflect-prompt').hidden=status!=='finished';
    el('next-lesson').hidden=true;next.textContent='Try the other load →';
    return;
  }
  const practiced=locationOrder.every(t=>completedLocations.has(t));
  const complete=access().complete;
  const nextLesson=el<HTMLButtonElement>('next-lesson');if(nextLesson){const nextId=getLesson(lesson).next;nextLesson.hidden=!nextId||!complete;nextLesson.textContent=nextId?`Next mission: ${getLesson(nextId).title} →`:'';nextLesson.disabled=!complete;}
  // Saved completion belongs in the top strip. Explain only this finished run.
  el('run-followup').hidden=locked()||status!=='finished';
  el('reflect-prompt').hidden=status!=='finished';
  el('next-help').textContent = complete
    ? `Mission ${missionNumber()} complete · 3 of 3 checked!${getLesson(lesson).next?'':' Mission 5 is coming soon.'}`
    : practiced ? signedIn?'Practice is free. Use Check & save progress when ready.':'Sign in as a student to keep progress and unlock the next mission.'
    : completedLocations.has(selected)
      ? (index===locationOrder.length-1?'Choose an unfinished challenge above.':'Keep your code and adapt it to the next challenge.')
      : '';
}
function renderAccess() {
  const info=access(), preview=!!info.required;
  document.documentElement.dataset.currentMission=lesson;
  document.documentElement.dataset.runStatus=status;
  document.documentElement.dataset.preview=String(preview);
  el('mission-access').hidden=!preview;
  document.querySelector<HTMLElement>('.practice-nav')!.hidden=preview;
  el('unlock-help').textContent=info.message;
  el('return-mission').textContent=`Go to Mission ${Number(info.required?.slice(1))}`;
  code.readOnly=preview;
  code.setAttribute('aria-describedby',preview?'unlock-help':'editor-shortcuts');
  el('editor-shortcuts').textContent=preview?'Preview · editing and running unlock after the previous mission.':'Tab: indent · Shift+Tab: unindent · Esc, then Tab: leave editor';
  el('graphics-label').textContent=preview?'3D PREVIEW':'LIVE 3D';
  el('scene').inert=preview;scene?.setInteractive(!preview);
  for(const id of ['language','target','restore','return-draft','find-edit','reset','view-reset','top-view','zoom-in','zoom-out','resolve-conflict']){
    const control=document.getElementById(id) as HTMLButtonElement|null;if(control)control.disabled=preview;
  }
  el<HTMLButtonElement>('run').disabled=preview||checkActive||status==='loading'||status==='running';
  wheelTest.lock(el<HTMLButtonElement>('run').disabled);
  mobileEditRun.disabled=el<HTMLButtonElement>('run').disabled;
  if(preview)for(const control of document.querySelectorAll<HTMLButtonElement>('#lesson-coach button,#hints-content button'))control.disabled=true;
}
function feedback(title: string, text: string, kind = '') {
  el('result-label').hidden = kind !== 'success';
  el('run-explanation').hidden = true;
  el('walk-continue').hidden=true;el('wheel-show-how').hidden=true;
  el('feedback-title').textContent = title; el('feedback-text').textContent = text; el('feedback').className = `feedback ${kind}`;
}
function saveDraft() {
  beginnerGuide();
  highlight(language);
  el('line-numbers').textContent = code.value.split('\n').map((_, i) => i + 1).join('\n');
  if(locked()){el('draft-status').textContent='Preview · your saved draft is unchanged';return;}
  const place={lab:'robot',exercise:lesson,lang:language,target:selected} as const;
  if(identityReady && !openingAccount && !loadingBackgroundProfile)remember(draftPrefix,place);
  syncLocation();
  drafts[language]=code.value;
  const experiment=experimentFor();experiment.source=code.value;experiment.target=selected;
  if(!identityReady)return;
  try { localStorage.setItem(storageKey(language), code.value);localStorage.setItem(storageKey(language)+'.experiment',JSON.stringify(experiment));el('draft-status').textContent = 'Draft & challenge saved on this device'; }
  catch { el('draft-status').textContent = 'Latest work is in this tab only'; }
  el('return-draft').hidden=!experiment.previous;
  draftChanged();
}
code.addEventListener('input',()=>{
  saveDraft();
  if(isWheelLevel(lesson)&&status==='finished')feedback('Ready to test your edit.','Press Run code to start again.');
});
code.addEventListener('scroll', () => { el('line-numbers').scrollTop = code.scrollTop; });
attachEditor(code, saveDraft, run);
let attempt: {id:string;source:string;language:Language;target:string;owner:string|null} | undefined;
function recordAttempt(outcome:string, detail?:string) {
  if(!attempt)return;
  const finished=attempt;attempt=undefined;
  void family.record({...finished,outcome,seconds:state.ticks*.02,error:detail,values:runValues(state),output:el('console').textContent?.slice(0,4000)});
}
function setStatus(next: RunStatus, detail?: string) {
  status = next;
  const active = next === 'loading' || next === 'running';
  el<HTMLButtonElement>('run').disabled = active;
  el<HTMLButtonElement>('stop').disabled = !active;
  el('status-pill').textContent = next === 'finished' ? 'FINISHED' : next.toUpperCase();
  const name = language==='java'?'Java':'Python';
  el('runtime-label').textContent = ({ loading: language==='java'?'Compiling real Java…':'Loading real Python…', running: `${name} is running`, finished: 'Code finished running', stopped: language==='java'?'Program stopped':'Worker stopped', error: 'Program stopped' })[next];
  if (next === 'loading') feedback(language==='java'?'Compiling Java…':'Loading Python…', 'You can Stop at any time.');
  if (next === 'running') feedback('Running your code…', isWheelLevel(lesson)?isGateLevel(lesson)?'Watch the rover’s trail between the cones.':'Watch the rover follow the bridge.':lesson==='walk-route'?'Watch how far Relay walks.':isWalkingLevel(lesson)?'Watch the planted feet, weight and turn position.':lesson==='L04'?'Watch the actual joints and parcel.':lesson==='L03'?'Watch each stop and steady hold.':'Watch where the beam stops.');
  if (next === 'finished') {
    const worked=el<HTMLButtonElement>('show-solution');if(worked){worked.disabled=false;el('worked-availability').hidden=true;}
    const target=displayTarget();
    success = reached(state, targets[target]);
    if (success) completedLocations.add(target);
    if(state.wheel){
      const w=state.wheel,straight=w.level==='wheel-straight';
      const result=wheelFeedback(w,language,attempt?.source??code.value);
      const gate=isGateLevel(w.level),action=el('walk-continue');
      const guess=document.querySelector<HTMLInputElement>('.gate-predict input:checked')?.value;
      const reflection=guess?(guess==='left'?'Your prediction matched the forward curve. In a forward right turn, the left wheels travel farther.':'For a forward right turn, the left wheels take the longer path. Compare that with your prediction.'):'Which wheels traveled farther on the turn?';
      if(gate&&success){
        if(w.level==='wheel-gate-left')successfulGateSource=attempt?.source;
        feedback('Gate cleared!',w.level==='wheel-gate-left'?'Your program steered all four wheels between the cones. Try it with the gate on the other side.':'All four wheels cleared the mirrored gate. '+reflection,'success');
      }else feedback(success?'Supplies delivered!':result.title,success?'The crew has its crate. Ready to steer with two motors?':result.text,success?'success':'try-again');
      action.hidden=success&&w.level==='wheel-gate-right';
      action.textContent=success?(w.level==='wheel-gate-left'?'Try the mirrored gate →':'Steer through a gate →'):gate?'Adjust wheel speeds':straight?'Edit distance':'Edit turn line';
      el('wheel-show-how').hidden=success||!straight;
    }else if(state.walking){
      const w=state.walking,turn=w.turnAt?'Turn began at ('+w.turnAt.x.toFixed(1)+', '+w.turnAt.y.toFixed(1)+') cm. ':'No turn recorded. ';
      if(lesson==='walk-route'&&!success){
        const result=beginnerFeedback(w);
        feedback(result.title,result.text,w.failure?'try-again':'');
        if(!w.failure&&w.center.x>0)el('next-edit').textContent=w.turnAt?'Find the step count after the turn.':w.center.x===16?'Open the turning example to continue.':'Find the step count and try 4.';
      }else feedback(success?'Supplies delivered to the crew!':w.failure?'Relay stopped before delivery.':'The crew is still waiting.',turn+(w.failure||(!success?'Finish in the delivery square with all feet planted and call stop.':'')),success?'success':'try-again');
      const stripe=lesson==='walk-route'&&!w.failure&&!w.turnAt&&w.center.x===16;
      if(stripe||(success&&(lesson==='walk-route'||lesson==='walk-turn'))){
        el('walk-continue').textContent=stripe?'Open turning example':lesson==='walk-route'?'Try Intermediate':'Try Advanced';
        el('walk-continue').hidden=false;
      }
    }
    else if(lesson==='L04'){const miss=armFailure(state.arm!);feedback(success?'Parcel delivered. The worker can finish!':miss.title,success?'':miss.text,success?'success':'try-again');}
    else if(lesson==='L03'){const miss=patrolFailure(state,selected);feedback(success?'Route ready. Rangers can set out!':miss.title,success?'':miss.text,success?'success':'try-again');}
    else if (success) feedback('Crew located. Pickup point lit!', '', 'success');
    else feedback('Not on target yet.', `Direction: ${state.angle.toFixed(1)}° / ${targets[selected].angle}° · Tilt: ${state.scanner.toFixed(1)}° / ${targets[selected].scanner}°. ${state.power ? `Use ${language==='java'?'Robot.motor(0);':'await motor(0)'} to stop.` : lesson==='L02'?'Compare Read, Decision and Now in Output. Check the branch, movement and tilt.':'Change your timing or direction, then Run again.'}`, 'try-again');
  }
  if (next === 'finished' && success && !state.wheel) {
    const explanation = explainSuccess(state, displayTarget())!;
    el('run-observation').textContent = explanation.observation;
    el('run-reason').textContent = explanation.reason;
    el('run-explanation').hidden = false;
  }

  if (next === 'stopped') feedback('Stopped. Your code is safe.', state.wheel?'Press Run code to start again.':'Run again from this case’s starting direction, or Reset. Your draft stays.');
  if (next === 'error') {
    el<HTMLDetailsElement>('output-panel').open=true;
    const worked=el<HTMLButtonElement>('show-solution');if(worked){worked.disabled=false;el('worked-availability').hidden=true;}
    const error = detail || `${name} was interrupted. Try again.`;
    const hint = language==='java' && error.includes('possible lossy conversion') ? 'Java cannot put a decimal into an int. Counts and waitTicks need whole numbers; use double for values that allow decimals. See the original compiler error below.' : error.includes('SyntaxError') ? 'Python found a syntax error. Check the line shown in the console.' : error.includes('NameError') ? 'Python found an unknown name. Check spelling and your imports in the console.' : error.split('\n').at(-1)!;
    feedback('Let’s fix that and try again.', hint, 'error');
    el('console').textContent += `\n${error}`;
  }
  if(!active) { execution.clear(); traceAvailable=false;el<HTMLSelectElement>('execution-speed').disabled=false; el<HTMLButtonElement>('pause').disabled=true;el<HTMLButtonElement>('step').disabled=true; }
  if(!active)wheelTest.finishRun();
  if(!active) recordAttempt(next==='finished'?(success?'reached':'missed'):next==='stopped'?'stopped':detail?.includes('unavailable')?'unavailable':'error',detail);
  showState();
  if(pair && !active){
    if(next!=='finished'){pair=undefined;el('walk-pair-status').textContent='Both-load run interrupted.';}
    else if(pair.stage===1){
      const pending=pair;
      pending.firstRun={passed:success,state,diagnostics:diagnostics.save()};
      pending.stage=2;
      queueMicrotask(()=>{
        if(pair!==pending)return;
        el('walk-pair-status').textContent=missions[pending.first].location+(pending.firstRun!.passed?' passed':' missed')+' · running '+missions[pending.second].location;
        run(pending.source);
      });
    }else{
      const first=pair.firstRun!,both=first.passed&&success;
      const report=missions[pair.first].location+(first.passed?' passed':' missed')+' · '+missions[pair.second].location+(success?' passed':' missed')+' · same source';
      // Show the failed case for diagnosis. If both passed, return to the chosen case.
      const inspectFirst=!first.passed||both, inspected=inspectFirst?pair.first:pair.second;
      if(inspectFirst){state=first.state;diagnostics.restore(first.diagnostics);}
      pair=undefined;success=both;
      showState();el('walk-pair-status').textContent=report;
      feedback(both?'Crate delivered with both loads.':'One controller must deliver both loads.',report+'. Inspecting '+missions[inspected].location+'. '+(state.walking?.failure||''),both?'success':'try-again');
      if(both){
        const explanation=explainSuccess(state,inspected)!;
        el('run-observation').textContent=explanation.observation;el('run-reason').textContent=explanation.reason;
        el('run-explanation').hidden=false;
      }
    }
  }
}
type PairRun={source:string;first:string;second:string;firstRun?:{passed:boolean;state:State;diagnostics:ReturnType<typeof diagnostics.save>};stage:1|2};
let pair:PairRun|undefined;
function displayTarget(){return pair?.stage===2?pair.second:selected;}

function run(source=code.value) {
  if (locked() || status === 'loading' || status === 'running' || family.isChecking()) return;
  wheelTest.beginRun();
  const current = ++generation;
  runner?.stop(); const target=displayTarget();state = initialState(target); success = false; showState(); el('console').textContent = '';
  saveDraft();el<HTMLDetailsElement>('output-panel').open=false;
  diagnostics.clear(source);line=null;if(state.walking)diagnostics.add(state.walking,null);
  execution.start(source);playbackPaused=false;traceAvailable=false;el<HTMLSelectElement>('execution-speed').disabled=false;
  el('pause').textContent='Pause';el<HTMLButtonElement>('pause').disabled=false;el<HTMLButtonElement>('step').disabled=false;
  attempt={id:crypto.randomUUID(),source,language,target,owner:family.profileId()};
  try { runner = new Runner(source, {
    tracing: available => { if(generation===current) { traceAvailable=available; execution.capability(available);el<HTMLSelectElement>('execution-speed').disabled=!available;if(!available)el<HTMLSelectElement>('execution-speed').value='1';el<HTMLButtonElement>('pause').disabled=!available;el<HTMLButtonElement>('step').disabled=!available; } },
    playback: value => { if(generation===current) { line=value.line;playbackPaused=value.paused;execution.update(value);el('pause').textContent=value.paused?'Resume':'Pause';el<HTMLButtonElement>('step').disabled=value.stepping||!traceAvailable;el('pause').setAttribute('aria-pressed',String(value.paused)); } },
    snapshot: value => { if (generation === current) { state = value; if(state.walking)diagnostics.add(state.walking,line);showState(); } },
    status: (value, detail) => { if (generation === current) setStatus(value, detail); },
    output: text => { if (generation === current) { el<HTMLDetailsElement>('output-panel').open=true; el('console').textContent += text; el('console').scrollTop = el('console').scrollHeight; } },
  }, language, target); runner.setSpeed(Number(el<HTMLSelectElement>('execution-speed').value)); } catch (e) { setStatus('error', String(e)); }
}
function reset() {
  successfulGateSource=undefined;wheelTest.clear();
  pair=undefined;line=null;diagnostics.clear();el('walk-pair-status').textContent='';
  recordAttempt('stopped');
  execution.clear();traceAvailable=false;el<HTMLSelectElement>('execution-speed').disabled=false;el<HTMLButtonElement>('pause').disabled=true;el<HTMLButtonElement>('step').disabled=true;
  ++generation; runner?.stop(); runner = undefined; state = initialState(selected); success = false; status = 'idle';
  el<HTMLButtonElement>('run').disabled = false; el<HTMLButtonElement>('stop').disabled = true;
  el('status-pill').textContent = 'READY'; el('runtime-label').textContent = 'Ready for your code'; el('console').textContent = language==='java'?'Your System.out.println output will appear here.':'Your print() output will appear here.';
  if(state.walking)diagnostics.add(state.walking,null);
  feedback('Ready for another run. Your code stays.', ''); showState();
}
el<HTMLSelectElement>('language').onchange = event => {
  if(locked()){el<HTMLSelectElement>('language').value=language;return;}
  saveDraft(); reset();
  language=(event.target as HTMLSelectElement).value==='java'?'java':'python';
  selected=experimentFor().target;state=initialState(selected);code.value=drafts[language]; code.scrollTop=0; code.scrollLeft=0;lessonUI(); languageUI();renderCoach();saveDraft();showState();
  if(state.walking){diagnostics.add(state.walking,null);if(lesson==='walk-turn')el('find-edit').click();}
  try {localStorage.setItem(draftPrefix+'.language',language);} catch {}
  feedback(`${language==='java'?'Java':'Python'} draft ready.`, '');
};
el('pause').onclick = () => { if(playbackPaused)runner?.resume();else runner?.pause(); };
el('step').onclick = () => runner?.step();
el('execution-speed').onchange = () => runner?.setSpeed(Number(el<HTMLSelectElement>('execution-speed').value));
el('run').onclick = ()=>run();
el('stop').onclick = () => runner?.stop();
el('reset').onclick = () => {if(!locked())reset();};
el('walk-start-simple').onclick=()=>el('restore').click();
el('restore').onclick = () => {
  if(locked())return;
  const experiment=experimentFor();
  // Repeated Restore clicks must not overwrite the student's return copy.
  if(!experiment.previous)experiment.previous={source:code.value,target:selected};
  reset();code.value=starters[language];saveDraft();renderCoach();
  if(lesson==='walk-route')feedback('One-step example ready.', 'Press Run code. You can return to your saved draft.');
  else feedback('Example restored. Your draft has a return copy.', 'The example was written for the first challenge. Your selected challenge stays; compare the two before running. Return to my draft restores your saved code and challenge.');
};
el('return-draft').onclick=()=>{
  if(locked())return;
  const experiment=experimentFor(),previous=experiment.previous;if(!previous)return;
  reset();selected=previous.target;state=initialState(selected);code.value=previous.source;experiment.previous=experiment.beforeWarmup;delete experiment.beforeWarmup;saveDraft();lessonUI();languageUI();renderCoach();showState();
  feedback('Your draft and challenge are back.', 'Predict from this code before running again.');
};
el('find-edit').onclick=()=>{
  if(locked())return;
  if(isGateLevel(lesson)){wheelTest.focus();return;}
  if(isWheelLevel(lesson)){
    if(!focusWheelEdit(code,lesson))feedback('Your draft uses a different route.',lesson==='wheel-straight'?'Find the drive distance in your code and run again.':'Place a left turn between the two stretches of bridge and run again.');
    return;
  }
  if(lesson==='walk-route'){
    const calls=[...code.value.matchAll(/^[ \t]*(?:await walk_forward|Robot\.walkForward)\(\s*(\d+)\s*\)/gm)];
    const legacy=/^[ \t]*(?:int )?approach\s*=\s*(\d+)/m.exec(code.value);
    const early=state.walking?.turnAt&&state.walking.turnAt.x!==16;
    const chosen=legacy??(early?calls[0]:calls.at(-1));
    if(chosen){
      const pos=chosen.index!+chosen[0].lastIndexOf(chosen[1]);
      code.focus();code.setSelectionRange(pos,pos+chosen[1].length);
      code.scrollTop=Math.max(0,(code.value.slice(0,pos).split('\n').length-3)*parseFloat(getComputedStyle(code).lineHeight));
      code.dispatchEvent(new Event('scroll'));return;
    }
  }
  const pattern=lesson==='walk-turn'?/^[ \t]*(?:static void turnLeft|async def turn_left)/m:lesson==='walk-adapt'?/^[ \t]*(?:if \(offset|if offset)/m:lesson==='L01'?/^(?:\s*int )?\s*turn_ticks\s*=/m:lesson==='L02'?/^\s*if[ (]/m:lesson==='L04'?/^(?:\s*int )?\s*lift_ticks\s*=/m:/^(?:\s*int )?\s*repeats\s*=/m;
  const match=pattern.exec(code.value);code.focus();
  if(match){const start=match.index+match[0].search(/\S/);code.setSelectionRange(start,code.value.indexOf('\n',start)<0?code.value.length:code.value.indexOf('\n',start));code.scrollTop=Math.max(0,(code.value.slice(0,start).split('\n').length-3)*parseFloat(getComputedStyle(code).lineHeight));code.dispatchEvent(new Event('scroll'));}
  else feedback('This draft uses a different structure.', 'Find the value or condition you want to test in your code; your draft is unchanged.');
};
function selectLocation(value: string) {
  if(locked()){el<HTMLSelectElement>('target').value=selected;return;}
  if(!locationOrder.includes(value))return;
  reset(); selected = value;state=initialState(selected);
  el<HTMLSelectElement>('target').value = value;
  el('mission-job').textContent = missions[selected].job;
  if(isWalkingLevel(lesson)){walkingUI(lesson,selected);diagnostics.clear();diagnostics.add(state.walking!,null);saveDraft();renderCoach();showState();feedback('New crate position. Your draft is ready.','');return;}
  el('goal-angle').textContent = `${targets[selected].angle}°`; el('goal-scanner').textContent = `${targets[selected].scanner}°`;
  el('pointer-target').textContent = `target ${targets[selected].angle}°`; el('scanner-target').textContent = `target ${targets[selected].scanner}°`;
  saveDraft();renderCoach();
  feedback(lesson==='L02'&&selected!=='sensor-transfer'?'New starting side. Keep the same code.':'New challenge. Your code stays.',''); showState();
}
el<HTMLSelectElement>('target').onchange = event => selectLocation((event.target as HTMLSelectElement).value);
el('next-rescue').onclick = () => {
  const next = locationOrder[locationOrder.indexOf(selected) + 1];
  if (next && (completedLocations.has(selected)||checked.includes(selected)) && status !== 'loading' && status !== 'running') selectLocation(next);
};
el('view-reset').onclick = () => !locked() && scene?.reset(); el('top-view').onclick = () => !locked() && scene?.top();
el('zoom-in').onclick = () => !locked() && scene?.zoom(.85); el('zoom-out').onclick = () => !locked() && scene?.zoom(1.18);
const firstMotion=document.querySelector('.motion-key')!.innerHTML;
const firstIntro=document.querySelector('.intro')!.innerHTML;
const firstWorld=document.querySelector('.real-world')!.innerHTML;
const firstValues=el('value-guide').innerHTML;
el('wheel-show-how').onclick=()=>{
  el('feedback-text').textContent='Change the distance inside drive to 3, then press Run code. The next run starts at the dock.';
  el('wheel-show-how').hidden=true;el('find-edit').click();
};
el('walk-continue').onclick=()=>{
  if(status!=='finished'||checkActive)return;
  if(isWheelLevel(lesson)){
    if(success&&getLesson(lesson).next){
      const next=getLesson(lesson).next!;
      let prior:string|undefined;
      if(next==='wheel-gate-right'&&lessonDrafts[next][language]===getLesson(next).starters[language]){
        try{if(localStorage.getItem(storageKey(language,next))===null)prior=successfulGateSource;}catch{}
      }
      selectLesson(next,undefined,language,prior);
      if(narrowScreen.matches)document.querySelector('.workspace-heading')?.scrollIntoView({block:'start'});
    }
    else if(isGateLevel(lesson))wheelTest.focus();
    else el('find-edit').click();
    return;
  }
  if(success){selectLesson(lesson==='walk-turn'?'walk-adapt':'walk-turn');return;}
  const w=state.walking;
  if(lesson!=='walk-route'||!w||w.failure||w.turnAt||w.center.x!==16)return;
  const experiment=experimentFor();
  if(experiment.previous&&!experiment.beforeWarmup)experiment.beforeWarmup=experiment.previous;
  experiment.previous={source:code.value,target:selected};
  reset();code.value=beginnerTurnExample(language);saveDraft();renderCoach();
  feedback('Try the turn.', 'Press Run code. Watch where Relay stops after it turns left.');
};
const firstInstruction=document.querySelector('.mission-instruction')!.innerHTML;
const nextMission=document.createElement('button');nextMission.id='next-lesson';nextMission.textContent='Mission 2: Read, then choose →';nextMission.disabled=true;document.querySelector('.practice-nav')!.append(nextMission);nextMission.onclick=()=>{const next=getLesson(lesson).next;if(next&&access().complete)selectLesson(next);};
function lessonUI(){
  placeRunControls();wheelTest.open(lesson,language);
  const info=getLesson(lesson),sensor=lesson==='L02';
  document.title=`RoboLab · ${info.title}`;
  const walk=isWalkingLevel(lesson);
  const menu=document.getElementById('labs-level') as HTMLSelectElement|null;
  if(menu)menu.value=walk||isWheelLevel(lesson)?lesson:'';
  if(state.walking){diagnostics.clear();diagnostics.add(state.walking,null);}
  el('walk-actions').hidden=!walk;el('walk-copy').hidden=lesson!=='walk-turn';el('walk-pair').hidden=lesson!=='walk-adapt';el('walk-tools').hidden=!walk;el<HTMLDetailsElement>('walk-tools').open=walk&&lesson!=='walk-route';
  el('walk-actions').hidden=!walk||lesson==='walk-route';
  el('restore').innerHTML=icons.reset+(lesson==='walk-route'?' Restore one-step example':' Restore example');
  const caption=document.querySelector('.execution-controls small')!;
  caption.textContent=walk?'Step finishes one source line, including its walking motion. Pause to inspect a contact. Practice playback ends after 5 minutes.':'Step finishes one source line. A wait line moves the robot; setting a motor or joint alone does not. Practice playback ends after 5 minutes, including Pause.';
  if(isWheelLevel(lesson)){
    el('scene').dataset.world='wheel';
    el('arm-progress').hidden=el('patrol-progress').hidden=true;
    wheelUI(lesson);renderCoach();return;
  }
  if(isWalkingLevel(lesson)){
    el('scene').dataset.world='walking';el('arm-progress').hidden=el('patrol-progress').hidden=true;
    walkingUI(lesson,selected);renderCoach();return;
  }
  const arm=lesson==='L04';
  el('scene').dataset.world=arm?'arm':'station';
  el('gripper-label').hidden=!arm;
  document.querySelector('.scene-tag')!.innerHTML=arm?'<span>PP—04</span><strong>PARCEL PORT</strong><small>Shoulder turns · elbow lifts · gripper holds</small>':'<span>SS—01</span><strong>SIGNAL STATION</strong><small>Motor turns · servo tilts</small>';
  document.querySelector('.world-panel .panel-heading>span')!.innerHTML='<span class="live-dot"></span> '+(arm?'PARCEL PORT':'RESCUE STATION');
  document.querySelector('.telemetry>div:first-child>span')!.textContent=arm?'SHOULDER · ACTUAL':'LIGHT DIRECTION';
  document.querySelector('.telemetry>div:nth-child(2)>span')!.textContent=arm?'ELBOW · ACTUAL':'TILT SERVO';
  document.querySelector('.motion-key')!.innerHTML=arm?'<code>shoulder</code> turns · <code>elbow</code> lifts · <code>grip</code> opens/closes.<br>Targets are accepted now; only <code>wait</code> advances motion.':firstMotion;
  if(!arm)el('servo-label').innerHTML='<strong>2 · SERVO</strong><span>Joint tilts lamp up / down</span><code>servo(degrees)</code>';
  el('patrol-progress').hidden=lesson!=='L03';
  el('arm-progress').hidden=!arm;
  if(arm){armUI(selected);renderCoach();return;}
  el('target-label').textContent=lesson==='L03'?'CHOOSE YOUR PATROL':'WHERE IS THE CREW?';
  if(lesson==='L03'){patrolUI(selected);renderCoach();return;}

  document.querySelector('.intro')!.innerHTML=sensor?'<div><div class="eyebrow">MISSION 02 / READING → DECISION → MOVEMENT</div><h1>Read, then choose<span>.</span></h1></div>':firstIntro;
  document.querySelector('.mission-copy h2')!.textContent=sensor?'Recover the rescue light':'Put the stranded crew in the light';
  document.querySelector('.mission-instruction')!.innerHTML=sensor?'Turn to <strong id="goal-angle">60°</strong> · Tilt to <strong id="goal-scanner">120°</strong> · Hold still. Fix the <code>if</code> comparison; test both starting sides.':firstInstruction;
  el<HTMLSelectElement>('target').innerHTML=locationOrder.map((t,i)=>`<option value="${t}">${i+1} · ${missions[t].location}</option>`).join('');
  el<HTMLSelectElement>('target').value=selected;
  el('mission-job').textContent=missions[selected].job;
  el('goal-angle').textContent=`${targets[selected].angle}°`;el('goal-scanner').textContent=`${targets[selected].scanner}°`;
  el('pointer-target').textContent=`target ${targets[selected].angle}°`;el('scanner-target').textContent=`target ${targets[selected].scanner}°`;
  document.querySelector('.practice-nav')!.setAttribute('aria-label',`Mission ${sensor?2:1} practice progress`);
  document.querySelector('.real-world')!.innerHTML=sensor?`<div><span class="eyebrow">WHY THIS MATTERS</span><h2 id="real-world-title">A robot can measure before it moves.</h2><p>${info.job} A fixed right turn only works from one side. The sensor lets your code choose.</p><p><strong>Other real-life applications:</strong> ${info.otherApplications}</p></div><div class="real-world-example"><span class="eyebrow">REAL LIFE MACHINES / ROBOTS</span><h3>Position sensors on robot joints</h3><p>${info.application}</p><a href="${info.source}" target="_blank" rel="noopener noreferrer">See FIRST robotics position-sensor documentation ↗</a><p class="model-note">Our angle sensor is an ideal absolute reading, with no noise or delay. Real encoders can be relative or absolute; their units and zero need calibration. This one-read correction works only for our declared 30° offsets. A real moving target needs repeated sensing, taught later.</p></div>`:firstWorld;
  el('value-guide').innerHTML=sensor?firstValues.replace('<code>wait(turn_ticks)</code>','<code>wait(50)</code>').replace('50 ticks = 1 second. 100 = 2 seconds. 600 = 12 seconds. <code>turn_ticks = 50</code> stores that count in a variable; <code>wait(turn_ticks)</code> uses it.','50 ticks = 1 second. At half power that moves 30°, exactly the gap in each Mission 2 case. 100 ticks would move 60° and overshoot.').replace('<div class="range-notes">','<div class="range-notes"><p><strong>Compare, move, check:</strong> <code>decision_angle</code> is a comparison value in degrees. The <code>if</code> compares <code>reading</code> with it to choose a branch. Motor power and the wait duration determine how far the light turns; this variable does not tell the motor where to stop. Changing it can leave the same branch selected and produce the same movement.</p><p>The crew’s target is set by the selected rescue. Success checks where the stopped beam actually points, not whether a variable matches that target. The comparison value has no robot API range check; an unusual value can choose an unhelpful branch without causing an error. Older saved code may call this value <code>goal</code>; the role is the same.</p><p><strong>Try an experiment:</strong> Choose a nearby comparison value. Predict whether Decision and Now will change, then test both starting sides. Which line controls the amount of turning?</p>'):firstValues;
  el('scene').dataset.sensor=String(sensor);
  el('motor-label').innerHTML='<strong>1 · MOTOR</strong><span>Base turns left / right</span><code>motor(power)</code>'+(sensor?'<small id="direction-sensor-label">SENSOR · angle()<br>Reads base direction</small>':'');
  renderCoach();
}
function selectLesson(id:LessonId,target?:string,lang:Language=language,source?:string){
  if(source!==undefined&&access(id).required)return;
  saveDraft();reset();language=lang;lesson=id;starters=getLesson(id).starters;drafts=lessonDrafts[id];locationOrder=lessonTargets[id];selected=target&&locationOrder.includes(target)?target:experimentFor().target;state=initialState(selected);code.value=source??drafts[language];code.scrollTop=0;code.scrollLeft=0;
  lessonUI();languageUI();saveDraft();showState();
  syncLocation();
  if(identityReady)try{localStorage.setItem(`${draftPrefix}.lesson`,lesson);}catch{}
  feedback(locked()?'Read-only preview':isGateLevel(lesson)?'Ready in the yard':isWheelLevel(lesson)?'Ready at the dock':'Your draft and challenge are ready.',locked()?access().message:isGateLevel(lesson)?'Try the wheel speeds, then put your pair in code.':isWheelLevel(lesson)?'Press Run code to try this route.':'');
  if(locked())el('preview-title').focus({preventScroll:true});
  if(state.walking){diagnostics.clear();diagnostics.add(state.walking,null);if(id==='walk-turn')el('find-edit').click();}

}
el('return-mission').onclick=()=>{const required=access().required;if(required)selectLesson(required);};
// Transfer bounded Quick Play settings only after the initial profile resolves.
function openHomeSearchlight() {
  if (!homeTurnTicks || lesson !== 'L01' || language !== 'python') return;
  if (code.value === starters.python) {
    selectLesson('L01', 'beacon', 'python', starters.python.replace('turn_ticks = 50', 'turn_ticks = ' + homeTurnTicks));
  } else {
    feedback('Your saved program is open.', 'Your Quick Play turn was ' + homeTurnTicks + ' ticks on the north ridge. Use Find first edit to try that timing.');
  }
}
function openHomePair(){
  if(lesson!=='wheel-gate-right'||entry.get('lab')!==lesson||entry.get('lang')!==language)return;
  const args=[entry.get('left'),entry.get('right')];
  if(!args.every(s=>s!==null&&/^-?\d{1,3}$/.test(s)&&Math.abs(Number(s))<=100))return;
  const [left,right]=args.map(Number);
  if(code.value===getLesson(lesson).starters[language]){
    code.value=gatePrograms(left,right)[language];wheelTest.open(lesson,language);saveDraft();
  }else wheelTest.offerHomePair(left,right);
}
const family=attachFamily({
  ready:available=>{
    entryPending=false;
    if(!identityReady){identityReady=true;saveDraft();}
    if(available&&!openingAccount){openHomePair();openHomeSearchlight();}
    if(openingAccount)el('family-open').click();
  },
  running:()=>status==='loading'||status==='running',
  checking:active=>{checkActive=active;renderAccess();},
  canEdit:(id=lesson)=>!access(id).required,
  progress:(completed,authenticated,pending=[])=>{pendingTargets=pending;const wasComplete=access().complete;checked=authenticated?completed:[];signedIn=authenticated;updatePractice();if(!isWalkingLevel(lesson)&&!isWheelLevel(lesson)&&!wasComplete&&access().complete)el('next-help').textContent=`Mission ${missionNumber()} complete · all three challenges confirmed!`;},
  draft:()=>({source:code.value,language,target:selected,lesson}),
  lesson:()=>lesson,
  openLesson:(id,target)=>selectLesson(id,target),
  draftFor:(lang,id=lesson)=>id===lesson&&lang===language?code.value:lessonDrafts[id][lang],
  targetFor:(lang,id=lesson)=>id===lesson&&lang===language?selected:experimentFor(lang,id).target,
  stop:()=>runner?.stop(),
  load:(lang,source,id=lesson,target)=>{if(access(id).required)return;const experiment=experimentFor(lang,id);if(!experiment.previous)experiment.previous={source:lessonDrafts[id][lang],target:experiment.target};selectLesson(id,target,lang,source);saveDraft();renderCoach();},
  profile:(id,cloud,completed,passive)=>{
    loadingBackgroundProfile=passive;
    saveDraft();reset();completedLocations.clear();checked=id?completed:[];signedIn=!!id;
    identityReady=true;
    draftPrefix=id?`robolab.profile.${id}`:'robolab.s01';
    for(const id of lessonIds)for(const lang of ['python','java'] as const){
      let local:string|null=null;try{local=localStorage.getItem(storageKey(lang,id));}catch{}
      const saved=cloud[draftKey(id,lang)],key=storageKey(lang,id);let raw=null;try{raw=localStorage.getItem(key+'.experiment');}catch{}
      const prior=experiments.get(key)??readExperiment(raw,local??getLesson(id).starters[lang],id);
      const localDraft=local!==null||experiments.has(key)?{source:experiments.get(key)?.source??local!,target:prior.target}:undefined;
      const owner=draftPrefix.replace('robolab.profile.',''),context=draftKey(id,lang);
      const chosen=chooseDraft(localDraft,saved,readDraftBase(owner,context),hasPendingDraft(owner,context));
      lessonDrafts[id][lang]=chosen?.source??getLesson(id).starters[lang];
      prior.source=lessonDrafts[id][lang];prior.target=chosen?.target&&(lessonTargets[id] as readonly string[]).includes(chosen.target)?chosen.target:prior.target;experiments.set(key,prior);
    }
    let savedLesson:LessonId='L01';try{const saved=localStorage.getItem(`${draftPrefix}.lesson`) as LessonId;if(lessonIds.includes(saved))savedLesson=saved;}catch{}
    // Change identity before loading; never save the outgoing draft under the incoming profile.
    const opening=openingLesson(savedLesson,langOf(readLocal(draftPrefix+'.language')));
    entryPending=false;language=opening.lang;lesson=opening.id;starters=getLesson(lesson).starters;drafts=lessonDrafts[lesson];locationOrder=lessonTargets[lesson];selected=opening.target&&locationOrder.includes(opening.target)?opening.target:experimentFor().target;state=initialState(selected);
    code.value=drafts[language];lessonUI();languageUI();saveDraft();showState();
    if(lesson==='walk-turn')el('find-edit').click();
    loadingBackgroundProfile=false;
  },
});
draftChanged=family.draftChanged;
const labs=document.createElement('label');labs.className='labs-menu';labs.textContent='Labs ';
const levels=document.createElement('select');levels.id='labs-level';levels.setAttribute('aria-label','Choose an optional lab level');
levels.add(new Option('Choose lab',''));
const wheelGroup=document.createElement('optgroup');wheelGroup.label='Wheel Lab · start here';
for(const [id,name] of Object.entries(wheelNames))wheelGroup.append(new Option(name,id));
levels.append(wheelGroup);
const walkGroup=document.createElement('optgroup');walkGroup.label='Walking Lab';
for(const id of walkingLevels)walkGroup.append(new Option(levelNames[id],id));
levels.append(walkGroup);
labs.append(levels);el('curriculum-open').after(labs);
levels.onchange=()=>{if(isWalkingLevel(levels.value)||isWheelLevel(levels.value))selectLesson(levels.value);else levels.value=isWalkingLevel(lesson)||isWheelLevel(lesson)?lesson:'';};
el('walk-copy').onclick=()=>{
  if(lesson!=='walk-turn')return;
  const source=code.value,target=selected.endsWith('-right')?'walk-adapt-right':'walk-adapt-left';
  const dst=experimentFor(language,'walk-adapt');
  dst.previous={source:lessonDrafts['walk-adapt'][language],target:dst.target};
  selectLesson('walk-adapt',target,language,source);feedback('Copied your controller into Advanced.','Return to my draft restores the previous Advanced program.');
};
el('walk-pair').onclick=()=>{
  if(lesson!=='walk-adapt'||status==='loading'||status==='running'||family.isChecking())return;
  pair={source:code.value,first:selected,second:walkingTargets[lesson].find(t=>t!==selected)!,stage:1};
  el('walk-pair-status').textContent='Running '+missions[selected].location+' first.';run(pair.source);
};
if(import.meta.env.VITE_HOSTED==='1') {
  document.querySelector('.build-status')!.textContent='Four missions in Python and Java. Sign in for Java, saved drafts and checked family progress.';
  document.querySelector('footer span:last-child')!.textContent='Python + Java · Private family progress';
}
// Read context before the first save can overwrite it.
selected=experimentFor().target;state=initialState(selected);lessonUI();languageUI();saveDraft();showState();

const saved=readLocal(draftPrefix+'.lesson') as LessonId;
const opening=openingLesson(lessonIds.includes(saved)?saved:'L01',language);
selectLesson(opening.id,opening.target??undefined,opening.lang);
if(import.meta.env.VITE_HOSTED!=='1'){entryPending=false;openHomePair();openHomeSearchlight();syncLocation();}
if(openingAccount){
  if(import.meta.env.VITE_HOSTED!=='1')el('family-open').click();
  const started=(event:Event)=>{if((event.target as Element)?.closest('main,[data-lesson]'))openingAccount=false;};
  document.addEventListener('click',started,true);
  document.addEventListener('input',started,true);
}
window.addEventListener('pagehide',()=>runner?.stop());

if(entry.get('curriculum')==='1')el('curriculum-open').click();
