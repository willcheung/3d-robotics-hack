export const walkingTargets = {
  'walk-route':['walk-route-left','walk-route-right'],
  'walk-turn':['walk-turn-left','walk-turn-right'],
  'walk-adapt':['walk-adapt-left','walk-adapt-right'],
} as const;
export type WalkingLevel=keyof typeof walkingTargets;
export const walkingLevels=Object.keys(walkingTargets) as WalkingLevel[];
export const isWalkingLevel=(id:string):id is WalkingLevel=>Object.hasOwn(walkingTargets,id);
export const levelNames={'walk-route':'Beginner', 'walk-turn':'Intermediate','walk-adapt':'Advanced'} as const;
export const walkingCases:Record<string,{level:WalkingLevel;right:boolean}>=Object.fromEntries(walkingLevels.flatMap(level=>walkingTargets[level].map((id,i)=>[id,{level,right:i===1}])));
