import {GateYard} from './gate-scene.ts';
import {isGateLevel} from './gate-model.ts';
import * as THREE from 'three';
import {routes,type BridgeLevel,type WheelState} from './wheel-model.ts';

const paint=(color:string)=>new THREE.MeshStandardMaterial({color,roughness:.78});
const rubber=paint('#16242a'),steel=paint('#364e52'),cream=paint('#eee7ce'),teal=paint('#167575'),amber=paint('#ed8030'),tape=paint('#ffcf75');
function part(parent:THREE.Object3D,geometry:THREE.BufferGeometry,material:THREE.Material,x:number,y:number,z:number){
  const mesh=new THREE.Mesh(geometry,material);
  mesh.position.set(x,y,z);mesh.receiveShadow=mesh.castShadow=true;parent.add(mesh);return mesh;
}
function box(p:THREE.Object3D,m:THREE.Material,x:number,y:number,z:number,w:number,h:number,d:number){
  return part(p,new THREE.BoxGeometry(w,h,d),m,x,y,z);
}
const deckHeight=.55;
const rail=paint('#b7843b'),skin=paint('#a07453'),vest=paint('#cf602a');
function tilePaint(i:number,last:boolean) {
  const c=document.createElement('canvas');c.width=c.height=256;
  const ctx=c.getContext('2d')!;
  ctx.fillStyle=last?'#79b879':i===0?'#6c9898':'#b5a990';ctx.fillRect(0,0,256,256);
  ctx.strokeStyle=last?'#36764e':'#908f77';ctx.lineWidth=3;ctx.strokeRect(8,8,240,240);
  ctx.fillStyle='#304846';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font=i===0?'bold 39px sans-serif':'bold 92px sans-serif';ctx.fillText(i===0?'START':String(i),128,130);
  if(last){ctx.font='bold 23px sans-serif';ctx.fillText('DELIVERY',128,207);}
  const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  return new THREE.MeshStandardMaterial({map:texture,roughness:1});
}
function buildBridge(level:BridgeLevel){
  const group=new THREE.Group(),route=routes[level];
  for(const [i,[x,y]] of route.entries()){
    box(group,steel,x,deckHeight-.12,-y,.997,.22,.997);
    box(group,teal,x,.18,-y,.32,.38,.32);
    const surface=part(group,new THREE.PlaneGeometry(.997,.997),tilePaint(i,i===route.length-1),x,deckHeight,-y);
    surface.rotation.x=-Math.PI/2;
    for(const side of [-1,1]){
      // Edge reflectors run along the front fascia, clear of the driving surface.
      box(group,rail,x+side*.35,deckHeight-.11,-y+.50,.13,.045,.012);
    }
  }
  const [endX,endY]=route.at(-1)!;
  const z=-endY-1;
  box(group,steel,endX,deckHeight-.12,z,.997,.22,.997);
  box(group,cream,endX,deckHeight-.025,z,.99,.05,.99);
  box(group,teal,endX,.18,z,.38,.38,.38);
  for(const dx of [-.21,.19]){
    const worker=new THREE.Group();worker.position.set(endX+dx,deckHeight,z-.06);group.add(worker);
    for(const foot of [-.055,.055])box(worker,steel,foot,.075,0,.085,.15,.10);
    box(worker,vest,0,.23,0,.21,.18,.14);
    box(worker,tape,0,.23,.074,.21,.035,.012);
    part(worker,new THREE.SphereGeometry(.09,12,8),skin,0,.40,0);
    for(const side of [-1,1]){
      const arm=box(worker,vest,side*.127,.235,0,.055,.13,.075);
      arm.rotation.z=side*.10;
      box(worker,skin,side*.135,.157,0,.049,.05,.055);
    }
    part(worker,new THREE.CylinderGeometry(.105,.12,.05,16),tape,0,.46,0);
  }
  return group;
}
export class WheelView {
  root=new THREE.Group();
  private yard?:GateYard;
  private rover=new THREE.Group();
  private load=new THREE.Group();
  private wheels:{part:THREE.Group;side:number}[]=[];
  private bridges={'wheel-straight':buildBridge('wheel-straight'),'wheel-corner':buildBridge('wheel-corner')};
  constructor(){
    this.root.add(...Object.values(this.bridges),this.rover);
    const water=box(this.root,paint('#163c45'),0,-.18,0,38,.32,38);
    water.castShadow=false;
    const glint=paint('#23505a');
    for(let i=0;i<64;i++){
      const x=((i*53)%97)/8-6,z=((i*37)%83)/8-5;
      box(this.root,glint,x,-.017,z,.08+(i%5)*.07,.004,.016);
    }
    box(this.rover,steel,0,.205,0,.73,.15,.45);
    box(this.rover,teal,0,.31,0,.78,.13,.49);
    box(this.rover,cream,-.10,.39,0,.47,.04,.46);
    box(this.rover,teal,.25,.415,0,.19,.16,.38);
    box(this.rover,steel,.397,.20,0,.05,.055,.52);
    for(const side of [-1,1]){
      box(this.rover,teal,-.10,.418,side*.228,.47,.048,.018);
      box(this.rover,cream,.12,.328,side*.25,.08,.042,.008);
    }
    box(this.rover,rubber,.35,.42,0,.025,.095,.345);
    for(const side of [-1,1]) {
      box(this.rover,tape,.367,.425,side*.11,.022,.045,.068);
      for(const x of [-.246,.246]){
        const wheel=new THREE.Group();wheel.position.set(x,.155,.273*side);this.rover.add(wheel);
        const tire=part(wheel,new THREE.CylinderGeometry(.155,.155,.10,24),rubber,0,0,0);tire.rotation.x=Math.PI/2;
        for(let k=0;k<12;k++){
          const a=k*Math.PI/6;
          const tread=box(wheel,rubber,.149*Math.cos(a),.149*Math.sin(a),0,.012,.037,.104);
          tread.rotation.z=a;
        }
        const hub=part(wheel,new THREE.CylinderGeometry(.10,.10,.014,16),cream,0,0,side*.056);hub.rotation.x=Math.PI/2;
        for(let k=0;k<3;k++){
          const spoke=box(wheel,steel,0,0,side*.068,.15,.024,.01);spoke.rotation.z=k*Math.PI/3;
        }
        this.wheels.push({part:wheel,side});
      }
    }
    this.root.add(this.load);
    box(this.load,amber,0,.14,0,.31,.28,.34);
    box(this.load,tape,0,.144,0,.073,.292,.346);
  }
  update(w:WheelState,delivered:boolean){
    const corner=w.level==='wheel-corner',gate=isGateLevel(w.level),shiftX=gate?-1.2:corner?-1:-1.5,shiftZ=gate?0:corner?1.3:.3;
    if(isGateLevel(w.level)){
      if(!this.yard){this.yard=new GateYard();this.root.add(this.yard.root);}
      this.yard.root.position.x=shiftX;this.yard.update(w.level,w.gate!);
    }
    if(this.yard)this.yard.root.visible=gate;
    for(const [name,bridge] of Object.entries(this.bridges)){
      bridge.visible=name===w.level;bridge.position.set(shiftX,0,shiftZ);
    }
    const yaw=THREE.MathUtils.degToRad(w.heading);
    this.rover.position.set(w.x+shiftX,deckHeight,-w.y+shiftZ);this.rover.rotation.y=yaw;
    for(const wheel of this.wheels)wheel.part.rotation.z=-(w.distance+wheel.side*.273*yaw)/.155;
    if(delivered&&!isGateLevel(w.level)){
      const [x,y]=routes[w.level].at(-1)!;this.load.position.set(x+shiftX,deckHeight,-y+shiftZ-.70);this.load.rotation.y=0;
    }else{
      this.load.position.set(this.rover.position.x-.1*Math.cos(yaw),deckHeight+.41,this.rover.position.z+.1*Math.sin(yaw));this.load.rotation.y=yaw;
    }
  }
}
