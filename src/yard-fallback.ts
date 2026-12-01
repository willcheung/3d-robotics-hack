import {gateSide,isGateLevel,yard} from './gate-model.ts';
import type {WheelState} from './wheel-model.ts';

// A top view keeps the same goal and measured trail visible while 3D loads or is unavailable.
export function yardFallback(root:HTMLElement){
  const canvas=document.createElement('canvas');canvas.width=640;canvas.height=410;
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Top view of the rover, its trail and the gate between two cones');
  root.append(canvas);
  const ctx=canvas.getContext('2d');
  return {remove:()=>canvas.remove(),draw(w:WheelState){
    if(!ctx||!isGateLevel(w.level))return;
    const scale=69,x=(left:number)=>320-left*scale,y=(forward:number)=>302-forward*scale;
    ctx.fillStyle='#23484a';ctx.fillRect(0,0,640,410);
    ctx.fillStyle='#466363';ctx.fillRect(x(yard.yMax),y(yard.xMax),yard.yMax*2*scale,(yard.xMax-yard.xMin)*scale);
    const gate=x(gateSide(w.level)*yard.gateY);
    ctx.strokeStyle='#ffefaa';ctx.lineWidth=3;ctx.setLineDash([5,5]);ctx.beginPath();
    ctx.moveTo(gate,y(yard.posts[0]));ctx.lineTo(gate,y(yard.posts[1]));ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle='#ff8f40';
    for(const post of yard.posts){ctx.beginPath();ctx.arc(gate,y(post),yard.radius*scale,0,2*Math.PI);ctx.fill();}
    ctx.fillStyle='#c1fff2';
    for(const [forward,left] of w.gate!.trail){ctx.beginPath();ctx.arc(x(left),y(forward),2,0,2*Math.PI);ctx.fill();}
    ctx.fillStyle='#ffefd1';ctx.font='bold 14px sans-serif';ctx.fillText('START',x(0)-22,y(-.72));
    ctx.save();ctx.translate(x(w.y),y(w.x));ctx.rotate(-w.heading*Math.PI/180);
    ctx.fillStyle='#192e33';for(const dx of [-22,12])for(const dy of [-21,10])ctx.fillRect(dx,dy,10,14);
    ctx.fillStyle='#64bcb2';ctx.fillRect(-17,-27,34,54);
    ctx.fillStyle='#f3a342';ctx.fillRect(-11,-1,22,21);ctx.fillStyle='#ffecbe';ctx.fillRect(-12,-22,24,4);ctx.restore();
  }};
}
