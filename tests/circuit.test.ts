import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CircuitReplay,boardCommand,starterPreview} from '../src/circuit-model.ts';
import {parseMessage} from '../src/protocol.ts';

test('two independent pull-downs leave the old pin low after the signal jumper moves',()=>{
  const replay=new CircuitReplay('wire',3,[1,0]);
  for(const [d2,d3] of [[0,1],[0,0]]){
    assert.equal(replay.command({op:'readPin',value:2}),d2);
    assert.equal(replay.command({op:'readPin',value:3}),d3);
    replay.command({op:'driveOutput',value:d3});
  }
  assert.deepEqual(replay.rows.map(r=>r.blueLamp),[true,false]);
  assert.equal(replay.complete,true);
});
test('replay snapshots its samples and separates held level from new presses',()=>{
  const samples=[1,1,3,2,0,'reset',3,0] as const;
  const mutable=[...samples], replay=new CircuitReplay('buzzer',2,mutable);mutable[0]=2;
  const expectedEdges=[1,0,2,0,0,0,3,0],expectedMemory=[0,1,1,1,1,0,0,0];
  expectedEdges.forEach((edge,i)=>{
    assert.equal(replay.command({op:'pressEdge'}),edge);
    const remembered=replay.command({op:'winnerMemory'});
    assert.equal(remembered,expectedMemory[i]);
    replay.command({op:'driveOutput',value:remembered||([1,2].includes(edge)?edge:0)});
  });
  assert.deepEqual(replay.rows.map(r=>r.winner),[1,1,1,1,1,0,0,0]);
  assert.throws(()=>replay.command({op:'pressEdge'}),/ended/);
  assert.deepEqual(starterPreview('buzzer',2,samples).map(r=>r.winner),[1,1,2,2,2,0,0,0]);
});
test('practice accepts only board operations with valid pins and outputs',()=>{
  for(const packet of [{op:'readPin',value:8},{op:'readPin',value:2.5},{op:'driveOutput',value:3},{op:'winnerMemory',value:1},{op:'setScore',value:1}])assert.throws(()=>boardCommand(packet));
  const message={type:'command',id:1,command:{op:'readPin',value:2}};
  assert.throws(()=>parseMessage(message));assert.deepEqual(parseMessage(message,true),message);
  assert.throws(()=>new CircuitReplay('light',2,[1]).command({op:'driveOutput',value:2}),/D8/);
});

