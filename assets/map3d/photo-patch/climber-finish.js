import * as T from '../vendor/three.module.js';
export async function applyClimberFinish(root,options={}){
 const maps=Promise.all(['climber-refined.webp','climber-orm.png'].map(p=>new T.TextureLoader(options.manager).loadAsync(new URL(p,import.meta.url).href)));
 const [color,orm]=await maps;for(const t of [color,orm]){t.flipY=false;t.anisotropy=8;}color.colorSpace=T.SRGBColorSpace;orm.colorSpace=T.NoColorSpace;
 root.traverse(o=>{if(!o.isMesh)return;const materials=(Array.isArray(o.material)?o.material:[o.material]).map(old=>{const m=old.clone();m.map=color;m.roughnessMap=orm;m.metalnessMap=orm;m.roughness=1;m.metalness=.28;m.normalScale?.setScalar(.65);m.envMapIntensity=.55;
 m.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=max(roughnessFactor,.72);');};m.customProgramCacheKey=()=> 'khumbu-r10-matte-fabric';m.needsUpdate=true;return m;});o.material=Array.isArray(o.material)?materials:materials[0];});
}