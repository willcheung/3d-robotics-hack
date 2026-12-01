import {attachAccount} from './site-account.ts';
import {brand} from './lab-navigation.ts';

export const labHeader=(switchLab=false)=>`<header class="lab-header">${brand}<div class="lab-header-actions">${switchLab?'<a href="/">← Switch lab</a>':''}<nav class="lab-account" aria-label="Account"></nav></div></header>`;

// The lab receives a profile only after the server resolves the current session.
export function attachLabAccount(show:(profile:string|null,passive:boolean)=>void, unavailable?:()=>void){
  let initialized=false;
  const account=attachAccount(document.querySelector<HTMLElement>('.lab-account')!,{
    session(family,changed,passive){
      if(changed){initialized=true;show(family?.profile.id??null,passive);}
    },
    ready(available){
      if(!initialized&&available){initialized=true;show(null,false);}
      if(!available&&!initialized)unavailable?.();
    },
    continueMission(lesson,target){
      const params=new URLSearchParams({lab:'robot'});
      if(lesson)params.set('exercise',lesson);
      if(target)params.set('target',target);
      if(!lesson)params.set('curriculum','1');
      location.assign('/?'+params);
    }
  });
  void account.start();
}
