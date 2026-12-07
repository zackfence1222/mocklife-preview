import {sharedTrailAtlas} from './traverse-material.mjs?build=khumbu-field-30';
// A local reconstruction of a documented glacial landform, not a historic rock or a route marker.
// Sited off the walk on hard ice identified by the same facies used by movement.
const STATION=2380;
function rings(T,shape,{count=24,stone=false}={}){
 const pos=[],rgb=[],idx=[],color=new T.Color();
 for(let j=0;j<shape.length;j++){
  const [h,rx,rz,sx,sz]=shape[j];
  for(let i=0;i<count;i++){
   const t=i*2*Math.PI/count,c=Math.cos(t),s=Math.sin(t);
   const irregular=stone?1+.11*Math.sin(3*t+.52)+.07*Math.cos(5*t+1.8)+.035*Math.sin(9*t+j*.4):1+.17*Math.sin(3*t+.2)+.10*Math.cos(5*t-j*.26)+.04*Math.sin(9*t+j*.2);
   const x=rx*c*irregular+sx,z=rz*s*irregular+sz;
   const y=h+(stone?(.13*x-.052*z+.048*Math.sin(3*t+.8)+.018*Math.cos(i*2.4+j)):(.019*Math.cos(3*t+.7*j)+.017*Math.sin(2*t)));
   pos.push(x,y,z);
   const grain=.5+.5*Math.sin(i*4.14+j*1.34),v=(stone?.79:.87)+grain*(stone?.17:.09);
   color.setHex(stone?(j===0?0x6c665e:j<3?0x847e73:0x968e82):(j===0?0x9aacb3:j===1?0x808e91:j===shape.length-1?0x7e8e91:0xb7c9ca)).multiplyScalar(v);
   rgb.push(color.r,color.g,color.b);
  }
 }
 for(let j=0;j<shape.length-1;j++)for(let i=0;i<count;i++){const a=j*count+i,b=j*count+(i+1)%count;idx.push(a,a+count,b,b,a+count,b+count);}
 const last=(shape.length-1)*count;for(let i=1;i<count-1;i++)idx.push(last,last+i+1,last+i,0,i,i+1);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
function mineral(T,rock,surface){
 const m=new T.MeshStandardMaterial({roughness:rock?.93:.68,metalness:0,vertexColors:true});
 const atlas=sharedTrailAtlas(T,surface);if(!atlas)return m;
 m.onBeforeCompile=shader=>{
  shader.uniforms.glacierFacies={value:atlas};
  shader.uniforms.glacierAtlasSize={value:new T.Vector2(surface.facies.width,surface.facies.height)};
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 iceTableLocal;varying vec3 iceTableN;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\niceTableLocal=position;iceTableN=normal;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 iceTableLocal;varying vec3 iceTableN;uniform sampler2D glacierFacies;uniform vec2 glacierAtlasSize;
vec3 recordedGrain(vec2 uv){vec2 d=max(abs(dFdx(uv)),abs(dFdy(uv)))*216.;float l=clamp(log2(max(1.,max(d.x,d.y))),0.,4.75);
 float k=1.5*exp2(ceil(l));vec2 cell=clamp(fract(uv)*216.,vec2(k),vec2(216.-k));return textureLod(glacierFacies,(vec2(${rock?'0.':'216.'},470.)+cell)/glacierAtlasSize,l).rgb;}`)
   .replace('#include <color_fragment>',`#include <color_fragment>
 vec3 w=pow(abs(normalize(iceTableN))+.001,vec3(3.));w/=w.x+w.y+w.z;
 vec3 p=iceTableLocal+vec3(.2,.17,.71);
 vec3 f=recordedGrain(p.zy/vec2(1.9,1.1))*w.x+recordedGrain(p.xz/vec2(1.7,1.4))*w.y+recordedGrain(p.xy/vec2(1.7,1.2))*w.z;
 diffuseColor.rgb*=exp2(${rock?'(f.r-.49)*2.65':'(f.r-.51)*1.70+(f.b-.50)*.51'});`);
 };m.customProgramCacheKey=()=>rock?'iceTable-archive-rock-2':'iceTable-archive-ice-2';return m;
}
export function makeGlacierTable({T,scene,trip}){
 const at=trip.g.at(STATION);let a=null;
 for(const side of [4,4.6,5.2,6.6,-4]){
   const x=at.x+side*Math.cos(at.yaw),z=at.z-side*Math.sin(at.yaw),y=trip.ground(x,z);
   const support=trip.surface.materialAt(x,z,y,0);
   const d=.75,grade=Math.hypot(trip.ground(x+d,z)-trip.ground(x-d,z),trip.ground(x,z+d)-trip.ground(x,z-d))/(2*d);
   if(support.id==='ice'&&Number.isFinite(y)&&grade<.67){a={x,y,z,station:STATION,grade};break;}
 }
 if(!a)return null;
 const group=new T.Group();group.name='冰川桌 · 差异消融形态示意';group.position.set(a.x,a.y,a.z);group.rotation.y=.72;scene.add(group);
 const stem=rings(T,[[-.92,.83,.69,0,0],[.025,.70,.65,.005,0],[.28,.53,.46,.025,.02],[.59,.36,.31,.09,.01],[.82,.45,.40,.075,-.015],[.93,.54,.48,.02,-.015]]);
 const cap=rings(T,[[.83,.76,.54,.02,-.08],[.91,1.01,.70,.03,-.075],[1.045,1.12,.76,.03,-.02],[1.17,1.03,.70,.075,0],[1.26,.78,.50,.04,.01],[1.30,.38,.25,0,0]],{count:20,stone:true});
 const mats=[mineral(T,false,trip.surface),mineral(T,true,trip.surface)];for(const [i,g] of [stem,cap].entries()){const m=new T.Mesh(g,mats[i]);m.castShadow=m.receiveShadow=true;group.add(m);}
 return {site:a,update(p,zoom){group.visible=zoom<1800&&Math.hypot(p[0]-a.x,p[2]-a.z)<190;},
 solidAt(x,z){const dx=x-a.x,dz=z-a.z,c=Math.cos(.72),s=Math.sin(.72);return ((dx*c-dz*s)/1.42)**2+((dx*s+dz*c)/1.04)**2<1;},
 dispose(){scene.remove(group);stem.dispose();cap.dispose();mats.forEach(m=>m.dispose());}};
}
