import * as T from 'three';
import {chassis,deck,legs,hipMount,legPose,limbRadius,parking,delivered,type WalkState} from './walking-model.ts';

// Centimetres in the model. North is -Z in the shared Three.js world.
export class WalkingView {
  root=new T.Group();
  private rig=new T.Group();
  private crate:T.Mesh<T.BoxGeometry,T.MeshStandardMaterial>;
  private waiting:T.Sprite;
  private supplied:T.Sprite;
  private labelSprites:T.Sprite[]=[];
  private linkMaterial=(color:string)=>new T.MeshStandardMaterial({color,roughness:.65});
  private box(parent:T.Object3D,size:number[],p:number[],color:string){
    const m=new T.Mesh(new T.BoxGeometry(...size as [number,number,number]),this.linkMaterial(color));
    m.position.set(p[0],p[1],p[2]);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
  }
  private strut(color:string,r:number){
    const mesh=new T.Mesh(new T.CylinderGeometry(r,r,1,10),this.linkMaterial(color));
    mesh.castShadow=true;this.root.add(mesh);return mesh;
  }
  private sphere(color:string,r:number){
    const mesh=new T.Mesh(new T.SphereGeometry(r,12,8),this.linkMaterial(color));
    this.root.add(mesh);return mesh;
  }
  private limbs=legs.map(l=>({upper:this.strut(l.color,limbRadius.upper),lower:this.strut('#304745',limbRadius.lower),knee:this.sphere(l.color,limbRadius.knee),pad:this.sphere(l.color,.48)}));
  private tag(text:string,color:string,size:number){
    const c=document.createElement('canvas');c.width=text.length*29+16;c.height=52;
    const ctx=c.getContext('2d')!;ctx.fillStyle='#11272b';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle=color;ctx.font='bold 40px monospace';ctx.textAlign='center';ctx.fillText(text,c.width/2,40);
    const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
    const s=new T.Sprite(new T.SpriteMaterial({map:texture,depthTest:false}));s.scale.set(size*c.width/c.height,size,1);s.renderOrder=2;this.root.add(s);return s;
  }
  constructor(){
    this.root.scale.setScalar(.16);this.root.position.set(-1.28,.1,.96);this.root.visible=false;
    this.box(this.root,[160,.5,145],[8,-3.4,-6],'#102e38');
    // Deck beams and paired piers make the unsupported edges visible from orbit.
    for(const x of [-5,5,15,21])for(const y of [-4.8,4.8])
      this.box(this.root,[.75,3,.75],[x,-1.8,-y],'#546357');
    for(const x of [11,21])for(const y of [11,17])
      this.box(this.root,[.75,3,.75],[x,-1.8,-y],'#546357');
    for(const d of deck)this.box(this.root,[d.x1-d.x0,.9,d.y1-d.y0],[(d.x1+d.x0)/2,-.46,-(d.y0+d.y1)/2],'#b9afa0');
    for(let x=-5;x<22;x+=2)this.box(this.root,[.06,.03,12],[x,.01,0],'#827f72');
    for(let y=7;y<18;y+=2)this.box(this.root,[12,.03,.06],[16,.01,-y],'#827f72');
    // Deck stripe at the turn and a marked receiving bay.
    this.box(this.root,[.3,.04,11],[16,.04,0],'#f0cd65');
    this.box(this.root,[2*parking.tolerance,.06,2*parking.tolerance],[parking.x,.06,-parking.y],'#44856e');
    this.waiting=this.tag('CREW','#f4d46b',1.2);this.waiting.position.set(20,4,-16);
    this.supplied=this.tag('SUPPLIES RECEIVED','#b7ee9a',1.1);this.supplied.position.copy(this.waiting.position);
    for(const x of [19.5,21]){
      this.box(this.root,[1.05,1.7,.85],[x,1.15,-15.4],'#d88949');
      this.sphere('#c89d74',.48).position.set(x,2.4,-15.4);
      this.box(this.root,[1.0,.2,.94],[x,2.75,-15.4],'#e6ab36');
      for(const side of [-1,1])this.box(this.root,[.34,.65,.45],[x+side*.29,.33,-15.4],'#354952');
    }
    this.root.add(this.rig);
    const top=chassis.bottom+chassis.height;
    this.box(this.rig,[chassis.length,chassis.height,chassis.width],[0,top-chassis.height/2,0],'#285454');
    for(const i of legs.keys()){
      const mount=hipMount(i),innerEdge=chassis.width/2-.25;
      const width=Math.abs(mount.side)-innerEdge+.2;
      this.box(this.rig,[.7,chassis.bottom-mount.z,width],
        [mount.fore,(mount.z+chassis.bottom)/2,-Math.sign(mount.side)*(innerEdge+width/2)],'#496563');
    }
    this.box(this.rig,[5.7,.28,4.45],[-.25,top+.16,0],'#d6d7c0');
    for(const side of [-1,1])this.box(this.rig,[5.8,.42,.18],[-.25,top+.4,side*2.15],'#94aaa1');
    this.crate=this.box(this.rig,[2.8,1.35,1.9],[-.1,top+.98,0],'#db923a');
    this.box(this.crate,[.44,1.39,1.95],[0,0,0],'#f3cc75');
    for(const side of [-1,1])this.box(this.rig,[.14,.32,.6],[3.46,top-.4,side*1.15],'#dbf49d');
    this.labelSprites=legs.map(l=>this.tag(l.tag,l.color,1.0));
  }
  update(w:WalkState){
    this.rig.position.set(w.body.x,0,-w.body.y);this.rig.rotation.y=w.heading*Math.PI/180;
    this.crate.position.z=-w.load;
    this.crate.material.color.set(w.failure?'#a55035':'#db923a');
    this.supplied.visible=delivered(w);this.waiting.visible=!this.supplied.visible;
    for(const [i,limb] of this.limbs.entries()){
      const pose=legPose(w,i);
      const vector=(p:{x:number;y:number;z:number})=>new T.Vector3(p.x,p.z,-p.y);
      const a=vector(pose.anchor),b=vector(pose.ankle),knee=vector(pose.knee);
      const connect=(mesh:T.Mesh,from:T.Vector3,to:T.Vector3)=>{const d=to.clone().sub(from);mesh.position.copy(from).lerp(to,.5);mesh.scale.y=d.length();mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());};
      connect(limb.upper,a,knee);connect(limb.lower,knee,b);limb.knee.position.copy(knee);limb.pad.position.copy(b);limb.pad.scale.y=.14/.48;
      this.labelSprites[i].position.copy(knee).add(new T.Vector3(0,.95,0));
    }
  }
}
