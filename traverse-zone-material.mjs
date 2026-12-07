import {saddleMaterialRecord,shadeSaddleMaterial} from './south-saddle.mjs?build=khumbu-field-30';
// The Cwm owns its survey/photos. The other zones bind only the sources visible here.
// WebKit guarantees 16 fragment texture units; local materials never bind the whole route.
import {bitmapTexture} from './cwm-terrain.mjs?build=khumbu-camera-33';
import {CWM_TERRAIN_GLSL} from './cwm-atmosphere.mjs?build=khumbu-field-30';
import {ALPINE_MICRO_GLSL} from './everest-alpine-detail-glsl.mjs';
import {getEverestDetailAtlas} from './everest-detail-atlas.mjs';
export async function makeZoneMaterials(T,sky,signal){
 const detailAtlas=getEverestDetailAtlas(T);
 const [orbit,grain]=await Promise.all(['./assets/traverse-ground/south-col-orbit.webp','./cwm-near/snow-observations.webp'].map(p=>bitmapTexture(T,new URL(p,import.meta.url),signal)));
 grain.colorSpace=T.NoColorSpace;grain.wrapS=grain.wrapT=T.RepeatWrapping;
 const clip={value:new T.Vector4()};
 function material(mid){
  const m=new T.MeshStandardMaterial({roughness:.88,metalness:0});m.name=mid?'South Col 4m mantle':'South Col walking surface';
  if(!mid){m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-1;}
  m.customProgramCacheKey=()=>mid?'sc-world-orbit-ring-v6-alpen-ice-ms':'sc-world-orbit-foot-v6-alpen-ice-ms';
  m.onBeforeCompile=function(sh){
   Object.assign(sh.uniforms,sky.terrainUniforms,detailAtlas.uniforms,{zoneOrbit:{value:orbit},zoneGrain:{value:grain},bootCut:clip});
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 zoneWorld;varying vec3 zoneNormal;').replace('#include <project_vertex>','#include <project_vertex>\nzoneWorld=(modelMatrix*vec4(transformed,1.)).xyz;zoneNormal=mat3(modelMatrix)*normal;');
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 zoneWorld;varying vec3 zoneNormal;uniform sampler2D zoneOrbit,zoneGrain;uniform vec4 bootCut;\n'+CWM_TERRAIN_GLSL+'\n'+ALPINE_MICRO_GLSL);
   if(mid)sh.fragmentShader=sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(zoneWorld.x>bootCut.x&&zoneWorld.z>bootCut.y&&zoneWorld.x<bootCut.z&&zoneWorld.z<bootCut.w)discard;');
   sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
     vec2 zoneUV=(zoneWorld.xz-vec2(-5376.,-1536.))/vec2(11264.,6656.);
     vec4 orb=texture2D(zoneOrbit,vec2(zoneUV.x,1.-zoneUV.y)); vec3 nz=normalize(zoneNormal);
     float l=dot(orb.rgb,vec3(.21,.72,.07)),det=distance(zoneWorld,cameraPosition);
     float gl=clamp((orb.a-.02353)/.97255,0.,1.);
     float snow=clamp(smoothstep(.19,.54,l)+gl*(.14+.82*smoothstep(5450.,5720.,zoneWorld.y))*(.22+.76*abs(nz.y)),0.,1.);
     vec3 stone=vec3(.028)+pow(max(orb.rgb,vec3(.002)),vec3(.82))*.82;
     vec3 ice=mix(vec3(.24,.38,.49),vec3(.78,.83,.88),smoothstep(.42,.88,abs(nz.y)))*(.82+.28*sqrt(max(l,.012)));
     vec3 base=mix(stone,ice,snow);
     float grainMax=uAlpFastMode>.5?85.:320.;
     if(det<grainMax){vec3 e=zoneWorld-vec3(890.,6400.,2070.);
      vec3 fine;float broad=0.;
      if(uAlpFastMode>.5){
       fine=texture2D(zoneGrain,e.xz/vec2(1.9,2.3)+e.y*.08).rgb;
      }else{
       vec3 w=pow(abs(nz)+.001,vec3(4.));w/=w.x+w.y+w.z;
       fine=texture2D(zoneGrain,e.zy/vec2(2.2,1.7)).rgb*w.x+texture2D(zoneGrain,e.xz/vec2(1.9,2.3)).rgb*w.y+texture2D(zoneGrain,e.xy/vec2(2.3,1.6)).rgb*w.z;
       broad=texture2D(zoneGrain,e.xz/11.1+e.y*.016).b-.5;
      }
      float grains=mix(fine.b,mix(fine.g,fine.r,abs(nz.y)),snow)-.5;
      base*=exp2((grains*1.12+broad*.44)*(1.-smoothstep(uAlpFastMode>.5?24.:48.,grainMax,det)));
     }
      diffuseColor.rgb*=base;`)
    .replace('#include <lights_fragment_begin>',`
     vec3 zNormW=normalize(zoneNormal);
     AlpDetailOut zoneAlp=alpEvaluateSurface(zoneWorld,zNormW,material.diffuseColor,cameraPosition,sunDir);
     // Mirror alpine blue-ice veins & sapphire depth on Lhotse Wall (6,620-7,620m) and Khumbu Icefall (5,350-5,960m)
     float zSlopeSin=sqrt(max(0.0,1.0-zNormW.y*zNormW.y));
     float zLhotseBand=smoothstep(6600.0,6760.0,zoneWorld.y)*(1.0-smoothstep(7480.0,7760.0,zoneWorld.y));
     float zKhumbuBand=smoothstep(5350.0,5480.0,zoneWorld.y)*(1.0-smoothstep(5880.0,6100.0,zoneWorld.y));
     float zIceVeins=0.5+0.5*sin(zoneWorld.x*0.095-zoneWorld.z*0.072+zoneWorld.y*0.18+sin(zoneWorld.z*0.042+zoneWorld.y*0.06)*2.1);
     float zSteepIce=smoothstep(0.22,0.52,zSlopeSin)*(1.0-zoneAlp.rockMask*0.78)*(0.55+0.45*zIceVeins);
     float zBlueIce=clamp(max(zoneAlp.iceMask,(zLhotseBand*0.92+zKhumbuBand*0.74)*zSteepIce),0.0,1.0);
     vec3 zMirrorIceCol=mix(vec3(0.038,0.255,0.495),vec3(0.20,0.59,0.82),smoothstep(0.18,0.86,zIceVeins));
     zMirrorIceCol=mix(zMirrorIceCol,vec3(0.46,0.78,0.95),smoothstep(0.72,0.96,zIceVeins)*0.55);
     material.diffuseColor=mix(zoneAlp.albedoRgb,zMirrorIceCol,zBlueIce*mix(0.48,0.78,max(zLhotseBand,zKhumbuBand)));
     float zIceRough=mix(0.072,0.145,1.0-zIceVeins);
     material.roughness=max(mix(zoneAlp.roughness,zIceRough,zBlueIce*0.88),0.0525);
     if(dot(zoneAlp.normalPerturbWorld,zoneAlp.normalPerturbWorld)>1e-6){
       normal=normalize(normal+mat3(viewMatrix)*zoneAlp.normalPerturbWorld);
     }
     #include <lights_fragment_begin>`);
   sh.fragmentShader=sh.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
     float zs=cwmSunVisibility(zoneWorld);
     // Analytic Micro-Shadowing (Frostbite / UE5 4-ALU trick) for near-field snow sastrugi & rock ledges
     vec3 zPertN=normalize(zNormW+zoneAlp.normalPerturbWorld*0.92);
     float zMicroSun=clamp(dot(zPertN,sunDir),0.0,1.0);
     float zMicroShadow=smoothstep(0.0,0.58,2.0*zoneAlp.ao-0.86+zMicroSun*0.92);
     float zDirectMask=zs*mix(0.44,1.0,zMicroShadow)*mix(0.60,1.0,zoneAlp.ao);
     reflectedLight.directDiffuse*=zDirectMask;
     reflectedLight.directSpecular*=zs*mix(0.40,1.0,zMicroShadow)*mix(0.54,1.0,zoneAlp.ao);
     float zInShadow=clamp(1.0-zDirectMask,0.0,1.0);
     vec3 zSkyBounce=mix(vec3(1.0),vec3(0.76,0.92,1.24),zInShadow*(1.0-zoneAlp.rockMask*0.55)*daylightLevel);
     reflectedLight.indirectDiffuse*=zoneAlp.ao*zSkyBounce;
     reflectedLight.indirectSpecular*=mix(0.48,1.0,zoneAlp.ao);
     // Altitude-Stratified Alpenglow Peak Fire (cwmPeakFire) & Velvety Royal-Indigo Valley Twilight
     float zLowSun=1.0-smoothstep(0.04,0.32,sunDir.y);
     float zAltFire=mix(0.32,1.0,smoothstep(6200.0,8100.0,zoneWorld.y))*smoothstep(5200.0,5520.0,zoneWorld.y);
     float cwmPeakFire=zAltFire*zLowSun*direct;
     float cwmValleyTwi=(1.0-smoothstep(5250.0,6350.0,zoneWorld.y))*zLowSun;
     reflectedLight.directDiffuse*=mix(vec3(1.0),vec3(1.56,0.70,0.36),cwmPeakFire*0.86);
     reflectedLight.indirectDiffuse*=mix(vec3(1.0),vec3(0.50,0.66,1.24),cwmValleyTwi*(0.55+0.45*zInShadow));
     // Deep sapphire subsurface scattering on glacial blue ice + snow SSS
     vec3 zDeepIceSSS=vec3(0.04,0.38,0.68)*zBlueIce*(0.42+0.68*direct*zs)*0.55;
     reflectedLight.indirectDiffuse+=(zoneAlp.sssTint+zDeepIceSSS)*mix(vec3(0.42,0.62,0.92),sunlight,0.58)*(0.26+0.74*direct*zs);
     // Grazing Backlit Snow-Crest Rim Light (cwmRim) + Mirror Alpine Blue-Ice Specular Glint
     vec3 zRimV=normalize(cameraPosition-zoneWorld);
     float zNdv=max(0.0,dot(zNormW,zRimV));
     float cwmRim=pow(1.0-zNdv,3.0)*(0.32+0.68*pow(max(0.0,dot(-zRimV,sunDir)),2.0));
     float zCrestMask=smoothstep(5220.0,6650.0,zoneWorld.y)*(1.0-zoneAlp.rockMask*0.72);
     vec3 zRimCol=mix(sunlight,vec3(1.62,0.78,0.38),clamp(cwmPeakFire*0.80+zLowSun*0.35,0.0,1.0));
     vec3 zIceH=normalize(zRimV+sunDir);
     float zIceGlint=pow(max(0.0,dot(zNormW,zIceH)),56.0)*zBlueIce*direct*zs*1.25;
     vec3 zIceFresnel=vec3(0.42,0.76,1.06)*pow(1.0-zNdv,3.6)*zBlueIce*(0.28+0.72*daylightLevel)*0.52;
     reflectedLight.directSpecular+=sunlight*direct*zs*(zoneAlp.sparkle+zIceGlint)+zRimCol*cwmRim*zCrestMask*direct*(0.36+0.64*zs)*0.68;
     reflectedLight.indirectSpecular+=zIceFresnel;`)
    .replace('#include <opaque_fragment>','outgoingLight=cwmAir(outgoingLight,zoneWorld,cameraPosition);\n#include <opaque_fragment>').replace('#include <fog_fragment>','');
  };return m;
 }
 const foot=material(false),ring=material(true);
 return {foot,ring,clip,dispose(){foot.dispose();ring.dispose();for(const t of [orbit,grain]){t.image?.close?.();t.dispose();}}};
}
