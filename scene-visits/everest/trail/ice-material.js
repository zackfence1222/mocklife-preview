import * as T from 'three';
export function iceMaterial(textures,{body=false}={}){
 // The shape is LiDAR; surface reconstruction combines our existing generated
 // detail with person-free ice regions from the credited 13600px Khumbu photo.
 const material=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.75,metalness:0,clearcoat:.08,clearcoatRoughness:.42,side:T.DoubleSide,envMapIntensity:.50});
 if(body){material.side=T.FrontSide;material.transmission=.07;material.thickness=1.3;material.ior=1.31;material.attenuationColor=new T.Color(0x8bc9dc);material.attenuationDistance=2.;material.clearcoat=.16;material.clearcoatRoughness=.25;material.envMapIntensity=.65;}
 material.customProgramCacheKey=()=>body?'khumbu-volume-r5':'khumbu-terrain-r5';
 material.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{snowTex:{value:textures.color},snowNormalTex:{value:textures.normal},snowRoughTex:{value:textures.rough},iceTex:{value:textures.iceColor}});
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float cavity;varying float iceCavity;varying vec3 iceWorld;varying vec3 iceSurfaceNormal;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\niceWorld=(modelMatrix*vec4(transformed,1.0)).xyz;iceSurfaceNormal=normalize(mat3(modelMatrix)*objectNormal);iceCavity=cavity;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying float iceCavity;varying vec3 iceWorld;varying vec3 iceSurfaceNormal;uniform sampler2D snowTex;uniform sampler2D snowNormalTex;uniform sampler2D snowRoughTex;uniform sampler2D iceTex;
float ihash(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float inoise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(ihash(i),ihash(i+vec2(1,0)),f.x),mix(ihash(i+vec2(0,1)),ihash(i+vec2(1,1)),f.x),f.y);}
float ifbm(vec2 q){return inoise(q)*.57+inoise(q*2.03+13.1)*.28+inoise(q*4.13-8.2)*.15;}
// Surface-gradient bump in metre units. Normalizing screen-space derivatives
// first (as in the earlier version) made the ice relief nearly disappear.
vec3 glacierBump(vec3 n,float h){vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);vec3 r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1);vec3 grad=dFdx(h)*r1+dFdy(h)*r2;return normalize(abs(det)*n-sign(det)*grad);}
// Unequal scales and slowly varying offsets break the obvious square tiling
// without turning the vertical glacier fractures sideways.
vec3 atlasIce(vec2 q,float offset){vec2 scale=vec2(.496,.996);return textureGrad(iceTex,vec2(offset,.002)+fract(q)*scale,dFdx(q)*scale,dFdy(q)*scale).rgb;}
vec3 glacierSample(vec2 q){vec2 warp=vec2(inoise(q*.65+7.),inoise(q*.73-4.))-.5;vec3 a=atlasIce(q+warp*.12,.002);vec3 b=atlasIce(q*vec2(.71,.83)+vec2(.37,.63),.502);return mix(a,b,.16+.22*inoise(q*.53));}
vec3 triSnow(vec3 p,vec3 w){vec3 base=texture2D(snowTex,p.yz).rgb*w.x+texture2D(snowTex,p.xz).rgb*w.y+texture2D(snowTex,p.xy).rgb*w.z;vec3 q=p*1.31+vec3(13.37,5.81,7.31);vec3 rotated=texture2D(snowTex,vec2(q.y+q.z,q.z-q.y)*.7071).rgb*w.x+texture2D(snowTex,vec2(q.x+q.z,q.z-q.x)*.7071).rgb*w.y+texture2D(snowTex,vec2(q.x+q.y,q.y-q.x)*.7071).rgb*w.z;return mix(base,rotated,.42);}
`);
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
vec3 iceN=normalize(iceSurfaceNormal);
vec3 iw=pow(abs(iceN),vec3(5.));iw/=max(dot(iw,vec3(1.)),.0001);
// Keep the vertical fractures upright on both wall projections (V = height).
// Each 1024px photo patch spans 1.8m for display; this is not survey accuracy.
vec3 ip=iceWorld/1.8;vec3 scanSnow=triSnow(iceWorld/.85,iw);
vec3 iceScan=glacierSample(ip.zy)*iw.x+glacierSample(ip.xz)*iw.y+glacierSample(ip.xy)*iw.z;
float iceGrain=dot(iceScan,vec3(.2126,.7152,.0722));
float bulk=ifbm(iceWorld.xz*.31+iceWorld.y*.13);
// Snow accumulates on the ledges, exposing glacier ice on sloping walls.
float snowCap=smoothstep(.70,.94,iceN.y+(bulk-.5)*.12);
float detailFade=1.-smoothstep(16.,75.,distance(cameraPosition,iceWorld));
vec2 wallQ=vec2(iceWorld.x+iceWorld.z*.63,iceWorld.y*.58);

float fracture=(1.-smoothstep(.10,.30,iceGrain))*smoothstep(.35,.72,bulk);
vec3 blueIce=iceScan*1.12;
// The photographs show pale crust over most exposed faces; deeper blue is
// concentrated in broken recesses rather than painted over the entire wall.
float crust=smoothstep(.12,.36,iceGrain)*(.40+.45*bulk);
vec3 frostColor=mix(vec3(.65,.79,.84),vec3(.91,.95,.96),smoothstep(.10,.38,iceGrain));
blueIce=mix(blueIce,frostColor,crust);
blueIce=mix(blueIce,blueIce*vec3(.48,.70,.79),fracture*.16*detailFade);
vec3 cleanSnow=clamp(scanSnow*1.65,vec3(.055),vec3(.94))*vec3(.98,1.01,1.035);
float wind=ifbm(iceWorld.xz*.9)*.10;
diffuseColor.rgb*=mix(blueIce,cleanSnow*(.90+wind),snowCap);
float iceRelief=(iceGrain*.006+ifbm(wallQ*3.8)*.004-fracture*.010)*(1.-snowCap)*detailFade;
`);
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`
// Derivative bump follows the same glacier albedo, rather than unrelated lake
// cracks. It only changes lighting, never the collision or measured silhouette.
normal=glacierBump(normal,iceRelief);
vec3 np=iceWorld/.80;
vec3 mX=texture2D(snowNormalTex,np.yz).xyz*2.-1.;vec3 mY=texture2D(snowNormalTex,np.xz).xyz*2.-1.;vec3 mZ=texture2D(snowNormalTex,np.xy).xyz*2.-1.;
vec3 detail=normalize(vec3(mX.z*sign(iceN.x),mX.x,mX.y)*iw.x+vec3(mY.x,mY.z*sign(iceN.y),mY.y)*iw.y+vec3(mZ.x,mZ.y,mZ.z*sign(iceN.z))*iw.z);
normal=normalize(normal+mat3(viewMatrix)*(detail-iceN)*.36*snowCap*mix(.18,1.,detailFade));
`);
  s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
float sr=texture2D(snowRoughTex,iceWorld.xz/.80).r;
roughnessFactor=mix(mix(.38,.70,crust),mix(.88,1.,sr),snowCap);
`);
  s.fragmentShader=s.fragmentShader.replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.clearcoat*=1.-snowCap*.97;');
  s.fragmentShader=s.fragmentShader.replace('#include <aomap_fragment>','#include <aomap_fragment>\nfloat glacierAO=mix(1.,clamp(iceCavity,.32,1.),detailFade);reflectedLight.indirectDiffuse*=glacierAO;reflectedLight.indirectSpecular*=glacierAO;');
  if(body){
   s.uniforms.iceMacroTex={value:textures.macro};
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 iceLocal;attribute float iceTile;varying vec3 glacierLocal;varying float glacierTile;').replace('#include <begin_vertex>','#include <begin_vertex>\nglacierLocal=iceLocal;glacierTile=iceTile;');
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D iceMacroTex;varying vec3 glacierLocal;varying float glacierTile;');
   s.fragmentShader=s.fragmentShader.replace('(.40+.45*bulk)','(.20+.28*bulk)').replace('vec3 blueIce=iceScan*1.12;',`vec2 macroCell=vec2(mod(floor(glacierTile+.1),2.),1.-floor(glacierTile*.5));
vec2 macroUV=vec2(clamp(glacierLocal.x*.62+glacierLocal.z*.38,0.,1.),clamp(glacierLocal.y,0.,1.));
vec3 macroIce=texture2D(iceMacroTex,macroCell*.5+vec2(.035)+macroUV*.43).rgb;
vec3 blueIce=mix(iceScan,macroIce,.58)*1.12;`).replace('iceGrain*.006+','mix(iceGrain,dot(macroIce,vec3(.2126,.7152,.0722)),.35)*.010+');
  }
 };
 return material;
}
