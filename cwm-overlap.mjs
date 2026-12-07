// The survey, the Himalayan scale and the planet sample the same geographic land
// colours and radiance wherever their meshes touch. No camera or gameplay state lives here.
const bindings=new WeakMap();
function state(sky){
  let s=bindings.get(sky);
  if(!s){
    s={
      ovSun:sky.uniforms.sunDir,ovDay:sky.uniforms.daylightLevel,ovDirect:sky.uniforms.direct,
      ovSunColor:sky.uniforms.sunlight,ovHorizon:sky.uniforms.horizon,ovDensity:sky.uniforms.airDensity,
      ovCloudCover:sky.uniforms.cwmCloudCover,ovCloudOffset:sky.uniforms.cwmCloudOffset,
      ovFine:{value:null},ovFineWeight:{value:0},ovPhotograph:{value:null},ovContinent:{value:null},ovWorldMap:{value:null},ovOnline:{value:0},ovReady:{value:0},ovPlateReady:{value:0}
    };
    bindings.set(sky,s);
  }
  return s;
}
export function bindOverlapPhotos(sky,photograph,continent,globe,localWeight=1,plateWeight=1,onlineWeight=1){
  const s=state(sky);
  s.ovPhotograph.value=photograph; s.ovContinent.value=continent;s.ovWorldMap.value=globe;
  s.ovOnline.value=globe?onlineWeight:0;s.ovReady.value=photograph?localWeight:0;s.ovPlateReady.value=continent?plateWeight:0;
}
export function bindDetailPhoto(sky,photo,fade){const s=state(sky);s.ovFine.value=photo;s.ovFineWeight.value=fade;}
export function releaseOverlap(sky,world){const s=bindings.get(sky);if(s&&s.ovWorldMap.value===world){s.ovOnline.value=s.ovReady.value=s.ovPlateReady.value=s.ovFineWeight.value=0;s.ovFine.value=s.ovPhotograph.value=s.ovContinent.value=s.ovWorldMap.value=null;}}

const geoGLSL=`
uniform vec3 ovSun,ovHorizon,ovSunColor;
uniform float ovDay,ovDirect,ovDensity,ovReady,ovPlateReady,ovOnline,ovCloudCover;
uniform vec2 ovCloudOffset;
uniform sampler2D ovPhotograph,ovFine,ovWorldMap;uniform float ovFineWeight;
const float ovR=6371008.8;
vec2 ovLonLat(vec2 geo){return vec2(86.89+geo.x/98179.42843,28.-geo.y/111195.0802);}
float ovHeight(vec3 world){return length(world+vec3(0.,ovR,0.))-ovR;}
vec3 ovGlobalPhoto(vec2 lonLat){
  return texture2D(ovWorldMap,vec2(fract((lonLat.x+180.)/360.),(lonLat.y+90.)/180.)).rgb;
}
vec3 ovPaint(vec2 geo){
  vec3 photo;
  if(ovReady>=.9999)photo=texture2D(ovPhotograph,vec2(.5+geo.x/491520.,.5-geo.y/491520.)).rgb;
  else{photo=ovGlobalPhoto(ovLonLat(geo));if(ovReady>.0001)photo=mix(photo,texture2D(ovPhotograph,vec2(.5+geo.x/491520.,.5-geo.y/491520.)).rgb,ovReady);}
  float detail=(1.-smoothstep(21000.,32100.,length(geo)))*ovFineWeight;
  if(detail>.0001){
    vec3 closePhoto=texture2D(ovFine,vec2(.5+geo.x/65536.,.5-geo.y/65536.)).rgb;
    photo=mix(photo,closePhoto,detail);
  }
  return photo;
}
float ovHash(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.5);return fract(p.x*p.y);}
float ovNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(ovHash(i),ovHash(i+vec2(1.,0.)),f.x),mix(ovHash(i+vec2(0.,1.)),ovHash(i+vec2(1.,1.)),f.x),f.y);}
vec3 ovShade(vec3 photo,vec3 point,vec3 groundNormal,float relief){
  vec3 up=normalize(point+vec3(0.,ovR,0.));
  float day=smoothstep(-.12,.14,dot(up,ovSun));
  vec3 n=normalize(mix(up,normalize(groundNormal),clamp(relief*1.55,0.,.94)));
  float facing=dot(n,ovSun);
  float lowSun=1.-smoothstep(.08,.48,ovSun.y);
  // Crisp geological rock vs snow couloir separation on distant 20-220 km Himalayan peaks
  float pAlt=ovHeight(point);
  float n1=ovNoise(point.xz*.00065+pAlt*.00045);
  float n2=ovNoise(point.xz*.0028-pAlt*.0016);
  float n3=ovNoise(point.xz*.0082+pAlt*.0038);
  float ridgeMicro=(1.-abs(n1*2.-1.))*.46+(1.-abs(n2*2.-1.))*.36+(1.-abs(n3*2.-1.))*.18;
  float steep=smoothstep(.10,.46,1.-abs(n.y));
  float lum=dot(photo,vec3(.2126,.7152,.0722));
  // Sharpen snow vs dark Himalayan gneiss ridges so distant peaks read like real rock-and-ice massifs
  vec3 crispPhoto=pow(max(mix(vec3(lum),photo,1.28),vec3(.001)),vec3(1.14));
  float farRockExpose=steep*smoothstep(.34,.74,ridgeMicro)*smoothstep(4300.,5800.,pAlt);
  vec3 farGneiss=vec3(.068,.082,.108)*(0.66+0.66*ridgeMicro);
  crispPhoto=mix(crispPhoto,farGneiss,farRockExpose*.60);
  crispPhoto*=exp2((ridgeMicro-.50)*(.72+.88*steep)*smoothstep(3500.,5200.,pAlt));
  // Drifting photographic cloud shadows gliding across distant 20-160 km Himalayan massifs (zero extra sampler!)
  float cloudShad=1.;
  if(ovCloudCover>.02){
    vec2 cInt=point.xz+ovSun.xz*max(0.,10400.-pAlt)/max(.12,ovSun.y);
    float cn=ovNoise((cInt/22000.+ovCloudOffset+vec2(.66,.31))*5.2);
    float cn2=ovNoise((cInt/9500.+ovCloudOffset*1.5+vec2(.19,.58))*4.6);
    float cMask=smoothstep(mix(.64,.35,clamp(ovCloudCover*1.6,0.,1.)),.90,cn*.62+cn2*.44);
    cloudShad=1.-mix(.34,.60,clamp(ovCloudCover*1.3,0.,1.))*cMask;
  }
  // Dramatic National Geographic lighting: velvety Himalayan sapphire shadows vs blazing warm sunlit faces!
  float alpenLow=1.-smoothstep(.05,.25,ovSun.y);
  float peakFire=smoothstep(6400.,8100.,pAlt)*alpenLow*ovDirect;
  float valleyTwi=(1.-smoothstep(5250.,6350.,pAlt))*alpenLow;
  vec3 shadowAmb=mix(vec3(.10,.20,.40),vec3(.19,.33,.55),smoothstep(4800.,7800.,pAlt));
  shadowAmb*=mix(vec3(1.0),vec3(0.48,0.64,1.24),valleyTwi*0.82);
  vec3 sunBoost=mix(vec3(1.04,1.02,0.99),ovSunColor*1.16,.54+.36*lowSun);
  sunBoost*=mix(vec3(1.0),vec3(1.52,0.68,0.36),peakFire*0.85);
  vec3 daylight=shadowAmb+sunBoost*(1.28*max(0.,facing)*cloudShad+.08*max(0.,facing+.25)*day);
  vec3 result=crispPhoto*mix(vec3(.022,.044,.084),daylight,day);
  vec3 ray=cameraPosition-point;
  float distanceM=length(ray);
  vec3 viewToCam=ray/max(.1,distanceM);
  // Grazing Backlit Snow-Crest Rim Light on distant 20-120km Himalayan giants (Ama Dablam, Makalu, Pumori, Lhotse)
  float crestRim=pow(1.-max(0.,dot(n,viewToCam)),3.2)*(.28+.72*pow(max(0.,dot(-viewToCam,ovSun)),2.2));
  float snowCrest=smoothstep(5800.,7500.,pAlt)*smoothstep(.22,.64,lum)*(1.-farRockExpose*.65);
  vec3 rimCol=mix(ovSunColor,vec3(1.48,0.74,0.42),peakFire*0.65);
  result+=rimCol*crestRim*snowCrest*ovDirect*day*(.34+.66*cloudShad)*0.62;
  float startH=pAlt,eyeH=ovHeight(cameraPosition);
  float dh=clamp((eyeH-startH)/7600.,-16.,1600.);
  float topDensity=exp(-clamp((startH-6400.)/7600.,-1.,24.));
  float meanDensity=abs(dh)<.002?topDensity:topDensity*(1.-exp(-dh))/dh;
  // Stratified lowland basin veil (<5,700 m) while keeping >6,800 m 8,000m peaks crystal-sharp!
  float lowlandVeil=(1.-smoothstep(3800.,5700.,pAlt))*smoothstep(36000.,80000.,distanceM)*day;
  float highPeakClarity=smoothstep(6400.,7800.,pAlt);
  float haze=(1.-exp(-ovDensity*distanceM*meanDensity*mix(.54,.34,highPeakClarity)))*
    mix(.80,.32,smoothstep(7600.,70000.,eyeH));
  haze=clamp(max(haze,lowlandVeil*.62),0.,mix(0.90,0.62,highPeakClarity));
  float mu=max(0.,dot(-viewToCam,ovSun));
  vec3 air=ovHorizon*(.68+.30*day)+ovSunColor*(.12*pow(mu,5.)+.26*pow(mu,18.))*ovDirect*(.7+.85*lowSun);
  // Subtle luminous atmospheric tint on veiled far lowlands
  vec3 veilCol=mix(air,mix(ovHorizon*0.86+vec3(0.10,0.13,0.18),ovSunColor*0.88,0.28*day),lowlandVeil*0.45);
  float orbit=smoothstep(120000.,1600000.,eyeH);
  float grazing=pow(1.-max(0.,dot(up,viewToCam)),4.);
  haze*=mix(1.,.17+.56*grazing,orbit);
  veilCol=mix(veilCol,vec3(.095,.21,.36)*(.22+.78*day),orbit);
  return mix(result,veilCol,haze*mix(.35,1.,day));
}
`;
// The 491 km, 250 m/texel photograph belongs on the outer apron join (28-47.5 km) and high orbital views.
// Keep full-detail cwmTerrain shading intact across all near & mid-range Khumbu peaks (<28 km) to prevent sudden clarity downgrades.
export function installCwmOverlap(material,sky){
  const previous=material.onBeforeCompile,cache=material.customProgramCacheKey(),resources=state(sky);
  material.customProgramCacheKey=()=>cache+':khumbu-visible-lod-v3';
  material.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer);
    Object.assign(shader.uniforms,resources);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+geoGLSL);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float ovFarWeight=smoothstep(28000.,47500.,length(cwmWorld.xz));
      float ovFromAbove=smoothstep(14500.,28000.,ovHeight(cameraPosition));
      float ovMix=ovOnline*ovReady*(1.-(1.-ovFarWeight)*(1.-ovFromAbove));
      if(ovMix>.0001){
        vec3 p=ovShade(ovPaint(cwmWorld.xz),cwmWorld,cwmSmoothWorldNormal,.53);
        outgoingLight=mix(outgoingLight,p,ovMix);
      }
      #include <opaque_fragment>`);
  };
  material.needsUpdate=true;
}

const wideGLSL=`
uniform sampler2D ovContinent;
float ovContinentWeight(vec2 lonLat){
  vec2 uv=(lonLat-vec2(57.,10.))/vec2(60.,37.);
  float edge=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
  return smoothstep(.005,.105,edge);
}
vec3 ovPhotography(vec2 lonLat,vec2 geo){
  vec3 land=ovGlobalPhoto(lonLat);
  float orbit=ovHeight(cameraPosition);
  float wide=ovPlateReady*ovContinentWeight(lonLat)*(1.-smoothstep(900000.,3700000.,orbit));
  if(wide>.0001){
    vec3 plate=texture2D(ovContinent,clamp((lonLat-vec2(57.,10.))/vec2(60.,37.),0.,1.)).rgb;
    land=mix(land,plate,wide);
  }
  float local=(1.-smoothstep(78000.,211000.,length(geo)))*(1.-smoothstep(720000.,2900000.,orbit));
  if(local>.0001) land=mix(land,ovPaint(geo),local);
  return land;
}`;
// All three use the renderer's standard output transform, including its actual ACES exposure.
export function makeOverviewMaterial(T,sky,kind){
  const u=state(sky),global=kind==='globe';
  const m=new T.MeshBasicMaterial({color:0xffffff,fog:false,toneMapped:true});
  m.customProgramCacheKey=()=>('cwm-overview-photography-'+kind);
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,u);
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 geoDegrees; varying vec2 ovDegrees; varying vec3 ovPoint,ovNormal;')
      .replace('#include <project_vertex>','#include <project_vertex>\novDegrees=geoDegrees;ovPoint=(modelMatrix*vec4(transformed,1.)).xyz;ovNormal=mat3(modelMatrix)*normal;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 ovDegrees;varying vec3 ovPoint,ovNormal;\n'+geoGLSL+wideGLSL)
      .replace('#include <opaque_fragment>',`
        vec2 ovGeo=vec2((ovDegrees.x-86.89)*98179.42843,(28.-ovDegrees.y)*111195.0802);
        float ovD=length(ovGeo);
        float ovBlend=ovContinentWeight(ovDegrees);
        // Where coarse surfaces overlap they have the same paint and approach the same radial normal.
        float overviewRelief=.53*(1.-smoothstep(133000.,227000.,ovD))+
          .30*smoothstep(133000.,227000.,ovD)*ovBlend*(1.-smoothstep(1800000.,5500000.,ovHeight(cameraPosition)));
        outgoingLight=ovShade(ovPhotography(ovDegrees,ovGeo),ovPoint,ovNormal,${global?'0.':'overviewRelief'});
        #include <opaque_fragment>`);
  };
  return m;
}
