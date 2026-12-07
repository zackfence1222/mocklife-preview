import {geometryURL,geometryBytes} from './packed-field-geometry.mjs';
// Controlled-route integration of MockLife's original 50m Khumbu 3D runtime.
// Rule progress is the sole root-motion authority; no local auto-walk or physics
// clock is started here. This does not claim free collision-controlled walking.
import * as T from './assets/map3d/vendor/three.module.js';
import {GLTFLoader} from './assets/map3d/vendor/loaders/GLTFLoader.js';
import {createJourneyPath,journeyFrame} from './assets/khumbu3d/journey-path.mjs';
import {MeasuredSurface} from './assets/khumbu3d/journey-surface.mjs';
import {createJourneyClimber} from './assets/khumbu3d/journey-character.mjs';
import {createJourneyEnvironment} from './assets/khumbu3d/journey-environment.mjs';
import {iceMaterial} from './assets/khumbu3d/journey-terrain-material.mjs';
import {applyApprovedJourneyFinish,createOriginalMountainMaterial,journeyUsesBalanced} from './assets/khumbu3d/journey-materials.mjs';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const assetBase=new URL('./assets/khumbu3d/',import.meta.url);
const climberURL=new URL('./assets/map3d/assets/climber-web.glb',import.meta.url);
const clothingBase=new URL('./assets/map3d/photo-patch/',import.meta.url);
export const KHUMBU_MODE='controlled-original-route';

export function mountKhumbuJourney(container,options={}){
 if(!container)throw new TypeError('需要昆布三维场景容器');
 const abort=new AbortController(),low=journeyUsesBalanced({lowPower:options.lowPower,coarsePointer:globalThis.matchMedia?.('(pointer: coarse)').matches,viewportWidth:globalThis.innerWidth,containerWidth:container.getBoundingClientRect().width,hardwareConcurrency:navigator.hardwareConcurrency||4,deviceMemory:navigator.deviceMemory||8});
 const owned={geometries:new Set(),materials:new Set(),textures:new Set(),bitmaps:new Set(),targets:new Set()},texturePromises=new Map();
 let disposed=false,loaded=false,releasing=false,manualPaused=false,inView=true,frameId=null,pending=true,lastDraw=-Infinity;
 let renderer=null,scene=null,camera=null,climber=null,physical=null,terrain=null,surface=null,path=null,goal=null,sun=null,fill=null,sky=null;
 let firstPaint=null,input=journeyFrame(),lastInput=journeyFrame(),cameraYawOffset=0,cameraPitch=.28,cameraDistance=5.3,pointerPinch=0;
 let loadTask=null;const pointers=new Map(),listeners=[];
 const host=document.createElement('div');host.className='khumbu-journey-surface';host.style.cssText='position:absolute;inset:0;overflow:hidden;background:#8aacbb;touch-action:none';
 host.dataset.mode=KHUMBU_MODE;host.dataset.state='loading';
 const canvas=document.createElement('canvas');canvas.className='khumbu-journey-canvas';canvas.style.cssText='display:block;width:100%;height:100%;touch-action:none';canvas.setAttribute('role','img');canvas.setAttribute('aria-label','原昆布冰瀑三维场景；分身沿原导航路径前进，可拖动观察');
 const status=document.createElement('div');status.setAttribute('role','status');status.style.cssText='position:absolute;inset:0;display:grid;place-content:center;padding:24px;text-align:center;font:13px/1.7 -apple-system,sans-serif;color:#15323e;background:#c4dbe6';status.textContent='正在展开昆布冰体与分身…';
 host.append(canvas,status);container.append(host);
 const stats={state:'loading',mode:KHUMBU_MODE,ready:false,quality:low?'balanced':'detailed',frames:0,routeLength:0,progress:0,activeSeconds:0,position:[],drawCalls:0,triangles:0,dpr:1,loadMs:0,cpuFrameMs:0,maxCpuFrameMs:0,downloadBytes:0,missingAsset:null,scheduled:false};
 const began=performance.now();
 function emit(state,message=''){
  if(disposed&&state!=='destroyed')return;stats.state=state;stats.ready=state==='ready';host.dataset.state=state;canvas.dataset.state=state;
  status.hidden=state==='ready'||state==='destroyed';status.style.display=status.hidden?'none':'grid';if(message)status.textContent=message;
  try{options.onState?.({state,message,stats:{...stats}});}catch{}
 }
 function ownTree(root){root?.traverse(o=>{if(o.geometry)owned.geometries.add(o.geometry);for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[]){owned.materials.add(m);for(const v of Object.values(m))if(v?.isTexture){owned.textures.add(v);if(v.image?.close)owned.bitmaps.add(v.image);}}if(o.shadow?.map)owned.targets.add(o.shadow.map);});return root;}
 async function fetchAsset(name,kind='buffer',imageOrientation='flipY'){
  if(disposed)throw new DOMException('已离开场景','AbortError');const url=geometryURL(name,options.assetBase||assetBase);
  const response=await fetch(url,{signal:abort.signal,cache:'force-cache'});if(!response.ok){stats.missingAsset=String(name);throw Error(`原昆布资源缺失：${name}（${response.status}）`);}
  const wire=await response.arrayBuffer();stats.downloadBytes+=wire.byteLength;const buffer=geometryBytes(url,wire);if(disposed||abort.signal.aborted)throw new DOMException('已离开场景','AbortError');
  if(kind==='json'){try{return JSON.parse(new TextDecoder().decode(buffer));}catch{throw Error(`原昆布资源格式错误：${name}`);}}
  if(kind==='texture'){
   let bitmap=await createImageBitmap(new Blob([buffer]),{imageOrientation});const maxSize=low?2048:4096;
   if(Math.max(bitmap.width,bitmap.height)>maxSize){const scale=maxSize/Math.max(bitmap.width,bitmap.height),original=bitmap;try{bitmap=await createImageBitmap(original,{resizeWidth:Math.max(1,Math.round(original.width*scale)),resizeHeight:Math.max(1,Math.round(original.height*scale)),resizeQuality:'high',imageOrientation:'none'});}finally{original.close();}}
   if(disposed||abort.signal.aborted){bitmap.close();throw new DOMException('已离开场景','AbortError');}owned.bitmaps.add(bitmap);
   const texture=new T.Texture(bitmap);texture.flipY=false;texture.needsUpdate=true;texture.anisotropy=low?2:4;owned.textures.add(texture);
   if(disposed){texture.dispose();bitmap.close();throw new DOMException('已离开场景','AbortError');}return texture;
  }
  return buffer;
 }
 const load={buffer:name=>fetchAsset(name),json:name=>fetchAsset(name,'json'),texture:(name,{imageOrientation='flipY'}={})=>{const key=`${name}|${imageOrientation}`;if(!texturePromises.has(key))texturePromises.set(key,fetchAsset(name,'texture',imageOrientation));return texturePromises.get(key);},ownTree};
 function applyClothing(root,color,orm){
  const retired=applyApprovedJourneyFinish(root,{color,orm});ownTree(root);const liveMaterials=new Set(),liveTextures=new Set(),liveImages=new Set();root.traverse(o=>{for(const material of o.material?(Array.isArray(o.material)?o.material:[o.material]):[]){liveMaterials.add(material);for(const value of Object.values(material))if(value?.isTexture){liveTextures.add(value);if(value.image)liveImages.add(value.image);}}});
  for(const material of retired.retiredMaterials)if(!liveMaterials.has(material)){material.dispose();owned.materials.delete(material);}
  for(const texture of retired.retiredTextures)if(!liveTextures.has(texture)){texture.dispose();owned.textures.delete(texture);const image=texture.image;if(image?.close&&!liveImages.has(image)){image.close();owned.bitmaps.delete(image);}}
  stats.clothing='approved-photo-patch-refined';
 }
 function textureBudget(){
  const textures=new Set(owned.textures);for(const target of owned.targets)if(target.texture)textures.add(target.texture);let bytes=0;
  for(const texture of textures){const image=texture.image;if(!image?.width||!image?.height)continue;const bytesPerChannel=texture.type===T.FloatType?4:texture.type===T.HalfFloatType?2:1;bytes+=image.width*image.height*4*bytesPerChannel*(texture.generateMipmaps?4/3:1);}
  stats.estimatedTextureBytes=Math.round(bytes);stats.textureSizeCap=low?2048:4096;stats.textureBudgetBasis='decoded RGBA dimensions plus mip estimate; excludes driver overhead';
 }
 function geometry(p,i,u){if(p.byteLength%12||i.byteLength%12)throw Error('原昆布三角网数据长度无效');const g=new T.BufferGeometry();owned.geometries.add(g);g.setAttribute('position',new T.BufferAttribute(new Float32Array(p),3));g.setIndex(new T.BufferAttribute(new Uint32Array(i),1));if(u)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(u),2));g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundingBox();return g;}
 function stop(){if(frameId!==null)cancelAnimationFrame(frameId);frameId=null;}
 function invalidate(){if(disposed)return;pending=true;if(loaded&&inView&&!document.hidden&&frameId===null)frameId=requestAnimationFrame(draw);}
 function releaseResources(){
  releasing=true;
  pinocOverlay?.destroy();pinocOverlay=null;
  ownTree(scene);climber?.dispose();climber=null;
  for(const g of owned.geometries){g.disposeBoundsTree?.();g.dispose();}for(const m of owned.materials)m.dispose();for(const t of owned.textures)t.dispose();for(const b of owned.bitmaps)b.close();for(const t of owned.targets)t.dispose();
  for(const set of Object.values(owned))set.clear();texturePromises.clear();renderer?.renderLists.dispose();renderer?.dispose();renderer?.forceContextLoss();renderer=null;
  scene?.clear();scene=null;camera=null;terrain=null;physical=null;surface=null;path=null;goal=null;sun=null;fill=null;sky=null;
 }
 const ray=new T.Raycaster(),rayDirection=new T.Vector3(),rayBox=new T.Box3();ray.firstHitOnly=true;
 function hitDistance(origin,direction,distance){
  ray.set(origin,direction);ray.far=distance;let nearest=distance;
  for(const mesh of [terrain,...(physical?.rays||[])]){if(!mesh)continue;rayBox.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);if(!ray.ray.intersectsBox(rayBox))continue;const hit=ray.intersectObject(mesh,false)[0];if(hit)nearest=Math.min(nearest,hit.distance);}
  return nearest;
 }
 function resize(){const rect=container.getBoundingClientRect(),w=Math.max(1,rect.width),h=Math.max(1,rect.height),dpr=Math.min(devicePixelRatio||1,low?1.25:1.5);stats.dpr=dpr;renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
 function support(x,z,ceiling){let y=surface.height(x,z),ice=physical.support.height(x,z,ceiling);if(ice!==null&&(y===null||ice>y))y=ice;return y;}
 function present(){
  const point=path.at(input.progress),p=new T.Vector3(...point.position),height=support(p.x,p.z,p.y+.38);if(height===null)throw Error('原导航路径缺少三角面支撑');p.y=height;
  const moving=input.moving&&input.progress>0&&input.progress<1;
  climber.update({position:p,facing:point.facing,distance:point.distance,moving,speed:moving?1.1:0,grounded:true});
  const targetPoint=path.atDistance(Math.min(path.length,point.distance+4)),targetHeight=support(targetPoint.position[0],targetPoint.position[2],targetPoint.position[1]+.38);
  goal.position.set(targetPoint.position[0],targetHeight??targetPoint.position[1],targetPoint.position[2]);goal.visible=input.progress<.995;
  const target=p.clone().add(new T.Vector3(0,1.08,0)),yaw=point.facing+Math.PI+cameraYawOffset;
  rayDirection.set(Math.sin(yaw)*Math.cos(cameraPitch),Math.sin(cameraPitch),Math.cos(yaw)*Math.cos(cameraPitch));
  const available=Math.max(.75,hitDistance(target,rayDirection,cameraDistance)-.3);camera.position.copy(target).addScaledVector(rayDirection,available);camera.lookAt(target);sky.position.copy(camera.position);
  sun.position.copy(p).add(new T.Vector3(-25,40,-25));sun.target.position.copy(p);sun.target.updateMatrixWorld();sun.intensity=.4+input.daylight*2.3;fill.intensity=.3+input.daylight*.8;
  scene.environmentIntensity=.12+input.daylight*.20;renderer.toneMappingExposure=.55+input.daylight*.45;
  const usePinoc=Boolean(pinocOverlay?.ready);
  if(climber?.root)climber.root.visible=!usePinoc;
  if(usePinoc){
   pinocOverlay.sync({camera,playerPos:p,playerYawRad:point.facing,speedMps:moving?1.2:0,visible:true,dt:1/(low?24:30),tint:[.88,.94,1],tintStrength:.12});
  }
  const contact=climber.stats();Object.assign(stats,{progress:input.progress,activeSeconds:input.activeSeconds,position:p.toArray(),routeDistance:point.distance,routeSegment:point.segment,character:contact});
  Object.assign(canvas.dataset,{progress:String(input.progress),visualClock:String(input.activeSeconds),position:stats.position.join(','),routeDistance:String(point.distance),clipTime:String(contact.clipTime),footGaps:JSON.stringify(contact),camera:camera.position.toArray().join(','),mode:KHUMBU_MODE,paused:String(manualPaused||input.paused)});
 }
 function draw(now){frameId=null;if(disposed||!loaded||!inView||document.hidden)return;if(now-lastDraw<1000/(low?24:30)){frameId=requestAnimationFrame(draw);return;}if(!pending)return;pending=false;lastDraw=now;
  try{const start=performance.now();resize();present();renderer.render(scene,camera);stats.frames++;stats.drawCalls=renderer.info.render.calls;stats.triangles=renderer.info.render.triangles;stats.cpuFrameMs=performance.now()-start;stats.maxCpuFrameMs=Math.max(stats.maxCpuFrameMs,stats.cpuFrameMs);canvas.dataset.renderCount=String(stats.frames);canvas.dataset.drawCalls=String(stats.drawCalls);canvas.dataset.triangles=String(stats.triangles);canvas.dataset.dpr=String(stats.dpr);
   if(stats.frames===1){ownTree(scene);textureBudget();stats.loadMs=performance.now()-began;canvas.dataset.clothing=stats.clothing;emit('ready');firstPaint?.(true);firstPaint=null;}
  }catch(error){loaded=false;stop();abort.abort();emit('error',error.message);firstPaint?.(false);firstPaint=null;releaseResources();}
 }
 function listen(target,event,fn,opts){target.addEventListener(event,fn,opts);listeners.push(()=>target.removeEventListener(event,fn,opts));}
 listen(canvas,'pointerdown',e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);});
 listen(canvas,'pointermove',e=>{if(!pointers.has(e.pointerId))return;const old=pointers.get(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);if(pointers.size===1){cameraYawOffset-=(e.clientX-old[0])*.006;cameraPitch=clamp(cameraPitch+(e.clientY-old[1])*.004,.04,1.1);}else{const [a,b]=[...pointers.values()],distance=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pointerPinch)cameraDistance=clamp(cameraDistance*pointerPinch/distance,2.7,9);pointerPinch=distance;}invalidate();});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(canvas,type,e=>{pointers.delete(e.pointerId);pointerPinch=0;});
 listen(canvas,'wheel',e=>{e.preventDefault();cameraDistance=clamp(cameraDistance*Math.exp(e.deltaY*.001),2.7,9);invalidate();},{passive:false});
 const resizeObserver=typeof ResizeObserver!=='undefined'?new ResizeObserver(invalidate):null;resizeObserver?.observe(container);
 const intersection=typeof IntersectionObserver!=='undefined'?new IntersectionObserver(entries=>{inView=entries.some(e=>e.isIntersecting);if(inView)invalidate();else stop();},{threshold:.01}):null;intersection?.observe(container);
 listen(document,'visibilitychange',()=>{pointers.clear();pointerPinch=0;if(document.hidden)stop();else invalidate();});
 listen(canvas,'webglcontextlost',e=>{if(releasing||disposed)return;e.preventDefault();loaded=false;stop();emit('error','三维资源已中断，请保留进度并重新载入。');firstPaint?.(false);firstPaint=null;});
 let pinocOverlay=null;
 async function initialize(){
  emit('loading','正在载入原昆布三维冰体与分身…');
  try{
   renderer=new T.WebGLRenderer({canvas,antialias:!low,preserveDrawingBuffer:!!options.qaCapture,alpha:false,powerPreference:'low-power'});renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.shadowMap.enabled=!low;renderer.shadowMap.type=T.PCFSoftShadowMap;
   scene=new T.Scene();scene.background=new T.Color('#99bfce');scene.fog=new T.FogExp2(0xc5dfeb,.000065);camera=new T.PerspectiveCamera(57,1,.1,60000);
   sky=ownTree(new T.Mesh(new T.SphereGeometry(26000,24,12),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{top:{value:new T.Color('#064579')},bottom:{value:new T.Color('#91bbcf')}},vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 dir;uniform vec3 top;uniform vec3 bottom;void main(){float h=normalize(dir).y;gl_FragColor=vec4(mix(bottom,top,pow(max(0.,h),.55)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'})));scene.add(sky);
   scene.add(new T.HemisphereLight(0x8dc5ef,0x456779,.3));sun=new T.DirectionalLight(0xfff9ef,2.7);sun.castShadow=!low;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:1,far:110});sun.shadow.bias=-.00002;sun.shadow.normalBias=.025;scene.add(sun,sun.target);fill=new T.DirectionalLight(0xc9e9ff,1);fill.position.set(15,8,-20);fill.layers.set(1);scene.add(fill);
   const meta=await load.json('scene.json');path=createJourneyPath(meta.route);stats.routeLength=path.length;
   const [p,i,offsets,faces]=await Promise.all(['terrain.positions.bin','terrain.indices.bin','collider.offsets.bin','collider.faces.bin'].map(load.buffer));
   surface=new MeasuredSurface(new Float32Array(p),new Uint32Array(i),new Uint32Array(offsets),new Uint32Array(faces));terrain=ownTree(new T.Mesh(geometry(p,i),new T.MeshBasicMaterial({side:T.DoubleSide})));terrain.updateMatrixWorld();
   physical=await createJourneyEnvironment(scene,renderer,load);
   const glb=await fetchAsset(climberURL),gltf=await new GLTFLoader().parseAsync(glb,new URL('./assets/map3d/assets/',import.meta.url).href);ownTree(gltf.scene);if(disposed)throw new DOMException('已离开场景','AbortError');
   const [clothingColor,clothingOrm]=await Promise.all(['climber-refined.webp','climber-orm.png'].map(name=>load.texture(new URL(name,clothingBase),{imageOrientation:'none'})));applyClothing(gltf.scene,clothingColor,clothingOrm);
   climber=createJourneyClimber(gltf,scene,(x,z)=>support(x,z,path.at(input.progress).position[1]+.38));ownTree(scene);
   import('./assets/pinoc-avatar/pinoc-avatar-runtime.mjs').then(({createPinocSceneOverlay,isPinocAvatarPreferred})=>{
    if(disposed||!isPinocAvatarPreferred())return;
    pinocOverlay=createPinocSceneOverlay(host,{baseCanvas:canvas,tint:[.88,.94,1],tintStrength:.12,onReady:()=>invalidate(),onFallback:()=>{pinocOverlay=null;if(climber?.root)climber.root.visible=true;invalidate();}});
   }).catch(()=>{});
   // This flag is a grounded 3D object at a real point four metres ahead on the
   // original route. It neither invents a new route nor replaces spatial motion.
   goal=ownTree(new T.Group());const pole=new T.Mesh(new T.CylinderGeometry(.018,.018,1.2,6),new T.MeshStandardMaterial({color:'#4c5759',roughness:.85}));pole.position.y=.6;const flag=new T.Mesh(new T.PlaneGeometry(.38,.24),new T.MeshStandardMaterial({color:'#d98c51',side:T.DoubleSide,roughness:.9}));flag.position.set(.19,1.02,0);goal.add(pole,flag);ownTree(goal);scene.add(goal);
   await loadSurroundings();if(disposed)throw new DOMException('已离开场景','AbortError');
   ownTree(scene);for(const texture of owned.textures)texture.anisotropy=Math.min(texture.anisotropy||1,low?2:4);textureBudget();loaded=true;const painted=new Promise(resolve=>{firstPaint=resolve;});invalidate();return await painted;
  }catch(error){if(disposed||error.name==='AbortError'){releaseResources();return false;}loaded=false;stop();abort.abort();emit('error',error.message||'原昆布三维资源暂未就绪');releaseResources();return false;}
 }
 async function loadSurroundings(){
  const [mp,mi,mu,mt,cp,ci,color,iceColor]=await Promise.all(['mountains.positions.bin','mountains.indices.bin','mountains.uv.bin'].map(load.buffer).concat([load.texture('mountains.jpg'),load.buffer('context.positions.bin'),load.buffer('context.indices.bin'),load.texture('snow-color.jpg'),load.texture('khumbu-seamless-ice.jpg')]));mt.colorSpace=T.SRGBColorSpace;color.colorSpace=iceColor.colorSpace=T.SRGBColorSpace;for(const texture of [color,iceColor])texture.wrapS=texture.wrapT=T.RepeatWrapping;
  // Context uses the original far mesh; the R7 core remains the only near
  // surface. The former 362k-triangle R4 overlap is intentionally not loaded.
  const contextGeometry=geometry(cp,ci);contextGeometry.setAttribute('cavity',new T.BufferAttribute(new Float32Array(contextGeometry.attributes.position.count).fill(1),1));const context=ownTree(new T.Mesh(contextGeometry,iceMaterial({color,iceColor})));scene.add(context);
  const mountains=ownTree(new T.Mesh(geometry(mp,mi,mu),createOriginalMountainMaterial(mt)));mountains.receiveShadow=false;scene.add(mountains);
  let HDRLoader;try{({HDRLoader}=await import('./assets/khumbu3d/vendor/loaders/HDRLoader.js'));}catch{throw Error('原昆布资源缺失：vendor/loaders/HDRLoader.js');}
  const hdrBytes=await load.buffer('alpine-light-web.hdr'),hdrData=new HDRLoader().parse(hdrBytes);if(disposed)throw new DOMException('已离开场景','AbortError');
  const hdr=new T.DataTexture(hdrData.data,hdrData.width,hdrData.height,T.RGBAFormat,hdrData.type);hdr.colorSpace=T.LinearSRGBColorSpace;hdr.needsUpdate=true;owned.textures.add(hdr);const pmrem=new T.PMREMGenerator(renderer),environment=pmrem.fromEquirectangular(hdr);owned.targets.add(environment);scene.environment=environment.texture;pmrem.dispose();hdr.dispose();owned.textures.delete(hdr);
 }
 loadTask=initialize();
 return {ready:loadTask,update(next={}){if(disposed)return;lastInput=input;input=journeyFrame(next,input);if(input.paused&&stats.frames>0&&input.progress===lastInput.progress&&input.daylight===lastInput.daylight&&input.moving===lastInput.moving){stop();return;}invalidate();},pause(){manualPaused=true;stop();pointers.clear();pointerPinch=0;},resume(){if(disposed)return;manualPaused=false;invalidate();},get stats(){return {...stats,paused:manualPaused||input.paused,scheduled:frameId!==null,resourceCounts:Object.fromEntries(Object.entries(owned).map(([key,set])=>[key,set.size]))};},destroy(){if(disposed)return;disposed=true;loaded=false;abort.abort();stop();firstPaint?.(false);firstPaint=null;resizeObserver?.disconnect();intersection?.disconnect();for(const unlisten of listeners)unlisten();pointers.clear();releaseResources();host.remove();emit('destroyed');}};
}
