import {bitmapTexture} from './cwm-terrain.mjs?build=khumbu-camera-33';
import {loadSummitGeometry} from './summit-geometry.mjs';
import {GLTFLoader} from './assets/snow-trek-pr7/vendor/loaders/GLTFLoader.js';
import {summitCoreM,summitEdgeM} from './summit-registration-surface.mjs';
import {createSummitDrawnSurface} from './summit-registration-drawn.mjs';
import {finishTerrain,makeSummitAir} from './summit-appearance-material.mjs';

import {addSummitShoulders,maskTerrainMaterial,setSummitSeam,summitReliefWeight} from './summit-seam.mjs';

const assets=new URL('./assets/summit-scene/',import.meta.url);
const terrainRings=[
  ['Summit_Crown',240],['Everest_Massif',1600],['Regional_Terrain',7400],['Horizon',82000]
];
const smooth=(a,b,value)=>{
  const t=Math.max(0,Math.min(1,(value-a)/(b-a)));return t*t*(3-2*t);
};
const exited=()=>new DOMException('已离开峰顶','AbortError');

function releaseModel(root) {
  if(!root)return;
  const geometries=new Set(),materials=new Set(),textures=new Set(),images=new Set();
  root.traverse(node=>{
    if(node.geometry)geometries.add(node.geometry);
    if(node.material)for(const m of [node.material].flat())materials.add(m);
  });
  for(const m of materials)for(const value of Object.values(m))if(value?.isTexture)textures.add(value);
  for(const t of textures){if(t.image)images.add(t.image);t.dispose();}
  for(const bitmap of images)bitmap.close?.();
  for(const g of geometries)g.dispose();
  for(const m of materials)m.dispose();
  root.removeFromParent();root.clear();
}

export function joinWalkingSurface(T,mesh,registration,ground) {
  const crown=mesh.name==='Summit_Crown';
  const positions=mesh.geometry.attributes.position,base=registration.placement;
  const outer=terrainRings[0][1];
  for(let i=0;i<positions.count;i++) {
    const x=positions.getX(i),z=positions.getZ(i),r=Math.hypot(x,z);
    // Use the same route support as the boots along the transition; the outer ring
    // gradually regains its source shape before the unchanged massif on the 240 m join.
    if(r>=outer)continue;
    const world=registration.toWorld(x,z);
    if(!crown||r<=summitCoreM||!ground){
      const tread=registration.treadOffset?.(world.x,world.z)??0;
      if(tread)positions.setY(i,positions.getY(i)+tread);
      continue;
    }
    const y=ground(world.x,world.z)-base.y;
    if(!Number.isFinite(y))continue;
    const source=positions.getY(i);
    positions.setY(i,T.MathUtils.lerp(y,source,smooth(summitEdgeM,outer,r)));
  }
  positions.needsUpdate=true;
  mesh.geometry.computeBoundingSphere();mesh.geometry.computeBoundingBox();
}

/**
 * Owns just the visible summit. The caller owns its Three scene, input, clock, camera and route.
 * Optional ground returns the final world elevation in metres. register/mask after a successful load.
 * Rejects on missing assets. Abort/dispose release pending work, all bitmaps and GPU objects.
 */
export async function loadSummitAppearance({T,registration,signal,ground}) {
  if(signal?.aborted)throw exited();
  const ctrl=new AbortController(),abort=()=>ctrl.abort();
  signal?.addEventListener('abort',abort,{once:true});
  const group=new T.Group(),textures=new Map(),masks=new Map();
  const u={
    summitWeight:{value:0},summitPhoto:{value:null},summitField:{value:null},
    summitEye:{value:new T.Vector3()},summitGrade:{value:new T.Color(1,1,1)},
    summitSun:{value:new T.Vector3(-.91,.58,.24).normalize()},summitHaze:{value:new T.Color(0xa4c1da)},
    summitSolarColor:{value:new T.Color(0xfff2dd)},summitWarm:{value:0},summitCloud:{value:0},
    summitGain:{value:1},summitDisk:{value:1}
  };
  const base=registration.placement;
  u.summitOrigin={value:new T.Vector2(base.x,base.z)};u.summitSeam={value:new T.Vector3()};
  u.summitJoinMap={value:null};
  group.name='珠峰主峰 · scene_asset';group.visible=false;
  group.position.set(base.x,base.y,base.z);group.rotation.y=base.rotationY;
  let closed=false,model=null,triangles=0,drawnHeight,rings;
  const dispose=()=>{
    if(closed)return;closed=true;abort();u.summitWeight.value=0;
    signal?.removeEventListener('abort',dispose);signal?.removeEventListener('abort',abort);
    for(const remove of masks.values())remove();masks.clear();
    releaseModel(group);
    for(const texture of textures.values()){texture.image?.close?.();texture.dispose();}textures.clear();
  };
  async function texture(key,name,linear,repeat) {
    const t=await bitmapTexture(T,new URL(name+'.webp',assets),ctrl.signal);
    if(closed||ctrl.signal.aborted){t.image?.close?.();t.dispose();throw exited();}
    textures.set(key,t);
    if(linear)t.colorSpace=T.NoColorSpace;
    if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;
    if(key==='photo'){t.generateMipmaps=false;t.minFilter=t.magFilter=T.LinearFilter;t.anisotropy=1;t.needsUpdate=true;}
    return t;
  }
  async function geometry() {
    const bytes=await loadSummitGeometry(ctrl.signal);
    if(ctrl.signal.aborted)throw exited();
    const result=await new GLTFLoader().parseAsync(bytes,assets.href);
    if(closed||ctrl.signal.aborted){releaseModel(result.scene);throw exited();}
    model=result.scene;group.add(model);
  }
  try {
    await Promise.all([geometry(),texture('photo','photographic-horizon',false,false),
      texture('field','cloud-field',true,true),texture('snow','snow-color',false,true),
      texture('stone','rock-color',false,true),texture('snowNormal','snow-normal',true,true),
      texture('stoneNormal','rock-normal',true,true)]);
    if(ctrl.signal.aborted)throw exited();
    u.summitPhoto.value=textures.get('photo');u.summitField.value=textures.get('field');
    const maps=Object.fromEntries(textures);
    rings=terrainRings.map(([name])=>{
      const mesh=model.getObjectByName(name);
      if(!mesh?.material?.map)throw Error('峰顶地形缺少 '+name);
      return mesh;
    });
    joinWalkingSurface(T,rings[0],registration,ground);
    drawnHeight=createSummitDrawnSurface(rings[0],base);
    addSummitShoulders(T,rings,base,ground);
    u.summitJoinMap.value=rings[0].material.map;
    for(const name of ['Summit_Details','Snow_Anchors']){
      model.getObjectByName(name).traverse(node=>{if(node.isMesh)joinWalkingSurface(T,node,registration,ground);});
    }
    for(let i=0;i<rings.length;i++){
      const mesh=rings[i],outer=Math.min(i+1,rings.length-1);
      finishTerrain(mesh.material,rings[outer].material.map,terrainRings[i][1],terrainRings[outer][1],u,maps);
    }
    model.traverse(node=>{
      if(!node.isMesh)return;
      triangles+=(node.geometry.index?.count??node.geometry.attributes.position.count)/3;
      node.receiveShadow=true;node.castShadow=node!==rings[2]&&node!==rings[3];
      for(const material of [node.material].flat()){
        maskTerrainMaterial(material,u,false,rings.includes(node)&&!!ground);
        if(material.map)material.map.anisotropy=4;
      }
    });
    makeSummitAir(T,group,u);
    signal?.addEventListener('abort',dispose,{once:true});
  }catch(error){dispose();throw error;}

  const eye=new T.Vector3(),night=new T.Color(.025,.041,.083),twilight=new T.Color(.55,.52,.66),
        day=new T.Color(1,1,1),haze=new T.Color(0xa4c1da);
  let fadeStartedAt=0,smoothedCover=0,lastTickAt=0,lastX=NaN,lastZ=NaN;
  function update({position,camera,zoom=0,light,sky,suppress=false}){
    if(closed)return 0;
    const now=performance.now();
    const x=position.x??position[0],z=position.z??position[2];
    const jumped=Number.isFinite(lastX)&&Math.hypot(x-lastX,z-lastZ)>90;
    lastX=x;lastZ=z;
    const spatial=suppress?0:registration.weight(x,z)*(1-smooth(1000,2600,zoom));
    if(suppress||jumped||(spatial<0.0001&&Math.hypot(x-base.x,z-base.z)>220)){
      smoothedCover=suppress?0:spatial;
      fadeStartedAt=spatial>0.001?now:0;
      lastTickAt=now;
    }else{
      if(!fadeStartedAt&&spatial>0.001){fadeStartedAt=now;lastTickAt=now;}
      const dtSec=lastTickAt?Math.max(0.001,Math.min(0.16,(now-lastTickAt)/1000)):0.016;
      lastTickAt=now;
      const loadFade=fadeStartedAt?smooth(fadeStartedAt,fadeStartedAt+1200,now):0;
      const rawTarget=spatial*loadFade;
      // Cap per-frame step (<=0.136) so even heavy shader-compile stalls never pop 0->1 in a single frame!
      const maxStep=dtSec*0.85;
      const delta=rawTarget-smoothedCover;
      if(Math.abs(delta)<=maxStep)smoothedCover=rawTarget;
      else smoothedCover+=Math.sign(delta)*maxStep;
    }
    const cover=Math.max(0,Math.min(1,smoothedCover));
    u.summitWeight.value=cover;setSummitSeam(u,cover);group.visible=cover>.00001;
    if(!group.visible)return cover;
    for(let i=1;i<rings.length;i++)rings[i].visible=u.summitSeam.value.x>terrainRings[i-1][1]*.97;
    group.updateWorldMatrix(true,false);
    eye.copy(camera.position);
    group.worldToLocal(eye);u.summitEye.value.copy(eye);
    const daylight=smooth(-8,12,light?.solarAltitudeDeg??28);
    const civil=smooth(-17,-1,light?.solarAltitudeDeg??28);
    const cloudy=sky?.uniforms?.cwmCloudCover?.value??0;
    u.summitWarm.value=civil*(1-daylight)*(1-.75*cloudy);
    u.summitGain.value=(.015+.985*daylight+.105*civil*(1-daylight))*(1-.1*cloudy);
    u.summitDisk.value=(sky?.uniforms?.direct?.value??1)*(1-smooth(.65,1,cloudy));
    // Cloud fraction includes broken cover. The horizon already inherits that
    // cover from the journey; reserve the source's diffuse veil for dense overcast.
    u.summitCloud.value=smooth(.28,.97,cloudy);
    if(sky){
      u.summitSun.value.copy(sky.uniforms.sunDir.value);
      u.summitSolarColor.value.copy(sky.uniforms.sunlight.value);
      u.summitHaze.value.copy(sky.uniforms.horizon.value).lerp(haze,.36*daylight*(1-cloudy));
    }
    u.summitGrade.value.copy(night).lerp(twilight,civil*(1-daylight)).lerp(day,daylight)
      .multiplyScalar(1-.22*cloudy);
    return cover;
  }
  function maskGround(material) {
    if(!closed&&material&&!masks.has(material))masks.set(material,maskTerrainMaterial(material,u,true));
  }
  function heightAt(x,z,baseY) {
    return summitReliefWeight(u,x,z)>0?drawnHeight(x,z,baseY):baseY;
  }
  return {group,model,update,maskGround,dispose,heightAt,get weight(){return u.summitWeight.value;},
    stats(){return {source:'scene_asset/6e3b42e5',weight:u.summitWeight.value,triangles,
      photoSize:[4096,2048],horizonKm:82,anchor:model.getObjectByName('Snow_Anchors')?.name,
      party:model.getObjectByName('Summit_Party')?.userData?.sourceSupport};}};
}
