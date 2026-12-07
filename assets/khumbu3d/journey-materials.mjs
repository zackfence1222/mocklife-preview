// Approved finish from MockLife photo-patch/climber-finish.js. The caller owns
// abortable image decoding; glTF clothing UVs require orientation 'none'.
import * as T from '../map3d/vendor/three.module.js';
export function applyApprovedJourneyFinish(root,{color,orm}){
 for(const texture of [color,orm])texture.flipY=false;color.colorSpace=T.SRGBColorSpace;orm.colorSpace=T.NoColorSpace;
 const retiredMaterials=new Set(),retiredTextures=new Set();
 root.traverse(object=>{if(!object.isMesh)return;const materials=(Array.isArray(object.material)?object.material:[object.material]).map(old=>{
  retiredMaterials.add(old);for(const value of Object.values(old))if(value?.isTexture)retiredTextures.add(value);
  const material=old.clone();material.map=color;material.roughnessMap=orm;material.metalnessMap=orm;material.roughness=1;material.metalness=.28;material.normalScale?.setScalar(.65);material.envMapIntensity=.55;
  material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=max(roughnessFactor,.72);');};material.customProgramCacheKey=()=> 'khumbu-r10-matte-fabric';material.needsUpdate=true;return material;
 });object.material=Array.isArray(object.material)?materials:materials[0];});
 return {retiredMaterials,retiredTextures};
}

// Original complete-scene mountain treatment, app.js:84–90. Retain its snow and
// cold rock response instead of displaying the untreated brown satellite map.
export function createOriginalMountainMaterial(map){
 const material=new T.MeshStandardMaterial({map,color:0xffffff,roughness:1,side:T.DoubleSide});
 material.customProgramCacheKey=()=> 'mocklife-original-khumbu-snow-rock';
 material.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 mountainP;varying vec3 mountainN;').replace('#include <begin_vertex>','#include <begin_vertex>\nmountainP=position;mountainN=normal;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 mountainP;varying vec3 mountainN;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
float facing=abs(normalize(mountainN).y);float luma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
float snow=smoothstep(.30,.62,facing);snow=max(snow,smoothstep(500.,2000.,mountainP.y)*.8);snow=max(snow,smoothstep(.25,.7,luma));
vec3 rock=mix(vec3(luma),diffuseColor.rgb,.35)*vec3(.8,.87,.94);
diffuseColor.rgb=mix(rock,mix(vec3(.60,.72,.80),vec3(.88,.94,.97),smoothstep(.3,.8,luma)),snow*.91);
`);
 };
 return material;
}

export function journeyUsesBalanced({lowPower,coarsePointer=false,viewportWidth=900,containerWidth=900,hardwareConcurrency=8,deviceMemory=8}={}){
 return typeof lowPower==='boolean'?lowPower:coarsePointer||viewportWidth<=700||containerWidth<=520||hardwareConcurrency<=4||deviceMemory<=4;
}
