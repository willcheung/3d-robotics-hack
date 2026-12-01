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
