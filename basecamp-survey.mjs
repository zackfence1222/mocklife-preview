import {loadCampHorizon} from './camp-photographic-horizon.mjs';
import {surveyBuffer} from './survey-buffer.mjs';
// A registered local camp in metres. Local -Z is the departure aisle. The video
// does not provide a geographic camera solution; only the route anchor is surveyed.
import {createCampAisleGuide} from './basecamp-aisle.mjs';
import {loadCampGroundFinish} from './basecamp-ground-finish.mjs';
const assets=new URL('./assets/camp-v05/',import.meta.url);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=t=>t*t*(3-2*t);

export function registerCamp(meta,heights,route,oldGround,horizon=null,rockAt=null){
 const grid=meta.grid,entry=route.at(0),ahead=route.at(28);
 const length=Math.hypot(ahead.x-entry.x,ahead.z-entry.z);
 const s=-(ahead.x-entry.x)/length,c=-(ahead.z-entry.z)/length;
 const yaw=Math.atan2(s,c),arrivalZ=18;
 if(heights.length!==grid.rows*grid.cols||grid.stepM<=0||grid.diagonal!=='00-11'||length<1)throw Error('营地高程与坐标清单不一致');
 function local(x,z){const dx=x-entry.x,dz=z-entry.z;return [c*dx-s*dz,arrivalZ+s*dx+c*dz];}
 function world(x,z){return [entry.x+c*x+s*(z-arrivalZ),entry.z-s*x+c*(z-arrivalZ)];}
 function height(x,z){
  const u=clamp((x-grid.xMin)/grid.stepM,0,grid.cols-1),v=clamp((grid.zMax-z)/grid.stepM,0,grid.rows-1);
  const i=Math.min(grid.cols-2,Math.floor(u)),j=Math.min(grid.rows-2,Math.floor(v)),a=u-i,b=v-j,k=i+j*grid.cols;
  const h00=heights[k],h10=heights[k+1],h01=heights[k+grid.cols],h11=heights[k+grid.cols+1];
  return grid.heightOffsetM+grid.heightScaleM*(b<=a?h00+(h10-h00)*a+(h11-h10)*b:h00+(h01-h00)*b+(h11-h01)*a);
 }
 const y0=oldGround(entry.x,entry.z)-height(0,arrivalZ);
 const boxes=meta.tents.map(box=>({...box,c:Math.cos(box.yaw),s:Math.sin(box.yaw)}));
 function solidXYZ(x,z,worldY,radius=.24){
  if(Math.abs(x-entry.x)>94||Math.abs(z-entry.z)>94)return false;
  const [lx,lz]=local(x,z);
  return !!rockAt?.(lx,lz,worldY,radius)||boxes.some(b=>{
   if(Number.isFinite(worldY)&&Math.abs(worldY-y0-b.center[1])>b.halfExtents[1]+radius)return false;
   const dx=lx-b.center[0],dz=lz-b.center[2];
   return Math.abs(b.c*dx-b.s*dz)<b.halfExtents[0]+radius&&Math.abs(b.s*dx+b.c*dz)<b.halfExtents[2]+radius;
  });
 }
 function sample(x,z,base){
  if(Math.abs(x-entry.x)>210||Math.abs(z-entry.z)>210)return base;
  const [lx,lz]=local(x,z),edge=Math.max(-32-lx,lx-32,-36-lz,lz-28,0);
  if(horizon && edge>0){
   const r=Math.hypot(lx,lz+4);
   if(r>=165)return base;
   const outer=horizon.sample(lx,lz);
   if(Number.isFinite(outer)){
    const collar=smooth(clamp(edge/8,0,1));
    const innerH=y0+height(lx,lz);
    const outerH=y0+outer;
    const blendedCamp=innerH+(outerH-innerH)*collar;
    const farBlend=smooth(clamp((r-85)/80,0,1));
    return base+(blendedCamp-base)*(1-farBlend);
   }
  }
  if(edge>=14)return base;
  return base+(y0+height(lx,lz)-base)*(1-smooth(edge/14));
 }
 function safeStart(p){
  if(!solidXYZ(p[0],p[2]))return p;
  // A save from the previous tent layout can be inside a newly placed tent.
  for(let radius=.4;radius<=12;radius+=.4)for(let k=0;k<24;k++){
   const a=k*Math.PI/12,x=p[0]+radius*Math.cos(a),z=p[2]+radius*Math.sin(a);
   if(!solidXYZ(x,z,undefined,.43))return [x,sample(x,z,oldGround(x,z)),z];
  }
  return [entry.x,y0+height(0,arrivalZ),entry.z];
 }
 function walkingHeight(x,z){
  if(x>=-32&&x<=32&&z>=-36&&z<=28)return y0+height(x,z);
  const [wx,wz]=world(x,z);return sample(wx,wz,oldGround(wx,wz));
 }
 const messTent=boxes.find(box=>box.name?.startsWith("MESS "));
 return {entry,local,world,y0,c,s,yaw,solidXYZ,sample,safeStart,walkingHeight,messTent};
}

function free(root){
 if(!root)return;const textures=new Set(),materials=new Set(),geometries=new Set();
 root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.isInstancedMesh)o.dispose();
  for(const m of [o.material].flat())if(m){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}
 });
 geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>{t.image?.close?.();t.dispose();});
 root.removeFromParent();
}

export async function loadRegisteredBasecamp(T,GLTFLoader,route,oldGround,signal){
 const ctrl=new AbortController();const cancel=()=>ctrl.abort();signal.addEventListener('abort',cancel,{once:true});if(signal.aborted)cancel();
 async function get(file){const response=await fetch(new URL(file,assets),{signal:ctrl.signal,cache:'force-cache'});if(!response.ok)throw Error('营地资源未载入 '+file);return response;}
 let root=null,finish=null,horizon=null,closed=false;
 const tasks=[get('collision.json').then(r=>r.json()),get('height.i16').then(r=>r.arrayBuffer()),
  get('camp.glb.gz').then(r=>surveyBuffer(r,true)).then(b=>new GLTFLoader().parseAsync(b,assets.href)).then(g=>{
   if(closed||ctrl.signal.aborted){free(g.scene);throw new DOMException('已退出营地','AbortError');}root=g.scene;
   }),loadCampGroundFinish(T,assets,ctrl.signal).then(surface=>{
   if(closed||ctrl.signal.aborted){surface.dispose();throw new DOMException('已退出营地','AbortError');}finish=surface;
  }),loadCampHorizon(T,assets,ctrl.signal).then(layer=>{
   if(closed||ctrl.signal.aborted){layer?.dispose();throw new DOMException('已退出营地','AbortError');}horizon=layer;
  }).catch(e=>{if(ctrl.signal.aborted)throw e;console.warn('营地实景暂未载入',e);})];
 try{
  const [meta,buffer]=await Promise.all(tasks);
  if(signal.aborted)throw new DOMException('已退出营地','AbortError');
  const f=registerCamp(meta,new Int16Array(buffer),route,oldGround,horizon,finish.rockAt),origin=f.world(0,0);
  root.position.set(origin[0],f.y0,origin[1]);root.rotation.y=f.yaw;root.updateMatrixWorld(true);
  root.traverse(o=>{
   if(!o.isMesh)return;
   o.receiveShadow=true;
   if(o.geometry&&!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();
   const cloth=o.material;
   const matName=cloth?.name||'';
   const nodeName=o.userData?.name||o.name||'';
   const isPrayerFlag=matName.startsWith('Prayer flag ');
   const skipShadow=
    isPrayerFlag||
    /guyline|rope|peg/i.test(matName)||
    /ground|snow|floor|surface/i.test(matName)||
    /ground|snow|floor/i.test(nodeName)||
    /^small[\s_]rock/i.test(nodeName);
   const radius=(o.geometry?.boundingSphere?.radius??0)*Math.max(Math.abs(o.scale.x),Math.abs(o.scale.y),Math.abs(o.scale.z));
   o.castShadow=!skipShadow&&radius>=.35;
   // Each flag colour is one batched GLB primitive. Fade the individual
   // fragment next to the lens, so the rest of the line stays in the valley.
   if(!isPrayerFlag)return;
   cloth.transparent=true;cloth.depthWrite=false;cloth.forceSinglePass=true;
   cloth.customProgramCacheKey=()=> 'camp-prayer-cloth-camera-clearance';
   cloth.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <alphamap_fragment>',
      '#include <alphamap_fragment>\n diffuseColor.a*=smoothstep(.84,2.05,length(vViewPosition));');
   };
  });
  finish.bind(root,f);
  const moodUniforms={
   uCampBlizzard:{value:0},
   uCampAlpenglow:{value:0},
   uCampStormColor:{value:new T.Color(.70,.76,.82)},
  };
  const moodPatched=new WeakSet();
  function patchCampMood(mat){
   if(!mat||moodPatched.has(mat)||mat.isShaderMaterial)return;
   moodPatched.add(mat);
   const prior=mat.onBeforeCompile,priorKey=mat.customProgramCacheKey.bind(mat),baseKey=priorKey();
   mat.customProgramCacheKey=()=>baseKey+'-camp-mood-v1';
   mat.onBeforeCompile=function(shader,renderer){
    prior.call(this,shader,renderer);
    Object.assign(shader.uniforms,moodUniforms);
    if(shader.fragmentShader.includes('uCampBlizzard'))return;
    shader.vertexShader='varying float campMoodDist;\n'+shader.vertexShader.replace(
     '#include <project_vertex>',
     '#include <project_vertex>\ncampMoodDist=length(mvPosition.xyz);');
    shader.fragmentShader='varying float campMoodDist;uniform float uCampBlizzard,uCampAlpenglow;uniform vec3 uCampStormColor;\n'+shader.fragmentShader.replace(
     '#include <opaque_fragment>',
     `if(uCampAlpenglow>.001){
       outgoingLight*=mix(vec3(1.),vec3(1.28,.90,.62),uCampAlpenglow*.68);
       outgoingLight+=vec3(.055,.024,.005)*uCampAlpenglow;
      }
      if(uCampBlizzard>.001){
       float stormFog=clamp((1.-exp(-campMoodDist*.034*uCampBlizzard))*.74+uCampBlizzard*.14,0.,.86);
       float cLuma=dot(outgoingLight,vec3(.2126,.7152,.0722));
       vec3 muted=mix(outgoingLight,vec3(cLuma),uCampBlizzard*.40);
       outgoingLight=mix(muted,uCampStormColor,stormFog);
      }
      #include <opaque_fragment>`);
   };
   mat.needsUpdate=true;
  }
  root.traverse(o=>{
   if(!o.isMesh)return;
   for(const m of [o.material].flat())patchCampMood(m);
  });
  const lightDirection=new T.Vector3(.34*f.c+.04*f.s,.94,-.34*f.s+.04*f.c).normalize();
  const warm=new T.Color(1,.96,.90),skyTint=new T.Color(.60,.68,.78),groundTint=new T.Color(.32,.30,.28);
  const sunsetSun=new T.Color(1,.58,.24),sunsetSky=new T.Color(.84,.58,.46),sunsetGround=new T.Color(.46,.31,.24);
  const stormSky=new T.Color(.70,.76,.82),stormGround=new T.Color(.48,.52,.56);
  const aimed=new T.Vector3();
  let campSpatial=1;
  function matchLight(sky,light,weight){
   const cover=sky.uniforms.cwmCloudCover.value;
   const el=light?.solarAltitudeDeg??14;
   const az=light?.solarAzimuthDeg??120;
   const blizz=smooth(clamp((cover-.34)/.36,0,1));
   const alpenglow=smooth(clamp((az-235)/35,0,1))*smooth(clamp((el-6.2)/2.2,0,1))*(1-smooth(clamp((el-11.4)/3.4,0,1)))*(1-blizz*.85);
   const moodGate=campSpatial;
   const dayLvl=sky.uniforms.daylightLevel?.value??1;
   moodUniforms.uCampBlizzard.value=blizz*moodGate;
   moodUniforms.uCampAlpenglow.value=alpenglow*moodGate;
   moodUniforms.uCampStormColor.value.copy(sky.uniforms.horizon.value).lerp(stormSky,.18*dayLvl).multiplyScalar(.82+.22*dayLvl);
   if(!(weight>0))return;
   // Strong warm low-angle sunset glow on Base Camp tents & moraine during 日落金山!
   if(alpenglow>.01){
    const g=weight*alpenglow;
    aimed.copy(sky.sun.target.position).addScaledVector(sky.uniforms.sunDir.value,160);
    aimed.y=Math.max(aimed.y,sky.sun.target.position.y+46);
    sky.sun.position.lerp(aimed,g*.65);
    sky.sun.color.lerp(sunsetSun,g*.78);
    sky.sun.intensity+=(3.4-sky.sun.intensity)*g*.52;
    sky.skyLight.color.lerp(sunsetSky,g*.72);
    sky.skyLight.groundColor.lerp(sunsetGround,g*.75);
   }else if(blizz>.05){
    // Cohesive overcast blizzard bounce inside Base Camp so tents & rocks sit naturally inside whiteout!
    const b=weight*blizz;
    sky.sun.intensity*=1-.42*b;
    sky.skyLight.color.lerp(stormSky,b*.78);
    sky.skyLight.groundColor.lerp(stormGround,b*.72);
    sky.skyLight.intensity+=(1.05-sky.skyLight.intensity)*b*.5;
   }else{
    // Only gently harmonize light angle/intensity in clear high sun; preserve twilight!
    const highSun=smooth(clamp((el-14)/22,0,1))*(1-smooth(clamp((cover-.28)/.35,0,1)));
    const amount=weight*highSun*.32;
    if(amount<.005)return;
    aimed.copy(sky.sun.target.position).addScaledVector(lightDirection,160);
    sky.sun.position.lerp(aimed,amount);
    sky.sun.color.lerp(warm,amount*.5);sky.sun.intensity+=(2.3*(1-.44*cover)-sky.sun.intensity)*amount;
    sky.skyLight.color.lerp(skyTint,amount*.5);sky.skyLight.groundColor.lerp(groundTint,amount*.5);
   }
  }
  // The host's generic roadside stones would occupy the surveyed camp twice,
  // sometimes adding collision to a passage that is open in the v05 scene.
  function ownsRockDressing(x,z){
   const [lx,lz]=f.local(x,z);
   return horizon?Math.hypot(lx,lz+4)<165:(Math.abs(lx)<=32&&Math.abs(lz+4)<=32);
  }
  let camCachePx=Infinity,camCachePy=Infinity,camCachePz=Infinity;
  let camCacheCx=Infinity,camCacheCy=Infinity,camCacheCz=Infinity;
  let camCacheClearance=Infinity,camCacheHit=false,camCacheHitX=0,camCacheHitY=0,camCacheHitZ=0;
  return {...f,finish,horizon,matchLight,ownsRockDressing,guide:occupied=>createCampAisleGuide(f,route,occupied),attach(scene,immediate=false){scene.add(root);horizon?.attach(scene,f,finish,immediate);},maskGround(m){horizon?.maskGeographicGround(m,f);},solidAt(x,z){return f.solidXYZ(x,z);},
   update(pos,zoom){
    finish.update(pos,zoom);
    const dist=Math.hypot(pos[0]-f.entry.x,pos[2]-f.entry.z);
    root.visible=zoom<3300&&dist<Math.max(200,zoom*2.5);
    campSpatial=(1-smooth(clamp((dist-75)/85,0,1)))*(1-smooth(clamp((zoom-55)/35,0,1)));
    if(campSpatial<=.0001){moodUniforms.uCampBlizzard.value=0;moodUniforms.uCampAlpenglow.value=0;}
   },
   clearCamera(camera,pos,view){
    if(view.zoom>20||!root.visible)return Infinity;
    const end=camera.position;
    const dpx=pos[0]-camCachePx,dpy=pos[1]-camCachePy,dpz=pos[2]-camCachePz;
    const dcx=end.x-camCacheCx,dcy=end.y-camCacheCy,dcz=end.z-camCacheCz;
    if(dpx*dpx+dpy*dpy+dpz*dpz<1.6e-5&&dcx*dcx+dcy*dcy+dcz*dcz<1.6e-5){
     if(camCacheHit){
      end.set(camCacheHitX,camCacheHitY,camCacheHitZ);
      if(camCacheClearance<1.3){
       const cp=Math.cos(view.pitch);
       camera.lookAt(end.x+Math.sin(view.yaw)*cp,end.y+Math.sin(view.pitch),end.z+Math.cos(view.yaw)*cp);
      }
      camera.updateMatrixWorld();
     }
     return camCacheClearance;
    }
    camCachePx=pos[0];camCachePy=pos[1];camCachePz=pos[2];
    camCacheCx=end.x;camCacheCy=end.y;camCacheCz=end.z;
    const sx=pos[0],sy=pos[1]+1.55,sz=pos[2];
    const dx=end.x-sx,dy=end.y-sy,dz=end.z-sz,len=Math.hypot(dx,dy,dz),n=Math.ceil(len/.20);
    for(let k=1;k<=n;k++){const t=k/n;if(f.solidXYZ(sx+dx*t,sz+dz*t,sy+dy*t,.12)){
     const a=Math.max(0,(k-1)/n);
     camCacheHitX=sx+dx*a;camCacheHitY=sy+dy*a;camCacheHitZ=sz+dz*a;
     end.set(camCacheHitX,camCacheHitY,camCacheHitZ);
     const clearance=a*len;
     camCacheHit=true;camCacheClearance=clearance;
     if(clearance<1.3){
      const cp=Math.cos(view.pitch);
      camera.lookAt(end.x+Math.sin(view.yaw)*cp,end.y+Math.sin(view.pitch),end.z+Math.cos(view.yaw)*cp);
     }
     camera.updateMatrixWorld();return clearance;
    }}
    camCacheHit=false;camCacheClearance=Infinity;
    return Infinity;
   },applyMaterial(m){finish.applyMaterial(m);patchCampMood(m);horizon?.maskGeographicGround(m,f);},dispose(){horizon?.dispose();free(root);finish.dispose();}};
 }catch(e){closed=true;cancel();horizon?.dispose();free(root);finish?.dispose();if(signal.aborted)throw e;console.warn('沿用原营地',e.message);return null;}
 finally{signal.removeEventListener('abort',cancel);}
}
