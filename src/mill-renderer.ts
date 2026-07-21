import * as THREE from 'three';
import { NODES, routesFor, type MillState } from './model';

type Toggle = (index:number)=>void;

export class MillRenderer {
  readonly canvas: HTMLCanvasElement;
  private renderer?: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(34, 1, .1, 100);
  private routeGroup = new THREE.Group();
  private nodeMeshes: THREE.Mesh[] = [];
  private carriers: {mesh:THREE.Mesh,a:THREE.Vector3,b:THREE.Vector3,phase:number}[]=[];
  private raf=0; private last=performance.now(); private elapsed=0;
  private state: MillState;
  private toggle: Toggle;
  private ro?: ResizeObserver;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  constructor(canvas:HTMLCanvasElement,state:MillState,toggle:Toggle){
    this.canvas=canvas; this.state=state; this.toggle=toggle;
    if(!this.hasWebGL()){ this.fallback(); return; }
    try { this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'default'}); }
    catch { this.fallback(); return; }
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
    this.renderer.shadowMap.enabled=true; this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.scene.background=new THREE.Color(0xc6cbc7);
    this.scene.fog=new THREE.Fog(0xc6cbc7,28,48);
    this.camera.position.set(0,14.5,17.5); this.camera.lookAt(0,0,0);
    this.buildMachine(); this.scene.add(this.routeGroup); this.rebuild(state);
    this.ro=new ResizeObserver(()=>this.resize()); this.ro.observe(canvas); this.resize();
    canvas.addEventListener('pointerdown',this.onPointer);
    this.last=performance.now(); this.raf=requestAnimationFrame(this.frame);
  }

  private hasWebGL(){const c=document.createElement('canvas');return Boolean(c.getContext('webgl2')||c.getContext('webgl'));}
  private fallback(){
    const c=this.canvas.getContext('2d'); if(!c)return;
    const draw=()=>{const d=devicePixelRatio||1,w=this.canvas.clientWidth,h=this.canvas.clientHeight;this.canvas.width=w*d;this.canvas.height=h*d;c.scale(d,d);c.fillStyle='#174d66';c.fillRect(0,0,w,h);c.fillStyle='#f0efe5';c.font='700 22px monospace';c.fillText('TRUST RELIEF / STATIC PLAN',28,50);c.strokeStyle='#f6c900';c.lineWidth=8;routesFor(this.state).forEach(r=>{const a=NODES[r.a],b=NODES[r.b];c.beginPath();c.moveTo(w/2+a.x*w/20,h/2+a.z*h/14);c.lineTo(w/2+b.x*w/20,h/2+b.z*h/14);c.stroke();});};
    draw(); this.ro=new ResizeObserver(draw);this.ro.observe(this.canvas);
  }

  private buildMachine(){
    const hemi=new THREE.HemisphereLight(0xf8fbf0,0x355260,2.2);this.scene.add(hemi);
    const sun=new THREE.DirectionalLight(0xfff7d7,3.8);sun.position.set(-8,15,10);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);this.scene.add(sun);
    const bedMat=new THREE.MeshStandardMaterial({color:0x155872,roughness:.4,metalness:.68});
    const edgeMat=new THREE.MeshStandardMaterial({color:0x092f43,roughness:.34,metalness:.8});
    const ceramic=new THREE.MeshStandardMaterial({color:0xe9e8dc,roughness:.88,metalness:.04});
    const bed=new THREE.Mesh(new THREE.BoxGeometry(19,1,11.8),bedMat);bed.position.y=-.65;bed.receiveShadow=true;bed.castShadow=true;this.scene.add(bed);
    const plate=new THREE.Mesh(new THREE.BoxGeometry(16.4,.42,8.9),ceramic);plate.position.y=.05;plate.receiveShadow=true;plate.castShadow=true;this.scene.add(plate);
    for(const z of [-6.15,6.15]){const rail=new THREE.Mesh(new THREE.BoxGeometry(20,.72,.48),edgeMat);rail.position.set(0,-.05,z);rail.castShadow=true;this.scene.add(rail);}
    for(const x of [-9.65,9.65]){const rail=new THREE.Mesh(new THREE.BoxGeometry(.48,.72,12.7),edgeMat);rail.position.set(x,-.05,0);rail.castShadow=true;this.scene.add(rail);}
    const yellow=new THREE.MeshStandardMaterial({color:0xf2c400,roughness:.38,metalness:.56});
    for(const [x,z,r] of [[-8.3,-4.9,.15],[8.2,-4.8,-.12],[-8.1,4.9,-.1],[8.25,4.8,.14]] as number[][]){
      const clamp=new THREE.Group();const foot=new THREE.Mesh(new THREE.BoxGeometry(1.35,.66,1.05),yellow);foot.castShadow=true;clamp.add(foot);const screw=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,.65,16),edgeMat);screw.rotation.z=Math.PI/2;screw.position.set(0,.45,0);clamp.add(screw);clamp.position.set(x,.25,z);clamp.rotation.y=r;this.scene.add(clamp);
    }
    const boltGeo=new THREE.CylinderGeometry(.12,.12,.13,12),boltMat=new THREE.MeshStandardMaterial({color:0xc8d0ce,metalness:.9,roughness:.2});
    for(let x=-8;x<=8;x+=2){for(const z of [-5.72,5.72]){const b=new THREE.Mesh(boltGeo,boltMat);b.position.set(x,.12,z);this.scene.add(b);}}
    const grid=new THREE.GridHelper(16,32,0x7d827d,0xb9b8ae);grid.position.y=.27;this.scene.add(grid);
  }

  rebuild(state:MillState){
    this.state=state;
    while(this.routeGroup.children.length){const o=this.routeGroup.children.pop() as THREE.Mesh;o.geometry?.dispose();if(o.material && !Array.isArray(o.material))o.material.dispose();}
    this.nodeMeshes=[];this.carriers=[];
    const routeMat=new THREE.MeshStandardMaterial({color:0xf7f3df,roughness:.72,metalness:.03});
    const routeEdge=new THREE.MeshStandardMaterial({color:0xd7652f,roughness:.56,metalness:.2});
    routesFor(state).forEach((r,i)=>{
      const a=NODES[r.a],b=NODES[r.b],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz),angle=Math.atan2(dz,dx),height=.22+r.latency/80,width=.16+r.trust/150;
      const bar=new THREE.Mesh(new THREE.BoxGeometry(len,height,width),routeMat.clone());bar.position.set((a.x+b.x)/2,.29+height/2,(a.z+b.z)/2);bar.rotation.y=-angle;bar.castShadow=true;bar.receiveShadow=true;this.routeGroup.add(bar);
      const seam=new THREE.Mesh(new THREE.BoxGeometry(len+.08,.055,.075),routeEdge.clone());seam.position.set(bar.position.x,.3+height,bar.position.z);seam.rotation.y=-angle;this.routeGroup.add(seam);
      const puck=new THREE.Mesh(new THREE.CylinderGeometry(.18,.22,.16,18),new THREE.MeshStandardMaterial({color:0x19272b,metalness:.7,roughness:.28}));puck.position.y=.46+height;this.routeGroup.add(puck);
      this.carriers.push({mesh:puck,a:new THREE.Vector3(a.x,puck.position.y,a.z),b:new THREE.Vector3(b.x,puck.position.y,b.z),phase:i/Math.max(1,routesFor(state).length)});
    });
    const activeMat=()=>new THREE.MeshStandardMaterial({color:0xf2c400,roughness:.34,metalness:.58});
    NODES.forEach((n,i)=>{const g=new THREE.Group();const pin=new THREE.Mesh(new THREE.CylinderGeometry(.38,.48,.65,24),activeMat());pin.position.y=.75;pin.castShadow=true;pin.userData.nodeIndex=i;g.add(pin);const ring=new THREE.Mesh(new THREE.TorusGeometry(.58,.1,10,28),new THREE.MeshStandardMaterial({color:state.active[i]?0x173947:0x7b8584,metalness:.8,roughness:.28}));ring.rotation.x=Math.PI/2;ring.position.y=.48;ring.userData.nodeIndex=i;g.add(ring);g.position.set(n.x,0,n.z);g.scale.setScalar(state.active[i]?1:.72);this.routeGroup.add(g);this.nodeMeshes.push(pin,ring);});
  }

  private onPointer=(e:PointerEvent)=>{if(!this.renderer)return;const r=this.canvas.getBoundingClientRect();this.pointer.set(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1);this.raycaster.setFromCamera(this.pointer,this.camera);const hit=this.raycaster.intersectObjects(this.nodeMeshes,false)[0];if(hit)this.toggle(Number(hit.object.userData.nodeIndex));};
  private frame=(now:number)=>{const dt=Math.min(.05,(now-this.last)/1000);this.last=now;this.elapsed+=dt;const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;this.carriers.forEach((c,i)=>{const t=reduced?c.phase:(this.elapsed*.12+c.phase)%1;c.mesh.position.lerpVectors(c.a,c.b,t);c.mesh.rotation.y=this.elapsed+i;});this.renderer?.render(this.scene,this.camera);this.raf=requestAnimationFrame(this.frame);};
  private resize(){if(!this.renderer)return;const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(!w||!h)return;this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
  png(){return new Promise<Blob>((resolve,reject)=>this.canvas.toBlob(b=>b?resolve(b):reject(new Error('png export failed')),'image/png'));}
  destroy(){cancelAnimationFrame(this.raf);this.ro?.disconnect();this.canvas.removeEventListener('pointerdown',this.onPointer);this.renderer?.dispose();}
}
