export const legs = [
  {name:'Front left', tag:'FL', color:'#ed864b', fore:4, side:3},
  {name:'Front right', tag:'FR', color:'#59bceb', fore:4, side:-3},
  {name:'Rear left', tag:'RL', color:'#bb92e4', fore:-4, side:3},
  {name:'Rear right', tag:'RR', color:'#e2c851', fore:-4, side:-3},
] as const;
export const deck = [{x0:-6,x1:22,y0:-6,y1:6},{x0:10,x1:22,y0:6,y1:18}];
export const parking = {x:16,y:12,tolerance:1};
export type Point = {x:number;y:number};
export type Foot = Point & {z:number;contact:boolean;goal:Point & {z:number}};
export type WalkState = {
  center:Point; body:Point; heading:number; load:number; feet:Foot[]; ticks:number;
  action:string; failure:string; stopped:boolean; turnAt:Point|null;
};
const radians = (d:number)=>d*Math.PI/180;
function offset(p:Point, heading:number, fore:number, side:number):Point {
  const a=radians(heading);
  return {x:p.x+fore*Math.cos(a)-side*Math.sin(a),y:p.y+fore*Math.sin(a)+side*Math.cos(a)};
}
const nominal=(center:Point,heading:number,i:number)=>offset(center,heading,legs[i].fore,legs[i].side);
export function initialWalk(right:boolean):WalkState {
  const center={x:0,y:0};
  const feet=legs.map((_,i)=>{const goal={...nominal(center,0,i),z:0};return {...goal,goal,contact:true};});
  return {center,body:center,heading:0,load:right?-1:1,feet,ticks:0,action:'Ready',failure:'',stopped:false,turnAt:null};
}
export function weight(w:WalkState){return offset(w.body,w.heading,0,w.load);}
export function lateralBalance(w:WalkState){
  const p=weight(w), a=radians(w.heading);
  return -(p.x-w.center.x)*Math.sin(a)+(p.y-w.center.y)*Math.cos(a);
}
const cross=(a:Point,b:Point,p:Point)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
export function support(w:WalkState):Point[]{
  const points=w.feet.filter(f=>f.contact).sort((a,b)=>a.x-b.x||a.y-b.y);
  const half=(p:Point[])=>{const h:Point[]=[];for(const v of p){while(h.length>=2&&cross(h[h.length-2],h[h.length-1],v)<=0)h.pop();h.push(v);}return h.slice(0,-1);};
  return [...half(points),...half([...points].reverse())];
}
function check(w:WalkState){
  const off=w.feet.findIndex(f=>f.contact&&!deck.some(d=>f.x>=d.x0-1e-8&&f.x<=d.x1+1e-8&&f.y>=d.y0-1e-8&&f.y<=d.y1+1e-8));
  if(off>=0)return legs[off].name+' planted beyond the bridge edge.';
  const overreach=w.feet.findIndex((_,i)=>!legPose(w,i).reachable);
  if(overreach>=0)return legs[overreach].name+' reached its joint travel limit.';
  const hull=support(w), p=weight(w);
  if(hull.length<3||hull.some((a,i)=>{const b=hull[(i+1)%hull.length];return cross(a,b,p)<.02*Math.hypot(b.x-a.x,b.y-a.y);}))return 'The projected weight left the planted feet’s support area.';
  return '';
}
export function delivered(w:WalkState){return !w.failure&&w.stopped&&w.feet.every(f=>f.contact)&&Math.abs(w.body.x-parking.x)<=parking.tolerance&&Math.abs(w.body.y-parking.y)<=parking.tolerance;}
export function hip(w:WalkState,i:number){return {...offset(w.body,w.heading,legs[i].fore*.68,legs[i].side*.7),z:3.5};}
export const linkLength=5;
export function legPose(w:WalkState,i:number,commanded=false){
  const anchor=hip(w,i),f=commanded?w.feet[i].goal:w.feet[i];
  const ankle={x:f.x,y:f.y,z:f.z+.14};
  const dx=ankle.x-anchor.x,dy=ankle.y-anchor.y,dz=ankle.z-anchor.z;
  const horizontal=Math.hypot(dx,dy),length=Math.hypot(horizontal,dz);
  const half=Math.acos(Math.min(1,length/(2*linkLength)));
  const bend=linkLength*Math.sin(half), fore=horizontal?dx/horizontal:1,side=horizontal?dy/horizontal:0;
  const knee={x:anchor.x+dx/2-fore*dz/length*bend,y:anchor.y+dy/2-side*dz/length*bend,z:anchor.z+dz/2+horizontal/length*bend};
  const angles={hip:(Math.atan2(horizontal,-dz)+half)*180/Math.PI,knee:2*half*180/Math.PI};
  return {anchor,knee,ankle,angles,reachable:length<=2*linkLength&&angles.hip<=180&&angles.knee<=180};
}
export function jointAngles(w:WalkState,i:number,commanded=false){return legPose(w,i,commanded).angles;}
export const walkOps = ['walkForward','turnLeft','shiftWeight','liftFoot','plantFoot','pivotLeft','park','heading','footContact','balance'] as const;
export type WalkOp=typeof walkOps[number];
export function isWalkOp(op:string):op is WalkOp{return (walkOps as readonly string[]).includes(op);}
export function validateWalk(op:WalkOp,value:unknown){
  if(op==='walkForward'){if(!Number.isInteger(value)||Number(value)<1||Number(value)>8)throw Error('Walk 1–8 whole steps per call (4 cm each).');}
  else if(op==='shiftWeight'){if(typeof value!=='number'||!Number.isFinite(value)||Math.abs(value)>2)throw Error('Shift by a signed position from −2 to +2 cm.');}
  else if(['liftFoot','plantFoot','footContact'].includes(op)){if(!Number.isInteger(value)||Number(value)<0||Number(value)>3)throw Error('Choose FL, FR, RL or RR (0–3).');}
  else if(value!==undefined)throw Error('This walking command takes no argument.');
}
// Each yielded sample is immutable to callers. Both runtime paths exhaust this generator.
export function* walkMotion(initial:WalkState,op:WalkOp,value?:number):Generator<WalkState,number|null> {
  validateWalk(op,value);
  if(op==='heading')return initial.heading;
  if(op==='balance')return lateralBalance(initial);
  if(op==='footContact')return Number(initial.feet[value!].contact);
  if(initial.failure)return null;
  let w=structuredClone(initial);
  w.stopped=false;
  function* sample(action:string){
    if(w.failure)return;
    w.ticks+=4;
    if(w.ticks>1500)throw Error('30 simulated seconds reached. Try a shorter route.');
    w.action=action;w.failure=check(w);
    yield w;
    w=structuredClone(w);
  }
  function* shift(to:Point){
    const from=w.body;
    for(let n=1;n<=2&&!w.failure;n++){w.body={x:from.x+(to.x-from.x)*n/2,y:from.y+(to.y-from.y)*n/2};yield* sample('Shift weight');}
  }
  function* supportOther(i:number){
    const others=w.feet.filter((_,j)=>j!==i);
    const p={x:others.reduce((s,f)=>s+f.x,0)/3,y:others.reduce((s,f)=>s+f.y,0)/3};
    yield* shift(offset(p,w.heading,0,-w.load));
  }
  function* swing(i:number,to:Point,z:number){
    const from=w.feet[i],goal={...to,z};
    for(let n=1;n<=2&&!w.failure;n++){
      w.feet[i]={x:from.x+(to.x-from.x)*n/2,y:from.y+(to.y-from.y)*n/2,z:from.z+(z-from.z)*n/2,goal,contact:n===2&&z===0};
      yield* sample(legs[i].tag+(z===0?' plant':' lift'));
    }
  }
  function* settle(center:Point,heading:number,lead:number){
    for(let j=0;j<4&&!w.failure;j++){
      const i=(lead+j)%4;
      yield* supportOther(i);
      if(w.feet[i].contact)yield* swing(i,w.feet[i],1.4);
      yield* swing(i,nominal(center,heading,i),0);
    }
    if(w.failure)return;
    const oldBody=w.body,oldCenter=w.center,oldHeading=w.heading;
    const turn=(heading-oldHeading+360)%360;
    for(let n=1;n<=2&&!w.failure;n++){
      w.body={x:oldBody.x+(center.x-oldBody.x)*n/2,y:oldBody.y+(center.y-oldBody.y)*n/2};
      w.center={x:oldCenter.x+(center.x-oldCenter.x)*n/2,y:oldCenter.y+(center.y-oldCenter.y)*n/2};
      w.heading=(oldHeading+turn*n/2)%360;
      yield* sample(turn?'Rotate chassis':'Advance chassis');
    }
  }
  const raised=()=>w.feet.findIndex(f=>!f.contact);
  function* pivot(i:number){
    w.turnAt={...w.center};
    for(let j=0;j<3&&!w.failure;j++)yield* settle(w.center,(w.heading+30)%360,i);
    if(!w.failure){yield* supportOther(i);yield* swing(i,w.feet[i],1.4);}
  }
  if(op==='walkForward'){
    if(raised()>=0)throw Error('Plant the raised foot before walking forward.');
    for(let n=0;n<value!&&!w.failure;n++)yield* settle(offset(w.center,w.heading,4,0),w.heading,0);
  }else if(op==='shiftWeight')yield* shift(offset(w.center,w.heading,0,value!));
  else if(op==='liftFoot'){if(w.feet[value!].contact)yield* swing(value!,w.feet[value!],1.4);}
  else if(op==='plantFoot'){if(!w.feet[value!].contact)yield* swing(value!,w.feet[value!],0);}
  else if(op==='pivotLeft'){const i=raised();if(i<0)throw Error('Lift one foot before pivoting.');yield* pivot(i);}
  else if(op==='turnLeft'){
    if(raised()>=0)throw Error('Plant all feet before the automatic turn.');
    const i=w.load>0?1:0;yield* supportOther(i);yield* swing(i,w.feet[i],1.4);yield* pivot(i);
    if(!w.failure)yield* swing(i,w.feet[i],0);
  }else if(op==='park'){w.stopped=true;yield* sample('Stopped');}
  return null;
}
