import {boardView} from './board-view.ts';
import {MAX_SAMPLES, playerName, starterPreview, type Sample} from './circuit-model.ts';
import {command, initialState, reached, targets, tick} from './model.ts';
import {bindSwitches} from './switch-input.ts';
import type {StationScene} from './scene.ts';

export const homeLabsMarkup = `
<div class="quick-labs">
  <article class="rover-workbench" id="circuit-card" aria-labelledby="buzzer-title">
    <div class="rover-view">
      <div class="rover-deck"><h3 id="buzzer-title">Build a fair buzzer</h3><span>Circuit Lab</span></div>
      <div class="quick-scene mini-board" id="mini-board">${boardView(true, 2)}</div>
      <div class="quick-readout"><span class="lamp-indicator" id="winner-lamp"></span><output id="home-winner" aria-live="polite">No winner</output></div>
    </div>
    <section class="first-code" aria-labelledby="buzzer-question">
      <div class="code-intro"><p class="quick-label">Quick play</p><h3 id="buzzer-question">Can Red steal the point?</h3>
        <p>Press Blue, let go, then press Red. Watch which lamp stays on.</p></div>
      <div class="home-program">
        <div class="demo-line buzzer-pads"><button class="switch blue" data-switch="1">Blue <kbd>B</kbd></button><button class="switch red" data-switch="2">Red <kbd>R</kbd></button></div>
        <button type="button" id="clear-round" class="quick-secondary">Start a new round</button>
      </div>
      <div class="editor-handoff"><a id="open-circuit" aria-label="Open full Circuit Lab editor" href="/?lab=circuit&amp;exercise=buzzer&amp;lang=python">Open full editor ↗</a><p>Replay your presses and edit the rule that decides who wins.</p></div>
    </section>
  </article>
  <article class="rover-workbench" id="robot-card" aria-labelledby="searchlight-title">
    <div class="rover-view">
      <div class="rover-deck"><h3 id="searchlight-title">Find the stranded crew</h3><span>Signal Station</span></div>
      <div class="quick-scene" id="station-mini">
        <svg viewBox="0 0 400 210" class="aim-map" role="img" aria-label="Top view of searchlight and crew at 60 degrees">
          <path d="M82 145 A118 118 0 0 1 318 145" fill="none" stroke="#446561" stroke-width="2" stroke-dasharray="4 6"/>
          <g id="aim-beam"><path d="M200 145 L184 26 L216 26 Z" fill="#d8ed7a" opacity=".5"/><path d="M200 145 V26" stroke="#d8ed7a" stroke-width="3"/></g>
          <circle cx="200" cy="145" r="12" fill="#adbfaf"/><circle cx="302" cy="86" r="6" fill="#f3ac71"/>
          <text x="302" y="114" text-anchor="middle" fill="#f6e4bf">Crew · 60°</text>
        </svg>
      </div>
      <div class="quick-readout"><span>Beam direction</span><output id="aim-state" aria-live="polite">0° / 60°</output></div>
    </div>
    <section class="first-code" aria-labelledby="aim-question">
      <div class="code-intro"><p class="quick-label">Quick play</p><h3 id="aim-question">How long should it turn?</h3>
        <p>The crew is 60° to the right. The light turns 30° each second. Choose when the motor stops.</p></div>
      <form class="home-program" id="aim-form">
        <label for="turn-time">Motor on for <output id="turn-duration" for="turn-time">1 second</output></label>
        <input id="turn-time" type="range" min="0.5" max="3" step="0.5" value="1">
        <div class="range-ends" aria-hidden="true"><span>0.5 s</span><span>3 s</span></div>
        <button id="aim" type="submit">Aim searchlight</button>
      </form>
      <div class="editor-handoff"><a id="open-searchlight" aria-label="Open full Searchlight editor" href="/?lab=robot&amp;exercise=L01&amp;target=beacon&amp;lang=python">Open full editor ↗</a><p>See how Python sets the motor, waits, then stops the beam.</p></div>
    </section>
  </article>
</div>`;

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
function whenNear(element: HTMLElement, load: () => Promise<void>) {
  // Each scene starts with a playable top view for devices without WebGL.
  const start = () => { void load().catch(() => {}); };
  if (!('IntersectionObserver' in window)) { start(); return; }
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); start(); }
  }, {rootMargin: '200px'});
  observer.observe(element);
}

function attachBuzzer() {
  const mini = el('mini-board'), link = el<HTMLAnchorElement>('open-circuit'), status = el('home-winner');
  mini.querySelectorAll('[data-part]').forEach(part => {
    part.removeAttribute('tabindex'); part.removeAttribute('role'); part.removeAttribute('data-part');
  });
  let tape: Sample[] = [], winner = 0, levels = 0, roundStarted = false;
  let paint: ReturnType<typeof import('./circuit-home-scene.ts').circuitScene> | undefined;
  whenNear(mini, async () => {
    const {circuitScene} = await import('./circuit-home-scene.ts');
    paint = circuitScene(mini); paint(levels, winner);
  });
  function draw() {
    mini.dataset.lit = el('winner-lamp').dataset.lit = playerName(winner);
    mini.querySelectorAll<SVGElement>('.board-button').forEach(pad =>
      pad.setAttribute('aria-pressed', String(Boolean(levels & Number(pad.dataset.switch)))));
    paint?.(levels, winner);
    link.href = '/?lab=circuit&exercise=buzzer&lang=python' + (roundStarted ? '&tape=' + tape.join('') : '');
  }
  const switches = bindSwitches(el('circuit-card'), sample => {
    if (tape.length >= MAX_SAMPLES) { status.textContent = 'Recording full. Open the editor or start a new round.'; return; }
    roundStarted = true; tape.push(sample);
    const row = starterPreview('buzzer', 2, tape).at(-1)!;
    if (row.winner !== winner) status.textContent = playerName(row.winner) + (winner ? ' stole the point!' : ' leads');
    if (row.levels === 3 && !row.winner) status.textContent = 'Tie · no winner';
    winner = row.winner; levels = row.levels; draw();
  });
  function reset(started = false) {
    switches.release(); roundStarted = started; tape = []; winner = levels = 0;
    status.textContent = 'No winner'; draw();
  }
  el('clear-round').onclick = () => reset(true);
  link.addEventListener('click', () => switches.flush());
  draw();
  return reset;
}

function attachSearchlight() {
  const root = el('station-mini'), time = el<HTMLInputElement>('turn-time');
  const status = el('aim-state'), editor = el<HTMLAnchorElement>('open-searchlight');
  const beam = document.getElementById('aim-beam')!;
  let state = initialState(), scene: StationScene | undefined, frame = 0;
  function draw() {
    scene?.update(state, targets.beacon, reached(state, targets.beacon));
    beam.setAttribute('transform', 'rotate(' + Math.round(state.angle * 10) / 10 + ' 200 145)');
  }
  whenNear(root, async () => {
    const {StationScene} = await import('./scene.ts');
    scene = new StationScene(root);
    root.classList.add('has-model'); draw();
  });
  function settings() {
    const seconds = time.valueAsNumber, duration = seconds + (seconds === 1 ? ' second' : ' seconds');
    el('turn-duration').textContent = duration; time.setAttribute('aria-valuetext', duration);
    editor.href = '/?lab=robot&exercise=L01&target=beacon&lang=python&turnTicks=' + Math.round(seconds * 50);
  }
  function reset() {
    cancelAnimationFrame(frame); state = initialState(); time.value = '1';
    settings(); draw(); status.textContent = '0° / 60°';
  }
  time.oninput = () => {
    cancelAnimationFrame(frame); state = initialState();
    settings(); draw(); status.textContent = '0° / 60°';
  };
  el<HTMLFormElement>('aim-form').onsubmit = event => {
    event.preventDefault(); cancelAnimationFrame(frame);
    const steps = Math.round(time.valueAsNumber * 50), start = performance.now();
    state = command(initialState(), {op: 'servo', value: 120}).state;
    state = command(state, {op: 'motor', value: .5}).state;
    status.textContent = 'Turning…';
    const instant = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function animate(now: number) {
      const until = instant ? steps : Math.min(steps, Math.floor((now - start) / 20));
      while (state.ticks < until) state = tick(state);
      if (state.ticks === steps) {
        state = command(state, {op: 'motor', value: 0}).state;
        const angle = Math.round(state.angle);
        status.textContent = reached(state, targets.beacon) ? angle + '° · Crew lit!' : angle + '° / 60° · ' + (angle < 60 ? 'Stopped short' : 'Passed the crew');
      } else frame = requestAnimationFrame(animate);
      draw();
    }
    animate(start);
  };
  window.addEventListener('pagehide', () => cancelAnimationFrame(frame));
  reset();
  return reset;
}

export function attachHomeLabs() {
  const resetBuzzer = attachBuzzer(), resetLight = attachSearchlight();
  return () => { resetBuzzer(); resetLight(); };
}
