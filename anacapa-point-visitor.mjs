import {GLTFLoader} from './assets/snow-trek-pr7/vendor/loaders/GLTFLoader.js';
import {trailSun} from './trail-sky.mjs';

// A reconstructed day visitor looks across the western strait from the public side of the ties.
const east=-204.65,south=81.7,bearing=-1.19;
const modelUrl=new URL('./assets/national-trails/anacapa-crossing/point-visitor.glb',import.meta.url).href;
function cameraBody(T){
  const group=new T.Group(),mat=new T.MeshStandardMaterial({color:0x303637,roughness:.68});
  const grip=new T.Mesh(new T.BoxGeometry(.143,.092,.061),mat);group.add(grip);
  const barrel=new T.Mesh(new T.CylinderGeometry(.032,.036,.060,12),mat);
  barrel.rotation.x=Math.PI/2;barrel.position.z=.051;group.add(barrel);
  return group;
}
function contactShadow(T,root,sample){
  const sun=trailSun(T,'anacapa-crossing'),h=Math.hypot(sun.x,sun.z),dx=-sun.x/h,dz=-sun.z/h,length=1.70*h/sun.y;
  const g=new T.PlaneGeometry(1,1,5,10),uv=g.attributes.uv,p=g.attributes.position;
  const canvas=document.createElement('canvas');canvas.width=64;canvas.height=128;
  const c=canvas.getContext('2d');c.fillStyle='#252a2b';c.shadowColor='#252a2b';c.shadowBlur=3;
  function oval(x,y,w,h){c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();}
  oval(32,60,10,28);oval(32,25,6.2,8);oval(24,93,4.0,19);oval(39,93,4.4,19);oval(43,52,6,10);
  const tex=new T.CanvasTexture(canvas),m=new T.MeshBasicMaterial({map:tex,opacity:.26,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const mesh=new T.Mesh(g,m);mesh.renderOrder=2;root.add(mesh);mesh.visible=false;
  for(let i=0;i<p.count;i++){
    const across=(uv.getX(i)-.5)*1.36,along=(uv.getY(i)-.13)*length/.71;
    const x=east+dx*along+dz*across,z=south+dz*along-dx*across;p.setXYZ(i,x,sample(x,z)+.040,z);
  }
  g.computeBoundingSphere();return mesh;
}
export function pointVisitor(T,root,sample){
  const visitor=new T.Group();visitor.position.set(east,sample(east,south),south);visitor.rotation.y=bearing;root.add(visitor);
  const gear=cameraBody(T);visitor.add(gear);
  function fitBoots(mesh){
    const p=mesh.geometry.attributes.position,ground=visitor.position.y,c=Math.cos(bearing),s=Math.sin(bearing),gap=[Infinity,Infinity];
    for(let i=0;i<p.count;i++){
      const y=p.getY(i);if(y>.21)continue;
      const x=p.getX(i),z=p.getZ(i),side=Number(x>0),height=sample(east+x*c+z*s,south-x*s+z*c);
      if(Number.isFinite(height))gap[side]=Math.min(gap[side],ground+y-height);
    }
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),offset=gap[Number(p.getX(i)>0)];if(y<.45&&Number.isFinite(offset))
        p.setY(i,y-offset*(1-T.MathUtils.smoothstep(y,.19,.45)));
    }
    p.needsUpdate=true;
  }
  const fabric=new T.MeshStandardMaterial({color:0x726348,roughness:.95,side:T.DoubleSide});
  const profile=[[.015,.045],[.07,.042],[.10,.019],[.105,-.004],[.14,-.017],[.158,-.026],[.154,-.030],[.104,-.011]];
  const brim=new T.Mesh(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),28),fabric);
  brim.position.set(-.005,1.676,-.045);brim.scale.z=1.1;visitor.add(brim);
  const shadow=contactShadow(T,root,sample);visitor.visible=false;
  let mesh=null,loading=false,disposed=false,retry=0;
  function free(node){
    const geos=new Set(),mats=new Set(),textures=new Set();
    node.traverse(q=>{if(q.geometry)geos.add(q.geometry);for(const m of [q.material].flat().filter(Boolean)){mats.add(m);if(m.map)textures.add(m.map);}});
    for(const set of [geos,mats,textures])for(const resource of set)resource.dispose();
  }
  async function load(){
    loading=true;
    try{
      const {scene}=await new GLTFLoader().loadAsync(modelUrl);
      if(disposed){free(scene);return;}
      mesh=scene.getObjectByName('Photographer');fitBoots(mesh);visitor.add(scene);
    }catch{retry=performance.now()+15000;}finally{loading=false;}
  }
  function update({foot,elapsed,zoom}){
    const near=zoom<165&&Math.hypot(foot[0]-east,foot[2]-south)<70;
    if(near&&!mesh&&!loading&&!disposed&&performance.now()>retry)load();
    visitor.visible=shadow.visible=Boolean(near&&mesh&&!disposed);if(!visitor.visible)return;
    const cycle=elapsed%143,start=cycle>=96?96:cycle>=38?38:1,phase=cycle-start;
    const t=T.MathUtils.smoothstep(phase,0,2.5)*(1-T.MathUtils.smoothstep(phase,9,12));
    mesh.morphTargetInfluences[0]=1-Math.abs(t*2-1);mesh.morphTargetInfluences[1]=Math.max(0,t*2-1);
    gear.position.set(-.017,.94+.54*t+.016,.25+.105*(1-Math.abs(t*2-1))-.017*t);gear.rotation.x=.22*(1-t);
  }
  function blocked(x,z,padding){return Boolean(mesh)&&Math.hypot(x-east,z-south)<.23+padding;}
  return {update,blocked,dispose(){disposed=true;free(visitor);free(shadow);visitor.removeFromParent();shadow.removeFromParent();}};
}
