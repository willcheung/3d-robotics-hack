// Level yard in metres. At START the rover faces +X and its left is +Y.
export const gateNames = {'wheel-gate-left':'Left gate', 'wheel-gate-right':'Mirrored gate'} as const;
export type GateLevel = keyof typeof gateNames;
export const isGateLevel = (id:string): id is GateLevel => Object.hasOwn(gateNames,id);
export const gateSide = (level:GateLevel) => level==='wheel-gate-left' ? 1 : -1;
export const yard = {
  xMin:-1.25, xMax:3.65, yMax:2.65,
  gateY:.90, posts:[.12,1.97], radius:.12,
  track:.546, topSpeed:1.5, ticks:150,
} as const;
const halfLength=.425, halfWidth=.35;
type Point = readonly [number,number];
export type GateTrace = {
  crossing:boolean;
  cleared:boolean;
  hit:'cone'|'boundary'|null;
  trail:readonly Point[];
};
export const initialGate = ():GateTrace => ({crossing:false,cleared:false,hit:null,trail:[[0,0]]});

export function validatePower(power:unknown){
  if(typeof power!=='number'||!Number.isFinite(power)||Math.abs(power)>100){
    throw Error('Each wheel speed must be a number between −100 and 100 percent.');
  }
}

function footprintContact(x:number,y:number,cos:number,sin:number,gateY:number,margin:number):GateTrace['hit'] {
  const extentX=halfLength*Math.abs(cos)+halfWidth*Math.abs(sin);
  const extentY=halfLength*Math.abs(sin)+halfWidth*Math.abs(cos);
  if(x-extentX-margin<yard.xMin || x+extentX+margin>yard.xMax || Math.abs(y)+extentY+margin>yard.yMax){
    return 'boundary';
  }
  for(const postX of yard.posts){
    // Distance from the cone center to the oriented chassis, including its wheels.
    const dx=postX-x,dy=gateY-y;
    const forward=Math.max(0,Math.abs(dx*cos+dy*sin)-halfLength);
    const lateral=Math.max(0,Math.abs(dy*cos-dx*sin)-halfWidth);
    if(Math.hypot(forward,lateral)<=yard.radius+margin)return 'cone';
  }
  return null;
}

type GatePose = {x:number;y:number;heading:number;distance:number;ticks:number;gate?:GateTrace};
export function gateTick<T extends GatePose>(pose:T,level:GateLevel,left:number,right:number):T {
  const gate=pose.gate!;
  if(gate.hit)return pose;
  const speed=(left+right)*yard.topSpeed/200;
  const omega=(right-left)*yard.topSpeed/(100*yard.track);
  const side=gateSide(level), line=yard.gateY*side;
  // Integrate the continuous circular arc in four 5 ms substeps. Expand the
  // midpoint footprint by the maximum distance a chassis corner could travel.
  const dt=.005, halfTurn=omega*dt/2;
  const travel=speed*dt*(Math.abs(halfTurn)>1e-10 ? Math.sin(halfTurn)/halfTurn : 1);
  const margin=(Math.abs(speed)+Math.hypot(halfLength,halfWidth)*Math.abs(omega))*dt/2;
  let {x,y}=pose, angle=pose.heading*Math.PI/180;
  let {crossing,cleared}=gate, elapsed=0;
  let hit:GateTrace['hit']=null;
  for(let i=0;i<4;i++){
    const cos=Math.cos(angle+halfTurn), sin=Math.sin(angle+halfTurn);
    const nextX=x+travel*cos, nextY=y+travel*sin;
    hit=footprintContact((x+nextX)/2,(y+nextY)/2,cos,sin,line,margin);
    if(hit)break;
    if(side*y<yard.gateY && side*nextY>=yard.gateY){
      const crossingX=x+(nextX-x)*(line-y)/(nextY-y);
      crossing=crossingX>yard.posts[0] && crossingX<yard.posts[1];
    }
    if(side*nextY<yard.gateY)crossing=false;
    x=nextX;y=nextY;angle+=2*halfTurn;elapsed+=dt;
    const extentY=halfLength*Math.abs(Math.sin(angle))+halfWidth*Math.abs(Math.cos(angle));
    if(crossing && side*y-extentY>yard.gateY)cleared=true;
  }
  const ticks=pose.ticks+1;
  const trail=ticks%3===0||hit ? [...gate.trail,[x,y] as Point] : gate.trail;
  return {...pose,x,y,ticks,heading:angle*180/Math.PI,distance:pose.distance+speed*elapsed,gate:{hit,crossing,cleared,trail}};
}
