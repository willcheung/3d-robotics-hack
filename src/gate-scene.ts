import * as THREE from 'three';
import {gateSide,yard,type GateLevel,type GateTrace} from './gate-model.ts';

const width=yard.xMax-yard.xMin,depth=2*yard.yMax,center=(yard.xMin+yard.xMax)/2;
function asphalt(side:number){
  const c=document.createElement('canvas');c.width=980;c.height=1060;
  const ctx=c.getContext('2d')!,scale=c.width/width;
  const x=(m:number)=>(m-yard.xMin)*scale,y=(m:number)=>(yard.yMax-m)*scale;
  ctx.fillStyle='#4b5858';ctx.fillRect(0,0,c.width,c.height);
  ctx.strokeStyle='#5a6868';ctx.lineWidth=2;
  for(let m=-3;m<4;m++){
    ctx.beginPath();ctx.moveTo(x(m),0);ctx.lineTo(x(m),c.height);ctx.stroke();
    ctx.beginPath();ctx.moveTo(0,y(m));ctx.lineTo(c.width,y(m));ctx.stroke();
  }
  ctx.strokeStyle='#e8c47a';ctx.lineWidth=6;ctx.strokeRect(12,12,c.width-24,c.height-24);
  function label(text:string,px:number,py:number,color:string,size:number){
    ctx.save();ctx.translate(x(px),y(py));ctx.rotate(Math.PI/2);ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+size+'px sans-serif';ctx.fillText(text,0,0);ctx.restore();
  }
  ctx.strokeStyle='#e3e9d8';ctx.lineWidth=5;ctx.strokeRect(x(-.47),y(.39),.94*scale,.78*scale);
  label('START',-.73,0,'#f1f1da',39);
  ctx.beginPath();ctx.moveTo(x(.55),y(.13));ctx.lineTo(x(.73),y(0));ctx.lineTo(x(.55),y(-.13));ctx.stroke();
  const gy=side*yard.gateY;
  ctx.beginPath();ctx.setLineDash([20,12]);ctx.strokeStyle='#fff1a8';ctx.lineWidth=10;
  ctx.moveTo(x(yard.posts[0]),y(gy));ctx.lineTo(x(yard.posts[1]),y(gy));ctx.stroke();ctx.setLineDash([]);
  label('GATE',1.04,gy+.32*side,'#fff2b6',41);
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;return new THREE.MeshStandardMaterial({map,roughness:1});
}
export class GateYard {
  root=new THREE.Group();
  private deck=new THREE.Mesh(new THREE.PlaneGeometry(width,depth));
  private paint=[asphalt(1),asphalt(-1)];
  private posts=new THREE.Group();
  private dots=new THREE.InstancedMesh(new THREE.CircleGeometry(.027,12),new THREE.MeshBasicMaterial({color:'#9af7f4'}),510);
  private matrix=new THREE.Matrix4().makeRotationX(-Math.PI/2);
  constructor(){
    const base=new THREE.Mesh(new THREE.BoxGeometry(width,.18,depth),new THREE.MeshStandardMaterial({color:'#385450'}));
    base.position.set(center,.455,0);this.deck.position.set(center,.55,0);this.deck.rotation.x=-Math.PI/2;this.deck.receiveShadow=true;
    const orange=new THREE.MeshStandardMaterial({color:'#ff762c'}),white=new THREE.MeshStandardMaterial({color:'#fff0c7'});
    for(const x of yard.posts){
      const cone=new THREE.Group();cone.position.set(x,.55,0);
      const foot=new THREE.Mesh(new THREE.CylinderGeometry(yard.radius,yard.radius,.035,16),orange);foot.position.y=.018;
      const body=new THREE.Mesh(new THREE.CylinderGeometry(.018,.095,.32,20),orange);body.position.y=.19;
      const band=new THREE.Mesh(new THREE.CylinderGeometry(.048,.062,.055,20),white);band.position.y=.20;
      cone.add(foot,body,band);body.castShadow=true;this.posts.add(cone);
    }
    this.dots.frustumCulled=false;this.dots.count=0;
    this.root.add(base,this.deck,this.posts,this.dots);
  }
  update(level:GateLevel,trace:GateTrace){
    const side=gateSide(level);this.posts.position.z=-side*yard.gateY;
    this.deck.material=this.paint[side===1?0:1];
    this.dots.count=Math.min(trace.trail.length,this.dots.instanceMatrix.count);
    for(let i=0;i<this.dots.count;i++){
      const [x,y]=trace.trail[i];this.dots.setMatrixAt(i,this.matrix.setPosition(x,.556,-y));
    }
    this.dots.instanceMatrix.needsUpdate=true;
  }
}
