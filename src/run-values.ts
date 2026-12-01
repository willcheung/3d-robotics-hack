import type {State} from './model.ts';
export type RunValues = {yardX?:number;yardY?:number;tileX?:number;tileY?:number;east?:number;north?:number;planted?:number;direction:number;tilt?:number;motor?:number;ticks:number;checkpoints?:number;shoulder?:number;elbow?:number;gap?:number;parcel?:string;collision?:boolean};
/** A compact final observation, not a trace of arbitrary program variables. */
export function runValues(s:State):RunValues {
 if(s.wheel?.gate)return {yardX:s.wheel.x,yardY:s.wheel.y,direction:s.wheel.heading%360,ticks:s.ticks};
 if(s.wheel)return {tileX:s.wheel.x,tileY:s.wheel.y,direction:s.wheel.heading%360,ticks:s.ticks};
 if(s.walking)return {direction:s.walking.heading,east:s.walking.body.x,north:s.walking.body.y,planted:s.walking.feet.filter(f=>f.contact).length,ticks:s.ticks,parcel:s.walking.failure?'lost':'on tray'} as RunValues;
 return {direction:s.angle,tilt:s.scanner,motor:s.power,ticks:s.ticks,...(s.patrol?{checkpoints:s.patrol.visited}:{}),...(s.arm?{shoulder:s.arm.shoulder,elbow:s.arm.elbow,gap:s.arm.gap,parcel:s.arm.payload,collision:s.arm.collision}: {})};
}
export function cleanValues(input:unknown):Partial<RunValues> {
 if(!input||typeof input!=='object')return {};
 const row=input as Record<string,unknown>,result:Record<string,unknown>={};
 for(const k of ['yardX','yardY','tileX','tileY','east','north','planted','direction','tilt','motor','ticks','checkpoints','shoulder','elbow','gap'])if(typeof row[k]==='number'&&Number.isFinite(row[k])&&Math.abs(row[k])<=10000)result[k]=row[k];
 if(typeof row.parcel==='string'&&row.parcel.length<=32)result.parcel=row.parcel;
 if(typeof row.collision==='boolean')result.collision=row.collision;
 return result;
}
export function valuesText(v:Partial<RunValues>):string {
 const n=(x:number)=>Number(x.toFixed(1));
 if(v.yardX!==undefined&&v.yardY!==undefined)return `Yard position (${n(v.yardX)}, ${n(v.yardY)}) m · heading ${n(v.direction??0)}°`;
 if(v.tileX!==undefined&&v.tileY!==undefined)return `Rover at (${n(v.tileX)}, ${n(v.tileY)}) tiles · heading ${v.direction}°`;
 if(v.east!==undefined&&v.north!==undefined)return `Position (${n(v.east)}, ${n(v.north)}) cm · heading ${v.direction}° · ${v.planted} planted · crate ${v.parcel} · ${v.ticks} ticks`;
 return [v.shoulder!==undefined?`Shoulder ${n(v.shoulder)}°`:v.direction!==undefined?`Direction ${n(v.direction)}°`:'',v.elbow!==undefined?`Elbow ${n(v.elbow)}°`:v.tilt!==undefined?`Tilt ${n(v.tilt)}°`:'',v.motor!==undefined&&v.shoulder===undefined?`Motor ${v.motor}`:'',v.gap!==undefined?`Jaws ${n(v.gap)} mm`:'',v.parcel!==undefined?`Parcel: ${v.parcel}`:'',v.collision?'Guard contact':'',v.checkpoints!==undefined?`${v.checkpoints} checkpoints logged`:'',v.ticks!==undefined?`${v.ticks} ticks`:''].filter(Boolean).join(' · ');
}
