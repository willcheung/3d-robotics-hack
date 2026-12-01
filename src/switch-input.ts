import type {Sample} from './circuit-model.ts';
// Distinct switches sampled in one frame form a tie. Flushing the first
// transition of the same switch preserves even a very quick tap.
export function bindSwitches(root:HTMLElement, onSample:(sample:Sample)=>void, initial=0) {
  let levels=initial, previous=initial, frame=0, changed=0;
  let lastDown=false;
  const held=new Map<string,number>();
  function flush() {
    cancelAnimationFrame(frame);frame=0;changed=0;
    if(levels!==previous){previous=levels;onSample(levels as Sample);}
  }
  function transition(bit:number, down:boolean, id:string) {
    if(down===held.has(id))return;
    if((changed & bit) || (changed && down!==lastDown))flush();
    lastDown=down;
    if(down)held.set(id,bit);else held.delete(id);
    levels=[...held.values()].reduce((a,b)=>a|b,0);
    changed|=bit;
    if(!frame)frame=requestAnimationFrame(flush);
  }
  const pad=(target:EventTarget|null)=>(target as Element|null)?.closest<HTMLElement|SVGElement>('[data-switch]');
  function pointer(e:PointerEvent) {
    const button=pad(e.target);
    if(!button||e.button!==0&&e.type==='pointerdown')return;
    const down=e.type==='pointerdown';
    if(down)button.setPointerCapture(e.pointerId);
    transition(Number(button.dataset.switch),down,'p'+e.pointerId);
  }
  function tap(bit:number){transition(bit,true,'tap');transition(bit,false,'tap');flush();}
  function click(e:MouseEvent){const button=pad(e.target);if(button&&e.detail===0)tap(Number(button.dataset.switch));}
  function key(e:KeyboardEvent) {
    if(e.type==='keyup' && held.has(e.code)){transition(held.get(e.code)!,false,e.code);return;}
    if(document.querySelector('dialog[open]')||e.altKey||e.metaKey||e.ctrlKey||(e.target as HTMLElement)?.closest('textarea,input,select,[contenteditable]'))return;
    const button=pad(e.target);
    const bit=e.code==='KeyB'?1:e.code==='KeyR'?2:button instanceof SVGElement && ['Enter','Space'].includes(e.code)?Number(button.dataset.switch):0;
    if(!bit||!root.querySelector('[data-switch="'+bit+'"]'))return;
    e.preventDefault();if(!e.repeat)transition(bit,e.type==='keydown',e.code);
  }
  function release(){flush();held.clear();levels=0;flush();}
  const events=['pointerdown','pointerup','pointercancel','lostpointercapture'] as const;
  for(const type of events)root.addEventListener(type,pointer);
  root.addEventListener('click',click);window.addEventListener('keydown',key);window.addEventListener('keyup',key);window.addEventListener('blur',release);
  return {flush,release,dispose(){
    cancelAnimationFrame(frame);
    for(const type of events)root.removeEventListener(type,pointer);
    root.removeEventListener('click',click);window.removeEventListener('keydown',key);window.removeEventListener('keyup',key);window.removeEventListener('blur',release);
  }};
}
