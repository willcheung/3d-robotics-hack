import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialWalk,walkMotion,delivered,lateralBalance,type WalkState,type WalkOp} from '../src/walking-model.ts';
function simulate(right:boolean, controller:(send:(op:WalkOp,value?:number)=>number|null)=>void){
  let w=initialWalk(right);const frames:WalkState[]=[w];
  controller((op,value)=>{const motion=walkMotion(w,op,value);let result=motion.next();while(!result.done){w=result.value;frames.push(w);result=motion.next();}return result.value;});
  return {w,frames};
}
test('a 16 cm approach, quarter turn and 12 cm exit deliver both loads with one controller',()=>{
  for(const right of [false,true]){
    const {w,frames}=simulate(right,send=>{send('walkForward',4);assert.equal(send('heading'),0);const lead=send('balance')!>0?1:0;
      assert.equal(send('footContact',lead),1);send('liftFoot',lead);send('pivotLeft');assert.equal(send('heading'),90);send('plantFoot',lead);send('walkForward',3);send('park');});
    assert.equal(w.failure,'');assert.ok(delivered(w));assert.deepEqual(w.turnAt,{x:16,y:0});assert.deepEqual(w.center,{x:16,y:12});
    for(let n=1;n<frames.length;n++)frames[n].feet.forEach((f,i)=>{const old=frames[n-1].feet[i];if(f.contact&&old.contact)assert.deepEqual([f.x,f.y],[old.x,old.y]);});
  }
});
test('mirroring the crate reverses the safe first lift, and a prior shift repairs the unstable lift',()=>{
  for(const right of [false,true]){
    const heavy=right?1:0, bad=simulate(right,s=>{s('liftFoot',heavy);s('park');});
    assert.equal(lateralBalance(bad.frames[0]),right?-1:1);assert.match(bad.w.failure,/support/);assert.equal(bad.frames.length,2);assert.equal(bad.w.ticks,4);
    const fixed=simulate(right,s=>{s('shiftWeight',right?2:-2);s('liftFoot',heavy);s('pivotLeft');s('plantFoot',heavy);});
    assert.equal(fixed.w.failure,'');assert.equal(fixed.w.heading,90);
  }
});
test('beginner wrong turn misses deck, correct route needs final stop',()=>{
  for(const approach of [2,4]){
    const {w}=simulate(false,s=>{s('walkForward',approach);s('turnLeft');s('walkForward',3);});
    assert.equal(w.turnAt?.x,approach*4);assert.equal(delivered(w),false);
    if(approach===2)assert.match(w.failure,/edge/);else assert.equal(w.failure,'');
  }
});

import {legPose,linkLength} from '../src/walking-model.ts';
test('joint geometry and the parking reference agree with the visible chassis',()=>{
  for(const right of [false,true]){
    const route=(shift:number)=>simulate(right,s=>{
      s('walkForward',4);s('turnLeft');s('walkForward',3);s('shiftWeight',shift);s('park');
    });
    const {w,frames}=route(1);
    assert.equal(delivered(w),true);assert.equal(w.body.x,15);
    assert.equal(delivered(route(1.01).w),false);
    for(const frame of frames)frame.feet.forEach((_,i)=>{
      const {anchor,knee,ankle,reachable}=legPose(frame,i);
      assert.ok(reachable);
      for(const [a,b] of [[anchor,knee],[knee,ankle]])assert.ok(Math.abs(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)-linkLength)<1e-8);
    });
  }
});

test('a full 2 cm shift toward the crate reaches the deck-side support boundary',()=>{
  for(const right of [false,true]){
    const {w}=simulate(right,s=>{s('shiftWeight',right?-2:2);});
    assert.match(w.failure,/support/);assert.ok(w.feet.every(f=>f.contact));
  }
});
