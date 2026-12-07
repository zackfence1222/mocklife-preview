// X east, Y altitude above sea level in metres, Z south. The journey owns and advances the clock.
const DEG = Math.PI / 180;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const smooth = (lo, hi, n) => {
  const t = clamp((n - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};
const latitude = 27.974, longitude = 86.91, utcOffsetH = 5.75;

// NOAA GML's fractional-year approximation. Angles are geometric (refraction is not included).
export function cwmSolarPosition(date, hour) {
  if (!Number.isFinite(hour) || !/^\d{4}-\d\d-\d\d$/.test(date)) {
    throw new TypeError('Expected ISO civil date and decimal Nepal Standard Time.');
  }
  const [year, month, day] = date.split('-').map(Number);
  const stamp = Date.UTC(year, month - 1, day);
  if (new Date(stamp).toISOString().slice(0,10) !== date) throw new RangeError('Invalid civil date.');
  const yearStart = Date.UTC(year, 0, 1), days = (Date.UTC(year+1,0,1) - yearStart) / 86400000;
  const gamma = (2 * Math.PI / days) * ((stamp - yearStart) / 86400000 + (hour - 12) / 24);
  const c = Math.cos, s = Math.sin;
  const eq = 229.18*(0.000075+0.001868*c(gamma)-0.032077*s(gamma)-0.014615*c(2*gamma)-0.040849*s(2*gamma));
  const dec = 0.006918-0.399912*c(gamma)+0.070257*s(gamma)-0.006758*c(2*gamma)+0.000907*s(2*gamma)-0.002697*c(3*gamma)+0.00148*s(3*gamma);
  const ha = (hour*15 + eq/4 + longitude - 15*utcOffsetH - 180)*DEG;
  const phi = latitude*DEG;
  const east = -c(dec)*s(ha);
  const up = s(phi)*s(dec)+c(phi)*c(dec)*c(ha);
  const north = c(phi)*s(dec)-s(phi)*c(dec)*c(ha);
  return { direction:[east,up,-north], altitudeRad:Math.asin(clamp(up,-1,1)), azimuthRad:(Math.atan2(east,north)+2*Math.PI)%(2*Math.PI) };
}

const distancesM = Array.from({length:80}, (_, i) => 16 * Math.pow(1250, i/79));
function horizonAt(sampleHeight, x, y, z, azimuthRad) {
  if (typeof sampleHeight !== 'function' || !Number.isFinite(y)) return 0;
  const dx = Math.sin(azimuthRad), dz = -Math.cos(azimuthRad);
  let maxTangent = 0;
  for (const d of distancesM) {
    const h = sampleHeight(x+dx*d,z+dz*d);
    if (Number.isFinite(h)) maxTangent = Math.max(maxTangent,(h-y-d*d/(2*6371008.8))/d);
  }
  return Math.atan(maxTangent);
}

const cloudFieldGLSL = `
uniform sampler2D cwmCloudNoise;
uniform float cwmCloudCover;
uniform vec2 cwmCloudOffset;
const float cwmCloudY=10400.0;
float cwmCloudField(vec2 worldXZ) {
  // Stretch along Himalayan jet-stream axis so high ice clouds read as delicate windswept cirrus wisps, never a round blotch.
  vec2 jetXZ = worldXZ * vec2(0.68, 1.65);
  float base = texture2D(cwmCloudNoise, jetXZ / 21000. + cwmCloudOffset + vec2(.66, .31)).r;
  float wisp = texture2D(cwmCloudNoise, jetXZ * vec2(1.45, 2.35) / 21000. + cwmCloudOffset * 1.35 + vec2(.23, .71)).r;
  return base * 0.68 + wisp * 0.32;
}
float cwmCloudThickness(float n) {
  float edge=mix(.54,.07,cwmCloudCover);
  return pow(smoothstep(edge,.96,n),.92)*smoothstep(.003,.115,cwmCloudCover);
}
`;

// Zero-sampler procedural drifting Himalayan cloud-shadow gobos for terrain shaders
// (preserves Apple Silicon / WebKit 16 fragment texture unit budget!).
const terrainCloudShadowGLSL = `
uniform float cwmCloudCover;
uniform vec2 cwmCloudOffset;
const float cwmCloudY=10400.0;
float cwmGoboHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float cwmGoboNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(cwmGoboHash(i), cwmGoboHash(i + vec2(1.0, 0.0)), f.x),
             mix(cwmGoboHash(i + vec2(0.0, 1.0)), cwmGoboHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float cwmCloudShadowGobo(vec3 p, vec3 sDir) {
  if (cwmCloudCover < .02 || p.y > cwmCloudY + 250.) return 1.;
  vec2 intercept = p.xz + sDir.xz * max(0., cwmCloudY - p.y) / max(.11, sDir.y);
  vec2 q1 = (intercept / 17500. + cwmCloudOffset * 1.15 + vec2(.66, .31)) * 5.2;
  vec2 q2 = (intercept / 7800. + cwmCloudOffset * 1.65 + vec2(.19, .58)) * 4.6;
  float nBroad = cwmGoboNoise(q1) * 0.66 + cwmGoboNoise(q1 * 2.13 + vec2(3.7, 1.9)) * 0.34;
  float nCumulus = cwmGoboNoise(q2) * 0.68 + cwmGoboNoise(q2 * 2.07 + vec2(7.1, 4.3)) * 0.32;
  float cloudPatch = smoothstep(mix(.64, .34, clamp(cwmCloudCover * 1.6, 0., 1.)), .90, nBroad * 0.62 + nCumulus * 0.44);
  float shadowStrength = mix(.34, .64, clamp(cwmCloudCover * 1.35, 0., 1.));
  return 1. - shadowStrength * cloudPatch;
}
`;

export const CWM_TERRAIN_GLSL = `
uniform vec3 sunDir, sunlight, horizon;
uniform float direct, daylightLevel, airDensity;
uniform sampler2D cwmHorizonAtlas;
uniform float cwmHorizonReady;
${terrainCloudShadowGLSL}
float cwmHorizonCell(vec2 cellUV,float sector) {
  vec2 tile=vec2(mod(sector,6.),floor(mod(sector,24.)/6.));
  return texture2D(cwmHorizonAtlas,(tile+(clamp(cellUV,0.,1.)*192.+.5)/193.)/vec2(6.,4.)).r * 1.5707963;
}
float cwmTerrainVisibility(vec3 p) {
  vec2 gridUV=(p.xz-vec2(-4608.,-4352.))/12288.;
  float edge=min(min(gridUV.x,gridUV.y),min(1.-gridUV.x,1.-gridUV.y));
  if(edge<=0. || cwmHorizonReady<=.001) return 1.;
  float az=mod(atan(sunDir.x,-sunDir.z)+6.2831853,6.2831853)*3.8197186;
  float h=mix(cwmHorizonCell(gridUV,floor(az)),cwmHorizonCell(gridUV,mod(floor(az)+1.,24.)),fract(az));
  float visibility=smoothstep(h-.022,h+.022,asin(clamp(sunDir.y,-1.,1.)));
  return mix(1.,visibility,cwmHorizonReady*smoothstep(0.,.033,edge));
}
float cwmCloudTransmittance(vec3 p) {
  return cwmCloudShadowGobo(p, sunDir);
}
float cwmSunVisibility(vec3 worldPosition) {
  if(direct<.001) return 1.;
  return cwmTerrainVisibility(worldPosition)*cwmCloudTransmittance(worldPosition);
}
float cwmDirectSun(vec3 positionM,vec3 unitNormal) {
  return direct*max(0.,dot(normalize(unitNormal),sunDir))*cwmSunVisibility(positionM);
}
vec3 cwmAir(vec3 radiance,vec3 worldPosition,vec3 eyePosition) {
  vec3 ray=worldPosition-eyePosition; float dist=max(.1,length(ray));
  vec3 viewDir=ray/dist;
  float rhoEye=exp(-clamp((eyePosition.y-6400.)/7200.,-1.,12.));
  float dz=clamp(ray.y/7200.,-12.,12.);
  float pathDensity=abs(dz)<.003?rhoEye:rhoEye*(1.-exp(-dz))/dz;
  // Strictly stratify glacial-indigo valley mist below 6,350 m while keeping >6,800 m 8,000m giants crystal-sharp!
  float valleyCap=1.-smoothstep(5900.,6350.,worldPosition.y);
  float valleyMist=exp(-max(0.,worldPosition.y-5100.)/1050.)*valleyCap*smoothstep(600.,5400.,dist)*0.36;
  float highPeakClarity=smoothstep(6400.,7600.,worldPosition.y);
  float upperHazeScale=mix(0.84,0.42,highPeakClarity);
  float transmittance=exp(-dist*airDensity*pathDensity*(upperHazeScale+valleyMist*2.15));
  float mu=max(0.,dot(viewDir,sunDir));
  float lowSun=1.-smoothstep(.06,.34,sunDir.y);
  // Cool glacial-indigo depth layering between ridges + warm directional Mie backlit ridge glow
  vec3 ridgeIndigo=mix(vec3(0.16,0.28,0.52),vec3(0.30,0.46,0.72),daylightLevel);
  vec3 rayleighAir=mix(horizon*(.64+.36*daylightLevel), horizon*vec3(0.82,0.93,1.12), 0.42*(1.-lowSun));
  rayleighAir=mix(rayleighAir,ridgeIndigo,clamp(valleyMist*1.18,0.,0.54)*(1.-lowSun*0.42));
  vec3 mieScatter=sunlight*direct*(.14*pow(mu,4.)+.36*pow(mu,18.))*(.65+1.05*lowSun);
  vec3 air=rayleighAir+mieScatter;
  float mistMix=clamp(1.-transmittance+valleyMist*0.22*daylightLevel,0.,mix(0.90,0.58,highPeakClarity));
  return mix(radiance,air,mistMix);
}
`;

const skyVertex=`
varying vec3 cwmDirection;
void main(){
  cwmDirection=position;
  vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
  gl_Position=p.xyww;
}
`;
const skyFragment=`
varying vec3 cwmDirection;
uniform vec3 sunDir,zenith,horizon,sunlight;
uniform float direct,daylightLevel,cwmSkyAltitude,cwmCloudCover;
void main(){
  vec3 d=normalize(cwmDirection);
  float mu=clamp(dot(d,sunDir),-1.,1.);
  vec3 observerRadius=cameraPosition+vec3(0.,6371008.8,0.);
  float observerHeight=length(observerRadius)-6371008.8;
  float verticalCos=dot(d,normalize(observerRadius));
  float h=clamp(verticalCos,0.,1.);
  // Authentic 8,848 m Death-Zone stratospheric sky darkening + deep royal-cobalt twilight zenith for 蓝调暮光
  float deathZoneAir=smoothstep(5400.,9400.,observerHeight);
  float highAir=smoothstep(9400.,68000.,observerHeight);
  float blueHour=(1.-smoothstep(.045,.135,sunDir.y))*smoothstep(-.18,-.02,sunDir.y);
  float deepCobalt=1.-smoothstep(.02,.085,sunDir.y);
  float alpenLow=smoothstep(.01,.055,sunDir.y)*(1.-smoothstep(.17,.225,sunDir.y));
  vec3 stratoZenith=mix(zenith,zenith*vec3(0.40,0.50,0.76),deathZoneAir*0.64);
  stratoZenith=mix(stratoZenith,vec3(0.016,0.052,0.22),clamp(blueHour*0.58+deepCobalt*0.42,0.,0.92));
  stratoZenith=mix(stratoZenith,vec3(0.028,0.016,0.145),alpenLow*0.62);
  vec3 top=mix(stratoZenith,stratoZenith*.11,highAir);
  float gradient=1.-exp(-mix(3.6,4.8,deathZoneAir)*pow(h,.58));
  // Warm rose-gold-to-amber lower atmospheric horizon band for 日落金山 (sunDir.y in [0.01, 0.22]), eliminating pale grey horizon flatness
  float sunAz=0.5+0.5*mu;
  vec3 alpenHorizon=mix(vec3(0.66,0.21,0.15),vec3(1.08,0.42,0.10),pow(max(sunAz,0.0001),1.1));
  vec3 effHorizon=mix(horizon,alpenHorizon,alpenLow*0.82);
  vec3 air=mix(effHorizon,top,gradient);
  // Velvety rose-violet atmospheric bridge seamlessly linking warm amber horizon into deep violet-cobalt zenith
  float midBridge=exp(-pow((h-0.14)/0.11,2.))*alpenLow;
  air=mix(air,mix(vec3(0.19,0.065,0.21),vec3(0.34,0.105,0.19),sunAz),midBridge*0.40);
  // Crisp luminous atmospheric horizon limb scattering band
  float horizonGlow=exp(-pow(h/0.11,1.6))*(0.22+0.28*daylightLevel);
  air+=effHorizon*horizonGlow*mix(0.24,0.34,alpenLow);
  float twilight=1.-smoothstep(.02,.44,sunDir.y);
  float alpenBand=smoothstep(.01,.065,sunDir.y)*(1.-smoothstep(.185,.245,sunDir.y));
  // Boosted Belt of Venus anti-solar pink-rose arch for 日落金山 & 蓝调暮光
  float belt=exp(-pow((h-.078)/.068,2.))*(0.32+0.68*pow(max(0.,-mu),1.45));
  vec3 beltCol=mix(vec3(.30,.072,.112),vec3(.38,.10,.13),alpenLow);
  air+=beltCol*belt*(0.42*twilight*smoothstep(-.16,.07,sunDir.y)+mix(0.95,0.72,alpenLow)*alpenBand);
  // Molten golden-rose horizon glow wrapping toward low sun (sunDir.y in [0.01, 0.22])
  float sunHorizon=exp(-pow(h/0.17,1.45))*(0.26+0.74*pow(max(0.,mu),2.4));
  vec3 moltenGlow=mix(vec3(1.12,0.38,0.19),vec3(1.26,0.62,0.30),smoothstep(.06,.18,sunDir.y));
  air+=(sunlight*0.42+moltenGlow*mix(0.48,0.58,alpenLow)*alpenBand)*sunHorizon*twilight*smoothstep(-.10,.12,sunDir.y);
  // From orbit each ray sees the sky only along the atmospheric shell that it crosses.
  float minHeight=verticalCos<0.?length(cross(observerRadius,d))-6371008.8:observerHeight;
  float pathScatter=exp(-max(0.,minHeight)/9500.);
  vec3 nearPoint=observerRadius+d*max(0.,-dot(observerRadius,d));
  float sunlitLimb=smoothstep(-.17,.14,dot(normalize(nearPoint),sunDir));
  vec3 limb=mix(vec3(.008,.019,.044),vec3(.20,.39,.63),sunlitLimb)*pathScatter;
  vec3 orbitalSky=vec3(.00022,.00036,.00075)+limb;
  float orbit=smoothstep(10500.,52000.,observerHeight);
  air=mix(air,orbitalSky,orbit);
  // Dual-lobe Henyey-Greenstein Mie solar aureole + HDR blazing sun disc (triggers soft optical bloom!)
  float glow=smoothstep(-.14,.08,sunDir.y)*(1.-cwmCloudCover*.48)*mix(1.,pathScatter,orbit);
  air+=sunlight*glow*(.18*pow(max(0.,mu),5.)+.52*pow(max(0.,mu),48.)+1.35*pow(max(0.,mu),280.))*(.62+.95*twilight);
  float sunRadius=0.0052;
  float sep=length(d-sunDir);
  float rim=max(.00042,fwidth(sep));
  float disk=1.-smoothstep(sunRadius-rim,sunRadius+rim,sep);
  air+=sunlight*disk*11.5*mix(smoothstep(-.012,.004,sunDir.y),1.,orbit);
  gl_FragColor=vec4(air,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const cloudVertex=`
varying vec3 cwmWorld;
void main(){
  vec3 p=position;
  p.y -= dot(p.xz,p.xz)/(2.*6371008.8);
  cwmWorld=p;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
`;
const cloudFragment=`
varying vec3 cwmWorld;
uniform vec3 sunDir,sunlight,horizon,zenith;
uniform float direct,daylightLevel,cwmSkyAltitude;
${cloudFieldGLSL}
void main(){
  vec3 toCloud=cwmWorld-cameraPosition;
  float dist=length(toCloud);
  vec3 sight=toCloud/max(dist,.1);
  float n=cwmCloudField(cwmWorld.xz);
  float body=cwmCloudThickness(n);
  float alpha=body*smoothstep(120.,850.,dist)*(1.-smoothstep(72000.,128000.,dist))*(1.-smoothstep(31000.,93000.,cwmSkyAltitude));
  if(alpha<.007) discard;
  vec2 sunXZ=sunDir.xz/max(.0001,length(sunDir.xz));
  float neighbour=cwmCloudField(cwmWorld.xz+sunXZ*220.);
  float sunFacing=clamp(.46+(n-neighbour)*4.4,0.,1.);
  float edge=1.-smoothstep(.09,.80,body);
  float low=1.-smoothstep(.06,.48,sunDir.y);
  float topView=smoothstep(-.10,.12,-sight.y);
  // Ice-crystal veils high above the trek catch twilight before direct light reaches the valley.
  float light=smoothstep(-.08,.105,sunDir.y)*(1.-.32*cwmCloudCover);
  vec3 shade=(horizon*.47+zenith*.24+vec3(.048,.055,.078))*mix(.80,1.00,topView);
  vec3 cloud=shade+sunlight*light*(.12+.82*sunFacing+.18*topView+.24*edge*low);
  float scatter=pow(max(0.,dot(sunDir,sight)),8.);
  cloud+=sunlight*(light*edge*(.17+.68*scatter));
  float aerial=1.-exp(-dist*.000015);
  cloud=mix(cloud,horizon,aerial*.72);
  float opacity=mix(.48,.86,cwmCloudCover)*mix(.34,1.,smoothstep(.028,.19,abs(sight.y)));
  gl_FragColor=vec4(cloud,alpha*opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// The material can reuse the returned uniforms/GLSL for sun, clouds, and metre-based air on the terrain.
// Set date and hour from the *current* Nepal journey clock. Null cover gives clear sky.
// sampleHeight(x,z) returns elevation in metres and NaN outside coverage.
export function makeCwmAtmosphere({THREE:T,scene,sampleHeight,horizonUrl=new URL('./cwm-horizons.png',import.meta.url).href,cloudUrl=new URL('./cwm-cloud-optical.webp',import.meta.url).href}) {
  const hold=value=>({value});
  const fallback=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1,T.RGBAFormat);
  fallback.needsUpdate=true;
  const uniforms={
    sunDir:hold(new T.Vector3()),sunlight:hold(new T.Color()),zenith:hold(new T.Color()),horizon:hold(new T.Color()),
    direct:hold(0),daylightLevel:hold(0),airDensity:hold(.000028),
    cwmSkyAltitude:hold(6400),cwmCloudNoise:hold(fallback),cwmCloudCover:hold(0),cwmCloudOffset:hold(new T.Vector2()),
    cwmHorizonAtlas:hold(fallback),cwmHorizonReady:hold(0)
  };
  const domeGeometry=new T.SphereGeometry(1,32,20);
  const domeMaterial=new T.ShaderMaterial({uniforms,vertexShader:skyVertex,fragmentShader:skyFragment,side:T.BackSide,depthWrite:false,depthTest:true,depthFunc:T.LessEqualDepth,fog:false});
  const dome=new T.Mesh(domeGeometry,domeMaterial);
  dome.name='Cwm atmosphere'; dome.frustumCulled=false; dome.renderOrder=9999;
  const cloudGeometry=new T.PlaneGeometry(260000,260000,30,30);
  cloudGeometry.rotateX(-Math.PI/2);cloudGeometry.translate(0,10400,0);
  const cloudMaterial=new T.ShaderMaterial({uniforms,vertexShader:cloudVertex,fragmentShader:cloudFragment,side:T.DoubleSide,transparent:true,depthWrite:false,fog:false,forceSinglePass:true});
  const cloud=new T.Mesh(cloudGeometry,cloudMaterial);
  cloud.name='High ice clouds'; cloud.frustumCulled=false; cloud.visible=false;
  const sun=new T.DirectionalLight(0xffffff,1),skyLight=new T.HemisphereLight(0xbad7ed,0x8096ac,1);
  sun.name='Sun above Khumbu'; skyLight.name='Diffuse sky and snow bounce';
  scene.add(dome,cloud,sun,sun.target,skyLight);
  const previousFog=scene.fog,air=new T.FogExp2(0xc0d1e5,.000026);
  scene.fog=air;
  let disposed=false,horizonMap=null,cloudMap=null,horizonReadyAt=0;
  if(cloudUrl && typeof document!=='undefined') {
    const texture=new T.TextureLoader().load(cloudUrl,map=>{
      if(disposed){map.dispose();return;}
      cloudMap=map;uniforms.cwmCloudNoise.value=map;
    },undefined,()=>texture.dispose());
    texture.flipY=false;texture.colorSpace=T.NoColorSpace;
    texture.wrapS=texture.wrapT=T.MirroredRepeatWrapping;
    texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
  }
  if(horizonUrl && typeof document!=='undefined') {
    const texture=new T.TextureLoader().load(horizonUrl,map=>{
      if(disposed){map.dispose();return;}
      horizonMap=map;uniforms.cwmHorizonAtlas.value=map;horizonReadyAt=performance.now();
    },undefined,()=>{texture.dispose();});
    texture.flipY=false;texture.colorSpace=T.NoColorSpace;texture.minFilter=T.LinearFilter;texture.magFilter=T.LinearFilter;texture.generateMipmaps=false;
  }
  const color=hex=>new T.Color(hex);
  const palette={
    dark:color('#071024'), night:color('#162440'), day:color('#082d6e'), cirrus:color('#4a75a8'),
    civilSky:color('#b2cae6'),nightSky:color('#7f96bc'),civilBounce:color('#8699b6'),nightBounce:color('#586a88'),
    shadowBlue:color('#4f86d4'), lowTop:color('#0d225c'), twilightAir:color('#466cb4'), twilightSky:color('#3c66b2'),
    dawnAir:color('#f2935a'), dayAir:color('#7eb2e4'), overcastAir:color('#a4b6c8'),
    sunLow:color('#ff6424'), sunGold:color('#ffe2b4'), sunHigh:color('#fff9ef'), bounce:color('#5274a6')
  };
  let cachedDate='',cachedHour=NaN,civilDay=0,solar=null;
  let previousClockSeconds=null,windPhaseEast=0,windPhaseSouth=0;
  let lastX=Infinity,lastZ=Infinity,lastY=Infinity,lastAzimuth=Infinity,occluder=0;

  function update({date,hour,cloudCover=null,windMps=0,windToDeg=90,position,camera,fogMult=1.0}) {
    if(disposed)return null;
    if(horizonReadyAt>0&&uniforms.cwmHorizonReady.value<1){
      uniforms.cwmHorizonReady.value=smooth(horizonReadyAt,horizonReadyAt+950,performance.now());
    }
    const px=position?.x??position?.[0]??0, py=position?.y??position?.[1]??6400, pz=position?.z??position?.[2]??0;
    // Sub-minute angular motion is small. Avoid rebuilding a calendar date every animation frame.
    if(!solar||date!==cachedDate||Math.abs(hour-cachedHour)>1/360){
      solar=cwmSolarPosition(date,hour);
      cachedDate=date;cachedHour=hour;civilDay=Date.parse(date+'T00:00:00Z')/86400000;
    }
    const cover=Number.isFinite(cloudCover)?clamp(cloudCover,0,1):0;
    const fMult=Number.isFinite(fogMult)?clamp(fogMult,0.4,5.0):1.0;
    const el=solar.altitudeRad/DEG,day=smooth(-12,13,el),high=smooth(2,30,el),skyBlue=smooth(5.0,13.5,el);
    const transmission=smooth(-1.2,5,el)*(1.-.42*cover);
    const toGold=smooth(8.2,13.4,el),toIvory=smooth(13.2,20.5,el);
    const twilightCool=smooth(-7,1.5,el)*(1.-smooth(5.8,8.8,el));
    uniforms.sunDir.value.fromArray(solar.direction);
    uniforms.daylightLevel.value=.11+.89*day;
    uniforms.direct.value=transmission;
    uniforms.sunlight.value.copy(palette.sunLow).lerp(palette.sunGold,toGold).lerp(palette.sunHigh,toIvory);
    uniforms.zenith.value.copy(palette.dark).lerp(palette.lowTop,smooth(-16,-1,el)).lerp(palette.day,skyBlue).lerp(palette.cirrus,cover*.34*day);
    uniforms.horizon.value.copy(palette.night).lerp(palette.dawnAir,smooth(-10,3.5,el)).lerp(palette.twilightAir,twilightCool*0.86).lerp(palette.dayAir,smooth(8.5,15.5,el)).lerp(palette.overcastAir,cover*.42*day);
    const eye=camera?.position;
    uniforms.cwmSkyAltitude.value=eye?Math.hypot(eye.x,eye.y+6371008.8,eye.z)-6371008.8:py;
    uniforms.airDensity.value=(.0000138+.000026*cover)*fMult;
    uniforms.cwmCloudCover.value=cover;
    const clockSeconds=(civilDay-20000)*86400+hour*3600;
    const stepSeconds=previousClockSeconds===null?clockSeconds:clockSeconds-previousClockSeconds;
    const displacement=(Number.isFinite(windMps)?windMps:0)*stepSeconds;
    const bearing=(Number.isFinite(windToDeg)?windToDeg:90)*DEG;
    windPhaseEast-=Math.sin(bearing)*displacement/21000;
    windPhaseSouth+=Math.cos(bearing)*displacement/21000;
    // Mirrored repeat has a two-plate period. Keep precision on long saved journeys.
    const wrapped=n=>((n%2)+2)%2;
    uniforms.cwmCloudOffset.value.set(wrapped(windPhaseEast),wrapped(windPhaseSouth));
    previousClockSeconds=clockSeconds;
    cloud.visible=cover>.004&&uniforms.cwmSkyAltitude.value<93000;
    // The outdoor sun is shared across the valley. Terrain materials sample their own horizon.
    if(Math.hypot(px-lastX,pz-lastZ)>10||Math.abs(py-lastY)>7||Math.abs(solar.azimuthRad-lastAzimuth)>.35*DEG){
      occluder=horizonAt(sampleHeight,px,py+1.7,pz,solar.azimuthRad);
      lastX=px;lastZ=pz;lastY=py;lastAzimuth=solar.azimuthRad;
    }
    const visible=smooth(occluder-1.0*DEG,occluder+1.0*DEG,solar.altitudeRad);
    sun.target.position.set(px,py,pz);sun.position.copy(sun.target.position).addScaledVector(uniforms.sunDir.value,160);
    sun.color.copy(uniforms.sunlight.value); sun.intensity=transmission*(3.55+.40*high);
    // A ridge can block direct sun while the climber, ice, rock and camp still
    // receive diffuse civil twilight. Share that energy with every surface.
    const civil=smooth(-15.,-.5,el);
    skyLight.color.copy(palette.nightSky).lerp(palette.civilSky,civil).lerp(palette.shadowBlue,high).lerp(palette.twilightSky,twilightCool*0.58).lerp(palette.dayAir,.30*cover*day);
    skyLight.groundColor.copy(palette.nightBounce).lerp(palette.civilBounce,civil).lerp(palette.bounce,high);
    skyLight.intensity=(.30+.72*civil+.10*cover*civil)*(1.-high)+(.12+day*(.70+.18*cover))*high;
    const headlampDemand=1.-smooth(-8.,-1.2,el);
    air.color.copy(uniforms.horizon.value);
    // Exp2 is the fallback for standard materials. The ground uses the analytic cwmAir function.
    air.density=uniforms.airDensity.value*.74*Math.exp(-Math.max(0.,uniforms.cwmSkyAltitude.value-6400)/12000);
    return {solarAltitudeDeg:el,solarAzimuthDeg:solar.azimuthRad/DEG,horizonDeg:occluder/DEG,localSun:transmission*visible,headlampDemand};
  }
  // Procedural Alpine PBR Environment Map (PMREMGenerator): synthesizes real sky + sun + glacier bounce IBL in <4ms!
  let pmremGen=null,envScene=null,envDome=null,envRT=null;
  function refreshEnvMap(renderer){
    if(disposed||!renderer||!T.PMREMGenerator)return null;
    try{
      if(!pmremGen){
        pmremGen=new T.PMREMGenerator(renderer);
        pmremGen.compileEquirectangularShader?.();
        envScene=new T.Scene();
        const envMat=new T.ShaderMaterial({
          side:T.BackSide,depthWrite:false,
          uniforms:{
            uSunDir:uniforms.sunDir,uSunlight:uniforms.sunlight,
            uZenith:uniforms.zenith,uHorizon:uniforms.horizon,uDirect:uniforms.direct,
          },
          vertexShader:`varying vec3 vDir;void main(){vDir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader:`
            varying vec3 vDir;
            uniform vec3 uSunDir,uSunlight,uZenith,uHorizon;
            uniform float uDirect;
            void main(){
              vec3 d=normalize(vDir);
              float up=d.y;
              vec3 skyCol=mix(uHorizon*1.12,uZenith*1.18,pow(clamp(up,0.,1.),0.62));
              vec3 snowBounce=mix(uHorizon*0.72,vec3(0.46,0.58,0.74),clamp(-up,0.,1.));
              vec3 col=mix(snowBounce,skyCol,smoothstep(-0.08,0.08,up));
              float mu=max(0.,dot(d,normalize(uSunDir)));
              col+=uSunlight*uDirect*(0.35*pow(mu,8.)+3.2*pow(mu,64.));
              gl_FragColor=vec4(col,1.);
            }`
        });
        envDome=new T.Mesh(new T.SphereGeometry(20,24,14),envMat);
        envScene.add(envDome);
      }
      const next=pmremGen.fromScene(envScene,0.04);
      envRT?.dispose();
      envRT=next;
      scene.environment=envRT.texture;
      if('environmentIntensity' in scene)scene.environmentIntensity=0.68;
      return envRT.texture;
    }catch{return null;}
  }
  // Extend photographic overview materials after their own coverage clipping has been installed.
  function lightOverview(material,{relief=false}={}) {
    const previous=material.onBeforeCompile;
    const key=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>key+':cwm-planet-light-'+Number(relief);
    material.onBeforeCompile=function(shader,renderer) {
      previous.call(this,shader,renderer);
      shader.uniforms.cwmOverviewSun=uniforms.sunDir;
      shader.vertexShader=shader.vertexShader.replace('#include <common>',
        '#include <common>\nvarying vec3 cwmPlanetRadius,cwmPlanetNormal;').replace('#include <project_vertex>',
        '#include <project_vertex>\ncwmPlanetRadius=(modelMatrix*vec4(transformed,1.)).xyz+vec3(0.,6371008.8,0.);cwmPlanetNormal=mat3(modelMatrix)*normal;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',
        '#include <common>\nvarying vec3 cwmPlanetRadius,cwmPlanetNormal; uniform vec3 cwmOverviewSun;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 planetUp=normalize(cwmPlanetRadius);
        float localSun=dot(planetUp,cwmOverviewSun);
        float dayAmount=smoothstep(-.105,.10,localSun);
        float surfaceSun=max(0.,dot(normalize(mix(planetUp,normalize(cwmPlanetNormal),${relief?'.80':'.0'})),cwmOverviewSun));
        vec3 twilightColour=mix(vec3(.025,.043,.077),vec3(.98,.93,.86),dayAmount);
        outgoingLight*=twilightColour*(.48+.65*sqrt(surfaceSun));
        #include <opaque_fragment>`);
    };
    material.needsUpdate=true;
    return material;
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    if(envRT&&scene.environment===envRT.texture)scene.environment=null;
    envRT?.dispose();envDome?.geometry?.dispose();envDome?.material?.dispose();pmremGen?.dispose();
    scene.remove(dome,cloud,sun,sun.target,skyLight);
    if(scene.fog===air)scene.fog=previousFog;
    domeGeometry.dispose();domeMaterial.dispose();cloudGeometry.dispose();cloudMaterial.dispose();
    cloudMap?.dispose();fallback.dispose();horizonMap?.dispose();sun.dispose?.();skyLight.dispose?.();
  }
  return {update,refreshEnvMap,dispose,lightOverview,uniforms,terrainUniforms:uniforms,dome,sun,skyLight};
}
