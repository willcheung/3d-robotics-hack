import {lessonIds,lessonTargets,type LessonId} from './model.ts';
import type {ExperimentId, Language} from './circuit-model.ts';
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
export function placeUrl(place:Place) {
  const params = new URLSearchParams({lab:place.lab,exercise:place.exercise,lang:place.lang});
  if (place.lab==='robot') params.set('target',place.target);
  return '/?'+params;
}
export function remember(prefix:string,place:Place) {
  saveLocal(prefix+'.place',JSON.stringify(place));
  if(place.lab==='robot')saveLocal(prefix+'.language',place.lang);
}
// Local review runs without a provider. Hosted visitors resolve their identity
// with the existing session before any private on-device draft is displayed.
export async function activeProfile():Promise<string|null> {
  if (import.meta.env.VITE_HOSTED !== '1') return null;
  const response = await fetch('/api/family',{credentials:'same-origin',cache:'no-store'});
  if (response.status === 401 || response.status === 404) return null;
  if (!response.ok) throw Error('Your saved work could not be opened. Reload to reconnect.');
  const data = await response.json();
  if (typeof data.profile?.id !== 'string') throw Error('Reload to reconnect to your saved work.');
  return data.profile.id;
}
export const brand = '<a class="lab-brand" href="/" aria-label="RoboLab home"><img src="/favicon.svg" alt="">Robo<span>Lab</span></a>';
