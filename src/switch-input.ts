import type {Sample} from './circuit-model.ts';
// Distinct presses delivered in one animation frame share a sample. Flushing
// before a second transition of the same switch preserves even a quick tap.
export function bindSwitches(root:HTMLElement, onSample:(sample:Sample)=>void, initial=0) {
  let levels=initial, previous=initial, frame=0, changed=0;
  const held = new Map<string,number>();
  function flush() {
    cancelAnimationFrame(frame); frame=0; changed=0;
    if (levels !== previous) { previous=levels; onSample(levels as Sample); }
  }
  function transition(bit:number, down:boolean, id:string) {
    if (down === held.has(id)) return;
    if (changed & bit) flush();
    if (down) held.set(id,bit); else held.delete(id);
    levels=[...held.values()].reduce((a,b)=>a|b,0);
    changed |= bit;
    if (!frame) frame=requestAnimationFrame(flush);
  }
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-switch]')) {
    const bit=Number(button.dataset.switch);
    button.onpointerdown=e=>{if(e.button!==0)return;button.setPointerCapture(e.pointerId);transition(bit,true,'p'+e.pointerId);};
    button.onlostpointercapture=e=>transition(bit,false,'p'+e.pointerId);
    button.onpointerup=button.onpointercancel=e=>transition(bit,false,'p'+e.pointerId);
    button.onclick=e=>{if(e.detail===0){transition(bit,true,'click');transition(bit,false,'click');flush();}};
  }
  function key(e:KeyboardEvent) {
    if (e.altKey||e.metaKey||e.ctrlKey || (e.target as HTMLElement)?.closest('textarea, input, select, [contenteditable]')) return;
    const bit=e.code==='KeyB'?1:e.code==='KeyR'?2:0;
    if (!bit || !root.querySelector('[data-switch="'+bit+'"]')) return;
    e.preventDefault(); if (!e.repeat) transition(bit,e.type==='keydown',e.code);
  }
  window.addEventListener('keydown',key);window.addEventListener('keyup',key);
  function release(){flush();held.clear();levels=0;flush();}
  window.addEventListener('blur',release);
  return {flush,release,dispose(){cancelAnimationFrame(frame);window.removeEventListener('keydown',key);window.removeEventListener('keyup',key);window.removeEventListener('blur',release);}};
}

