import {globePhotometry} from './globe-photometry.mjs';
import {R,clamp,frameAt,pick} from './orbit-camera.mjs';
import {PLACE_CONTEXT} from './assets/world/places/catalog.mjs?build=v21.2-20261105-route-stories';
import {TRAIL_WORLD} from './world-trail-surveys.mjs?build=field-trail-atlas-1';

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

export function hasRegionalSurveyAt(lon, lat) {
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
void main(){
 localUV=grid;
 ancestorUV=parentUV.xy+grid*parentUV.zw;
 worldUV=bounds.xy+grid*bounds.zw;
 float lon=(worldUV.x-.5)*6.28318530718;
 float lat=(.5-worldUV.y)*3.14159265359;
 vec3 normal=vec3(cos(lat)*cos(lon),cos(lat)*sin(lon),sin(lat));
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
uniform vec2 mercBounds;
varying vec2 localUV,worldUV,ancestorUV;
varying vec4 illumination;
varying float solarGlint;
${globePhotometry}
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
  if(orbitMix<=0.){gl_FragColor=vec4(graded,edge);return;}
  vec2 bands=texture2D(signals,worldUV).rg;
  float oceanMask=smoothstep(.012,.075,graded.b-max(graded.r,graded.g*.91))*(1.-smoothstep(.24,.72,bands.r*signalStrength));
  vec3 litSurface=graded+vec3(1.,.93,.80)*(solarGlint*oceanMask*orbitMix*.42);
  vec4 overlay=orbitalOverlay(illumination,bands,signalStrength,orbitMix);
  gl_FragColor=vec4(litSurface*(1.-overlay.a)+overlay.rgb,edge);
  return;
 }
 if(detailMix<1.)land=mix(texture2D(ancestor,ancestorUV).rgb,land,detailMix);
 if(orbitMix<=0.){gl_FragColor=vec4(land*.98,1.);return;}
 vec2 bands=texture2D(signals,worldUV).rg;
 // Subtle ocean specular sun glint masked to open water & cloud-free bands
 float oceanMask=smoothstep(.012,.075,land.b-max(land.r,land.g*.91))*(1.-smoothstep(.24,.72,bands.r*signalStrength));
 vec3 litSurface=land*.98+vec3(1.,.93,.80)*(solarGlint*oceanMask*orbitMix*.52);
 vec4 overlay=orbitalOverlay(illumination,bands,signalStrength,orbitMix);
 gl_FragColor=vec4(litSurface*(1.-overlay.a)+overlay.rgb,1.);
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
export function createOrbitSurface(canvas,invalidate,onError) {
 const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:true,stencil:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});
 if(!gl)throw Error('设备未能创建地球画面');
 const renderer=gl.getExtension('WEBGL_debug_renderer_info');
 const software=renderer && /swiftshader|llvmpipe|software rasterizer|microsoft basic render/i.test(gl.getParameter(renderer.UNMASKED_RENDERER_WEBGL));
 const program=shaderProgram(gl);
 const haloProgram=compilePair(gl,haloVertex,haloFragment);
 gl.useProgram(program);
 const loc=Object.fromEntries(['bounds','eye','east','north','up','scale','shift','image','signals','signalStrength','ancestor','detailMix','parentUV','orbitMix','overlayAlpha','mercatorV','mercBounds'].map(k=>[k,gl.getUniformLocation(program,k)]));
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
  gl.uniform1f(loc.signalStrength,signalOpacity);
  gl.uniform1f(loc.orbitMix,orbitWeight);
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
 return {draw,software,prefetch,clearPrefetch,qualityFootprint,restoreFootprint,suspendRefinement(){active=false;clearTimeout(retryTimer);retryTimer=0;},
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
