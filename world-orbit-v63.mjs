// Auto-bundled by tools/build.mjs — zero-waterfall orbital + hybrid Earth entry
import {PLACE_CONTEXT} from './assets/world/places/catalog.mjs?build=v21.2-20261105-route-stories';
import {TRAIL_WORLD} from './world-trail-surveys.mjs?build=field-trail-atlas-1';
import {isGlobePointDiscovered,globeRegionsFor,layoutGlobeMarkers} from './globe-layout.mjs?build=v21.2-20261105-route-stories';
import {createMotionResolutionPolicy} from './world-performance.mjs?build=v21.2-20261105-route-stories';

// --- globe-photometry.mjs ---
// Premultiplied surface lighting. Both renderers composite it over the same
// satellite pixel. The cloud and city bands are photographic, not live weather.
const globePhotometry = `
vec4 globeOver(vec4 under,vec3 color,float alpha){
 return vec4(mix(under.rgb,color,alpha),under.a+(1.-under.a)*alpha);
}
vec4 orbitalOverlay(vec4 light,vec2 bands,float signalsReady,float weight){
 vec4 result=vec4(0.,0.,0.,(1.-light.x)*.32);
 result=globeOver(result,mix(vec3(.20,.27,.36),vec3(.95,.97,.99),light.x),
  smoothstep(.20,.90,bands.r)*mix(.17,.40,light.x)*signalsReady);
 result=globeOver(result,vec3(.95,.65,.29),smoothstep(.08,.83,bands.g)*light.y*signalsReady);
 result=globeOver(result,vec3(.34,.63,.86),light.z*1.12);
 result=globeOver(result,vec3(.52,.78,.98),light.w*.62);
 return result*weight;
}`;
// --- orbit-camera.mjs ---
// Geodetic latitude and longitude use degrees, range uses metres above WGS84.
const R = 6378137;
const eccentricity = .00669437999014;
const radians = Math.PI / 180;
const degrees = 1 / radians;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const wrap = lon => ((lon + 180) % 360 + 360) % 360 - 180;
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

function frameAt(lon, lat) {
 const l=lon*radians,p=lat*radians,c=Math.cos(p),s=Math.sin(p),a=Math.cos(l),b=Math.sin(l);
 const up=[c*a,c*b,s],east=[-b,a,0],north=[-s*a,-s*b,c],k=1/Math.sqrt(1-eccentricity*s*s);
 return {up,east,north,point:[k*up[0],k*up[1],k*(1-eccentricity)*s]};
}

function orbitFrame(pose,width,height,shift=null) {
 const f=frameAt(pose.lon,pose.lat),d=pose.range/R;
 const eye=[f.point[0]+f.up[0]*d,f.point[1]+f.up[1]*d,f.point[2]+f.up[2]*d];
 const axes=pose.axes;
 const basis=v=>[
  f.east[0]*v[0]+f.north[0]*v[1]+f.up[0]*v[2],
  f.east[1]*v[0]+f.north[1]*v[1]+f.up[1]*v[2],
  f.east[2]*v[0]+f.north[2]*v[1]+f.up[2]*v[2],
 ];
 const ox=shift&&Number.isFinite(shift.x)?shift.x:0;
 const oy=shift&&Number.isFinite(shift.y)?shift.y:0;
 return {...f,...(axes?{east:basis(axes.right),north:basis(axes.top),up:basis(axes.back)}:{}),
  eye,focal:Math.max(width,height)*.5/Math.tan((pose.fov??60)*radians/2),width,height,ox,oy};
}

function project(point,normal,frame) {
 const dx=point[0]-frame.eye[0],dy=point[1]-frame.eye[1],dz=point[2]-frame.eye[2];
 const depth=-(dx*frame.up[0]+dy*frame.up[1]+dz*frame.up[2]);
 const ex=dx*frame.east[0]+dy*frame.east[1]+dz*frame.east[2];
 const ny=dx*frame.north[0]+dy*frame.north[1]+dz*frame.north[2];
 const nd=dx*normal[0]+dy*normal[1]+dz*normal[2];
 return {x:frame.width*.5+(frame.ox||0)+frame.focal*ex/depth,y:frame.height*.5+(frame.oy||0)-frame.focal*ny/depth,
   visible:depth>0&&nd<0};
}

// Allocation-free fast projection for inner drag/marker loops.
function projectFast(point,normal,frame,out) {
 const dx=point[0]-frame.eye[0],dy=point[1]-frame.eye[1],dz=point[2]-frame.eye[2];
 const depth=-(dx*frame.up[0]+dy*frame.up[1]+dz*frame.up[2]);
 const ex=dx*frame.east[0]+dy*frame.east[1]+dz*frame.east[2];
 const ny=dx*frame.north[0]+dy*frame.north[1]+dz*frame.north[2];
 const nd=dx*normal[0]+dy*normal[1]+dz*normal[2];
 out.x=frame.width*.5+(frame.ox||0)+frame.focal*ex/depth;
 out.y=frame.height*.5+(frame.oy||0)-frame.focal*ny/depth;
 out.visible=depth>0&&nd<0;
 return out;
}

function projectAtNadir(point,lon,lat,rangeOverR,focal,halfW,halfH,out) {
 const l=lon*radians,p=lat*radians,c=Math.cos(p),s=Math.sin(p),a=Math.cos(l),b=Math.sin(l);
 const ux=c*a,uy=c*b,uz=s;
 const k=1/Math.sqrt(1-eccentricity*s*s);
 const ex0=k*ux+ux*rangeOverR,ey0=k*uy+uy*rangeOverR,ez0=k*(1-eccentricity)*s+uz*rangeOverR;
 const dx=point[0]-ex0,dy=point[1]-ey0,dz=point[2]-ez0;
 const depth=-(dx*ux+dy*uy+dz*uz);
 const rx=dx*(-b)+dy*a;
 const ry=dx*(-s*a)+dy*(-s*b)+dz*c;
 out.x=halfW+focal*rx/depth;
 out.y=halfH-focal*ry/depth;
}

function pick(pixel,frame) {
 const x=(pixel.x-(frame.width*.5+(frame.ox||0)))/frame.focal,y=((frame.height*.5+(frame.oy||0))-pixel.y)/frame.focal;
 const rx=-frame.up[0]+x*frame.east[0]+y*frame.north[0];
 const ry=-frame.up[1]+x*frame.east[1]+y*frame.north[1];
 const rz=-frame.up[2]+x*frame.east[2]+y*frame.north[2];
 const qz=1/(1-eccentricity),{eye}=frame;
 const a=rx*rx+ry*ry+rz*rz*qz;
 const b=eye[0]*rx+eye[1]*ry+eye[2]*rz*qz;
 const c=eye[0]*eye[0]+eye[1]*eye[1]+eye[2]*eye[2]*qz-1;
 const discriminant=b*b-a*c;
 if(discriminant<=0)return null;
 const t=(-b-Math.sqrt(discriminant))/a;
 if(t<=0)return null;
 const px=eye[0]+t*rx,py=eye[1]+t*ry,pz=eye[2]+t*rz;
 const nx=px,ny=py,nz=pz*qz,length=Math.hypot(nx,ny,nz);
 return {point:[px,py,pz],normal:[nx/length,ny/length,nz/length]};
}

const _base={x:0,y:0},_stepLon={x:0,y:0},_stepLat={x:0,y:0};
// Keep the picked surface point beneath the finger. Zero heap allocations on fast path.
function anchorAt(pose,anchor,pixel,width,height,shift=null) {
 if(!anchor)return;
 const ox=shift&&Number.isFinite(shift.x)?shift.x:0;
 const oy=shift&&Number.isFinite(shift.y)?shift.y:0;
 if(pose.axes){
  for(let i=0;i<5;i++){
   const at=(lon,lat)=>project(anchor.point,anchor.normal,orbitFrame({...pose,lon,lat},width,height,shift));
   const base=at(pose.lon,pose.lat),dx=pixel.x-base.x,dy=pixel.y-base.y;
   if(Math.abs(dx)+Math.abs(dy)<.12)break;
   const h=.01,l=at(pose.lon+h,pose.lat),p=at(pose.lon,pose.lat+h);
   const xx=l.x-base.x,xy=p.x-base.x,yx=l.y-base.y,yy=p.y-base.y,det=xx*yy-xy*yx;
   if(Math.abs(det)<1e-8)break;
   pose.lon=wrap(pose.lon+clamp(h*(dx*yy-xy*dy)/det,-12,12));
   pose.lat=clamp(pose.lat+clamp(h*(xx*dy-yx*dx)/det,-12,12),-89.8,89.8);
  }
  return;
 }
 const rangeOverR=pose.range/R;
 const focal=Math.max(width,height)*.5/Math.tan((pose.fov??60)*radians/2);
 const halfW=width*.5+ox,halfH=height*.5+oy;
 for(let i=0;i<5;i++){
  projectAtNadir(anchor.point,pose.lon,pose.lat,rangeOverR,focal,halfW,halfH,_base);
  const dx=pixel.x-_base.x,dy=pixel.y-_base.y;
  if(Math.abs(dx)+Math.abs(dy)<.12)break;
  const h=.01;
  projectAtNadir(anchor.point,pose.lon+h,pose.lat,rangeOverR,focal,halfW,halfH,_stepLon);
  projectAtNadir(anchor.point,pose.lon,pose.lat+h,rangeOverR,focal,halfW,halfH,_stepLat);
  const xx=_stepLon.x-_base.x,xy=_stepLat.x-_base.x,yx=_stepLon.y-_base.y,yy=_stepLat.y-_base.y,det=xx*yy-xy*yx;
  if(Math.abs(det)<1e-8)break;
  pose.lon=wrap(pose.lon+clamp(h*(dx*yy-xy*dy)/det,-12,12));
  pose.lat=clamp(pose.lat+clamp(h*(xx*dy-yx*dx)/det,-12,12),-89.8,89.8);
 }
}
// --- orbit-surface.mjs ---
const REGIONAL_PATCHES = (() => {
 const out = [];
 const seen = new Set();
 const addWindow = (id, w, tier) => {
  if (!w?.path || seen.has(w.path)) return;
  if (![w.west, w.east, w.south, w.north].every(Number.isFinite)) return;
  if (w.east <= w.west || w.north <= w.south || Math.abs(w.north) > 85.05 || Math.abs(w.south) > 85.05) return;
  seen.add(w.path);
  const rad = Math.PI / 180;
  const nMerc = Math.log(Math.tan(Math.PI / 4 + (w.north * rad) / 2));
  const sMerc = Math.log(Math.tan(Math.PI / 4 + (w.south * rad) / 2));
  const cLon = (w.west + w.east) * 0.5, cLat = (w.south + w.north) * 0.5;
  const {point, up} = frameAt(cLon, cLat);
  const halfLat = ((w.north - w.south) * rad) * 0.5;
  const halfLon = ((w.east - w.west) * rad) * 0.5 * Math.cos(Math.max(0, (Math.abs(cLat) * rad) - halfLat));
  out.push({
   key: 'reg:' + id + ':' + tier,
   id,
   tier,
   hrefPath: w.path.replace(/^\.\//, ''),
   bounds: [(w.west + 180) / 360, (90 - w.north) / 180, (w.east - w.west) / 360, (w.north - w.south) / 180],
   mercator: w.projection === 'geographic' ? 0 : 1,
   mercBounds: [nMerc, 1 / Math.max(1e-6, nMerc - sMerc)],
   feathered: Boolean(w.feathered || w.coastalCutout),
   west: w.west, east: w.east, south: w.south, north: w.north,
   metresPerPixel: w.metresPerPixel || (tier === 'detail' ? 60 : 450),
   point, up, radius: 1.05 * Math.hypot(halfLat, halfLon),
  });
 };
 for (const [id, entry] of Object.entries(TRAIL_WORLD || {})) {
  addWindow(id, entry?.context, 'context');
 }
 for (const [id, entry] of Object.entries(PLACE_CONTEXT || {})) {
  addWindow(id, entry?.context, 'context');
  addWindow(id, entry?.detail, 'detail');
 }
 return out;
})();

function hasRegionalSurveyAt(lon, lat) {
 if (!Number.isFinite(lon) || !Number.isFinite(lat)) return false;
 for (let i = 0; i < REGIONAL_PATCHES.length; i++) {
  const p = REGIONAL_PATCHES[i];
  if (lon >= p.west && lon <= p.east && lat >= p.south && lat <= p.north) return true;
 }
 return false;
}

const vertex = `
attribute vec2 grid;
uniform vec4 bounds, parentUV;
uniform vec3 eye, east, north, up;
uniform vec2 scale, shift;
varying vec2 localUV,worldUV,ancestorUV;
varying vec4 illumination;
varying float solarGlint;
varying vec3 vUnitNormal;
void main(){
 localUV=grid;
 ancestorUV=parentUV.xy+grid*parentUV.zw;
 worldUV=bounds.xy+grid*bounds.zw;
 float lon=(worldUV.x-.5)*6.28318530718;
 float lat=(.5-worldUV.y)*3.14159265359;
 vec3 normal=vec3(cos(lat)*cos(lon),cos(lat)*sin(lon),sin(lat));
 vUnitNormal=normal;
 vec3 point=normal*vec3(1.,1.,.99330562001)*inversesqrt(1.-.00669437999*normal.z*normal.z);
 vec3 delta=point-eye;
 vec3 viewDir=normalize(-delta);
 vec3 sunDir=normalize(vec3(.49,.62,.61));
 float k=dot(normal,sunDir),mu=max(dot(normal,viewDir),0.);
 float daylight=smoothstep(-.22,.55,k);
 float rim=1.-mu;
 vec3 halfVec=normalize(sunDir+viewDir);
 float specCore=pow(max(dot(normal,halfVec),0.),44.);
 float specBroad=pow(max(dot(normal,halfVec),0.),11.);
 solarGlint=(specCore*.58+specBroad*.16)*smoothstep(-.05,.38,k);
 illumination=vec4(daylight,(1.-smoothstep(-.52,.12,k)),rim*rim*rim*mix(.38,.74,daylight),pow(rim,13.));
 float depth=-dot(delta,up);
 gl_Position=vec4(dot(delta,east)*scale.x+shift.x*depth,dot(delta,north)*scale.y-shift.y*depth,0.,depth);
}`;
const fragment = `
precision highp float;
uniform sampler2D image, signals, ancestor;
uniform float signalStrength, detailMix, orbitMix, overlayAlpha, mercatorV;
uniform float uExploreCount, uExploreWeight;
uniform vec4 uExploreSpots[24];
uniform vec2 mercBounds;
varying vec2 localUV,worldUV,ancestorUV;
varying vec4 illumination;
varying float solarGlint;
varying vec3 vUnitNormal;
${globePhotometry}
vec3 applyExploreSchemeC(vec3 col, vec2 bands, float sigReady){
 if(uExploreWeight<=.005)return col;
 float luma=dot(col,vec3(.299,.587,.114));
 // Unexplored dark-night cloud mist (暗夜云雾)
 vec3 mistBase=mix(vec3(luma*.46),col*.56,.54)*vec3(.68,.80,1.05);
 mistBase=mix(mistBase,vec3(.13,.19,.28),smoothstep(.24,.90,bands.r)*.38*sigReady);
 mistBase+=vec3(.95,.68,.34)*smoothstep(.16,.84,bands.g)*.24*sigReady;
 vec3 n=normalize(vUnitNormal);
 float clearMask=0.;
 float contourGlow=0.;
 float coreGlow=0.;
 for(int i=0;i<24;i++){
  if(float(i)>=uExploreCount)break;
  vec4 sp=uExploreSpots[i];
  float d=length(n-sp.xyz);
  if(sp.w>.6){
   clearMask=max(clearMask,smoothstep(.27,.035,d));
   float td=d+(luma-.32)*.024;
   float wave=pow(max(0.,sin(td*118.)),14.);
   float env=smoothstep(.26,.048,d)*smoothstep(.014,.038,d);
   contourGlow=max(contourGlow,wave*env*.92);
   coreGlow=max(coreGlow,exp(-d*26.)*.82);
  }else if(sp.w>.2){
   clearMask=max(clearMask,smoothstep(.095,.016,d)*.44);
   float bWave=pow(max(0.,sin(d*176.)),18.);
   float bEnv=smoothstep(.094,.024,d)*smoothstep(.010,.024,d);
   contourGlow=max(contourGlow,bWave*bEnv*.48);
   coreGlow=max(coreGlow,exp(-d*56.)*.46);
  }
 }
 vec3 litDomain=col*vec3(1.18,1.03,.82)+vec3(.07,.04,.012)*clearMask;
 vec3 styled=mix(mistBase,litDomain,clearMask);
 styled+=vec3(.97,.76,.40)*contourGlow*.84;
 styled+=vec3(1.,.87,.58)*coreGlow*.66;
 return mix(col,styled,uExploreWeight);
}
void main(){
 vec2 sampleUV=localUV;
 if(mercatorV>.5){
  float lat=(.5-worldUV.y)*3.14159265359;
  float mercY=log(tan(.78539816339+.5*clamp(lat,-1.4844,1.4844)));
  sampleUV.y=clamp((mercBounds.x-mercY)*mercBounds.y,0.,1.);
 }
 vec4 sampleTex=texture2D(image,sampleUV);
 vec3 land=sampleTex.rgb;
 if(overlayAlpha>0.){
  vec2 boxVec=abs(sampleUV-vec2(.5))*2.;
  float boxDist=max(boxVec.x,boxVec.y);
  float radial=length((sampleUV-vec2(.5))*2.);
  float feather=(1.-smoothstep(.48,.98,boxDist))*(1.-smoothstep(.32,1.04,radial));
  float edge=feather*sampleTex.a*overlayAlpha;
  if(edge<=.002)discard;
  // Harmonize Sentinel-2 / NAIP midtones while preserving pure neutral white on snow, glaciers & clouds
  float snowMask=smoothstep(.44,.74,min(land.r,min(land.g,land.b)));
  float aridMask=smoothstep(.12,.30,land.r-land.b)*(1.-snowMask);
  float luma=dot(land,vec3(.28,.56,.16));
  vec3 oliveEarth=vec3(luma*.92,luma*.87,luma*.66);
  vec3 graded=mix(mix(land*.96,oliveEarth,aridMask*.46),land,snowMask);
  if(orbitMix<=0.&&uExploreWeight<=.005){gl_FragColor=vec4(graded,edge);return;}
  vec2 bands=texture2D(signals,worldUV).rg;
  float oceanMask=smoothstep(.012,.075,graded.b-max(graded.r,graded.g*.91))*(1.-smoothstep(.24,.72,bands.r*signalStrength));
  vec3 litSurface=graded+vec3(1.,.93,.80)*(solarGlint*oceanMask*orbitMix*.42);
  vec4 overlay=orbitalOverlay(illumination,bands,signalStrength,orbitMix);
  vec3 finalCol=applyExploreSchemeC(litSurface*(1.-overlay.a)+overlay.rgb,bands,signalStrength);
  gl_FragColor=vec4(finalCol,edge);
  return;
 }
 if(detailMix<1.)land=mix(texture2D(ancestor,ancestorUV).rgb,land,detailMix);
 if(orbitMix<=0.&&uExploreWeight<=.005){gl_FragColor=vec4(land*.98,1.);return;}
 vec2 bands=texture2D(signals,worldUV).rg;
 // Subtle ocean specular sun glint masked to open water & cloud-free bands
 float oceanMask=smoothstep(.012,.075,land.b-max(land.r,land.g*.91))*(1.-smoothstep(.24,.72,bands.r*signalStrength));
 vec3 litSurface=land*.98+vec3(1.,.93,.80)*(solarGlint*oceanMask*orbitMix*.52);
 vec4 overlay=orbitalOverlay(illumination,bands,signalStrength,orbitMix);
 vec3 finalCol=applyExploreSchemeC(litSurface*(1.-overlay.a)+overlay.rgb,bands,signalStrength);
 gl_FragColor=vec4(finalCol,1.);
}`;
const haloVertex = `
attribute vec2 ring;
uniform vec3 eye, east, north, up;
uniform vec2 scale, shift;
varying float haloRadial;
varying float haloSun;
void main(){
 float d=length(eye);
 // Horizon tangent circle on unit sphere from camera at distance d > 1
 float sinH=1./max(1.0005,d);
 float cosH=sqrt(max(0.,1.-sinH*sinH));
 vec3 dirToCenter=-eye/max(1.,d);
 // Construct orthonormal basis perpendicular to dirToCenter
 vec3 ref=abs(dirToCenter.z)<.92?vec3(0.,0.,1.):vec3(1.,0.,0.);
 vec3 t1=normalize(cross(ref,dirToCenter));
 vec3 t2=cross(dirToCenter,t1);
 float angle=ring.x*6.28318530718;
 vec3 radialDir=cos(angle)*t1+sin(angle)*t2;
 float rFactor=mix(.996,1.074,ring.y);
 // Place ring on the limb tangent plane at distance d*cosH with radius sinH*d*rFactor (= cosH*rFactor)
 vec3 limbCenter=eye+dirToCenter*(d*cosH);
 float limbRadius=cosH*rFactor;
 vec3 worldPos=limbCenter+radialDir*limbRadius;
 vec3 delta=worldPos-eye;
 float depth=-dot(delta,up);
 haloRadial=ring.y;
 haloSun=smoothstep(-.35,.65,dot(normalize(worldPos),normalize(vec3(.49,.62,.61))));
 float cd=max(.0001,depth);
 gl_Position=vec4(dot(delta,east)*scale.x+shift.x*cd,dot(delta,north)*scale.y-shift.y*cd,0.,cd);
}`;
const haloFragment = `
precision highp float;
uniform float haloStrength;
varying float haloRadial;
varying float haloSun;
void main(){
 float falloff=exp(-5.4*haloRadial)*(1.-haloRadial);
 vec3 dayGlow=vec3(.34,.68,.98);
 vec3 duskGlow=vec3(.14,.32,.56);
 vec3 col=mix(duskGlow,dayGlow,haloSun);
 float alpha=falloff*mix(.22,.56,haloSun)*haloStrength;
 gl_FragColor=vec4(col*alpha,alpha);
}`;
function compilePair(gl,vsSource,fsSource) {
 const program=gl.createProgram();
 for(const [type,source] of [[gl.VERTEX_SHADER,vsSource],[gl.FRAGMENT_SHADER,fsSource]]){
  const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
  gl.attachShader(program,shader);gl.deleteShader(shader);
 }
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 return program;
}
function shaderProgram(gl) {
 return compilePair(gl,vertex,fragment);
}
function mesh(gl,columns,rows){
 const vertices=new Float32Array((columns+1)*(rows+1)*2),indices=new Uint16Array(columns*rows*6);
 let v=0,i=0;
 for(let y=0;y<=rows;y++)for(let x=0;x<=columns;x++){vertices[v++]=x/columns;vertices[v++]=y/rows;}
 for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){
  const a=y*(columns+1)+x,b=a+1,c=a+columns+1,d=c+1;
  indices.set([a,c,b,b,c,d],i);i+=6;
 }
 const grid=gl.createBuffer(),index=gl.createBuffer();
 gl.bindBuffer(gl.ARRAY_BUFFER,grid);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
 return {grid,index,count:indices.length};
}
function createOrbitSurface(canvas,invalidate,onError) {
 const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:true,stencil:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});
 if(!gl)throw Error('设备未能创建地球画面');
 const renderer=gl.getExtension('WEBGL_debug_renderer_info');
 const software=renderer && /swiftshader|llvmpipe|software rasterizer|microsoft basic render/i.test(gl.getParameter(renderer.UNMASKED_RENDERER_WEBGL));
 const program=shaderProgram(gl);
 const haloProgram=compilePair(gl,haloVertex,haloFragment);
 gl.useProgram(program);
 const loc=Object.fromEntries(['bounds','eye','east','north','up','scale','shift','image','signals','signalStrength','ancestor','detailMix','parentUV','orbitMix','overlayAlpha','mercatorV','mercBounds','uExploreCount','uExploreWeight','uExploreSpots'].map(k=>[k,k==='uExploreSpots'?(gl.getUniformLocation(program,'uExploreSpots[0]')||gl.getUniformLocation(program,'uExploreSpots')):gl.getUniformLocation(program,k)]));
 const exploreData=new Float32Array(24*4);
 let exploreCount=0;
 function setExploreSpots(spots){
  exploreData.fill(0);
  let n=0;
  if(Array.isArray(spots)){
   for(const s of spots){
    if(n>=24)break;
    if(!s||!Number.isFinite(s.lat)||!Number.isFinite(s.lon))continue;
    const {up}=frameAt(s.lon,s.lat);
    const w=Number.isFinite(s.weight)?s.weight:(s.explored?1.0:0.42);
    exploreData[n*4]=up[0];
    exploreData[n*4+1]=up[1];
    exploreData[n*4+2]=up[2];
    exploreData[n*4+3]=w;
    n++;
   }
  }
  exploreCount=n;
  if(active)invalidate();
 }
 const haloLoc=Object.fromEntries(['eye','east','north','up','scale','shift','haloStrength'].map(k=>[k,gl.getUniformLocation(haloProgram,k)]));
 const position=gl.getAttribLocation(program,'grid');
 const haloPos=gl.getAttribLocation(haloProgram,'ring');
 // Optimized base sphere lattice (128x64 = 49k indices vs 110k) + patch grids + outer Rayleigh atmospheric halo ring
 const sphere=mesh(gl,128,64),patches=[24,12,6].map(n=>mesh(gl,n,n)),overlayMesh=mesh(gl,24,24),haloRing=mesh(gl,96,2);
 const anisotropy=!software&&gl.getExtension('EXT_texture_filter_anisotropic');
 const anisotropyLimit=anisotropy?Math.min(4,gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1;
 const textures=new Set(),tiles=new Map(),regionalTiles=new Map(),requests=new Map(),failedAt=new Map();
 let sortedTiles=[],prefetchedCells=[];
 const pyramid=Array.from({length:3},(_,z)=>makeCells(z));
 const fadeMs=280,limit=8;
 let disposed=false,base=null,signals=null,signalTime=0,pending=[],candidates=[],queue=[],wanted=new Set(),wantedRegional=new Set();
 let restoreCells=[],restoreEye=null;
 let loading=0,baseResolution=0,largestSource=0,centerSource=0,active=true,level=0;
 let lastScan=-Infinity,lastEye=null,lastWidth=0,lastUpload=-Infinity,retryTimer=0;
 const baseDir=new URL('./assets/world/',import.meta.url);
 const rootDir=new URL('./',import.meta.url);
 const supportsBitmap=typeof createImageBitmap==='function'&&typeof fetch==='function';

 function rebuildSortedTiles(){
  sortedTiles=[...tiles.values()].sort((a,b)=>b.z-a.z);
 }

 // Use RGBA8 for hardware-native DMA upload on Apple Metal / ANGLE (avoids synchronous RGB->RGBA CPU swizzle),
 // and immediately close ImageBitmap after GPU upload to free decoded CPU memory.
 function texture(image,mipmap=true){
  const t=gl.createTexture();textures.add(t);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);
  if(image){
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  }else{
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));
  }
  const w=image?.width||1,h=image?.height||1;
  if(typeof ImageBitmap!=='undefined'&&image instanceof ImageBitmap){
   try{image.close();}catch{}
  }
  const pot=image&&!(w&(w-1))&&!(h&(h-1));
  if(pot&&mipmap)gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,pot&&mipmap?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  if(anisotropy&&pot)gl.texParameterf(gl.TEXTURE_2D,anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,anisotropyLimit);
  return t;
 }
 const empty=texture(null);
 function release(t){if(t){gl.deleteTexture(t);textures.delete(t);}}
 function closePendingImage(img){
  if(typeof ImageBitmap!=='undefined'&&img instanceof ImageBitmap){try{img.close();}catch{}}
 }
 function load(key,path,done,fail,fromRoot=false){
  if(disposed||requests.has(key))return;
  const href=new URL(path,fromRoot?rootDir:baseDir).href;
  if(supportsBitmap){
   const ctrl=new AbortController();
   requests.set(key,{abort:()=>ctrl.abort()});
   fetch(href,{signal:ctrl.signal,cache:'force-cache'})
    .then(r=>{if(!r.ok)throw Error(String(r.status));return r.blob();})
    .then(blob=>createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'}))
    .then(bmp=>{
     requests.delete(key);
     if(disposed){closePendingImage(bmp);return;}
     done(bmp);if(active)invalidate();
    })
    .catch(()=>{
     requests.delete(key);
     if(!disposed&&!ctrl.signal.aborted)fail?.();
    });
   return;
  }
  const img=new Image();img.decoding='async';
  requests.set(key,{abort(){img.onload=img.onerror=null;img.removeAttribute('src');}});
  img.onload=()=>{requests.delete(key);if(disposed)return;done(img);if(active)invalidate();};
  img.onerror=()=>{requests.delete(key);if(!disposed)fail?.();};img.src=href;
 }
 function upgradeBase2K(){
  load('base2k','earth-blue-marble-2048.webp',img=>{
   const w=img.width,next=texture(img),prev=base;
   base=next;baseResolution=w;
   if(prev&&prev!==next&&prev!==empty)release(prev);
  });
 }
 function start(){
  load('start','orbital-imagery/opening.webp?build=surface-63',img=>{
   if(!base){const w=img.width;base=texture(img);baseResolution=w;}else closePendingImage(img);
   upgradeBase2K();
  },()=>{
   load('backup','earth-blue-marble-2048.webp',img=>{const w=img.width;base=texture(img);baseResolution=w;},onError);
  });
 }
 function makeCells(z){
  const cols=8<<z,rows=4<<z,cells=[];
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
   const lon=(x+.5)*360/cols-180,lat=90-(y+.5)*180/rows;
   const {point,up}=frameAt(lon,lat);
   const halfLat=Math.PI/(2*rows);
   const widestCos=Math.cos(Math.max(0,Math.abs(lat)*Math.PI/180-halfLat));
   const radius=1.01*Math.hypot(halfLat,widestCos*Math.PI/cols);
   cells.push({x,y,z,key:z+'/'+x+'/'+y,point,up,radius,bounds:[x/cols,y/rows,1/cols,1/rows]});
  }
  return cells;
 }
 function parentOf(cell){
  const z=cell.z-1;
  return z<0?null:pyramid[z][(cell.y>>1)*(8<<z)+(cell.x>>1)];
 }
 function cellsForLevel(frame,zLevel,maxCount){
  const nx=frame.width/(2*frame.focal),ny=frame.height/(2*frame.focal);
  const sx=Math.hypot(1,nx),sy=Math.hypot(1,ny),eyeLen=Math.hypot(frame.eye[0],frame.eye[1],frame.eye[2]);
  const cells=[];
  const {eye,east,north,up}=frame;
  for(const cell of pyramid[zLevel]){
   const dx=cell.point[0]-eye[0],dy=cell.point[1]-eye[1],dz=cell.point[2]-eye[2];
   const d=-(dx*up[0]+dy*up[1]+dz*up[2]),r=cell.radius;
   if(d+r<=0||dx*cell.up[0]+dy*cell.up[1]+dz*cell.up[2]>eyeLen*r)continue;
   const x=dx*east[0]+dy*east[1]+dz*east[2],y=dx*north[0]+dy*north[1]+dz*north[2];
   if(Math.abs(x)>d*nx+r*sx||Math.abs(y)>d*ny+r*sy)continue;
   const depth=Math.max(.0001,d);
   cells.push({cell,priority:(x*x/(nx*nx)+y*y/(ny*ny))/(depth*depth)});
  }
  return cells.sort((a,b)=>a.priority-b.priority).slice(0,maxCount).map(item=>item.cell);
 }
 function viewCells(frame,range){
  const target=2*Math.PI*frame.focal*R/range*(Math.max(canvas.width,frame.width)/frame.width);
  while(level<2&&target>(level===0?6400:13200)*1.04)level++;
  while(level>0&&target<(level===1?6400:13200)*.78)level--;
  return cellsForLevel(frame,level,level===2?6:8);
 }
 function selectRegionalPatches(frame,range,safeOffset=null){
  if(range>1420000)return [];
  const ox=safeOffset&&Number.isFinite(safeOffset.x)?safeOffset.x:0;
  const oy=safeOffset&&Number.isFinite(safeOffset.y)?safeOffset.y:0;
  const samplePixels=[{x:frame.width/2+ox,y:frame.height/2+oy,weight:0}];
  if(Math.hypot(ox,oy)>12)samplePixels.push({x:frame.width/2,y:frame.height/2,weight:0.15});
  const bestByKey=new Map();
  for(const sp of samplePixels){
   const focus=pick(sp,frame)?.normal;
   if(!focus)continue;
   const lon=Math.atan2(focus[1],focus[0])*180/Math.PI;
   const lat=Math.asin(clamp(focus[2],-1,1))*180/Math.PI;
   for(let i=0;i<REGIONAL_PATCHES.length;i++){
    const p=REGIONAL_PATCHES[i];
    if(p.tier==='detail'&&range>680000)continue;
    const padLon=(p.east-p.west)*0.36,padLat=(p.north-p.south)*0.36;
    if(lon<p.west-padLon||lon>p.east+padLon||lat<p.south-padLat||lat>p.north+padLat)continue;
    const cLon=(p.west+p.east)*0.5,cLat=(p.south+p.north)*0.5;
    const dist=Math.hypot((lon-cLon)*Math.cos(lat*Math.PI/180),lat-cLat)+sp.weight+(p.tier==='detail'?-0.22:0);
    const prev=bestByKey.get(p.key);
    if(!prev||dist<prev.score)bestByKey.set(p.key,{patch:p,score:dist});
   }
  }
  return [...bestByKey.values()].sort((a,b)=>a.score-b.score).slice(0,3).map(h=>h.patch);
 }
 function prefetch(targetFrame,targetRange,safeOffset=null){
  if(!targetFrame||disposed)return;
  const target=2*Math.PI*targetFrame.focal*R/Math.max(1,targetRange)*(Math.max(canvas.width,targetFrame.width)/targetFrame.width);
  const zTarget=target>13600?2:target>6600?1:0;
  const destCells=cellsForLevel(targetFrame,zTarget,6);
  const merged=[];
  for(const c of destCells){
   const p=parentOf(c);
   if(p&&!tiles.has(p.key)&&!merged.includes(p))merged.push(p);
   if(!merged.includes(c))merged.push(c);
  }
  prefetchedCells=merged.slice(0,8);
  for(const c of prefetchedCells){
   wanted.add(c.key);
   if(!queue.includes(c))queue.unshift(c);
  }
  for(const reg of selectRegionalPatches(targetFrame,targetRange,safeOffset)){
   wantedRegional.add(reg.key);
  }
  loadNext(performance.now());
 }
 function clearPrefetch(){
  prefetchedCells=[];
 }
 function plan(frame,range,now,safeOffset=null){
  candidates=viewCells(frame,range);
  if(restoreEye&&restoreEye.some((n,i)=>Math.abs(n-frame.eye[i])>1e-6)){restoreEye=null;restoreCells=[];}
  const order=new Map();
  for(const cell of prefetchedCells)order.set(cell.key,cell);
  for(const cell of restoreCells)if(!order.has(cell.key))order.set(cell.key,cell);
  for(let i=0;i<candidates.length;i++){
   const cell=candidates[i],parent=parentOf(cell);
   if(i<2&&parent&&!tiles.has(cell.key))order.set(parent.key,parent);
   order.set(cell.key,cell);
  }
  queue=[...order.values()].slice(0,limit);wanted=new Set(queue.map(c=>c.key));
  const regHits=selectRegionalPatches(frame,range,safeOffset);
  wantedRegional=new Set(regHits.map(r=>r.key));
  lastScan=now;lastEye={width:frame.width,height:frame.height,eye:[...frame.eye],up:[...frame.up]};lastWidth=canvas.width;
 }
 function fallbackFor(cell){
  for(let parent=parentOf(cell);parent;parent=parentOf(parent)){
   const entry=tiles.get(parent.key);
   if(entry)return entry;
  }
  return null;
 }
 function trim(now,maximum=limit,maxReg=3){
  if(tiles.size>maximum){
   const protectedParents=new Set();
   for(const tile of tiles.values())if(tile.from&&now<tile.since+fadeMs)protectedParents.add(tile.from.key);
   const priority=e=>(protectedParents.has(e.key)?4:prefetchedCells.some(c=>c.key===e.key)||restoreCells.some(cell=>cell.key===e.key)?3:wanted.has(e.key)?2:0);
   const oldest=[...tiles.values()].sort((a,b)=>priority(a)-priority(b)||a.used-b.used);
   let removed=false;
   for(const entry of oldest){
    if(tiles.size<=maximum)break;
    release(entry.texture);tiles.delete(entry.key);removed=true;
   }
   if(removed)rebuildSortedTiles();
  }
  if(regionalTiles.size>maxReg){
   const oldReg=[...regionalTiles.values()].sort((a,b)=>(wantedRegional.has(a.patch.key)?1:0)-(wantedRegional.has(b.patch.key)?1:0)||a.used-b.used);
   for(const r of oldReg){
    if(regionalTiles.size<=maxReg)break;
    release(r.texture);regionalTiles.delete(r.patch.key);
   }
  }
 }
 function loadNext(now){
  if(!active||disposed)return;
  const maxJobs=8;
  for(const cell of queue){
   if(pending.length+loading>=maxJobs)break;
   if(tiles.has(cell.key)||requests.has(cell.key)||pending.some(j=>j.cell?.key===cell.key))continue;
   const retry=failedAt.get(cell.key);
   if(retry&&now<retry)continue;
   loading++;
   load(cell.key,'orbital-imagery/'+cell.key+'.webp?build=surface-63',image=>{
    loading--;failedAt.delete(cell.key);
    if(active&&wanted.has(cell.key))pending.push({cell,image});
    else closePendingImage(image);
   },()=>{
    loading--;failedAt.set(cell.key,performance.now()+6000);
    if(active&&!retryTimer)retryTimer=setTimeout(()=>{retryTimer=0;if(active)invalidate();},6100);
    if(active)invalidate();
   });
  }
  for(const regKey of wantedRegional){
   if(pending.length+loading>=maxJobs+2)break;
   if(regionalTiles.has(regKey)||requests.has(regKey)||pending.some(j=>j.reg?.key===regKey))continue;
   const patch=REGIONAL_PATCHES.find(p=>p.key===regKey);
   if(!patch)continue;
   const retry=failedAt.get(regKey);
   if(retry&&now<retry)continue;
   loading++;
   load(regKey,patch.hrefPath,image=>{
    loading--;failedAt.delete(regKey);
    if(active&&wantedRegional.has(regKey))pending.push({kind:'regional',reg:patch,image});
    else closePendingImage(image);
   },()=>{
    loading--;failedAt.set(regKey,performance.now()+12000);
   },true);
  }
 }
 function absorb(now,moving){
  if(!pending.length)return;
  if(moving&&now-lastUpload<18){invalidate();return;}
  const budget=moving?2:4;
  let uploaded=0;
  while(pending.length&&uploaded<budget){
   const job=pending.shift();
   if(job.kind==='signals'){
    signals=texture(job.image);signalTime=now;uploaded++;
   }else if(job.kind==='regional'){
    if(wantedRegional.has(job.reg.key)&&!regionalTiles.has(job.reg.key)){
     regionalTiles.set(job.reg.key,{patch:job.reg,since:now,used:now,texture:texture(job.image,false)});
     uploaded++;
    }else closePendingImage(job.image);
   }else if(wanted.has(job.cell.key)&&!tiles.has(job.cell.key)){
    const from=fallbackFor(job.cell);
    tiles.set(job.cell.key,{...job.cell,since:now,used:now,from,texture:texture(job.image)});
    rebuildSortedTiles();
    uploaded++;
   }else{
    closePendingImage(job.image);
   }
  }
  if(uploaded)lastUpload=now;
  trim(now);
  if(pending.length)invalidate();
 }
 function bind(mesh){
  gl.bindBuffer(gl.ARRAY_BUFFER,mesh.grid);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
  gl.enableVertexAttribArray(position);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.index);
 }
 function smooth(t){t=clamp(t,0,1);return t*t*(3-2*t);}
 function draw(frame,range,now,moving,safeOffset=null){
  active=true;
  if(!base){
   if(!requests.has('start')&&!requests.has('backup'))start();
   return false;
  }
  const ox=safeOffset&&Number.isFinite(safeOffset.x)?safeOffset.x:0;
  const oy=safeOffset&&Number.isFinite(safeOffset.y)?safeOffset.y:0;
  const changedPose=lastEye!==null&&(lastEye.width!==frame.width||lastEye.height!==frame.height||
   Math.abs((lastEye.ox||0)-ox)>6||Math.abs((lastEye.oy||0)-oy)>6||
   lastEye.eye.some((v,i)=>Math.abs(v-frame.eye[i])>1e-7)||lastEye.up.some((v,i)=>Math.abs(v-frame.up[i])>1e-7));
  if(!lastEye||lastWidth!==canvas.width||(changedPose&&(!moving||now-lastScan>=75))){
   plan(frame,range,now,safeOffset);
   if(lastEye){lastEye.ox=ox;lastEye.oy=oy;}
  }
  if(!signals&&!requests.has('signals')&&!pending.some(j=>j.kind==='signals')&&!failedAt.has('signals')){
   load('signals','orbit-signals.webp',image=>pending.push({kind:'signals',image}),()=>failedAt.set('signals',Infinity));
  }
  absorb(now,moving);loadNext(now);
  gl.viewport(0,0,canvas.width,canvas.height);
  gl.clearColor(.014,.032,.056,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const scaleX=2*frame.focal/frame.width,scaleY=2*frame.focal/frame.height;
  const shiftX=2*(frame.ox||0)/Math.max(1,frame.width),shiftY=2*(frame.oy||0)/Math.max(1,frame.height);
  const orbitWeight=smooth((range-2500000)/4500000);
  // Render outer atmospheric Fresnel scattering halo behind the WGS84 limb
  const haloWeight=smooth((range-900000)/3200000);
  if(haloWeight>.01){
   gl.useProgram(haloProgram);
   gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
   gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   for(const k of ['eye','east','north','up'])gl.uniform3fv(haloLoc[k],frame[k]);
   gl.uniform2f(haloLoc.scale,scaleX,scaleY);
   gl.uniform2f(haloLoc.shift,shiftX,shiftY);
   gl.uniform1f(haloLoc.haloStrength,haloWeight);
   gl.bindBuffer(gl.ARRAY_BUFFER,haloRing.grid);gl.vertexAttribPointer(haloPos,2,gl.FLOAT,false,0,0);
   gl.enableVertexAttribArray(haloPos);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,haloRing.index);
   gl.drawElements(gl.TRIANGLES,haloRing.count,gl.UNSIGNED_SHORT,0);
   gl.disable(gl.BLEND);
  }
  gl.useProgram(program);
  gl.enable(gl.CULL_FACE);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);
  for(const k of ['eye','east','north','up'])gl.uniform3fv(loc[k],frame[k]);
  gl.uniform2f(loc.scale,scaleX,scaleY);
  gl.uniform2f(loc.shift,shiftX,shiftY);
  gl.uniform1i(loc.image,0);gl.uniform1i(loc.signals,1);gl.uniform1i(loc.ancestor,2);
  const signalOpacity=signals?smooth((now-signalTime)/480):0;
  const exploreWeight=smooth((range-1350000)/3200000);
  gl.uniform1f(loc.signalStrength,signalOpacity);
  gl.uniform1f(loc.orbitMix,orbitWeight);
  gl.uniform1f(loc.uExploreWeight,exploreWeight);
  gl.uniform1f(loc.uExploreCount,exploreCount);
  if(loc.uExploreSpots)gl.uniform4fv(loc.uExploreSpots,exploreData);
  gl.uniform1f(loc.overlayAlpha,0);
  gl.uniform1f(loc.mercatorV,0);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,signals||empty);
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,base);gl.activeTexture(gl.TEXTURE0);
  const focus=pick({x:frame.width/2+ox,y:frame.height/2+oy},frame)?.normal||pick({x:frame.width/2,y:frame.height/2},frame)?.normal;
  const u=focus?((Math.atan2(focus[1],focus[0])/(2*Math.PI)+1.5)%1):null;
  const v=focus?(.5-Math.asin(clamp(focus[2],-1,1))/Math.PI):null;
  let found=false,animation=signals&&signalOpacity<1;
  largestSource=baseResolution;centerSource=baseResolution;
  const eyeLen=Math.hypot(frame.eye[0],frame.eye[1],frame.eye[2]);
  let boundLevel=-1;
  for(let i=0;i<sortedTiles.length;i++){
   const entry=sortedTiles[i];
   const isWanted=wanted.has(entry.key);
   // Skip cached tiles lying on the hidden hemisphere to eliminate redundant GPU draw calls & state switches.
   if(!isWanted){
    const dx=entry.point[0]-frame.eye[0],dy=entry.point[1]-frame.eye[1],dz=entry.point[2]-frame.eye[2];
    const d=-(dx*frame.up[0]+dy*frame.up[1]+dz*frame.up[2]);
    if(d+entry.radius<=0||dx*entry.up[0]+dy*entry.up[1]+dz*entry.up[2]>eyeLen*entry.radius)continue;
   }else{
    entry.used=now;
   }
   const bounds=entry.bounds;
   const mix=smooth((now-entry.since)/fadeMs);
   if(mix<1){
    const parent=entry.from&&tiles.get(entry.from.key),p=parent?.bounds||[0,0,1,1];
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,parent?.texture||base);gl.activeTexture(gl.TEXTURE0);
    gl.uniform4f(loc.parentUV,(bounds[0]-p[0])/p[2],(bounds[1]-p[1])/p[3],bounds[2]/p[2],bounds[3]/p[3]);
    animation=true;
   }else entry.from=null;
   gl.uniform1f(loc.detailMix,mix);
   if(boundLevel!==entry.z){
    const depth=(2-entry.z)*.25+.125;
    gl.depthRange(depth,depth);
    bind(patches[entry.z]);
    boundLevel=entry.z;
   }
   gl.bindTexture(gl.TEXTURE_2D,entry.texture);gl.uniform4fv(loc.bounds,bounds);
   gl.drawElements(gl.TRIANGLES,patches[entry.z].count,gl.UNSIGNED_SHORT,0);
   const texels=1024*(8<<entry.z);
   if(isWanted)largestSource=Math.max(largestSource,texels);
   if(!found&&focus&&u>=bounds[0]&&u<bounds[0]+bounds[2]&&v>=bounds[1]&&v<bounds[1]+bounds[3]){
    found=true;centerSource=mix===1?texels:entry.from?1024*(8<<entry.from.z):baseResolution;
   }
  }
  gl.uniform1f(loc.detailMix,1);
  gl.depthRange(.875,.875);
  bind(sphere);gl.bindTexture(gl.TEXTURE_2D,base);gl.uniform4f(loc.bounds,0,0,1,1);
  gl.drawElements(gl.TRIANGLES,sphere.count,gl.UNSIGNED_SHORT,0);

  // Composite feathered high-res regional Sentinel-2 / NAIP patches across 1,380 km -> 380 km so 920 km arrival is razor-sharp!
  if(range<1380000&&regionalTiles.size){
   const rangeAlpha=(1-smooth((range-880000)/480000))*.90;
   if(rangeAlpha>.01){
    const orderedReg=[...regionalTiles.values()].sort((a,b)=>(a.patch.tier==='detail'?1:0)-(b.patch.tier==='detail'?1:0));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(false);
    bind(overlayMesh);
    for(const regEntry of orderedReg){
     const p=regEntry.patch;
     const dx=p.point[0]-frame.eye[0],dy=p.point[1]-frame.eye[1],dz=p.point[2]-frame.eye[2];
     const d=-(dx*frame.up[0]+dy*frame.up[1]+dz*frame.up[2]);
     if(d+p.radius<=0||dx*p.up[0]+dy*p.up[1]+dz*p.up[2]>eyeLen*p.radius)continue;
     const tierAlpha=p.tier==='detail'?(1-smooth((range-480000)/180000))*.90:rangeAlpha;
     if(tierAlpha<=.01)continue;
     regEntry.used=now;
     const fadeIn=smooth((now-regEntry.since)/fadeMs);
     if(fadeIn<1)animation=true;
     gl.depthRange(p.tier==='detail'?.03:.06,p.tier==='detail'?.03:.06);
     gl.uniform1f(loc.overlayAlpha,tierAlpha*fadeIn);
     gl.uniform1f(loc.mercatorV,p.mercator);
     gl.uniform2fv(loc.mercBounds,p.mercBounds);
     gl.uniform4fv(loc.bounds,p.bounds);
     gl.bindTexture(gl.TEXTURE_2D,regEntry.texture);
     gl.drawElements(gl.TRIANGLES,overlayMesh.count,gl.UNSIGNED_SHORT,0);
     const eqTexels=Math.round(40075000/Math.max(25,p.metresPerPixel||450));
     largestSource=Math.max(largestSource,eqTexels);
     if(focus&&u>=p.bounds[0]&&u<p.bounds[0]+p.bounds[2]&&v>=p.bounds[1]&&v<p.bounds[1]+p.bounds[3]&&fadeIn>.5){
      centerSource=Math.max(centerSource,eqTexels);
     }
    }
    gl.depthMask(true);
    gl.depthFunc(gl.LESS);
    gl.disable(gl.BLEND);
    gl.uniform1f(loc.overlayAlpha,0);
    gl.uniform1f(loc.mercatorV,0);
   }
  }
  gl.depthRange(0,1);
  if(animation)invalidate();
  return true;
 }
 function visitFootprint(frame,visit){
  let i=0;
  for(const y of [.12,.5,.88])for(const x of [.12,.5,.88]){
   const hit=pick({x:x*frame.width,y:y*frame.height},frame);
   const normal=hit?.normal;
   visit(i++,normal?(Math.atan2(normal[1],normal[0])/(2*Math.PI)+1.5)%1:null,normal?.[2]);
  }
 }
 function restoreFootprint(frame,widths){
  if(!frame||!Array.isArray(widths))return;
  restoreCells=[];
  visitFootprint(frame,(i,u,sinLat)=>{
   const z=[8192,16384,32768].indexOf(widths[i]);if(u===null||z<0)return;
   const cols=8<<z,rows=4<<z,v=.5-Math.asin(clamp(sinLat,-1,1))/Math.PI;
   const cell=pyramid[z][Math.min(rows-1,Math.floor(v*rows))*cols+Math.min(cols-1,Math.floor(u*cols))];
   if(!restoreCells.includes(cell))restoreCells.push(cell);
  });
  restoreEye=[...frame.eye];lastEye=null;
 }
 function qualityFootprint(frame){
  const samples=[];
  visitFootprint(frame,(i,u,sinLat)=>{
   if(u===null){samples.push(0);return;}
   const v=.5-Math.asin(clamp(sinLat,-1,1))/Math.PI;
   let width=baseResolution;
   for(const e of tiles.values()){
    const [left,top,w,h]=e.bounds;
    if(u>=left&&u<left+w&&v>=top&&v<top+h&&performance.now()-e.since>=fadeMs)width=Math.max(width,8192*(2**e.z));
   }
   samples.push(width);
  });
  return samples;
 }
 start();
 return {draw,software,prefetch,clearPrefetch,qualityFootprint,restoreFootprint,setExploreSpots,suspendRefinement(){active=false;clearTimeout(retryTimer);retryTimer=0;},
  releaseDetail({full=false}={}){
   active=false;lastEye=null;queue=[];prefetchedCells=[];wanted.clear();wantedRegional.clear();
   for(const [k,req] of requests){if(full||(k!=='start'&&k!=='backup'&&k!=='base2k')){req.abort?.();requests.delete(k);}}
   for(const job of pending)if(full||job.cell||job.reg)closePendingImage(job.image);
   pending=full?[]:pending.filter(job=>!job.cell&&!job.reg);
   for(const r of regionalTiles.values())release(r.texture);
   regionalTiles.clear();
   trim(performance.now(),full?0:2,0);
   if(full){
    if(signals){release(signals);signals=null;}
    if(base&&base!==empty){release(base);base=null;baseResolution=0;}
   }
   centerSource=baseResolution;
  },get sourceWidth(){return largestSource;},get centerSourceWidth(){return centerSource;},destroy(){
  disposed=true;clearTimeout(retryTimer);
  for(const req of requests.values())req.abort?.();
  for(const job of pending)closePendingImage(job.image);
  requests.clear();pending=[];tiles.clear();regionalTiles.clear();sortedTiles=[];prefetchedCells=[];failedAt.clear();
  for(const t of textures)gl.deleteTexture(t);
  for(const m of [sphere,haloRing,overlayMesh,...patches]){gl.deleteBuffer(m.grid);gl.deleteBuffer(m.index);}
  gl.deleteProgram(program);gl.deleteProgram(haloProgram);
 }};
}
// --- orbital-world.mjs ---
const styleURL=new URL('./continuous-world.css?build=v21.2-20261105-route-stories',import.meta.url).href;
// Keep place selection at 780–950 km inside buttery-smooth 60fps orbital-world;
// only hand off to full 3D Cesium terrain when zooming down below 380 km!
const deepRange=380000;
function mountOrbitalWorld(host,options) {
 if(!document.querySelector('link[href="'+styleURL+'"]')){
  const style=document.createElement('link');style.rel='stylesheet';style.href=styleURL;document.head.append(style);
 }
 const surface=document.createElement('div');surface.className='continuous-world-surface orbital-world';surface.style.cssText='position:absolute;inset:0;overflow:hidden;touch-action:none;isolation:isolate;z-index:3;contain:layout style paint';
 const canvas=document.createElement('canvas');canvas.dataset.orbitEarth='wgs84';canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';
 canvas.tabIndex=0;canvas.setAttribute('aria-label','可拖动的地球，双指或加减键缩放，方向键转动');
 const labels=document.createElement('div');labels.className='continuous-world-labels';labels.style.cssText='position:absolute;inset:0;pointer-events:none;contain:layout style';
 surface.append(canvas,labels);host.append(surface);
 const events=new AbortController(),listen=(el,type,fn,opts={})=>el.addEventListener(type,fn,{...opts,signal:events.signal});
 const points=options.points.map(p=>({...p,label:p.shortName||p.name||p.id,...(p.country&&p.country!=='CN'?{visible:undefined}:{})}));
 let selected=options.selectedId,hasPassport=options.hasPassport,filter=null,season='summer',mode='orbit';
 const initial=points.find(p=>p.id===selected)||{lon:86.925,lat:27.988};
 const pose={lon:initial.lon,lat:initial.lat,range:host.clientWidth<host.clientHeight?13800000:16000000};
 let targetRange=pose.range,flight=null,velocity={lon:0,lat:0},raf=0,clock=0,paused=false,destroyed=false,ready=false,lost=false;
 let frames=0,width=0,height=0,rect=null,frame=null,lastLayout=-Infinity,lastLayoutKey='',nearRequested=false,resolutionScale=1,settleTimer=0;
 let gripAnchor=null,zoomAnchor=null,previousGrip=null,lastMove=-Infinity,moved=false,previousPinch=false,down=null;
 let valid=[],regions=[],groups=[],layoutTools=null,groupsLoaded=false,layout=[],previousGroups=[],neighbors=[],expanded=null,counts={};
 let obstacles=[],markers=new Map(),pointers=new Map();
 let safeOffset=typeof options.viewportOffset==='function'?options.viewportOffset():{x:0,y:0};
 function currentSafeOffset(){
  if(typeof options.viewportOffset==='function'){
   try{const v=options.viewportOffset();if(v&&Number.isFinite(v.x)&&Number.isFinite(v.y))safeOffset=v;}catch{}
  }
  return safeOffset||{x:0,y:0};
 }
 function currentPrincipalShift(range=pose.range){
  const off=currentSafeOffset();
  if(!off||(!off.x&&!off.y))return {x:0,y:0};
  // At global/continental overview (>= 1,500..5,200 km), shift optical principal point so the Earth sphere
  // centers cleanly in the visible open canvas (e.g. x ≈ 928px right of desktop's 416px sheet).
  // Taper to 0 below 1,500 km so close-range pins and 380 km Cesium handoff align with symmetric frustum!
  const t=clamp((range-1500000)/3700000,0,1),s=t*t*(3-2*t);
  return {x:off.x*s,y:off.y*s};
 }
 function offsetTargetCoord(point,range){
  const off=currentSafeOffset();
  if(!off||(!off.x&&!off.y)||!width||!height)return {lon:point.lon,lat:point.lat};
  const t=clamp((range-1500000)/3700000,0,1),rem=1-t*t*(3-2*t);
  if(rem<=.001)return {lon:point.lon,lat:point.lat};
  const focal=Math.max(width,height)*.5/Math.tan(((pose.fov??60)*Math.PI/180)/2);
  const degPx=(range/R)/Math.max(120,focal)*(180/Math.PI);
  const cosLat=Math.max(.26,Math.cos(point.lat*Math.PI/180));
  return {
   lon:wrap(point.lon-(off.x*rem*degPx)/cosLat),
   lat:clamp(point.lat+off.y*rem*degPx,-85,85),
  };
 }
 const sampleMotionScale=createMotionResolutionPolicy();
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const scratchProj={x:0,y:0,visible:false};

 function changed(){if(!raf&&!destroyed&&!paused&&!lost)raf=requestAnimationFrame(draw);}
 function failure(){options.onError?.('地球影像暂未载入，可重试或浏览地点');}
 let gpu;
 try{gpu=createOrbitSurface(canvas,changed,failure);}catch(err){surface.remove();throw err;}
 function measure(){
  rect=surface.getBoundingClientRect();width=Math.max(1,rect.width);height=Math.max(1,rect.height);
  sizeBuffer(false);
  obstacles=(options.labelObstacles?.()||[]).map(r=>({left:r.left-rect.left,top:r.top-rect.top,width:r.width,height:r.height}));
  frame=orbitFrame(pose,width,height,currentPrincipalShift());lastLayout=-Infinity;changed();
 }
 function sizeBuffer(moving=false){
  if(paused||surface.hidden)return;
  // Step down only during active motion; once stationary (0 fps ongoing cost), render a razor-sharp 1.85x-2.0x Retina frame (< 65 MB VRAM).
  const budget=gpu.software?1150000:(moving?1680000:4800000);
  const nativeDpr=Math.min(2,Math.max(1,devicePixelRatio||1));
  const dpr=Math.min(2,nativeDpr*(moving?resolutionScale:1),Math.sqrt(budget/Math.max(1,width*height)));
  const w=Math.max(1,Math.round(width*dpr)),h=Math.max(1,Math.round(height*dpr));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 }
 function catalog(){
  const ids=filter?new Set(filter):null;
  valid=points.filter(p=>isGlobePointDiscovered(p,hasPassport)&&(!ids||ids.has(p.id))).map(p=>({...p,geo:frameAt(p.lon,p.lat)}));
  regions=globeRegionsFor(valid,{hasPassport}).map(p=>({...p,geo:frameAt(p.lon,p.lat)}));
  groups=(layoutTools?.catalogNeighborhoods(valid,{hasPassport})||[]).map(p=>({...p,geo:frameAt(p.lon,p.lat)}));
  lastLayout=-Infinity;changed();
 }
 function position(p){
  const pos=project(p.geo.point,p.geo.up,frame);
  return {...p,...pos,selected:p.id===selected,visible:pos.visible&&pos.x>=-22&&pos.x<=width+22&&pos.y>=-22&&pos.y<=height+22};
 }
 function refreshMarkers(now) {
  if(now-lastLayout>=135){
   const small=pose.range<4800000;
   if(small&&!groupsLoaded){
    groupsLoaded=true;
    import('./globe-exploration.mjs?build=khumbu-field-30').then(tools=>{if(!destroyed){layoutTools=tools;catalog();}}).catch(()=>{groupsLoaded=false;});
   }
   if(options.labelObstacles&&rect){
    obstacles=(options.labelObstacles()||[]).map(r=>({left:r.left-rect.left,top:r.top-rect.top,width:r.width,height:r.height}));
   }
   const obsSig=obstacles.map(o=>Math.round(o.left)+':'+Math.round(o.top)+':'+Math.round(o.width)+':'+Math.round(o.height)).join(',');
   const nextLayoutKey=[pose.lon.toFixed(3),pose.lat.toFixed(3),Math.round(pose.range/250),selected||'',expanded||'',width,height,obsSig].join('|');
   if(nextLayoutKey!==lastLayoutKey){
    lastLayoutKey=nextLayoutKey;
    let pool;
    if(small){
     pool=[...valid,...groups];
    }else{
     // Highlight all 20 playable 3D coordinates in global overview alongside region anchors
     const seenPool=new Set();
     pool=[];
     for(const item of [valid.find(p=>p.id===selected),...valid.filter(p=>p.playable||p.has3DScene),...regions]){
      if(!item||seenPool.has(item.id))continue;
      seenPool.add(item.id);
      pool.push(item);
     }
    }
    const projected=pool.map(position).filter(p=>p.visible);
    const disclosure=small&&layoutTools?layoutTools.explorationDisclosure(projected,{range:pose.range,previousGroups,expandedGroups:expanded?[expanded]:[]}):{points:projected,groups:[]};
    previousGroups=disclosure.groups;
    const opts={width,height,obstacles,previousIds:layout.map(p=>p.id)};
    const result=layoutTools?layoutTools.layoutExplorationMarkers(disclosure.points,opts):layoutGlobeMarkers(disclosure.points,opts);
    layout=result.markers;neighbors=result.neighborIds||[];counts=result.counts;
    const kept=new Set(layout.map(p=>p.id));
    for(const [id,node] of markers)if(!kept.has(id)){node.el.remove();markers.delete(id);}
    for(const p of layout){
     let entry=markers.get(p.id);
     if(!entry){
      const b=document.createElement('button');b.type='button';b.dataset.worldPoint=p.id;b.style.cssText='position:absolute;left:0;top:0;width:44px;height:44px;min-height:44px;pointer-events:auto;touch-action:none;will-change:transform';
      const dot=document.createElement('span');dot.className='continuous-world-dot';
      const name=document.createElement('span');name.className='continuous-world-label';name.style.pointerEvents='auto';
      b.append(dot,name);labels.append(b);
      entry={el:b,labelEl:name,x:-9999,y:-9999,vis:null};
      markers.set(p.id,entry);
     }
     const b=entry.el;
     const cls='continuous-world-point'+(p.type==='region'?' region':'')+(p.selected?' selected':'')+(p.playable||p.has3DScene?' playable':'');
     if(b.className!==cls)b.className=cls;
     if(b.dataset.labelSide!==p.labelSide)b.dataset.labelSide=p.labelSide;
     b.setAttribute('aria-pressed',String(!!p.selected));
     b.setAttribute('aria-label',p.label+(p.type==='region'?'，浏览附近地点':'，地点预览'));
     entry.labelEl.hidden=!p.showLabel;
     const copy=(p.labelSecondary&&width>420&&p.label.length<=5)?p.label+' · '+p.labelSecondary:p.label;
     if(entry.labelEl.textContent!==copy)entry.labelEl.textContent=copy;
    }
   }
   lastLayout=now;
  }
  for(let i=0;i<layout.length;i++){
   const p=layout[i],entry=markers.get(p.id);
   if(!entry)continue;
   projectFast(p.geo.point,p.geo.up,frame,scratchProj);
   const vis=scratchProj.visible&&scratchProj.x>=-22&&scratchProj.x<=width+22&&scratchProj.y>=-22&&scratchProj.y<=height+22;
   if(entry.vis!==vis){entry.vis=vis;entry.el.style.visibility=vis?'visible':'hidden';}
   if(vis){
    const tx=Math.round((scratchProj.x-22)*10)/10,ty=Math.round((scratchProj.y-22)*10)/10;
    if(Math.abs(tx-entry.x)>.08||Math.abs(ty-entry.y)>.08){
     entry.x=tx;entry.y=ty;
     entry.el.style.transform=`translate3d(${tx}px,${ty}px,0)`;
    }
   }
  }
 }
 function progress(){return {surfacePresented:ready,openingTexturePresented:ready,centerSourceWidth:gpu.centerSourceWidth,frames,camera:{moving:!!flight||inMotion(),paused,pending:false},tilesLoaded:ready};}
 function getView(){return {...pose,selectedId:selected,mode,season,paused,flight:!!flight,target:{lon:pose.lon,lat:pose.lat,height:0},height:pose.range,pitch:-90,bearing:0,presentationProgress:progress()};}
 function inMotion(){return Math.abs(Math.log(targetRange/pose.range))>.00005||Math.hypot(velocity.lon,velocity.lat)>.0008;}
 function notice(){options.onView?.({mode,view:getView(),counts,detail:'globe'});}
 function stop(){
  targetRange=pose.range;flight=null;velocity={lon:0,lat:0};zoomAnchor=null;nearRequested=false;gpu?.clearPrefetch?.();
 }
 function draw(now){
  raf=0;if(paused||destroyed||lost)return;
  const rawGap=clock?now-clock:16.7;
  const dt=Math.min(.08,Math.max(0,rawGap/1000));clock=now;
  if(flight){
   const t=clamp((now-flight.start)/flight.duration,0,1),s=t*t*(3-2*t);
   pose.lon=wrap(flight.lon+s*flight.dx);pose.lat=flight.lat+s*flight.dy;
   pose.range=Math.exp(flight.log+s*flight.dLog);targetRange=pose.range;
   if(t===1){const arrived=flight.arrived;flight=null;gpu.clearPrefetch?.();arrived?.();}
  }else{
   const gap=Math.log(targetRange/pose.range);
   if(Math.abs(gap)>.00005){
    pose.range*=Math.exp(gap*-Math.expm1(-14*dt));
    if(zoomAnchor)anchorAt(pose,zoomAnchor.point,zoomAnchor.pixel,width,height,currentPrincipalShift());
   }else{pose.range=targetRange;zoomAnchor=null;}
   if(!pointers.size&&Math.hypot(velocity.lon,velocity.lat)>.0008){
    const decay=Math.exp(-dt/.22),step=200*(1-decay);
    pose.lon=wrap(pose.lon+velocity.lon*step);pose.lat=clamp(pose.lat+velocity.lat*step,-89.8,89.8);
    velocity.lon*=decay;velocity.lat*=decay;
   }
  }
  const moving=!!flight||!!pointers.size||inMotion();
  resolutionScale=sampleMotionScale(now,rawGap,moving);
  sizeBuffer(moving);
  frame=orbitFrame(pose,width,height,currentPrincipalShift());
  if(gpu.draw(frame,pose.range,now,moving,currentSafeOffset())){
   frames++;refreshMarkers(now);
   const first=!ready;ready=true;canvas.dataset.textured='true';
   if(first){surface.dataset.state='ready';options.onState?.({state:'ready'});changed();}
   canvas.dataset.sourceWidth=String(gpu.sourceWidth);
   if(first||frames%8===0||!moving){
    const info={lon:pose.lon,lat:pose.lat,range:pose.range,sourceWidth:gpu.sourceWidth,centerSourceWidth:gpu.centerSourceWidth,frame:frames};
    canvas.dispatchEvent(new CustomEvent('orbitdraw',{detail:info}));
    notice();
   }
  }
  if((pose.range<680000||targetRange<680000)&&!flight&&!pointers.size){options.onWarmTerrain?.();}
  if(!nearRequested&&!pointers.size&&!flight&&(pose.range<=deepRange||targetRange<=deepRange)){nearRequested=true;options.onApproach?.();}
  if(flight||inMotion()){
   if(settleTimer){clearTimeout(settleTimer);settleTimer=0;}
   changed();
  }else if(resolutionScale<1&&!pointers.size&&!settleTimer){
   settleTimer=setTimeout(()=>{settleTimer=0;changed();},830);
  }
 }
 function fly(to,range,arrived,customDuration=null){
  stop();const delta=wrap(to.lon-pose.lon);
  const destLon=wrap(pose.lon+delta);
  if(width>0&&height>0&&range<4500000){
   gpu.prefetch?.(orbitFrame({...pose,lon:destLon,lat:to.lat,range},width,height,currentPrincipalShift(range)),range,currentSafeOffset());
  }
  const dur=customDuration??Math.min(1250,300+Math.abs(delta)*3.6+Math.abs(Math.log(range/pose.range))*135);
  flight={start:performance.now(),duration:reduce?1:dur,
   lon:pose.lon,lat:pose.lat,dx:delta,dy:to.lat-pose.lat,log:Math.log(pose.range),dLog:Math.log(range/pose.range),arrived};changed();return true;
 }
 function zoom(log,pixel){
  if(paused||!Number.isFinite(log))return false;
  if(flight)stop();const p=pixel||{x:width/2,y:height/2};
  const curFrame=orbitFrame(pose,width,height,currentPrincipalShift());
  if(!zoomAnchor||Math.hypot(p.x-zoomAnchor.pixel.x,p.y-zoomAnchor.pixel.y)>4)zoomAnchor={point:pick(p,curFrame),pixel:p};
  targetRange=clamp(targetRange*Math.exp(log),100000,90000000);if(targetRange>deepRange)nearRequested=false;
  velocity={lon:0,lat:0};changed();return true;
 }
 function select(id,{detail=false,entry=false}={}){
  const point=valid.find(p=>p.id===id);if(!point||paused)return false;
  selected=id;mode='orbit';expanded=null;lastLayout=-Infinity;
  if(entry){notice();changed();return true;}
  const hasHiResPatch=hasRegionalSurveyAt(point.lon,point.lat);
  const destRange=hasHiResPatch?(detail?920000:1080000):(detail?1180000:1360000);
  const framedTarget=offsetTargetCoord(point,destRange);
  return fly(framedTarget,destRange,()=>{
   notice();
  });
 }
 function local(e){return {x:e.clientX-rect.left,y:e.clientY-rect.top};}
 function grip(){
  const [a,b]=pointers.values();return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.hypot(a.x-b.x,a.y-b.y)}:{...a,span:0};
 }
 function resetGrip(){if(!pointers.size)return;previousGrip=grip();gripAnchor=pick(previousGrip,orbitFrame(pose,width,height,currentPrincipalShift()));lastMove=performance.now();velocity={lon:0,lat:0};}
 listen(surface,'pointerdown',e=>{
  if(paused||e.button!==0||pointers.size>=2)return;
  options.onManual?.();stop();rect=surface.getBoundingClientRect();
  if(!pointers.size){down=local(e);moved=false;previousPinch=false;}
  pointers.set(e.pointerId,local(e));if(pointers.size>1){previousPinch=true;moved=true;}
  try{(e.target.closest('button')||canvas).setPointerCapture(e.pointerId);}catch{}
  resetGrip();changed();
 });
 listen(surface,'pointermove',e=>{
  if(paused||!pointers.has(e.pointerId))return;
  const p=local(e);if(!moved&&pointers.size===1&&Math.hypot(p.x-down.x,p.y-down.y)<3)return;
  if(!moved){try{canvas.setPointerCapture(e.pointerId);}catch{}}
  moved=true;pointers.set(e.pointerId,p);
  const g=grip(),time=performance.now(),ms=clamp(time-lastMove,3,80),beforeLon=pose.lon,beforeLat=pose.lat;
  const dx=g.x-previousGrip.x,dy=g.y-previousGrip.y;
  if(g.span&&previousGrip.span){
   targetRange=clamp(targetRange*previousGrip.span/Math.max(1,g.span),100000,90000000);
   zoomAnchor={point:gripAnchor,pixel:g};
  }
  if(gripAnchor)anchorAt(pose,gripAnchor,g,width,height,currentPrincipalShift());
  else{
   const degPx=pose.range/R/frame.focal*180/Math.PI;
   pose.lon=wrap(pose.lon-dx*degPx/Math.max(.22,Math.cos(pose.lat*Math.PI/180)));pose.lat=clamp(pose.lat+dy*degPx,-89.8,89.8);
  }
  const blend=1-Math.exp(-ms/25);
  velocity.lon+=(clamp(wrap(pose.lon-beforeLon)/ms,-.42,.42)-velocity.lon)*blend;
  velocity.lat+=(clamp((pose.lat-beforeLat)/ms,-.32,.32)-velocity.lat)*blend;
  lastMove=time;previousGrip=g;changed();
 });
 function lift(e){
  if(!pointers.delete(e.pointerId))return;
  if(e.type==='pointercancel'){
   for(const id of pointers.keys()){try{if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);}catch{}}
   pointers.clear();gripAnchor=null;previousGrip=null;down=null;moved=true;stop();changed();return;
  }
  if(pointers.size){resetGrip();return;}
  if(previousPinch||performance.now()-lastMove>90||reduce){velocity={lon:0,lat:0};}
  gripAnchor=null;changed();
 }
 listen(surface,'pointerup',lift);listen(surface,'pointercancel',lift);
 listen(surface,'click',e=>{
  const b=e.target.closest('[data-world-point]');if(!b||paused||(moved&&e.detail))return;
  const item=layout.find(p=>p.id===b.dataset.worldPoint);if(!item)return;
  if(item.type==='region'){expanded=item.id;fly(item,item.neighborhood?Math.max(100000,item.range*1.5):3800000);options.onRegion?.({region:item.id,name:item.name,ids:item.ids});}
  else if(item.id===selected&&neighbors.length>1){options.onPlaceList?.(neighbors);}
  else{select(item.id);options.onSelect?.(item.id);}
 });
 listen(surface,'wheel',e=>{
  if(paused)return;e.preventDefault();
  const unit=e.deltaMode===1?16:e.deltaMode===2?height:1;
  const step=clamp(e.deltaY*unit*.00193,-1.38,1.38);
  const nextTarget=clamp(targetRange*Math.exp(step),100000,90000000);
  // Do NOT cancel Cesium approach on inward wheel zoom (`step <= 0`) when crossing <= deepRange!
  if(step>0&&nextTarget>deepRange)options.onManual?.();
  zoom(step,local(e));
  if(step<0&&nextTarget<=deepRange&&!nearRequested&&!pointers.size&&!flight){
   nearRequested=true;options.onApproach?.();
  }
 },{passive:false});
 listen(canvas,'keydown',e=>{
  if(paused||e.ctrlKey||e.metaKey||e.altKey)return;
  const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
  if(dir){e.preventDefault();options.onManual?.();const step=clamp(pose.range/R*3,1,18);fly({lon:pose.lon+dir[0]*step,lat:clamp(pose.lat+dir[1]*step,-89,89)},pose.range);}
  else if(['+','=','-'].includes(e.key)){e.preventDefault();zoom(e.key==='-'?.33:-.33);}
 });
 let lastExploreSpots=[];
 listen(canvas,'webglcontextlost',e=>{e.preventDefault();lost=true;ready=false;canvas.dataset.textured='false';stop();options.onContextLost?.();});
 listen(canvas,'webglcontextrestored',()=>{if(destroyed)return;gpu.destroy();lost=false;gpu=createOrbitSurface(canvas,changed,failure);if(lastExploreSpots.length)gpu.setExploreSpots?.(lastExploreSpots);changed();});
 function suspend(){paused=true;stop();pointers.clear();gpu.suspendRefinement();if(settleTimer){clearTimeout(settleTimer);settleTimer=0;}cancelAnimationFrame(raf);raf=0;}
 listen(window,'blur',()=>{pointers.clear();stop();});
 listen(window,'online',()=>{if(!paused){changed();}});
 const observer=new ResizeObserver(measure);observer.observe(host);observer.observe(surface);
 catalog();measure();surface.dataset.state='loading';options.onState?.({state:'loading',message:'正在展开地球'});
 return {getView,getPresentationProgress:progress,select,
  flyTo(coord,range=9500000){if(!coord||paused)return false;mode='orbit';return fly({lon:coord.lon,lat:clamp(coord.lat,-85,85)},range);},
  setMode(value){mode=value==='overview'?'overview':'orbit';if(mode==='orbit')return select(selected);const radius=.42*Math.min(width,height),range=R*(Math.sqrt(1+(frame.focal/radius)**2)-1);return fly(pose,Math.max(range,20000000));},
  reset(){return this.setMode('overview');},zoomIn(){return zoom(Math.log(.68));},zoomOut(){return zoom(Math.log(1.47));},
  setView(value){return fly(valid.find(p=>p.id===selected)||pose,850000,()=>{nearRequested=true;options.onApproach?.({method:'setView',args:[value]});});},
  setPassport(v){if(v!==hasPassport){hasPassport=v;lastLayoutKey='';catalog();}},setSeason(v){season=v;},
  setFilter(ids){if(!filter&&!ids)return;filter=ids;lastLayoutKey='';catalog();},
  setExploreSpots(spots){lastExploreSpots=Array.isArray(spots)?spots:[];gpu.setExploreSpots?.(lastExploreSpots);changed();},
  addPoint(raw){
   if(!raw?.id||!Number.isFinite(raw.lat)||!Number.isFinite(raw.lon))return false;
   const item={...raw,label:raw.shortName||raw.name||raw.id,playable:Boolean(raw.playable||raw.has3DScene),has3DScene:Boolean(raw.has3DScene||raw.playable),visible:undefined};
   const idx=points.findIndex(p=>p.id===item.id);
   if(idx>=0)points[idx]=item; else points.push(item);
   lastLayoutKey='';catalog();changed();return true;
  },
  setViewportOffset(off){
   if(!off||!Number.isFinite(off.x)||!Number.isFinite(off.y))return;
   const prev=safeOffset||{x:0,y:0};
   safeOffset={x:off.x,y:off.y};
   lastLayout=-Infinity;lastLayoutKey='';
   frame=orbitFrame(pose,width,height,currentPrincipalShift());
   if(Math.hypot(off.x-prev.x,off.y-prev.y)>8){
    setTimeout(()=>{if(!destroyed&&!paused){lastLayout=-Infinity;lastLayoutKey='';changed();}},360);
    if(!paused&&!pointers.size&&selected&&mode==='orbit'&&pose.range<3600000){
     const point=valid.find(p=>p.id===selected);
     if(point){
      const destRange=flight?Math.exp(flight.log+flight.dLog):targetRange;
      const framed=offsetTargetCoord(point,destRange);
      fly(framed,destRange,()=>notice(),320);
      return;
     }
    }
   }
   changed();
  },
  hibernate(){suspend();gpu.releaseDetail({full:true});canvas.width=1;canvas.height=1;},
  wake(){if(destroyed)return;paused=false;clock=0;measure();},
  adopt(p){stop();Object.assign(pose,{lon:p.lon,lat:p.lat,range:p.range,axes:p.axes,fov:p.fov});selected=p.selectedId;mode=p.mode||mode;lastLayout=-Infinity;lastLayoutKey='';targetRange=pose.range;changed();},
  elementHidden(value){
   surface.hidden=value;surface.style.display=value?'none':'';
   if(value){
    gpu.releaseDetail({full:true});
    canvas.width=1;canvas.height=1;
    for(const node of markers.values()){node.vis=false;node.el.style.visibility='hidden';}
   }else{
    lastLayout=-Infinity;lastLayoutKey='';measure();
   }
  },
  drawNow(){cancelAnimationFrame(raf);raf=0;draw(performance.now());},
  primeReturn(quality){
   gpu.restoreFootprint(orbitFrame(pose,width,height,currentPrincipalShift()),quality?.orbit);changed();
  },
  captureReturnCanvas(){
   if(!ready||lost||!frame)return null;
   stop();gpu.draw(frame,pose.range,performance.now(),false,currentSafeOffset());
   return {canvas,quality:{orbit:gpu.qualityFootprint(frame)}};
  },
  restoredPixels(quality){return ready&&!!frame&&gpu.qualityFootprint(frame).every((n,i)=>n>=(quality.orbit?.[i]??0));},
  retryApproach(){nearRequested=false;},
  canHandoff(){return !pointers.size&&!flight&&!paused;},
  resume(){if(destroyed)return;paused=false;clock=0;measure();},pause:suspend,
  destroy(){destroyed=true;suspend();observer.disconnect();events.abort();gpu.destroy();surface.remove();}
 };
}
// --- hybrid-world.mjs ---
// The orbital camera and terrain renderer exchange a nadir geodetic pose.
// Ground routes, surveyed views and terrain collision stay in the terrain controller.
export async function mountContinuousWorld(host,options){
 const terrainModule=()=>import('./continuous-world.mjs?build=field-trail-atlas-1');
 if(options.initialStage!=='world')return (await terrainModule()).mountContinuousWorld(host,options);
 let terrain=null,loading=null,orbit=null,destroyed=false,paused=false,active='orbit',intent=0,arrival=null,preparing=false;
 const showTerrain=value=>{
  const layer=host.querySelector('.continuous-world-surface:not(.orbital-world)');
  if(layer){layer.style.visibility=value?'':'hidden';layer.inert=!value;layer.setAttribute('aria-hidden',String(!value));}
 };
 let passport=options.hasPassport,season='summer',filter=null,terrainState=null,matched=null,stage='world';
 if(!host.dataset.stage)host.dataset.stage='world';
 const lease=()=>!destroyed&&!paused&&stage==='world'&&(!host.dataset.stage||host.dataset.stage==='world');
 function ensureTerrain(){
  if(terrain)return Promise.resolve(terrain);
  if(loading)return loading;
  const startingPose=orbit.getView();
  loading=terrainModule().then(module=>{
   if(destroyed)return null;
   return module.mountContinuousWorld(host,{...options,selectedId:startingPose.selectedId,initialStage:host.dataset.stage,
    trailReturn:false,initialOrbitPose:startingPose,
    onState(state){terrainState=state;if(active==='terrain'&&!destroyed)options.onState?.(state);},
    onView(info){if(destroyed)return;if(active==='terrain'){if(!returnFromTerrain(info))options.onView?.(info);}else if(lease()&&preparing)finishApproach();},
   });
  }).then(controller=>{
   if(!controller)return null;
   if(destroyed){controller.destroy();return null;}
   terrain=controller;showTerrain(active==='terrain');terrain.setPassport(passport);terrain.setSeason(season);terrain.setFilter(filter);
   if(paused||(!preparing&&active==='orbit'&&stage==='world'))terrain.pause();
   return terrain;
  }).finally(()=>{loading=null;});
  return loading;
 }
 function align(pose){
  const stamp=[pose.lon.toFixed(4),pose.lat.toFixed(4),Math.round(pose.range/250)*250,pose.selectedId].join('/');
  if(stamp===matched)return true;
  const hadMatch=Boolean(matched);
  matched=stamp;terrain.adoptOrbitalPose(pose,{preserveTexture:hadMatch});
  return hadMatch;
 }
 const orbitLayer=()=>host.querySelector('.orbital-world');
 let blend=null,returnPose=null,returnStamp='';
 function stopBlend(){
  if(blend){blend.onfinish=null;blend.cancel();blend=null;}
 }
 function styleOrbit(opacity,interactive){
  const el=orbitLayer();if(!el)return;
  el.style.opacity=String(opacity);el.style.pointerEvents=interactive?'':'none';
  el.inert=!interactive;el.setAttribute('aria-hidden',String(!interactive));
 }
 function dissolve(from,to,done){
  stopBlend();const el=orbitLayer();
  if(!el?.animate||matchMedia('(prefers-reduced-motion: reduce)').matches){done();return;}
  blend=el.animate([{opacity:from},{opacity:to}],{duration:210,easing:'ease-in-out'});
  blend.onfinish=()=>{blend=null;done();};
 }
 function finishApproach(){
  if(!preparing||active!=='orbit'||!terrain||!lease()||!orbit.canHandoff())return;
  const pose=orbit.getView();
  if(pose.range>460000){cancelApproach();return;}
  if(!align(pose)||!terrain.getPresentationProgress().openingTexturePresented)return;
  const required=orbit.getPresentationProgress().centerSourceWidth||8192;
  if(!terrain.getFoundationCoverage(required).ready)return;
  const visit=arrival;arrival=null;preparing=false;active='terrain';
  orbit.pause();showTerrain(true);styleOrbit(0,false);
  dissolve(1,0,()=>{if(active==='terrain'&&!returnPose)orbit.elementHidden(true);});
  options.onState?.(terrainState?.state==='ready'?terrainState:{state:'ready'});
  if(visit)terrain[visit.method](...visit.args);
 }
 function cancelReturn(){
  if(!returnPose)return;
  returnPose=null;returnStamp='';orbit.pause();orbit.elementHidden(true);styleOrbit(1,true);
 }
 function returnFromTerrain(info){
  if(!lease()||!terrain||active!=='terrain'||info.view.height<3400000||info.view.flight||info.view.presentationProgress?.camera?.moving||terrain.isInteracting()){
   cancelReturn();return false;
  }
  const pose=terrain.exportOrbitalPose();if(!pose)return false;
  const stamp=JSON.stringify(pose);
  if(stamp!==returnStamp){
   stopBlend();returnStamp=stamp;returnPose=pose;
   styleOrbit(0,false);orbit.elementHidden(false);orbit.adopt(pose);orbit.resume();orbit.drawNow();
  }
  return active==='orbit';
 }
 function finishReturn(){
  if(!returnPose||!lease()||terrain.isInteracting())return;
  const live=terrain.exportOrbitalPose();
  if(!live||JSON.stringify(live)!==returnStamp)return;
  const {centerSourceWidth,openingTexturePresented}=orbit.getPresentationProgress();
  if(!openingTexturePresented||centerSourceWidth<2048)return;
  returnPose=null;returnStamp='';active='orbit';terrain.pause();styleOrbit(1,true);
  dissolve(0,1,()=>{
   if(active==='orbit'){
    showTerrain(false);
    if(terrain&&!preparing){terrain.destroy();terrain=null;terrainState=null;matched=null;}
   }
  });
  options.onState?.({state:'ready'});
 }
 function cancelApproach(){
  ++intent;preparing=false;arrival=null;matched=null;cancelReturn();orbit?.retryApproach();
  if(active==='orbit'&&stage==='world')terrain?.pause();
 }
 async function approach(command){
  if(active!=='orbit'||!lease())return;
  const token=++intent;arrival=command||null;preparing=true;matched=null;
  try{
   const owner=await ensureTerrain();if(!owner||intent!==token||!lease())return;
   owner.resume();finishApproach();
  }catch{
   if(intent!==token||destroyed)return;
   preparing=false;arrival=null;orbit.retryApproach();
   options.onState?.({state:'degraded',message:'近地影像暂未载入，可继续转动地球或再次靠近'});
  }
 }
 let warmTimer=0;
 function warmTerrainIdle(){
  if(terrain||loading||warmTimer||destroyed||navigator.connection?.saveData)return;
  const schedule=globalThis.requestIdleCallback||((fn)=>setTimeout(fn,650));
  warmTimer=schedule(()=>{
   warmTimer=0;
   if(!destroyed&&!paused&&active==='orbit'&&stage==='world'){
    ensureTerrain().catch(()=>{});
   }
  },{timeout:1800});
 }
 orbit=mountOrbitalWorld(host,{...options,onApproach:approach,onWarmTerrain:warmTerrainIdle,onManual:cancelApproach,
  onError:message=>options.onState?.({state:'error',recoverable:true,message}),
  onContextLost:()=>options.onState?.({state:'error',recoverable:true,message:'地球画面暂时中断，可重试或浏览地点'}),
  onView(info){if(active==='terrain'&&returnPose&&!destroyed)finishReturn();else if(active==='orbit'&&!destroyed){options.onView?.(info);if(preparing)finishApproach();}},
 });
 async function prepareStage(value){
  stage=value;stopBlend();cancelReturn();if(active==='orbit'){styleOrbit(1,true);showTerrain(false);}else if(orbit){orbit.elementHidden(true);}
  if(value==='world'||active==='terrain')return true;
  cancelApproach();const token=intent;
  try{
   const next=await ensureTerrain();
   if(!next||token!==intent||destroyed||host.dataset.stage!==value)return false;
   active='terrain';orbit.pause();orbit.elementHidden(true);showTerrain(true);options.onState?.(terrainState||{state:'loading'});return true;
  }catch{if(!destroyed&&host.dataset.stage===value)options.onState?.({state:'error',message:'地形暂未载入，可重试或查看地点影像'});return false;}
 }
 const saved=options.worldBookmark;
 if(saved?.pose?.selectedId===options.selectedId){
  orbit.adopt(saved.pose);orbit.primeReturn(saved.returnFrame?.quality);
  if(saved.engine==='terrain'){
   try{
    const next=await ensureTerrain();
    if(next&&!destroyed){
     active='terrain';orbit.pause();orbit.elementHidden(true);showTerrain(true);next.resume();next.adoptOrbitalPose(saved.pose);
     if(terrainState)options.onState?.(terrainState);
    }
   }catch{if(!destroyed){active='orbit';orbit.elementHidden(false);orbit.resume();}}
  }
 }
 const current=()=>active==='terrain'?terrain:orbit;
 const controller={prepareStage,
  captureReturnCanvas(){return current()?.captureReturnCanvas();},
  matchesBookmark(saved){
   if(!saved||saved.engine!==active)return false;
   const a=saved.pose,b=active==='orbit'?orbit.getView():terrain.exportOrbitalPose();
   // Terrain's public range follows its ground target; the bookmark's range
   // is geodetic camera height. Compare the same quantity in both directions.
   if(!b||Math.abs((a.lon-b.lon+540)%360-180)>.001||Math.abs(a.lat-b.lat)>.001||Math.abs(a.range-b.range)>Math.max(2,a.range*.0002))return false;
   if(a.axes&&b.axes)for(const axis of ['right','top','back'])if(a.axes[axis].some((n,i)=>Math.abs(n-b.axes[axis][i])>.0003))return false;
   return true;
  },
  restoredPixels(quality){return !!quality&&current().restoredPixels(quality);},
  captureWorldBookmark(){
   if(active==='terrain'){terrain.stopWorldMotion();return {engine:'terrain',pose:terrain.exportOrbitalPose()};}
   cancelApproach();
   const {lon,lat,range,fov,axes,mode,selectedId}=orbit.getView();
   return {engine:'orbit',pose:{lon,lat,range,fov,axes,mode,selectedId}};
  },
  getView(opts){return current().getView(opts);},getPresentationProgress(){return current().getPresentationProgress();},
  select(id,opts){cancelApproach();return current().select(id,opts);},
  flyTo(coord,range){cancelApproach();return current().flyTo?.(coord,range)||false;},
  zoomIn(){return current().zoomIn();},zoomOut(){return current().zoomOut();},
  setMode(value){
   cancelApproach();return current().setMode(value);
  },
  reset(){cancelApproach();return current().reset();},
  setView(value){cancelApproach();return current().setView(value);},
  setPassport(value){passport=value;orbit.setPassport(value);terrain?.setPassport(value);},
  setSeason(value){season=value;orbit.setSeason(value);terrain?.setSeason(value);},
  setFilter(ids){filter=ids;orbit.setFilter(ids);terrain?.setFilter(ids);},
  setExploreSpots(spots){orbit.setExploreSpots?.(spots);},
  addPoint(raw){return orbit.addPoint?.(raw)||false;},
  setViewportOffset(off){orbit.setViewportOffset?.(off);terrain?.setViewportOffset?.(off);},
  hibernate(){
   paused=true;
   if(warmTimer){(globalThis.cancelIdleCallback||clearTimeout)(warmTimer);warmTimer=0;}
   cancelApproach();cancelReturn();stopBlend();
   if(terrain){
    if(active==='terrain'){
     const savedPose=terrain.exportOrbitalPose();
     if(savedPose){
      orbit.elementHidden(false);
      orbit.adopt({...savedPose,range:Math.max(920000,savedPose.range||920000)});
      styleOrbit(1,true);
      showTerrain(false);
      active='orbit';
     }
    }
    terrain.destroy();
    terrain=null;terrainState=null;matched=null;
   }
   orbit.hibernate?.();
  },
  wake(){paused=false;if(active==='terrain'&&terrain){terrain?.wake?.()??terrain?.resume?.();}else{active='orbit';orbit.elementHidden(false);styleOrbit(1,true);orbit.wake?.()??orbit.resume?.();}},
  pause(){paused=true;cancelReturn();stopBlend();if(active==='terrain')orbit.elementHidden(true);else showTerrain(false);orbit.pause();terrain?.pause();},resume(){paused=false;current().resume();if(preparing){terrain?.resume();finishApproach();}},
  presentMassifLook(...args){return terrain?.presentMassifLook(...args)||false;},
  focusLandmark(...args){return terrain?.focusLandmark(...args)||false;},
  focusRouteOverview(...args){return terrain?.focusRouteOverview(...args)||false;},
  focusPreview(...args){return terrain?.focusPreview(...args)||Promise.resolve({accepted:false,reason:'inactive'});},
  destroy(){destroyed=true;++intent;if(warmTimer){(globalThis.cancelIdleCallback||clearTimeout)(warmTimer);warmTimer=0;}stopBlend();returnPose=null;orbit.destroy();terrain?.destroy();}
 };
 return controller;
}
