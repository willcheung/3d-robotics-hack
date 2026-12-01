import './labs.css';
import {labHeader,attachLabAccount} from './lab-account.ts';
import {attachEditor} from './editor.ts';
import {Runner} from './runner.ts';
import {boardView,parts} from './board-view.ts';
import {bindSwitches} from './switch-input.ts';
import {starter,program} from './circuit-program.ts';
import {experiments,langOf,prefixFor,readLocal,remember,saveLocal} from './lab-navigation.ts';
import {CircuitReplay,MAX_SAMPLES,demoRound,describe,explainReplay,levelName,pinLevel,playerName,starterPreview,type ExperimentId,type Sample,type Observation,type Wire} from './circuit-model.ts';

const titles={light:'One button, one light',wire:'Find the pin mismatch',buzzer:'Game-show buzzer'};
const q=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const params=new URLSearchParams(location.search);
const raw=params.get('exercise') as ExperimentId;
const ex=experiments.includes(raw)?raw:'light';
const game=ex==='buzzer';
const isTape=(v:unknown):v is Sample[]=>Array.isArray(v)&&v.length<=MAX_SAMPLES&&v.every(x=>[0,1,2,3,'reset'].includes(x));
type Saved={source?:string; previous?:string; wire?:Wire; tape?:Sample[]};
q('app').innerHTML=labHeader(true)+'<div id="circuit-workspace"></div>';
let firstVisit=true;
let leaveWorkspace:(()=>void)|undefined;
function openLab(profile:string|null,passive:boolean){
  leaveWorkspace?.();
  const prefix=prefixFor(profile);
  const lang=langOf((firstVisit?params.get('lang'):null)??readLocal(prefix+'.circuit.language'));
  const key=prefix+'.circuit.'+ex+'.'+lang;
  let saved:Saved={};
  try {saved=JSON.parse(readLocal(key)||'{}')||{};}catch{}
  let wire:Wire=ex==='wire'&&saved.wire===3?3:2;
  let tape:Sample[]=isTape(saved.tape)?[...saved.tape]:game?[...demoRound]:[];
  const arrival=firstVisit?params.get('tape'):null;
  firstVisit=false;
  if(game && arrival && /^[0123]{1,48}$/.test(arrival)) tape=Array.from(arrival,Number) as Sample[];
  let previous=typeof saved.previous==='string'?saved.previous:undefined;
  let runner:Runner|undefined, running=false, auto=false, revision=0, runNumber=0;
  let actual:Observation[]|undefined, timer:ReturnType<typeof setTimeout>|undefined;
  let inspected:number|null=null;
  let errorLine:number|null=null;
  const example=starter(ex,lang);
  const url=(experiment:ExperimentId,language:string=lang)=>'/?lab=circuit&exercise='+experiment+'&lang='+language;
  history.replaceState(null,'',url(ex));document.title=titles[ex]+' · Circuit Lab';
  const intro=ex==='light'?'Hold Blue to light the lamp. Before you let go, predict what D8 will do.'
    :ex==='wire'?'Press Blue, then move its signal wire to D3. Which pin changes now? Repair the rule so the lamp follows the button again.'
    :'Give the point to the first player. Press Blue, release it, then press Red. Edit the rule so the winner keeps the light.';
  q('circuit-workspace').innerHTML=`<main class="lab-page circuit-page"><div class="bench-heading"><div><p class="section-name">Circuit Lab</p><h1>${titles[ex]}</h1></div>
  <nav class="experiment-tabs" aria-label="Experiments">${experiments.map((id,i)=>`<a href="${url(id)}" ${id===ex?'aria-current="page"':''}>${['A · One light','B · Move a wire','C · Buzzer'][i]}</a>`).join('')}</nav></div>
  <p class="bench-task">${intro}</p><div class="bench-grid"><section class="board-panel">
  <div class="panel-title"><h2>Workbench</h2><span>Simulated Uno R3</span></div><div id="sample-nav" class="sample-nav" hidden><strong id="sample-label" tabindex="-1"></strong><div><button id="previous-sample" aria-label="Previous event">←</button><button id="next-sample" aria-label="Next event">→</button><button id="live-board">Live board</button></div></div><div class="board-stage" id="board"></div>
  <div class="part-note" id="part-note" role="status">${ex==='wire'?'Each input has its own pull-down to GND. A pin without a pressed button reads LOW. Tap the power sockets to explore.':'Tap the board, chip, pins or power sockets to inspect them.'}</div>
  <div class="pad-row"><button class="switch blue" data-switch="1">Blue <kbd>B</kbd></button>${game?'<button class="switch red" data-switch="2">Red <kbd>R</kbd></button><button id="tie">Press together</button><button id="new-round">New round</button>':''}
  ${ex==='wire'?'<label>Blue signal <select id="wire"><option value="2">D2</option><option value="3">D3</option></select></label>':''}</div>
  <p id="live-state" class="live-state" aria-live="polite"></p><details class="wiring"><summary>Trace the wiring</summary><p>Follow each lamp from its output pin through the resistor and LED to GND. The button supply and pull-down connections are listed below.</p><ul id="wire-paths"></ul><p>GND is the 0 V reference and return path. The 10 kΩ resistors pull unused inputs LOW without shorting a pressed button to ground. Each LED has a 330 Ω resistor to limit current.</p></details></section>
  <section class="rule-panel"><div class="panel-title"><h2>Your rule</h2><select id="rule-lang" aria-label="Programming language"><option value="python">Python</option><option value="java">Java</option></select></div>
  <p class="rule-caption">RoboLab runs this ${lang==='java'?'Java':'Python'} code for each input on a simulated board.</p>
  <label class="file-label" for="rule">${game?'Choose the winner':'Set the D8 lamp'}</label><textarea id="rule" aria-describedby="rule-keys" aria-label="Editable rule" spellcheck="false" autocapitalize="off" wrap="off" maxlength="12000"></textarea>
  <div class="run-controls"><button id="run-replay" class="run-button">▶ Run replay</button><button id="stop-run" disabled>Stop</button><button id="reset-board" title="Clear the recording and keep your code">Reset</button></div>
  <output id="run-status" aria-live="polite"></output><button id="find-error" hidden>Find error in rule</button><pre id="diagnostics" hidden></pre>
  <details class="rule-help"><summary>Hint &amp; code guide</summary><p>${game?'An if line checks a condition. == means “equals”. return gives the game its next winner and ends this call. pressed names the new press in this sample. BLUE and RED are single presses. A simultaneous pair is TIE. A release is NONE. New round clears both lamps and the stored winner. winner is the point already stored, or NONE at the start. Returning a player lights their lamp.':'read(2) asks D2 for its current level. In Python, await waits for that reading. In Java, int holds a whole number. Returning 1 lights D8 and returning 0 turns it off.'}</p>
  <p id="rule-keys">Tab indents. Esc, then Tab leaves the editor. Ctrl or Command + Enter runs the replay.</p><p>${game?'When a winner already exists, which value could you return before looking at the new press?':ex==='wire'?'Compare the pin listed under Code read with the pin that goes HIGH. Which number in your rule chooses the socket?':'Follow Blue across the replay. Which output level follows a LOW input?'}</p>
  ${game?'<details><summary>Show a first edit</summary><p>Put this check above the two player checks. If someone already won, return that player immediately.</p><pre>'+(lang==='python'?'if winner != NONE:\n    return winner':'if (winner != NONE) {\n    return winner;\n}')+'</pre></details>':''}<button id="restore-rule">Restore starter</button><button id="undo-restore" hidden>Return to my draft</button></details>
  <small id="draft-note"></small></section></div>
  <section class="replay-panel"><div class="replay-title"><div><h2>Input replay</h2><p id="trace-kind"></p></div>${game?'<button id="reverse">Reverse players ⇄</button>':''}</div>
  <div class="table-scroll"><table><caption>Select an event to see the board at that moment.</caption><thead><tr><th>Input event</th><th>${game?'D2 / D4':'D2 / D3'}</th><th>${game?'Winner memory':'Code read'}</th><th>${game?'Lamp lit':'D8 lamp'}</th></tr></thead><tbody id="events"></tbody></table></div>
  <p class="reflection">${game?'Explain why releasing a button should keep the winner. A same-sample tie has no first player. Leave the point open until the next single press.':ex==='wire'?'Explain why moving one wire changed the game while the program stayed the same.':'Predict what will happen if the switch opens while the program still reads D2. Try it.'}</p></section>
  <nav class="next-experiment">${game?`<a href="${url('light')}">Start with one button →</a>`:`<a href="${url(ex==='light'?'wire':'buzzer')}">Next experiment · ${ex==='light'?'Move a wire':'Game-show buzzer'} →</a>`}</nav></main>`;
  const code=q<HTMLTextAreaElement>('rule');
  code.value=typeof saved.source==='string'?saved.source:example;
  q<HTMLSelectElement>('rule-lang').value=lang;
  function save() {
    const ok=saveLocal(key,JSON.stringify({source:code.value,previous,tape,wire}));
    q('draft-note').textContent=ok?'Draft and recording saved on this device.':'Draft and recording are in this tab only.';
    q('undo-restore').hidden=previous===undefined;
  }
  function drawBoard(){
    const el=q('board');el.innerHTML=boardView(game,wire);
    const paths=['5V → Blue switch → D'+wire,'D2 and D3 → separate 10 kΩ resistors → GND','D8 → 330 Ω resistor → Blue LED → GND'];
    if(game)paths.push('5V → Red switch → D4','D4 → 10 kΩ resistor → GND','D9 → 330 Ω resistor → Red LED → GND');
    q('wire-paths').innerHTML=paths.map(path=>'<li>'+path+'</li>').join('');
    for(const part of el.querySelectorAll<SVGElement>('[data-part]')){
      const explain=()=>{const [name,note]=parts[part.dataset.part as keyof typeof parts];q('part-note').textContent=name+' · '+note;};
      part.onclick=explain;part.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();explain();}};
    }
  }
  const lastLevel=()=>{const last=tape.at(-1);return typeof last==='number'?last:0;};
  function render() {
    const rows=actual??(code.value===example?starterPreview(ex,wire,tape):[]);
    const index=inspected??(tape.length-1);
    const sample=tape[index];
    const level=typeof sample==='number'?sample:0;
    const last=rows[index], known=rows.length===tape.length;
    q('sample-nav').hidden=inspected===null;
    if(inspected!==null){
      const prior=tape[index-1];
      q('sample-label').textContent='Event '+(index+1)+' of '+tape.length+' · '+describe(typeof prior==='number'?prior:0,sample);
      q<HTMLButtonElement>('previous-sample').disabled=index===0;
      q<HTMLButtonElement>('next-sample').disabled=index===tape.length-1;
    }
    q('board').dataset.lit=known&&last?(last.blueLamp?'Blue':last.redLamp?'Red':'None'):'None';
    document.querySelectorAll<HTMLElement|SVGElement>('[data-switch]').forEach(b=>{
      const shown=b.closest('#board')?level:lastLevel();
      b.setAttribute('aria-pressed',String(!!(shown & Number(b.dataset.switch))));
    });
    const input=(pin:number)=>'D'+pin+' '+levelName(pinLevel(level,wire,pin));
    q('live-state').textContent=[input(2),input(game?4:3),known?(game?'Winner '+playerName(last?.winner??0):'D8 '+(last?.blueLamp?'ON':'OFF')):'Output pending replay'].join('   ·   ');
    if(inspected!==null && last){
      const reading=game?(last.blueLamp?'D8 ON':last.redLamp?'D9 ON':'Both lamps OFF'):'Rule read '+(last.reads.join(', ')||'no input');
      q('live-state').textContent+='   ·   '+reading;
    }
    q('trace-kind').textContent=actual?'Executed '+(lang==='java'?'Java':'Python')+' rule · recorded inputs':code.value===example?'Live starter preview · Run replay to execute the code.':'Recorded inputs · Run replay to see your edited rule.';
    let before=0;
    q('events').innerHTML=tape.map((event,i)=>{
      const label=describe(before,event),v=event==='reset'?0:event,row=rows[i];before=v;
      const pins=[2,game?4:3].map(pin=>levelName(pinLevel(v,wire,pin))).join(' / ');
      return `<tr ${inspected===i?'class="selected-sample"':''}><td><button class="sample-event" data-sample="${i}" aria-pressed="${inspected===i}">${label}</button></td><td>${pins}</td><td>${row?(game?playerName(row.winner):row.reads.join(', ')||'No read'):'—'}</td><td>${row?(game?(row.blueLamp?'Blue · D8':row.redLamp?'Red · D9':'Both off'):row.blueLamp?'ON':'OFF'):'—'}</td></tr>`;
    }).join('')||'<tr><td colspan="4">Press Blue to record the first input.</td></tr>';
    q<HTMLButtonElement>('run-replay').disabled=running||!tape.length;
    q<HTMLButtonElement>('stop-run').disabled=!running;
  }
  function inspect(index:number){
    if(index<0||index>=tape.length)return;
    inspected=index;render();
    q('sample-label').focus({preventScroll:true});
    q('sample-nav').scrollIntoView({block:'nearest'});
  }
  q('events').onclick=e=>{
    const button=(e.target as Element).closest<HTMLButtonElement>('button[data-sample]');
    if(button)inspect(Number(button.dataset.sample));
  };
  q('previous-sample').onclick=()=>inspect((inspected??0)-1);
  q('next-sample').onclick=()=>inspect((inspected??0)+1);
  q('live-board').onclick=()=>{inspected=null;render();q('app').querySelector<HTMLButtonElement>('.pad-row .blue')!.focus({preventScroll:true});};
  function changed(){
    if(passive){remember(prefix,{lab:'circuit',exercise:ex,lang});passive=false;}
    inspected=null;
    revision++;actual=undefined;errorLine=null;q('find-error').hidden=true;save();render();
    clearTimeout(timer);if(auto&&!running&&tape.length)timer=setTimeout(run,220);
  }
  function record(sample:Sample) {
    if(tape.length>=MAX_SAMPLES){q('run-status').textContent='Recording full. Reset to start an empty recording.';return;}
    tape.push(sample);changed();
  }
  drawBoard();
  const switches=bindSwitches(q('circuit-workspace'),record,lastLevel());
  function stop() {auto=false;clearTimeout(timer);runner?.stop();}
  function run() {
    switches.flush();clearTimeout(timer);if(running||!tape.length)return;
    const board=new CircuitReplay(ex,wire,tape),start=revision,number=++runNumber;
    running=true;inspected=null;actual=undefined;render();q('diagnostics').textContent='';q('diagnostics').hidden=true;
    const source=code.value,wrapped=program(lang,source,tape.length);
    q('find-error').hidden=true;
    try{runner=new Runner(wrapped.source,{
      snapshot(){},output(text){q('diagnostics').hidden=false;q('diagnostics').textContent+=text;},
      status(status,detail){
        if(number!==runNumber)return;
        if(status==='loading'||status==='running'){q('run-status').textContent=status==='loading'?'Starting '+lang+'…':'Running your rule…';return;}
        running=false;
        if(status==='finished'&&revision===start){actual=board.rows;auto=code.value!==example;q('run-status').textContent='Replay finished · '+actual.length+' inputs. '+explainReplay(actual,ex,wire);}
        else if(status==='finished'){q('run-status').textContent='Recording or draft changed during replay.';if(auto)timer=setTimeout(run,100);}
        else{auto=false;q('run-status').textContent=status==='stopped'?'Stopped. Your rule and recording are saved.':'Code error. Edit your rule and run the same replay.';if(detail){q('diagnostics').hidden=false;q('diagnostics').textContent+='\n'+detail;}}
        if(status==='error' && code.value===source){
          errorLine=wrapped.ruleLine(q('diagnostics').textContent??'');
          if(errorLine!==null){
            q('find-error').textContent='Find rule line '+errorLine;
            q('find-error').hidden=false;
          }
        }
        render();
      }
    },lang,'beacon',board);}catch(error){running=false;q('run-status').textContent=String(error);render();}
  }
  q('find-error').onclick=()=>{
    if(errorLine===null)return;
    const lines=code.value.split('\n');
    const start=lines.slice(0,errorLine-1).reduce((length,line)=>length+line.length+1,0);
    code.focus();code.setSelectionRange(start,start+lines[errorLine-1].length);
  };
  q('run-replay').onclick=run;q('stop-run').onclick=stop;
  const edited=()=>{auto=false;q('run-status').textContent='Edited rule ready for replay.';changed();};
  code.oninput=edited;attachEditor(code,edited,run);
  q('reset-board').onclick=()=>{stop();switches.release();tape=[];q('diagnostics').hidden=true;q('run-status').textContent='Board reset. Your code stays.';changed();};
  q('restore-rule').onclick=()=>{stop();if(code.value!==example){previous=code.value;code.value=example;}changed();};
  q('undo-restore').onclick=()=>{stop();if(previous!==undefined){code.value=previous;previous=undefined;changed();}};
  q<HTMLSelectElement>('rule-lang').onchange=e=>{
    stop();const next=langOf((e.target as HTMLSelectElement).value);
    const nextKey=prefix+'.circuit.'+ex+'.'+next;
    if(readLocal(nextKey)===null)saveLocal(nextKey,JSON.stringify({wire,tape}));
    location.href=url(ex,next);
  };
  if(ex==='wire'){q<HTMLSelectElement>('wire').value=String(wire);q('wire').onchange=e=>{wire=Number((e.target as HTMLSelectElement).value) as Wire;drawBoard();changed();};}
  if(game){
    q('tie').onclick=()=>{switches.release();record(3);record(0);};
    q('new-round').onclick=()=>{switches.release();if(tape.length>=MAX_SAMPLES)tape=[];record('reset');};
    q('reverse').onclick=()=>{switches.release();tape=tape.map(v=>v===1?2:v===2?1:v);changed();};
  }
  leaveWorkspace=()=>{runNumber++;stop();switches.dispose();};
  saveLocal(prefix+'.circuit.language',lang);
  if(!passive)remember(prefix,{lab:'circuit',exercise:ex,lang});
  save();render();
  if(arrival && code.value!==example)q('run-status').textContent='Your saved rule is ready. Run it on the homepage presses.';
}
window.addEventListener('pagehide',()=>leaveWorkspace?.());
attachLabAccount(openLab,()=>{
  q('circuit-workspace').innerHTML='<p class="lab-page" role="status">Your saved work could not be opened. <button id="retry-workspace">Reconnect</button></p>';
  q('retry-workspace').onclick=()=>location.reload();
});
