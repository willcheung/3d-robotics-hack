import {gateNames,isGateLevel,gateTick,initialGate,validatePower,yard,type GateTrace} from './gate-model.ts';
export const wheelTargets = {'wheel-straight':['wheel-straight'], 'wheel-corner':['wheel-corner'],'wheel-gate-left':['wheel-gate-left'],'wheel-gate-right':['wheel-gate-right']} as const;
export type WheelLevel = keyof typeof wheelTargets;
export const isWheelLevel = (id:string): id is WheelLevel => Object.hasOwn(wheelTargets,id);
export const wheelNames = {'wheel-straight':'Straight bridge','wheel-corner':'One corner',...gateNames} as const;
type Tile = readonly [number, number];
export type BridgeLevel='wheel-straight'|'wheel-corner';
export const routes:Record<BridgeLevel, readonly Tile[]> = {
  'wheel-straight': [[0,0],[1,0],[2,0],[3,0]],
  'wheel-corner': [[0,0],[1,0],[2,0],[2,1],[2,2]],
};
export type WheelState = {level:WheelLevel; x:number; y:number; heading:number; distance:number; ticks:number; edge:boolean;gate?:GateTrace};
export const initialWheel = (level:WheelLevel):WheelState => ({level,x:0,y:0,heading:0,distance:0,ticks:0,edge:false,...(isGateLevel(level)?{gate:initialGate()}:{})});
export const tileIndex=(w:WheelState)=>isGateLevel(w.level)?-1:routes[w.level].findIndex(([x,y])=>x===w.x&&y===w.y);
export const wheelDelivered=(w:WheelState)=>isGateLevel(w.level)?!!w.gate?.cleared&&!w.gate.hit:!w.edge && tileIndex(w)===routes[w.level].length-1;
export const isWheelMotion=(op:string):op is 'drive'|'turnLeft'|'steer'=>op==='drive'||op==='turnLeft'||op==='steer';
export function validateDistance(value:unknown) {
  if(typeof value!=='number'||!Number.isInteger(value)||value<1||value>8) throw Error('Drive takes 1 to 8 whole tiles. Change the number and run again.');
}
// Commands begin and end at tile centers. The deck guard checks each proposed move.
export function* wheelMotion(w:WheelState,op:'drive'|'turnLeft'|'steer',count:number|undefined,maxTicks:number,right?:number):Generator<WheelState,null> {
  const level=w.level;
  if(isGateLevel(level)){
    if(op!=='steer')throw Error('Use steer(left, right) to set both wheel speeds in the yard.');
    validatePower(count);validatePower(right);
    for(let i=0;i<yard.ticks&&!w.gate!.hit;i++){
      if(w.ticks>=maxTicks)throw Error('30 simulated seconds reached. Try a shorter program.');
      w=gateTick(w,level,count!,right!);yield w;
    }
    return null;
  }
  if(op==='steer')throw Error('Open a gate challenge to steer the wheels independently.');
  if(op==='drive')validateDistance(count);
  if(w.edge)return null;
  const turn=op==='turnLeft';
  const moves=turn?1:count!;
  for(let i=0;i<moves;i++){
    const start=w;
    const axis=[[1,0],[0,1],[-1,0],[0,-1]][(start.heading/90)%4];
    if(!turn&&!routes[level].some(([x,y])=>x===w.x+axis[0]&&y===w.y+axis[1])){
      yield {...w,edge:true};return null;
    }
    const samples=turn?12:16;
    for(let j=1;j<=samples;j++){
      const fraction=j/samples,ticks=start.ticks+j*2;
      if(ticks>maxTicks)throw Error('30 simulated seconds reached. Try a shorter route.');
      w={...start,ticks,
        heading:turn?start.heading+90*fraction:start.heading,
        x:start.x+(turn?0:axis[0]*fraction),y:start.y+(turn?0:axis[1]*fraction),
        distance:start.distance+(turn?0:fraction)};
      yield w;
    }
  }
  return null;
}
