import * as T from '../vendor/three.module.js';
let maps;
const GLSL=`
varying vec3 vWearP;varying vec4 vWearMask;
float wearHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float wearNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(wearHash(i),wearHash(i+vec3(1,0,0)),f.x),mix(wearHash(i+vec3(0,1,0)),wearHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(wearHash(i+vec3(0,0,1)),wearHash(i+vec3(1,0,1)),f.x),mix(wearHash(i+vec3(0,1,1)),wearHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 wearBump(vec3 n,float h){vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,n),r2=cross(n,dx);float d=dot(dx,r1);return normalize(abs(d)*n-sign(d)*(dFdx(h)*r1+dFdy(h)*r2));}
`;
export async function applyClimberFinish(root){
 if(!maps){
  // Reuse the same colour and mobile roughness atlas as the packing room.
  const atlas=new URL('../../map3d/photo-patch/',import.meta.url);
  maps=Promise.all(['climber-refined.webp','climber-orm.png'].map(name=>new T.TextureLoader().loadAsync(new URL(name,atlas).href)))
   .catch(error=>{maps=null;throw error;});
 }
 const [color,orm]=await maps;for(const t of [color,orm]){t.flipY=false;t.anisotropy=8;}color.colorSpace=T.SRGBColorSpace;orm.colorSpace=T.NoColorSpace;
 root.updateMatrixWorld(true);const box=new T.Box3().setFromObject(root,true),scale=1.78/box.getSize(new T.Vector3()).y;
 root.traverse(o=>{if(!o.isMesh)return;
  const positions=o.geometry.attributes.position,ids=o.geometry.attributes.skinIndex,weights=o.geometry.attributes.skinWeight,p=new Float32Array(positions.count*3),mask=new Float32Array(positions.count*4),names=o.skeleton?.bones.map(b=>b.name)??[];
  for(let i=0;i<positions.count;i++){const v=(o.isSkinnedMesh?o.getVertexPosition(i,new T.Vector3()):new T.Vector3().fromBufferAttribute(positions,i)).applyMatrix4(o.matrixWorld);v.y-=box.min.y;v.multiplyScalar(scale);v.toArray(p,i*3);let head=0,hand=0,foot=0;for(let j=0;j<4&&ids;j++){const name=names[ids.getComponent(i,j)]??'',w=weights.getComponent(i,j);if(/Head|Neck/.test(name))head+=w;if(/Hand/.test(name))hand+=w;if(/Foot|Toe/.test(name))foot+=w;}mask.set([head,foot,hand,T.MathUtils.smoothstep(v.y,.05,.5)],i*4);}
  o.geometry.setAttribute('wearPosition',new T.BufferAttribute(p,3));o.geometry.setAttribute('wearMask',new T.BufferAttribute(mask,4));
  const materials=(Array.isArray(o.material)?o.material:[o.material]).map(old=>{const m=old.clone();m.map=color;m.roughnessMap=orm;m.metalnessMap=null;m.roughness=.9;m.metalness=0;m.normalScale?.setScalar(.95);m.envMapIntensity=.62;
   m.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 wearPosition;attribute vec4 wearMask;varying vec3 vWearP;varying vec4 vWearMask;').replace('#include <begin_vertex>','#include <begin_vertex>\nvWearP=wearPosition;vWearMask=wearMask;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+GLSL);
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
float headMask=smoothstep(.35,.8,vWearMask.x);float whitePaint=smoothstep(.15,.40,min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)));float helmet=headMask*whitePaint;
float redFabric=smoothstep(.025,.12,diffuseColor.r-max(diffuseColor.g,diffuseColor.b)*1.45);redFabric*=1.-headMask;float fabric=max(redFabric,(1.-headMask)*(1.-vWearMask.y)*(1.-vWearMask.z));
float patches=wearNoise(vWearP*31.)*.6+wearNoise(vWearP*91.)*.4;float grain=wearNoise(vWearP*720.);
float knee=exp(-pow((vWearP.y-.52)/.115,2.))*redFabric;float cuffs=(1.-smoothstep(.1,.42,vWearP.y));
float worn=(knee*.40+cuffs*.42+vWearMask.z*.22)*smoothstep(.28,.77,patches);
float scratch=smoothstep(.77,.87,wearNoise(vWearP*110.))*smoothstep(.78,.93,wearNoise(vWearP*vec3(2100.,26.,1300.)))*helmet;
float helmetRub=helmet*smoothstep(.58,.79,wearNoise(vWearP*vec3(240.,120.,22.)))*(.35+.4*(1.-smoothstep(1.62,1.72,vWearP.y)));
float frost=cuffs*smoothstep(.56,.73,patches)*.16+cuffs*smoothstep(.78,.90,grain)*.12+helmet*smoothstep(.68,.87,grain)*.05;
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))),fabric*.10);
diffuseColor.rgb*=mix(1.,.87+patches*.12,fabric);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.125,.132),worn*1.35);
diffuseColor.rgb*=mix(1.,.88+patches*.10,helmet);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.19,.20),helmetRub*.42);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.22,.24,.24),scratch*.65);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.57,.64,.67),frost);
`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=mix(clamp(.84+patches*.13,.82,.98),.43+patches*.2+scratch*.24,helmet);roughnessFactor=max(roughnessFactor,frost*.97);
`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
float pixelFootprint=max(length(dFdx(vWearP)),length(dFdy(vWearP)));float weaveAA=1.-smoothstep(.0007,.003,pixelFootprint);
float weave=(sin(vWearP.x*2900.)*sin(vWearP.y*2700.)*.00010+grain*.00006)*fabric*weaveAA;
float surfaceHeight=weave+(patches-.5)*.0005*fabric-scratch*.00022*helmet;
normal=wearBump(normal,surfaceHeight);
`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>','#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=.86;');
   };m.customProgramCacheKey=()=> 'khumbu-weathered-material-r8';m.needsUpdate=true;return m;});o.material=Array.isArray(o.material)?materials:materials[0];
 });root.userData.finish='weathered-material-r8: separate helmet/fabric/rubber response, scuffs, cuff frost, filtered weave';
}
