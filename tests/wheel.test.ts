import assert from 'node:assert/strict';
import {test} from 'node:test';
import {command,initialState,reached,targets,tick,validateCommand,MAX_TICKS,type Command} from '../src/model.ts';
import {initialWheel,wheelMotion} from '../src/wheel-model.ts';
import {missionAccess} from '../src/progression.ts';

const drive=(value:number):Command=>({op:'drive',value}), left:Command={op:'turnLeft'};
const run=(id:string,...commands:Command[])=>commands.reduce((s,c)=>command(s,c).state,initialState(id));
test('distance lands on tile centers, and the crew only receives the final safe delivery',()=>{
  const id='wheel-straight';
  for(const n of [1,2,3,4,8]){
    const s=run(id,drive(n));
    assert.equal(s.wheel!.x,Math.min(n,3));assert.equal(s.wheel!.y,0);
    assert.equal(s.wheel!.edge,n>3);assert.equal(reached(s,targets[id]),n===3);
  }
  assert.equal(reached(run(id),targets[id]),false);
  assert.equal(reached(run(id,drive(1),drive(2)),targets[id]),true);
  assert.equal(reached(run(id,drive(3)),targets['wheel-corner']),false);
  assert.equal(missionAccess(id,[]).required,undefined);
});
test('a left turn changes heading in place and edges stop later commands',()=>{
  const id='wheel-corner',bent=run(id,drive(2),left);
  assert.deepEqual([bent.wheel!.x,bent.wheel!.y,bent.wheel!.heading],[2,0,90]);
  assert.ok(reached(command(bent,drive(2)).state,targets[id]));
  for(const seq of [[drive(2),drive(2)],[drive(1),left,drive(2)],[left,drive(1)],[drive(2),left,drive(3)]]){
    const s=run(id,...seq);
    assert.ok(s.wheel!.edge);assert.equal(reached(s,targets[id]),false);
    assert.deepEqual(command(s,left).state,s);
  }
  assert.ok(reached(run(id,left,left,left,left,drive(2),left,drive(2)),targets[id]));
});
test('animation samples use the checked model, with finite budgets and world-specific commands',()=>{
  for(const op of ['drive','turnLeft'] as const){
    const w=initialWheel('wheel-straight'),frames=[...wheelMotion(w,op,op==='drive'?2:undefined,MAX_TICKS)];
    assert.ok(frames.length>2);
    assert.ok(frames.every((f,i)=>f.ticks===2*(i+1)));
    assert.deepEqual(frames.at(-1),run(w.level,op==='drive'?drive(2):left).wheel);
  }
  assert.throws(()=>[...wheelMotion({...initialWheel('wheel-corner'),ticks:1499},'turnLeft',undefined,MAX_TICKS)],/30 simulated seconds/);
  for(const value of [0,1.5,9,true,'3',NaN,Infinity,null])assert.throws(()=>validateCommand({op:'drive',value}),/whole tiles/);
  assert.throws(()=>run('beacon',drive(2)),/Wheel Lab/);
  assert.throws(()=>run('wheel-straight',{op:'walkForward',value:1}),/rover/);
  assert.throws(()=>tick(initialState('wheel-straight')),/rover/);
});

const steer=(left:number,right:number):Command=>({op:'steer',value:left,right});
const leftGate='wheel-gate-left',rightGate='wheel-gate-right';
test('wheel speeds produce straight, reverse, spin and mirrored circular paths in metres',()=>{
  const flat=run(leftGate,steer(60,60)).wheel!,back=run(leftGate,steer(-10,-10)).wheel!,spin=run(leftGate,steer(-40,40)).wheel!;
  assert.ok(Math.abs(flat.x-2.7)<1e-8);assert.equal(flat.y,0);assert.equal(flat.ticks,150);
  assert.ok(Math.abs(back.x+.45)<1e-8);assert.equal(spin.distance,0);assert.equal(spin.x,0);assert.ok(spin.heading>360);
  for(const [left,right] of [[40,75],[45,70],[30,60]]){
    const a=run(leftGate,steer(left,right)),b=run(rightGate,steer(right,left));
    const omega=(right-left)*.015/.546,radius=(left+right)*.0075/omega;
    assert.ok(Math.abs(a.wheel!.x-radius*Math.sin(omega*3))<1e-8);
    assert.ok(Math.abs(a.wheel!.y-radius*(1-Math.cos(omega*3)))<1e-8);
    assert.equal(a.wheel!.x,b.wheel!.x);assert.equal(a.wheel!.y,-b.wheel!.y);
    assert.ok(reached(a,targets[leftGate])&&reached(b,targets[rightGate]));
    assert.equal(reached(run(rightGate,steer(left,right)),targets[rightGate]),false);
  }
});
test('the whole body must cross between the posts and stay clear of contact',()=>{
  const start=initialWheel(leftGate),frames=[...wheelMotion(start,'steer',40,MAX_TICKS,75)];
  const straddling=frames.find(w=>w.gate!.crossing&&!w.gate!.cleared);
  assert.ok(straddling);assert.equal(reached({...initialState(leftGate),wheel:straddling},targets[leftGate]),false);
  assert.ok(frames.at(-1)?.gate!.cleared);assert.deepEqual(start.gate!.trail,[[0,0]]);
  for(const [left,right,hit] of [[0,60,'cone'],[100,100,'boundary']] as const){
    const s=run(leftGate,steer(left,right));
    assert.equal(s.wheel!.gate!.hit,hit);assert.ok(s.ticks<150);
    assert.equal(reached(s,targets[leftGate]),false);assert.deepEqual(command(s,steer(60,30)).state,s);
  }
  assert.equal(run(leftGate,steer(40,75),steer(100,100)).wheel!.gate!.hit,'boundary');
  assert.equal(reached(run(leftGate,steer(40,75),steer(100,100)),targets[leftGate]),false);
});
test('steering input is bounded and scoped to the yard',()=>{
  for(const n of [NaN,Infinity,-101,101,true,'60',null,undefined]){
    assert.throws(()=>validateCommand({op:'steer',value:20,right:n}));
    assert.throws(()=>validateCommand({op:'steer',value:n,right:20}));
  }
  assert.throws(()=>run('wheel-straight',steer(20,60)),/gate/);assert.throws(()=>run(leftGate,drive(2)),/steer/);
  assert.throws(()=>validateCommand({op:'drive',value:2,right:60}));assert.throws(()=>validateCommand({...steer(40,60),gate:true}));
  assert.throws(()=>[...wheelMotion({...initialWheel(leftGate),ticks:1499},'steer',0,MAX_TICKS,0)],/30 simulated seconds/);
});
