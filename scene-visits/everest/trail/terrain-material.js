import * as T from 'three';
// Continuous world-space photo material for all visible survey terrain.
// This prevents the walk core from sitting in an older, washed-out backdrop.
export function iceMaterial(t,clipCore=false){
 const m=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.85,metalness:0,ior:1.31,clearcoat:.02,side:T.DoubleSide,envMapIntensity:.35});
 m.customProgramCacheKey=()=> 'khumbu-photo-strata-surroundings'+(clipCore?'-outer-only':'');
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{snowTex:{value:t.color},iceTex:{value:t.iceColor},strataTex:{value:t.strata}});
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float cavity;varying float glacierAO;varying vec3 worldIce;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nworldIce=(modelMatrix*vec4(transformed,1.)).xyz;glacierAO=cavity;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 worldIce;varying float glacierAO;uniform sampler2D snowTex;uniform sampler2D iceTex;uniform sampler2D strataTex;
vec3 glacierTri(sampler2D tex,vec3 p,vec3 w){return texture2D(tex,p.yz).rgb*w.x+texture2D(tex,p.xz).rgb*w.y+texture2D(tex,p.xy).rgb*w.z;}
vec3 glacierNormal(vec3 n,float h){vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,n),r2=cross(n,dx);float d=dot(dx,r1);return normalize(abs(d)*n-sign(d)*(dFdx(h)*r1+dFdy(h)*r2));}
`);
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
vec3 face=normalize(cross(dFdx(worldIce),dFdy(worldIce)));vec3 weights=pow(abs(face),vec3(4.));weights/=max(dot(weights,vec3(1.)),.0001);
vec3 scanIce=glacierTri(iceTex,worldIce/2.7,weights);vec3 scanSnow=glacierTri(snowTex,worldIce/.95,weights);
float snowCap=smoothstep(.56,.84,abs(face.y));
vec3 scanStrata=glacierTri(strataTex,worldIce/4.5,weights);
vec3 exposedIce=mix(mix(scanIce,scanStrata,.46),vec3(.50,.65,.73),.10);
vec3 snowColor=clamp(scanSnow*1.12,vec3(.05),vec3(.91))*vec3(.97,1.,1.025);
diffuseColor.rgb*=mix(exposedIce,snowColor,snowCap);
float fade=1.-smoothstep(25.,180.,distance(cameraPosition,worldIce));
float grain=dot(scanIce,vec3(.2126,.7152,.0722));float micro=dot(scanSnow,vec3(.333));
float heightDetail=mix(grain*.034,micro*.012,snowCap)*fade;
`);
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>','normal=glacierNormal(normal,heightDetail);');
  s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.55,.92,snowCap);');
  s.fragmentShader=s.fragmentShader.replace('#include <aomap_fragment>','#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=mix(1.,clamp(glacierAO,.38,1.),fade*.6);');
  // The independently weathered core already covers this area. Keeping the
  // original surface visible here makes it protrude through as dark shards.
  if(clipCore)s.fragmentShader=s.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(max(abs(worldIce.x),abs(worldIce.z))<26.)discard;');
 };
 return m;
}
