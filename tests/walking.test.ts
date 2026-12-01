import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chassis,hip,initialWalk,walkMotion,delivered,lateralBalance,legs,legPose,limbRadius,linkLength,support,type WalkState,type WalkOp} from '../src/walking-model.ts';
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

function assertLegClearance(frame:WalkState){
  const heading=frame.heading*Math.PI/180;
  for(const [i,leg] of legs.entries()){
    const {anchor,knee,ankle}=legPose(frame,i);
    type Joint=typeof anchor;
    function outboard(p:Joint){
      return Math.sign(leg.side)*(-(p.x-frame.body.x)*Math.sin(heading)+(p.y-frame.body.y)*Math.cos(heading));
    }
    // A whole segment clears the shell if both ends, including thickness, lie
    // below the belly or beyond the same side wall. This also covers the endpoints.
    function clear(a:Joint,b:Joint,radius:number){
      return Math.max(a.z,b.z)+radius<chassis.bottom||
        Math.min(outboard(a),outboard(b))-radius>chassis.width/2;
    }
    const at=leg.tag+' at tick '+frame.ticks;
    assert.ok(clear(anchor,knee,limbRadius.upper),'upper link '+at);
    assert.ok(clear(knee,ankle,limbRadius.lower),'lower link '+at);
    assert.ok(clear(knee,knee,limbRadius.knee),'knee '+at);
    assert.ok(knee.z-limbRadius.knee>0,'knee above deck '+at);
  }
}

test('the two-step missed landing has three real contacts and a clear rear-right leg',()=>{
  for(const right of [false,true]){
    const {w,frames}=simulate(right,send=>{
      send('walkForward',2);send('turnLeft');send('walkForward',3);send('park');
      assert.deepEqual(legs.map((_,i)=>send('footContact',i)),[0,1,1,1]);
    });
    assert.equal(w.heading,90);assert.equal(w.ticks,576);assert.equal(w.action,'FL plant');
    assert.match(w.failure,/Front left missed the deck/);
    assert.deepEqual(w.feet.map(({x,y,z,contact})=>[x,y,z,contact]),[
      [5,8,0,false],[11,4,0,true],[5,-4,0,true],[11,-4,0,true],
    ]);
    assert.deepEqual(support(w).map(({x,y})=>[x,y]),[[5,-4],[11,-4],[11,4]]);
    // At 90 degrees the right wall faces east, including when RR tucks under it.
    const rr=legPose(w,3);
    assert.ok(rr.knee.x>rr.anchor.x&&rr.anchor.x>w.body.x+chassis.width/2);
    frames.forEach(assertLegClearance);
  }
});

test('a descending foot gets contact on the inner deck edge and misses just outside it',()=>{
  const {w}=simulate(false,send=>{send('walkForward',2);send('turnLeft');send('walkForward',3);});
  for(const [x,shouldLand] of [[10,true],[9.999,false]] as const){
    const start=structuredClone(w);
    start.failure='';
    Object.assign(start.feet[0],{x,y:8,z:1.4,contact:false});
    const frames=[...walkMotion(start,'plantFoot',0)];
    assert.deepEqual(frames.map(f=>f.feet[0].contact),[false,shouldLand]);
    assert.equal(frames[1].failure==='',shouldLand);
  }
});

test('all four legs clear the chassis from directly beneath the hip to full extension',()=>{
  const frame=initialWalk(false);
  for(const z of [0,.7,1.4]){
    const drop=hip(frame,0).z-(z+.14);
    const maxHorizontal=Math.sqrt((2*linkLength)**2-drop**2);
    for(const reach of [0,.01,4,maxHorizontal-1e-8]){
      for(let degrees=0;degrees<360;degrees+=15){
        const angle=degrees*Math.PI/180;
        for(const i of legs.keys()){
          const a=hip(frame,i);
          Object.assign(frame.feet[i],{x:a.x+reach*Math.cos(angle),y:a.y+reach*Math.sin(angle),z});
          assert.ok(legPose(frame,i).reachable);
        }
        assertLegClearance(frame);
      }
    }
  }
});

test('joint geometry and the parking reference agree with the visible chassis',()=>{
  for(const right of [false,true]){
    const route=(shift:number)=>simulate(right,s=>{
      s('walkForward',4);s('turnLeft');s('walkForward',3);s('shiftWeight',shift);s('park');
    });
    const {w,frames}=route(1);
    assert.equal(delivered(w),true);assert.equal(w.body.x,15);
    assert.equal(delivered(route(1.01).w),false);
    frames.forEach(assertLegClearance);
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
