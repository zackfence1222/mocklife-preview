// Common to the whole walking mesh. Relief/roughness follow the surface and
// the mountain horizon controls the sun component of the existing light rig.
export function mountainLightUniforms(T, scan, horizon, bounds) {
  return {
    fieldScan:{value:scan}, fieldHorizon:{value:horizon},
    fieldBounds:{value:new T.Vector4(bounds.minX,bounds.minZ,bounds.maxX-bounds.minX,bounds.maxZ-bounds.minZ)},
    fieldSun:{value:new T.Vector4(0,1,.6,1)},
  };
}
export function syncMountainLight(uniforms,light){
  if(!uniforms)return;
  uniforms.fieldSun.value.set(Math.sin(light.sunAzimuth),Math.cos(light.sunAzimuth),light.sunAltitude,light.daylight);
}
export function applyMountainLight(shader,uniforms){
  if(!uniforms)return;
  Object.assign(shader.uniforms,uniforms);
  const header=`
uniform sampler2D fieldScan, fieldHorizon;
uniform vec4 fieldBounds, fieldSun;
`;
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+header);
  const surface=`
float faceSlope=abs(normalize(journeyLandNormal).y);
float snowFraction=smoothstep(.14,.53,luma + max(0.,chroma.b-chroma.r)*.18)*smoothstep(.3,.8,faceSlope);
float surfaceNear=1.-smoothstep(8.,24.,distance(cameraPosition,journeyWorld));
vec4 scan=vec4(.5,.5,.8,.6);
if(surfaceNear>.01){
  vec2 uv=journeyWorld.xz*.51;
  scan=texture2D(fieldScan,uv);
  vec4 broad=texture2D(fieldScan,vec2(-uv.y,uv.x)*.41+vec2(.17,.34));
  scan=mix(broad,scan,.73);
  float snowDetail=clamp((scan.a-.725)*3.0,-.35,.28);
  diffuseColor.rgb*=mix(1.,1.+snowDetail,surfaceNear*snowFraction);
}
// Source albedo is sampled in north-up UVs, with bake row zero at minimum z.
vec2 huv=(journeyWorld.xz-fieldBounds.xy)/fieldBounds.zw;
vec4 angles=texture2D(fieldHorizon,vec2(huv.x,1.-huv.y))*1.5707963;
vec2 az=fieldSun.xy;
float horizonAngle=(abs(az.x)*(az.x>0.?angles.r:angles.b)+abs(az.y)*(az.y>0.?angles.g:angles.a))/max(.001,abs(az.x)+abs(az.y));
float sunshine=smoothstep(horizonAngle-.065,horizonAngle+.085,fieldSun.z);
float skyAccess=clamp(1.-dot(angles,vec4(.135)),.48,1.);
`;
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',surface+
    '\n#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,clamp(.70+.26*scan.b,.7,.985),snowFraction*surfaceNear);\nroughnessFactor=mix(roughnessFactor,.37+.16*scan.b,surfaceNear*(1.-smoothstep(.23,.65,faceSlope))*(1.-rockMask)*.8);');
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
vec2 slope=(scan.rg-.55)*2.4;
vec3 viewTilt=mat3(viewMatrix)*vec3(slope.x,0.,-slope.y);
normal=normalize(normal+surfaceNear*snowFraction*.78*(viewTilt-normal*dot(normal,viewTilt)));
`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
float sunOcclusion=mix(1.,.15+.85*sunshine,smoothstep(.03,.28,fieldSun.w));
reflectedLight.directDiffuse*=sunOcclusion;
reflectedLight.directSpecular*=sunOcclusion;
reflectedLight.indirectDiffuse*=skyAccess;
`);
}
