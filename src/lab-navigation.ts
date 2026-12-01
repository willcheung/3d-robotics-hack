import {isWheelLevel,wheelNames} from './wheel-model.ts';
import {isWalkingLevel,levelNames} from './walking-levels.ts';
import {draftLessonIds as lessonIds,lessonTargets,type LessonId} from './model.ts';
import type {ExperimentId, Language} from './circuit-model.ts';
import {curriculum} from './curriculum.ts';
export const circuitTitles={light:'One button, one light',wire:'Find the pin mismatch',buzzer:'Game-show buzzer'} as const;
export const experiments: ExperimentId[] = ['light','wire','buzzer'];
export type Place = {lab:'circuit'; exercise:ExperimentId; lang:Language} | {lab:'robot'; exercise:LessonId; lang:Language; target:string};
export const prefixFor = (profile: string | null) => profile ? 'robolab.profile.' + profile : 'robolab.s01';
export function readLocal(key:string) { try { return localStorage.getItem(key); } catch { return null; } }
export function saveLocal(key:string, value:string) { try { localStorage.setItem(key,value); return true; } catch { return false; } }
export const langOf = (value:unknown):Language => value === 'java' ? 'java' : 'python';
export function readPlace(prefix:string):Place|null {
  try {
    const p = JSON.parse(readLocal(prefix+'.place') || 'null');
    if (p && p.lang === langOf(p.lang)) {
      if (p.lab === 'circuit' && experiments.includes(p.exercise)) return p;
      if (p.lab === 'robot' && lessonIds.includes(p.exercise) && (lessonTargets[p.exercise as LessonId] as readonly string[]).includes(p.target)) return p;
    }
  } catch {}
  const old = readLocal(prefix+'.lesson') as LessonId;
  if (lessonIds.includes(old) || readLocal(prefix+'.python') !== null || readLocal(prefix+'.java') !== null) {
    const exercise = lessonIds.includes(old) ? old : 'L01', lang = langOf(readLocal(prefix+'.language'));
    let target:string = lessonTargets[exercise][0];
    try { const draft = JSON.parse(readLocal(prefix+'.'+(exercise==='L01'?'':exercise+'.')+lang+'.experiment') || 'null');
      if ((lessonTargets[exercise] as readonly string[]).includes(draft?.target)) target=draft.target; } catch {}
    return {lab:'robot',exercise,lang,target};
  }
  return null;
}
export function placeTitle(place:Place) {
  if(place.lab==='circuit')return circuitTitles[place.exercise];
  if(isWheelLevel(place.exercise))return wheelNames[place.exercise];
  if(isWalkingLevel(place.exercise))return 'Walking Lab · '+levelNames[place.exercise];
  return curriculum.find(([id])=>id===place.exercise)?.[1]??place.exercise;
}
export function placeUrl(place:Place) {
  const params = new URLSearchParams({lab:place.lab,exercise:place.exercise,lang:place.lang});
  if (place.lab==='robot'){
    if(isWheelLevel(place.exercise)||isWalkingLevel(place.exercise)){params.set('lab',place.exercise);params.delete('exercise');}
    params.set('target',place.target);
  }
  return '/?'+params;
}
export function remember(prefix:string,place:Place) {
  saveLocal(prefix+'.place',JSON.stringify(place));
  if(place.lab==='robot')saveLocal(prefix+'.language',place.lang);
}
export const brand = '<a class="lab-brand" href="/" aria-label="RoboLab home"><img src="/favicon.svg" alt="">Robo<span>Lab</span></a>';
