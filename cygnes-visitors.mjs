import {GLTFLoader} from './assets/snow-trek-pr7/vendor/loaders/GLTFLoader.js';
import {trailSun} from './trail-sky.mjs';
import {framePoint} from './ten-trail-scenes-geometry.mjs';
const visitors=[
  [38,96,1.16,-1.58,4],
  [103,168,.91,1.52,41],
  [214,283,1.38,-1.35,18],
  [332,412,1.12,1.55,48],
  [438,470,.84,-7.35,12],
  [547,613,1.24,1.37,31],
  [644,714,1.01,-1.44,3]
];
function skinInstance(T,source){
  const clone=source.clone(true),original=[],copies=[];
  source.traverse(m=>original.push(m));clone.traverse(m=>copies.push(m));const remap=new Map(original.map((m,i)=>[m,copies[i]]));
  for(let i=0;i<copies.length;i++){const q=copies[i],r=original[i];if(!q.isSkinnedMesh)continue;
    const s=r.skeleton;q.bind(new T.Skeleton(s.bones.map(b=>remap.get(b)),s.boneInverses.map(m=>m.clone())),r.bindMatrix.clone());q.frustumCulled=false;}
  return clone;
}
function contactShadow(T){
 const canvas=document.createElement('canvas');canvas.width=64;canvas.height=128;
 const c=canvas.getContext('2d');c.fillStyle='#282b28';c.shadowColor='#282b28';c.shadowBlur=2.4;
 function oval(x,y,a,b){c.beginPath();c.ellipse(x,y,a,b,0,0,2*Math.PI);c.fill();}
 oval(31,21,6.4,8);oval(31,47,11,24);oval(23,52,5.0,16);oval(41,54,4.1,17);
 oval(26,85,4.7,23);oval(37,84,5.0,21);oval(27,106,5.3,5.0);oval(36,102,5,4.4);
 const tex=new T.CanvasTexture(canvas);
 return {tex,material:new T.MeshBasicMaterial({map:tex,opacity:.27,transparent:true,depthWrite:false,
   polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),geometry:new T.PlaneGeometry(1,1)};
}
export function walkers(ctx){
 const T=ctx.T,actors=[],sources=[],shadow=contactShadow(T),sun=trailSun(T,'cygnes');
 const len=1.72*Math.hypot(sun.x,sun.z)/sun.y,dir=Math.atan2(-sun.x,-sun.z);
 let disposed=false,loading;
 function disposeSource(scene){
   const owned=new Set();
   scene.traverse(q=>{if(q.geometry)owned.add(q.geometry);if(q.skeleton)owned.add(q.skeleton);
     for(const m of [q.material].flat().filter(Boolean)){owned.add(m);for(const t of Object.values(m))if(t?.isTexture)owned.add(t);}});
   for(const item of owned)item.dispose();
 }
 ctx.resources.push(shadow.geometry,shadow.material,shadow.tex,{dispose(){disposed=true;
   for(const a of actors){a.mix.stopAllAction();a.mix.uncacheRoot(a.model);a.model.traverse(n=>n.skeleton?.dispose());a.root.removeFromParent();a.shade.removeFromParent();}
   for(const source of sources)disposeSource(source);actors.length=0;sources.length=0;}});
 function load(){
   loading=Promise.all(['m','f'].map(async (kind,index)=>{
     const gltf=await new GLTFLoader().loadAsync(new URL('./assets/cygnes-visitors/promeneur-'+kind+'.glb',import.meta.url).href);
     if(disposed){disposeSource(gltf.scene);return;}
     sources.push(gltf.scene);
     for(let i=index;i<visitors.length;i+=2){
       const spec=visitors[i],model=skinInstance(T,gltf.scene);
       model.scale.setScalar(.01*(.965+.017*(i%4)));
       const root=new T.Group();root.name='Promeneur '+(i+1);root.add(model);ctx.root.add(root);
       const shade=new T.Mesh(shadow.geometry,shadow.material);shade.rotation.set(-Math.PI/2,0,Math.PI+dir,'YXZ');
       shade.scale.set(1.20,len*1.48,1);shade.renderOrder=2;ctx.root.add(shade);
       const mix=new T.AnimationMixer(model);mix.clipAction(gltf.animations[0]).play();
       root.visible=shade.visible=false;actors.push({model,root,mix,shade,spec});
     }
   })).catch(e=>console.warn('Paris walkers',e));
 }
 return function update({foot,elapsed=0,zoom=4}){
   if(!loading&&zoom<190)load();for(const actor of actors){
    const {root,mix,spec}=actor,[lo,hi,rate,side,offset]=spec,travel=(hi-lo)/rate,rest=5.2+offset%7,period=2*(travel+rest),time=(elapsed+offset)%period;
    const back=time>=travel+rest,t=back?time-travel-rest:time,dist=Math.min(travel,t)*rate,progress=back?hi-dist:lo+dist;
    const onBank=spec===visitors[4],f=ctx.frame(progress);
    const lateral=onBank?side-1.28*((progress-lo)/(hi-lo))**2:side+.12*Math.sin(progress*.105);
    const p=framePoint(f,lateral);
    actor.shade.visible=root.visible=zoom<250&&(!foot||Math.hypot(p[0]-foot[0],p[2]-foot[2])<170);if(!root.visible)continue;
    const walkTime=Math.min(t,travel),pause=Math.min(1,Math.max(0,(t-travel)/1.6));
    root.position.set(...p);
    actor.shade.position.set(p[0]+Math.sin(dir)*len*.46,p[1]+.038,p[2]+Math.cos(dir)*len*.46);
    if(onBank){
      // A local stroll along the open bank, independent of the simulated train.
      // At the downstream end turn toward the river, then turn back to leave.
      const wait=t-travel,u=Math.max(0,Math.min(1,wait/1.6)),v=Math.max(0,Math.min(1,(wait-rest+1.6)/1.6));
      root.rotation.y=f.yaw+(back?-Math.PI:0)-(back?-1:1)*Math.PI*.5*(u+v);
    }else root.rotation.y=f.yaw+(back?Math.PI:0)+pause*Math.PI;
    mix.setTime(walkTime*rate*1.06+offset);
   }
 };
}
