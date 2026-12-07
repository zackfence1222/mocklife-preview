import * as T from 'three';
import {loadFittedIce} from './fitted-ice.js';
import {addIceStrata} from './ice-strata.js';
import { buildProjections, addSurfaceProjection } from './surface-projection.js';

async function buffer(name){const r=await fetch('assets/physical-r7/'+name);if(!r.ok)throw Error('物理材质资源加载失败：'+name);return r.arrayBuffer();}
function geometry(p,i,u){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setIndex(new T.BufferAttribute(i,1));if(u)g.setAttribute('uv',new T.BufferAttribute(u,2));g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;}

// A small spatial index gives boots exact support on the sculpted ice without
// ray-testing the entire high-resolution scene for every sampled sole vertex.
class IceSupport{
 constructor(p,i){this.p=p;this.i=i;this.bins=Array.from({length:2500},()=>[]);
  for(let k=0;k<i.length;k+=3){const a=i[k]*3,b=i[k+1]*3,c=i[k+2]*3,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],ny=uz*vx-ux*vz,nx=uy*vz-uz*vy,nz=ux*vy-uy*vx;if(ny<.35*Math.hypot(nx,ny,nz))continue;
   const x0=Math.max(0,Math.floor(Math.min(p[a],p[b],p[c])+25)),x1=Math.min(49,Math.floor(Math.max(p[a],p[b],p[c])+25)),z0=Math.max(0,Math.floor(Math.min(p[a+2],p[b+2],p[c+2])+25)),z1=Math.min(49,Math.floor(Math.max(p[a+2],p[b+2],p[c+2])+25));
   for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)this.bins[z*50+x].push(k);
  }
 }
 height(x,z,ceiling){if(x< -25||x>25||z< -25||z>25)return null;const list=this.bins[Math.min(49,Math.floor(z+25))*50+Math.min(49,Math.floor(x+25))],p=this.p,i=this.i;let best=null;
  for(const k of list){const a=i[k]*3,b=i[k+1]*3,c=i[k+2]*3,ux=p[b]-p[a],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vz=p[c+2]-p[a+2],det=ux*vz-vx*uz;if(Math.abs(det)<1e-10)continue;const px=x-p[a],pz=z-p[a+2],u=(px*vz-vx*pz)/det,v=(ux*pz-px*uz)/det;if(u< -1e-6||v< -1e-6||u+v>1.000001)continue;const y=p[a+1]+u*(p[b+1]-p[a+1])+v*(p[c+1]-p[a+1]);if(y<=ceiling&&(best===null||y>best))best=y;}
  return best;
 }
}

export async function loadPhysicalEnvironment(scene,renderer,{replacement=true}={}){
 const meta=await fetch('assets/physical-r7/physical-scene.json').then(r=>r.json());
 const names=['physical-ice.positions.bin','physical-ice.indices.bin','physical-ice.uv.bin','physical-ice.collider.positions.bin','physical-ice.collider.indices.bin','physical-snow.positions.bin','physical-snow.indices.bin','physical-snow.uv.bin'];
 const raw=await Promise.all(names.map(buffer));
 const [p,i,u,cp,ci,sp,si,su]=raw.map((b,k)=>[1,4,6,8].includes(k)?new Uint32Array(b):new Float32Array(b));
 const loader=new T.TextureLoader();
 async function maps(name){
  const [map,lightMap]=await Promise.all(['albedo','indirect'].map(k=>loader.loadAsync('assets/physical-r7/'+name+'-'+k+'.webp')));
  for(const t of [map,lightMap]){t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());}lightMap.channel=1;
  return {map,lightMap};
 }
 const [iceMaps,snowMaps]=await Promise.all([maps('physical-ice'),maps('physical-snow')]);
 function pbrGeometry(p,i,u){const g=geometry(p,i,u);g.setAttribute('uv1',g.attributes.uv.clone());return g;}
 const [grain,iceDetail,strata]=await Promise.all(['snow-color.jpg','khumbu-seamless-ice.jpg','ice-strata.webp'].map(n=>loader.loadAsync('assets/'+n)));iceDetail.wrapS=iceDetail.wrapT=T.RepeatWrapping;iceDetail.anisotropy=8;grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.anisotropy=8;
 strata.wrapS=strata.wrapT=T.RepeatWrapping;strata.colorSpace=T.SRGBColorSpace;strata.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 const fitted=replacement?await loadFittedIce(scene,renderer,iceDetail,strata):null;
 let projections;
 function material(maps,fade=false,projected=false){const m=new T.MeshPhysicalMaterial({...maps,roughness:.72,metalness:0,ior:1.31,clearcoat:.025,clearcoatRoughness:.5,envMapIntensity:.45,lightMapIntensity:.8,side:T.DoubleSide,transparent:fade,polygonOffset:fade,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  m.customProgramCacheKey=()=>(projected?'khumbu-depth-projected':'khumbu-original-r7')+(fade?'-fade':'-solid');
  m.onBeforeCompile=s=>{
   s.uniforms.snowGrain={value:grain};s.uniforms.iceDetail={value:iceDetail};
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 iceWorld;varying vec3 worldIceN;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\niceWorld=(modelMatrix*vec4(transformed,1.)).xyz;worldIceN=normalize(mat3(modelMatrix)*objectNormal);');
   s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 iceWorld;varying vec3 worldIceN;uniform sampler2D snowGrain;uniform sampler2D iceDetail;
vec3 iceSurfaceBump(vec3 n,float h){vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),rx=cross(dy,n),ry=cross(n,dx);float d=dot(dx,rx);return normalize(abs(d)*n-sign(d)*(dFdx(h)*rx+dFdy(h)*ry));}
`);
   s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
float snowCap=smoothstep(.58,.88,normalize(worldIceN).y);
vec3 w=pow(abs(normalize(worldIceN)),vec3(4.));w/=max(dot(w,vec3(1.)),.0001);vec3 q=iceWorld/1.8;
vec3 iceMicro=texture2D(iceDetail,q.yz).rgb*w.x+texture2D(iceDetail,q.xz).rgb*w.y+texture2D(iceDetail,q.xy).rgb*w.z;
float photoHeight=dot(iceMicro,vec3(.2126,.7152,.0722));
float snowDetail=texture2D(snowGrain,iceWorld.xz*.85).r;
normal=iceSurfaceBump(normal,mix(photoHeight*.022,snowDetail*.003,snowCap));
`);
   if (projected) {
    addSurfaceProjection(s,projections);
    if (!fade) addIceStrata(s,strata,.79);
   }
   s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.54,.93,smoothstep(.58,.88,normalize(worldIceN).y));');
   if(fade)s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
// Multiscale photographic snow grain remains anchored in world space as the camera turns.
float fineSnow=texture2D(snowGrain,iceWorld.xz*.72).r;
float broadSnow=texture2D(snowGrain,iceWorld.xz*.13+vec2(.31,.17)).r;
float snowVariation=clamp((fineSnow-.62)*.32+(broadSnow-.62)*.18,-.13,.09);
diffuseColor.rgb*=1.+snowVariation;
diffuseColor.a*=1.-smoothstep(26.,31.8,max(abs(iceWorld.x),abs(iceWorld.z)));`);
  };return m;
 }
 const originalIce=material(iceMaps), originalSnow=material(snowMaps,true);
 const photoIce=material(iceMaps,false,true), photoSnow=material(snowMaps,true,true);
 const white=new T.MeshStandardMaterial({color:0xdce3e6,roughness:.92,side:T.DoubleSide});
 const ice=new T.Mesh(pbrGeometry(p,fitted?.retained??i,u),photoIce);
 ice.castShadow=true;
 ice.receiveShadow=true;
 scene.add(ice);
 const snow=new T.Mesh(pbrGeometry(sp,si,su),photoSnow);
 snow.receiveShadow=true;
 snow.renderOrder=1;
 scene.add(snow);
 projections=await buildProjections(renderer,[ice,snow,...(fitted?.meshes??[])]);
 const rays=[...(fitted?.meshes??[])];
 for(const [id,b] of meta.ice.pieces.entries()){if(id===fitted?.replacedPiece)continue;const pv=p.slice(b.vertexStart*3,(b.vertexStart+b.vertexCount)*3),ix=i.slice(b.indexStart,b.indexStart+b.indexCount).map(v=>v-b.vertexStart);const m=new T.Mesh(geometry(pv,ix),new T.MeshBasicMaterial({side:T.DoubleSide}));m.updateMatrixWorld();m.geometry.computeBoundsTree?.({indirect:true});rays.push(m);}
 function setAppearance(mode){
  fitted?.setWhite(mode==='white'?white:null);
  ice.material = mode==='white' ? white : mode==='original' ? originalIce : photoIce;
  snow.material = mode==='white' ? white : mode==='original' ? originalSnow : photoSnow;
 }
 const collider=fitted?{vertices:fitted.vertices,indices:fitted.indices}:{vertices:cp,indices:ci};
 return {ice,snow,rays,setAppearance,collider,support:new IceSupport(collider.vertices,collider.indices),meta};
}
