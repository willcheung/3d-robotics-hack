import {deck,legs,support,weight,jointAngles,type WalkState} from './walking-model.ts';
import {walkingCases,levelNames,walkingTargets,type WalkingLevel} from './walking-levels.ts';
import {walkGuide} from './walking-lesson.ts';

const el=(id:string)=>document.getElementById(id)!;
export const walkingMissions=Object.fromEntries(Object.entries(walkingCases).map(([id,c])=>[id,{
  location:(c.right?'Right':'Left')+'-loaded crate',job:'Bring the supply crate across the bridge to the stranded crew. Park in the green delivery square.',
  waiting:'Crew waiting for supplies',found:'Crate delivered · crew resupplied',
}]));
export function walkingUI(level:WalkingLevel,selected:string){
  const g=walkGuide[level];
  document.querySelector('.intro')!.innerHTML='<div><div class="eyebrow">OPTIONAL LAB / '+levelNames[level].toUpperCase()+'</div><h1>Walking Lab<span>.</span></h1></div>';
  el('target-label').textContent='CRATE POSITION';
  const select=el('target') as HTMLSelectElement;
  select.innerHTML=walkingTargets[level].map(t=>'<option value="'+t+'">'+walkingMissions[t].location+'</option>').join('');select.value=selected;
  document.querySelector('.mission-copy h2')!.textContent=g.objective;
  el('mission-job').textContent=walkingMissions[selected].job;
  document.querySelector('.mission-instruction')!.textContent=level==='walk-route'?'Watch the yellow stripe at the corner and the green square by the crew.':'Walk to the stripe, turn left, then park in the green square.';
  document.querySelector('.world-panel .panel-heading>span')!.innerHTML='<span class="live-dot"></span> BRIDGE SUPPLY RUN';
  document.querySelector('.scene-tag')!.innerHTML='<strong>RELAY</strong><small>Quadruped rescue carrier</small>';
  document.querySelector('.motion-key')!.textContent=level==='walk-route'?'The yellow stripe marks the turn. The crew waits by the green square.':'The crate rides on Relay’s tray. Watch each labeled foot leave the deck and land again.';
  document.querySelector('.telemetry>div:first-child>span')!.textContent='HEADING';
  document.querySelector('.telemetry>div:nth-child(2)>span')!.textContent='PLANTED FEET';
  el('pointer-target').textContent='0° east · 90° north';el('scanner-target').textContent='4 to park';
  el('value-guide').innerHTML='<h3>Walking controls</h3><p>Forward takes 1–8 whole steps of 4 cm. Shift sets the body’s lateral position from −2 to +2 cm inclusive. Positive is left, negative is right, and zero centers the body. Decimals are allowed for shifts. An invalid argument ends the run and keeps your draft.</p><p>Each leg has a swing joint and a knee. FL is front left (orange), FR front right (blue), RL rear left (purple), RR rear right (gold). Foot arguments use these named constants, numbered 0 through 3. A lifted foot is 1.4 cm above the deck.</p><p>Lift and plant move one foot. Pivot turns 90° left using the raised lead foot and finishes with that foot up. The automatic turn handles shifting, lifting and planting. Stop parks the robot at its current position.</p><p>Read heading in degrees (0 to below 360), foot contact as 1 on the deck or 0 with no deck contact, and balance as the signed weight offset in cm from the stance center. Sensors sample the last completed motion without advancing time.</p>';
  document.querySelector('.real-world')!.innerHTML='<div><h2 id="real-world-title">Carrying a load on four legs</h2><p>Relay crosses a narrow deck while its other feet support the tray. Where would you shift a heavy instrument before lifting the next foot?</p></div><div class="real-world-example"><span class="eyebrow">REAL LIFE MACHINES / ROBOTS</span><h3>Sesame quadruped</h3><p>Sesame’s compact body and two joints on each leg inspired Relay’s layout. The bridge model assumes a level surface, slow motion and feet that grip wherever they land.</p><a href="https://github.com/dorianborian/sesame-robot" target="_blank" rel="noopener noreferrer">See the Sesame design ↗</a></div>';
  document.querySelector('.practice-nav')!.setAttribute('aria-label','Walking Lab practice');
}
export function beginnerFeedback(w:WalkState){
  const corner=16,step=4;
  if(w.failure){
    const missedEdge=w.feet.some(f=>f.z===0&&!f.contact);
    if(missedEdge&&w.turnAt&&w.turnAt.x<corner)return {title:'Relay turned too soon.',text:'Try walking four steps to the yellow stripe before turning left.'};
    return {title:'Relay stopped on the bridge.',text:w.failure};
  }
  if(!w.turnAt){
    const steps=w.center.x/step;
    if(steps===4)return {title:'You reached the yellow stripe!',text:'Try a left turn next. The turning example starts here after walking the same four steps.'};
    if(steps===0)return {title:'Relay is at the dock.',text:'Run a walk command to take the first step.'};
    return {title:`Relay walked ${steps} ${steps===1?'step':'steps'}.`,text:'Try 4 in the walk command to reach the yellow stripe. Each run starts at the dock.'};
  }
  if(w.heading===90&&w.center.x===corner&&w.center.y<12)return {
    title:'Relay made the turn!',text:'The green square is three steps past the stripe. Change the walk count after the turn to 3 and run again.',
  };
  return {title:'The crew is still waiting.',text:'Park on the green square with the stop command.'};
}
export function walkLanguage(java:boolean){
  el('file-name').innerHTML=java?'<i>Jv</i> Main.java':'<i>Py</i> bridge.py';
  el('editor-help').textContent=document.documentElement.dataset.currentMission==='walk-route'?'The number in a walk command tells Relay how many steps to take.':java?'Robot calls finish one walking action before the next statement.':'await finishes one walking action before the next line.';
  el('await-guide').textContent='Each walking action advances simulated time. Reading heading, balance or contact returns the last sample immediately.';
  const pairs=java?['Robot.walkForward(steps)','Robot.turnLeft()','Robot.shiftWeight(cm)','Robot.liftFoot(Robot.FL)','Robot.pivotLeft()','Robot.plantFoot(Robot.FL)','Robot.stop()','Robot.heading()','Robot.balance()','Robot.footContact(Robot.FL)']:['walk_forward(steps)','turn_left()','shift_weight(cm)','lift_foot(FL)','pivot_left()','plant_foot(FL)','stop()','heading()','balance()','foot_contact(FL)'];
  document.querySelector('.api-table')!.innerHTML=pairs.map((p,i)=>'<code>'+p+'</code><span>'+['Crawl forward','Automatic quarter turn','Set lateral shift','Lift one foot','Turn with raised lead','Land one foot','Park','Read direction','Read weight offset','Read deck contact'][i]+'</span>').join('');
}
type Frame={w:WalkState;line:number|null};
export function walkingDiagnostics(panel:HTMLElement,onSelect:()=>void){
  panel.innerHTML=`<h3>Balance &amp; foot contact</h3><div class="walk-diag-grid"><svg id="walk-balance" role="img" aria-label="Top-down deck, support polygon, feet and weight" viewBox="-9 -21 34 31"></svg><div><fieldset id="walk-review" hidden><legend>Compare the failed step</legend><div class="walk-inspect"><button id="walk-stable" type="button" aria-pressed="false">Before failure</button><button id="walk-unstable" type="button" aria-pressed="false">At failure</button></div></fieldset><p id="walk-sample"></p><p>Solid area = planted support. Cross = combined weight. Open circle = no deck contact.</p><code id="walk-line"></code></div></div><details><summary>Leg inspector &amp; timeline</summary><table><thead><tr><th>Leg</th><th>Contact</th><th>Hip °<br>goal / actual</th><th>Knee °<br>goal / actual</th></tr></thead><tbody id="walk-joints"></tbody></table><svg id="walk-timeline" role="img" aria-label="Planted intervals for FL, FR, RL and RR against simulated time" viewBox="0 0 300 56"></svg><small>Bars show contact from start to the displayed sample. Gaps show time without deck contact.</small><label class="walk-event-label">Foot events <select id="walk-event-leg">${legs.map((leg,i)=>`<option value="${i}">${leg.tag} · ${leg.name}</option>`).join('')}</select></label><p id="walk-events"></p></details>`;
  let frames:Frame[]=[],source='',shown=0;
  const review=el('walk-review'),before=el('walk-stable'),at=el('walk-unstable');
  const time=(w:WalkState)=>(w.ticks*.02).toFixed(2)+' s';
  function paint({w,line}:Frame,index:number){
    const p=weight(w),poly=support(w);
    const num=(n:number)=>Number(n.toFixed(1));
    el('walk-balance').innerHTML=deck.map(d=>`<rect x="${d.x0}" y="${-d.y1}" width="${d.x1-d.x0}" height="${d.y1-d.y0}" fill="#d4cfb9"/>`).join('')+`<rect x="15" y="-13" width="2" height="2" fill="#48816c"/><polygon points="${poly.map(v=>v.x+','+-v.y).join(' ')}" fill="#77bca7" stroke="#255c53" stroke-width=".2"/>`+w.feet.map((f,i)=>`<circle cx="${f.x}" cy="${-f.y}" r=".55" fill="${f.contact?legs[i].color:'white'}" stroke="#203f40" stroke-width=".2"/><text x="${f.x+.65}" y="${-f.y+.3}" font-size="1.15" font-weight="bold">${legs[i].tag}</text>`).join('')+`<path d="M${p.x-.65} ${-p.y}h1.3M${p.x} ${-p.y-.65}v1.3" stroke="#121c24" stroke-width=".35"/>`;
    const failure=frames.at(-1)?.w;
    const previous=frames.at(-2)?.w;
    review.hidden=!(failure?.failure&&previous);
    const sample=el('walk-sample');
    if(failure?.failure&&previous){
      before.textContent='Before failure · '+time(previous);
      at.textContent='At failure · '+time(failure);
      before.setAttribute('aria-pressed',String(w===previous));
      at.setAttribute('aria-pressed',String(w===failure));
      const moving=failure.feet.findIndex((f,i)=>f.z!==previous.feet[i].z);
      const foot=w.feet[moving];
      const motion=foot?.contact?legs[moving].name+' is planted.':
        foot?.z>0?legs[moving].name+' is '+num(foot.z)+' cm above deck height.':'';
      const contacts=w.feet.filter(f=>f.contact).length+' feet planted.';
      sample.setAttribute('aria-live','polite');
      sample.textContent=[motion,w.failure||(!motion?'The weight is inside the support area.':''),contacts].filter(Boolean).join(' ');
    }else{
      sample.setAttribute('aria-live','off');
      sample.textContent=time(w)+' · '+w.action+' · '+(w.failure||'stable');
    }
    el('walk-line').textContent=line?'Line '+line+' · '+(source.split('\n')[line-1]??'').trim():w.ticks?'Source line unavailable in this run':'Starting stance';
    el('walk-joints').innerHTML=w.feet.map((f,i)=>{const actual=jointAngles(w,i),goal=jointAngles(w,i,true);return `<tr><th><i style="background:${legs[i].color}"></i>${legs[i].tag} · ${legs[i].name}</th><td>${f.contact?'planted':f.z>0?'raised':'missed deck'}</td><td>${num(goal.hip)} / ${num(actual.hip)}</td><td>${num(goal.knee)} / ${num(actual.knee)}</td></tr>`;}).join('');
    const timeline=el('walk-timeline');
    if(panel.querySelector('details')!.open){
      const end=Math.max(w.ticks,4);
      timeline.innerHTML=legs.map((leg,i)=>{
        let path='',start:number|null=0;
        for(let n=1;n<=index;n++){const frame=frames[n];if(frame.w.feet[i].contact===(start!==null))continue;
          if(start!==null)path+=`M${20+start/end*278} ${5+i*11}H${20+frame.w.ticks/end*278} `;
          start=frame.w.feet[i].contact?frame.w.ticks:null;
        }
        if(start!==null)path+=`M${20+start/end*278} ${5+i*11}H298`;
        return `<text x="0" y="${8+i*11}" font-size="9">${leg.tag}</text><path d="${path}" stroke="${leg.color}" stroke-width="5"/>`;
      }).join('')+`<text x="20" y="54" font-size="7">0 s</text><text x="298" y="54" text-anchor="end" font-size="7">${(w.ticks*.02).toFixed(2)} s</text>`;
      const foot=Number((el('walk-event-leg') as HTMLSelectElement).value);
      const events=['0.00 s planted'];
      for(let n=1;n<=index;n++){
        const frame=frames[n].w;
        if(frame.feet[foot].contact!==frames[n-1].w.feet[foot].contact)
          events.push((frame.ticks*.02).toFixed(2)+' s '+(frame.feet[foot].contact?'landed':'lifted'));
      }
      el('walk-events').textContent=events.join(' · ');
    }
  }
  function display(i:number){
    const frame=frames[i];
    if(frame){shown=i;paint(frame,i);}
  }
  before.onclick=()=>{display(frames.length-2);onSelect();};
  at.onclick=()=>{display(frames.length-1);onSelect();};
  el('walk-event-leg').onchange=()=>{if(frames[shown])paint(frames[shown],shown);};
  panel.querySelector('details')!.ontoggle=()=>{if(frames[shown])paint(frames[shown],shown);};
  return {
    get reviewedPose(){return shown<frames.length-1?frames[shown]?.w:undefined;},
    save(){return {frames:frames.slice(),source};},
    restore(saved:{frames:Frame[];source:string}){
      frames=saved.frames;source=saved.source;display(frames.length-1);
    },
    clear(text=''){
      for(const id of ['walk-balance','walk-sample','walk-line','walk-joints','walk-timeline','walk-events'])el(id).replaceChildren();
      source=text;frames=[];shown=0;review.hidden=true;
    },
    add(w:WalkState,line:number|null){
      if(frames.at(-1)?.w.ticks===w.ticks)return;
      frames.push({w,line});display(frames.length-1);
    }
  };
}
