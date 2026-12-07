// Historical NASA imagery in an authored orbital composition. This is neither
// live weather nor a claim about an actual spacecraft's position or altitude.
import {layoutGlobeMarkers,globeLabelClear,globeRegionsFor,isGlobePointDiscovered} from './globe-layout.mjs?build=v21.2-20261105-route-stories';
export {globeLabelClear};
const DEG=Math.PI/180,MIN_DISTANCE=1.42,MAX_DISTANCE=8;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const finite=(n,f)=>Number.isFinite(Number(n))?Number(n):f;
const wrap=n=>((n+180)%360+360)%360-180;
const asset=name=>new URL(`./assets/world/${name}`,import.meta.url).href;
export function globePointVector(lat,lon,radius=1){const a=clamp(finite(lat,0),-90,90)*DEG,b=finite(lon,0)*DEG,c=Math.cos(a)*radius;return [c*Math.cos(b),Math.sin(a)*radius,-c*Math.sin(b)];}
export function normalizeGlobeView(view={}){view=view||{};return {lat:clamp(finite(view.lat,8),-75,75),lon:wrap(finite(view.lon,87)),distance:clamp(finite(view.distance,1.68),MIN_DISTANCE,MAX_DISTANCE)};}
// Look north from the selected coordinate. The authored horizon stays fixed,
// while the location projects near 46% of screen height, above the mobile dock.
export function globeFocusView(point){return point?normalizeGlobeView({lat:point.lat-20,lon:point.lon,distance:1.68}):normalizeGlobeView();}
export function globeOverviewDistance(width,height){const half=Math.atan(Math.tan(24*DEG)*Math.min(width/height,1))*.88;return clamp(1/Math.sin(half),3.2,MAX_DISTANCE);}
export function globePointVisible(lat,lon,view){const p=globePointVector(lat,lon),c=globePointVector(view.lat,view.lon);return p[0]*c[0]+p[1]*c[1]+p[2]*c[2]>1/view.distance+.008;}
export function orbitalCameraFrame(view,aspect=1){
 const v=normalizeGlobeView(view),a=v.lat*DEG,b=v.lon*DEG,north=[-Math.sin(a)*Math.cos(b),Math.cos(a),Math.sin(a)*Math.sin(b)];
 // The near view looks above the planet's center, placing its curved limb in
 // the upper frame. This framing eases away continuously as people pull back.
 const proximity=clamp((2.65-v.distance)/(.97),0,1),lift=.72*proximity;
 return {position:globePointVector(v.lat,v.lon,v.distance),target:north.map(n=>n*lift),up:north,fov:48,aspect};
}

// Intersect the center-of-screen camera ray with the unit Earth. The authored
// orbit camera looks above Earth's center; its lat/lon is not this surface hit.
export function globeCenterSurface(view){const frame=orbitalCameraFrame(view),origin=frame.position,raw=frame.target.map((n,i)=>n-origin[i]),length=Math.hypot(...raw),direction=raw.map(n=>n/length),b=origin.reduce((n,v,i)=>n+v*direction[i],0),c=origin.reduce((n,v)=>n+v*v,0)-1,disc=b*b-c;if(disc<0)return null;const distance=-b-Math.sqrt(disc);if(distance<0)return null;const point=origin.map((n,i)=>n+direction[i]*distance);return {lat:Math.asin(clamp(point[1],-1,1))/DEG,lon:wrap(Math.atan2(-point[2],point[0])/DEG)};}
export function shouldGlobeEnterNear({distance,requested,latched=false}){return !latched&&distance<=MIN_DISTANCE+.025&&requested<MIN_DISTANCE-.005;}

export async function mountGlobe(element,options={}){
 if(!element)throw TypeError('需要地球预览容器');
 const started=performance.now(),abort=new AbortController(),events=[],pointers=new Map(),textures=new Set(),images=new Set();
 const low=(navigator.hardwareConcurrency||4)<=4||(navigator.deviceMemory||8)<=4;
 // A modest CPU core count does not imply a low texture-memory budget. Keep
 // the orbital surface sharp unless the browser explicitly reports <=2 GB.
 const textureWidth=navigator.deviceMemory>0&&navigator.deviceMemory<=2?2048:4096;
 const reduced=typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const points=(options.points||[]).filter(p=>p&&typeof p.id==='string'&&Number.isFinite(p.lat)&&Number.isFinite(p.lon));
 const initialSelected=points.find(p=>p.id===options.selectedId&&isGlobePointDiscovered(p,options.hasPassport===true));
 let view=options.initialView?normalizeGlobeView(options.initialView):globeFocusView(initialSelected),target={...view},mode=options.initialView?.mode==='overview'?'overview':options.mode==='overview'?'overview':'orbit',selectedId=initialSelected?.id||null,hasPassport=options.hasPassport===true,filter=null;
 let destroyed=false,paused=false,inView=true,frame=null,renderer=null,scene=null,camera=null,T=null,earth=null,clouds=null,atmosphere=null;
 let nearSent=false;
 let resizeObserver=null,intersectionObserver=null,pinchDistance=0,contextLost=false,failed=false,gpuReady=false,lastWidth=0,lastHeight=0,lastDpr=0,lastViewNotice='';
 const passportUniform={value:hasPassport?1:0},maskUniform={value:null},nightUniform={value:null},sunVector={value:null};
 const stats={state:'loading',mode,quality:low?'balanced':'detailed',textureWidth,frames:0,drawCalls:0,vertices:0,triangles:0,downloadBytes:0,textureBytes:0,maskBytes:0,dpr:1,running:false,firstFrameMs:0,visibleMarkers:0,regions:0,places:0,selectedVisible:false,clusters:0,textLabels:0,projected:0};
 const surface=document.createElement('div');surface.className='globe-surface';surface.style.cssText='position:absolute;inset:0;overflow:hidden;touch-action:none;';
 const poster=document.createElement('img');poster.className='globe-poster';poster.src=asset(hasPassport?'earth-blue-marble-2048.webp':'earth-home-cn-2048.webp');poster.alt='NASA Blue Marble真实全球影像平面预览';poster.style.cssText='display:none;position:absolute;left:0;width:100%;height:auto;aspect-ratio:2;object-fit:contain;pointer-events:none;';surface.append(poster);
 const labels=document.createElement('div');labels.className='globe-labels';labels.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden;';surface.append(labels);element.append(surface);
 const listen=(node,type,handler,opts)=>{node.addEventListener(type,handler,opts);events.push(()=>node.removeEventListener(type,handler,opts));};
 function createMarker(point){const region=point.type==='region',button=document.createElement('button');button.type='button';button.className=region?'globe-point globe-region':'globe-point';if(region)button.dataset.region=point.id;else{button.dataset.worldPoint=point.id;button.dataset.kind=point.kind||'challenge';button.dataset.playable=String(!!point.playable);}button.style.cssText='position:absolute;left:0;top:0;pointer-events:auto;white-space:nowrap;visibility:hidden;width:44px;height:44px;min-height:44px;padding:0;background:transparent;border:0;';const dot=document.createElement('span');dot.className=region?'globe-point-dot globe-region-dot':'globe-point-dot';dot.setAttribute('aria-hidden','true');const title=document.createElement('span');title.className=region?'globe-point-label globe-region-label':'globe-point-label';button.append(dot,title);labels.append(button);const node={point,button,dot,title,group:null};listen(button,'click',event=>{event.stopPropagation();if(!node.group)return;if(region){const current=globeRegionsFor(points,{hasPassport,ids:filter}).find(r=>r.id===point.id);if(!current)return;selectedId=null;syncSelected();mode='orbit';stats.mode=mode;target=globeFocusView(current);if(reduced)view={...target};invalidate();options.onRegion?.({region:current.id,name:current.name,ids:[...current.ids]});}else if(isGlobePointDiscovered(point,hasPassport)){controller.select(point.id);options.onSelect?.(point.id);}});return node;}
 const nodes=[],byId=new Map(),regionNodes=new Map();
 const state=(kind,message='')=>{if(destroyed)return;stats.state=kind;surface.dataset.state=kind;options.onState?.({state:kind,message,stats:{...stats}});};
 const stop=()=>{if(frame!==null)cancelAnimationFrame(frame);frame=null;stats.running=false;};
 const active=()=>!destroyed&&!paused&&inView&&!document.hidden&&!contextLost;
 const invalidate=()=>{if(active()&&frame===null){stats.running=true;frame=requestAnimationFrame(render);}};
 const rect=()=>{const r=element.getBoundingClientRect();return {width:Math.max(1,r.width),height:Math.max(1,r.height),left:r.left||0,top:r.top||0};};
 const nameFor=point=>point.shortName||point.name;
 function syncSelected(){
  if(selectedId&&!points.some(p=>p.id===selectedId&&isGlobePointDiscovered(p,hasPassport)))selectedId=null;
  for(const point of points){const discovered=isGlobePointDiscovered(point,hasPassport);let node=byId.get(point.id);if(!discovered){if(node){node.button.remove();byId.delete(point.id);nodes.splice(nodes.indexOf(node),1);}continue;}if(!node){node=createMarker(point);nodes.push(node);byId.set(point.id,node);}const {button,title}=node,selected=point.id===selectedId,name=nameFor(point);title.textContent=name;button.setAttribute('aria-label',`${name}${point.playable?'，可试玩':'，地点预览'}`);button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected));}
  const regions=globeRegionsFor(points,{hasPassport});for(const [id,node] of regionNodes)if(!regions.some(r=>r.id===id)){node.button.remove();regionNodes.delete(id);}for(const region of regions)if(!regionNodes.has(region.id)){const node=createMarker(region);node.title.textContent=region.name;node.button.setAttribute('aria-label',`${region.name}，浏览已发现地点`);regionNodes.set(region.id,node);}
  surface.dataset.passport=String(hasPassport);
 }
 function viewNotice(counts){const notice=JSON.stringify([mode,selectedId,counts.markers,counts.regions,counts.textLabels,counts.selectedVisible,Math.round(view.lat*10),Math.round(view.lon*10),Math.round(view.distance*100)]);if(notice!==lastViewNotice){lastViewNotice=notice;options.onView?.({mode,view:{...view},counts:{...counts}});}}
 function labelPositions(){
  for(const node of [...nodes,...regionNodes.values()]){node.button.style.visibility='hidden';node.button.dataset.obscured='true';node.group=null;}
  if(!failed&&!gpuReady)return;
  const r=rect(),{width,height}=r;let obstacles=[];if(typeof options.labelObstacles==='function')try{obstacles=Array.from(options.labelObstacles()||[]).filter(Boolean).map(box=>({left:(box.left||0)-r.left,top:(box.top||0)-r.top,width:box.width??((box.right||0)-(box.left||0)),height:box.height??((box.bottom||0)-(box.top||0))}));}catch{}
  const eligible=nodes.map(n=>n.point).filter(p=>!filter||filter.has(p.id)),far=mode==='overview',entities=far?globeRegionsFor(points,{hasPassport,ids:filter}):eligible,projected=[];
  if(failed){const mapHeight=width/2,mapTop=(height-mapHeight)/2;poster.style.top=`${mapTop}px`;for(const point of entities)projected.push({...point,label:nameFor(point),x:(wrap(point.lon)+180)/360*width,y:mapTop+(90-point.lat)/180*mapHeight,selected:point.type!=='region'&&point.id===selectedId,visible:true});}
  else{const p=new T.Vector3();for(const point of entities){p.set(...globePointVector(point.lat,point.lon,1.005)).project(camera);projected.push({...point,label:nameFor(point),x:(p.x*.5+.5)*width,y:(-p.y*.5+.5)*height,selected:point.type!=='region'&&point.id===selectedId,visible:globePointVisible(point.lat,point.lon,view)&&p.z<1&&Math.abs(p.x)<1.05&&Math.abs(p.y)<1.05});}}
  const layout=layoutGlobeMarkers(projected,{width,height,obstacles,maxMarkers:far?0:width<=420?6:7,maxRegions:4,labelBudget:far?4:3});
  for(const marker of layout.markers){const node=marker.type==='region'?regionNodes.get(marker.id):byId.get(marker.id);if(!node)continue;node.group=marker;node.button.style.visibility='visible';node.button.dataset.obscured='false';node.button.style.transform=`translate(${marker.x}px,${marker.y}px) translate(-50%,-50%)`;node.button.dataset.pointIds=marker.ids.join(',');node.button.dataset.labelSide=marker.labelSide;node.title.style.display=marker.showLabel?'block':'none';node.button.classList.toggle('has-label',marker.showLabel);node.dot.textContent='';node.button.classList.toggle('selected',!!marker.selected);}
  Object.assign(stats,{visibleMarkers:layout.counts.markers,regions:layout.counts.regions,places:layout.counts.places,selectedVisible:layout.counts.selectedVisible,clusters:0,textLabels:layout.counts.textLabels,projected:layout.counts.projected,suppressed:layout.counts.suppressed});surface.dataset.markerCount=String(stats.visibleMarkers);surface.dataset.regionCount=String(stats.regions);surface.dataset.selectedVisible=String(stats.selectedVisible);surface.dataset.clusterCount='0';surface.dataset.textLabelCount=String(stats.textLabels);viewNotice(layout.counts);
 }
 function overviewDistance(){const r=rect();return globeOverviewDistance(r.width,r.height);}
 function resize(){if(!renderer)return;const {width,height}=rect(),dpr=Math.min(window.devicePixelRatio||1,low?1.25:1.5);stats.dpr=dpr;if(width!==lastWidth||height!==lastHeight||dpr!==lastDpr){renderer.setPixelRatio(dpr);renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();lastWidth=width;lastHeight=height;lastDpr=dpr;}}
 let resolveReady;const ready=new Promise(resolve=>{resolveReady=resolve;});
 function draw(){
  if(!active()||(!failed&&!gpuReady))return;resize();
  if(renderer&&!failed){const c=orbitalCameraFrame(view,camera.aspect);camera.position.set(...c.position);camera.up.set(...c.up);camera.lookAt(...c.target);camera.updateMatrixWorld();renderer.render(scene,camera);stats.drawCalls=renderer.info.render.calls;stats.triangles=renderer.info.render.triangles;}
  labelPositions();stats.frames++;surface.dataset.renderCount=String(stats.frames);surface.dataset.running=String(stats.running);surface.dataset.selectedId=selectedId||'';surface.dataset.distance=view.distance.toFixed(3);surface.dataset.mode=mode;
  if(!stats.firstFrameMs){stats.firstFrameMs=+(performance.now()-started).toFixed(1);if(!failed){state('ready');resolveReady(true);}}
 }
 function render(){frame=null;if(!active()){stats.running=false;return;}const deltaLon=wrap(target.lon-view.lon),moving=Math.abs(target.lat-view.lat)>.001||Math.abs(deltaLon)>.001||Math.abs(target.distance-view.distance)>.0001,factor=reduced?1:.16;view.lat+=(target.lat-view.lat)*factor;view.lon=wrap(view.lon+deltaLon*factor);view.distance+=(target.distance-view.distance)*factor;if(!moving)view={...target};draw();if(moving)invalidate();else{stats.running=false;surface.dataset.running='false';}}
 function releaseGpu(){gpuReady=false;const geometries=new Set(),materials=new Set();scene?.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[])materials.add(m);});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());textures.clear();images.forEach(i=>i.close?.());images.clear();earth=clouds=atmosphere=null;scene=null;maskUniform.value=nightUniform.value=null;renderer?.renderLists.dispose();renderer?.dispose();renderer=null;stats.textureBytes=0;stats.maskBytes=0;}
 function fallback(message){if(destroyed)return;failed=true;stop();releaseGpu();poster.style.display='block';surface.classList.add('is-fallback');surface.querySelector('canvas')?.remove();state('fallback',message);labelPositions();resolveReady(false);}
 async function loadImageTexture(name,{mask=false,optional=false}={}){
  try{const response=await fetch(asset(name),{signal:abort.signal,cache:'force-cache'});if(!response.ok)throw Error(`影像加载失败：${name}`);const blob=await response.blob();stats.downloadBytes+=blob.size;let image;
   if(typeof createImageBitmap==='function')image=await createImageBitmap(blob,{imageOrientation:'flipY',premultiplyAlpha:'none'});else{const url=URL.createObjectURL(blob);try{image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('地球影像无法解码'));img.src=url;});}finally{URL.revokeObjectURL(url);}}
   if(destroyed||failed){image.close?.();return null;}images.add(image);const texture=new T.Texture(image);texture.flipY=typeof ImageBitmap==='function'&&image instanceof ImageBitmap?false:true;texture.colorSpace=mask?T.NoColorSpace:T.SRGBColorSpace;texture.anisotropy=Math.min(mask?1:4,renderer.capabilities.getMaxAnisotropy());if(mask){texture.minFilter=T.LinearFilter;texture.magFilter=T.LinearFilter;texture.generateMipmaps=false;}texture.needsUpdate=true;textures.add(texture);const bytes=Math.round(image.width*image.height*4*(mask?1:4/3));if(mask)stats.maskBytes+=bytes;else stats.textureBytes+=bytes;return texture;
  }catch(error){if(optional&&!destroyed&&error.name!=='AbortError'){stats.optionalImageUnavailable=true;return null;}throw error;}
 }
 async function initialize(){try{
  if(typeof window.WebGL2RenderingContext!=='function')throw Error('当前设备使用平面地球预览');T=await import('./assets/map3d/vendor/three.module.js');if(destroyed)return;
  renderer=new T.WebGLRenderer({alpha:true,antialias:!low,powerPreference:'low-power',preserveDrawingBuffer:false});renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0x02080e,0);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  const canvas=renderer.domElement;canvas.className='globe-canvas';canvas.setAttribute('aria-label','可拖动旋转和缩放的轨道地球');canvas.style.cssText='position:absolute;inset:0;display:block;width:100%;height:100%;';surface.insertBefore(canvas,labels);
  scene=new T.Scene();camera=new T.PerspectiveCamera(48,1,.015,40);sunVector.value=new T.Vector3(...globePointVector(25,35)).normalize();scene.add(new T.AmbientLight(0x96b7d4,.28));const sun=new T.DirectionalLight(0xfff4e0,3.3);sun.position.copy(sunVector.value).multiplyScalar(6);scene.add(sun);
  const base=await loadImageTexture(`earth-blue-marble-${textureWidth}.webp`);if(destroyed||!base)return;maskUniform.value=await loadImageTexture('home-cn-mask.webp',{mask:true});if(destroyed||!maskUniform.value)return;
  const black=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1);black.needsUpdate=true;textures.add(black);nightUniform.value=black;
  const material=new T.MeshPhongMaterial({map:base,color:0xffffff,shininess:8,specular:0x172c3c});
  material.onBeforeCompile=shader=>{shader.uniforms.explorationMask=maskUniform;shader.uniforms.hasPassport=passportUniform;shader.uniforms.nightMap=nightUniform;shader.uniforms.sunDirection=sunVector;shader.vertexShader='varying vec3 orbitalNormal;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\norbitalNormal=normalize(mat3(modelMatrix)*normal);');shader.fragmentShader='uniform sampler2D explorationMask;uniform sampler2D nightMap;uniform float hasPassport;uniform vec3 sunDirection;varying vec3 orbitalNormal;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nfloat unlocked=max(hasPassport,texture2D(explorationMask,vMapUv).r);float gray=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));vec3 fogged=mix(diffuseColor.rgb,vec3(gray)*vec3(.75,.85,.92),.68)*.64;diffuseColor.rgb=mix(fogged,diffuseColor.rgb,unlocked);');shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nfloat nightSide=1.0-smoothstep(-.12,.18,dot(normalize(orbitalNormal),sunDirection));totalEmissiveRadiance+=texture2D(nightMap,vMapUv).rgb*nightSide*1.7;');};material.customProgramCacheKey=()=> 'mocklife-orbit-earth-v6';
  earth=new T.Mesh(new T.SphereGeometry(1,low?96:128,low?64:80),material);scene.add(earth);stats.vertices=earth.geometry.attributes.position.count;
  const atmosphereMaterial=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.BackSide,blending:T.AdditiveBlending,uniforms:{sunDirection:sunVector},vertexShader:'varying vec3 n;varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.0);p=w.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}',fragmentShader:'varying vec3 n;varying vec3 p;uniform vec3 sunDirection;void main(){vec3 eye=normalize(cameraPosition-p);float rim=pow(1.0-abs(dot(normalize(n),eye)),4.0);float day=smoothstep(-.35,.45,dot(normalize(n),sunDirection));vec3 color=mix(vec3(.035,.12,.28),vec3(.19,.49,.83),day);gl_FragColor=vec4(color,rim*.46);}'});
  atmosphere=new T.Mesh(new T.SphereGeometry(1.014,96,64),atmosphereMaterial);scene.add(atmosphere);
  listen(canvas,'webglcontextlost',event=>{event.preventDefault();contextLost=true;fallback('3D已暂停，仍可从地图与列表选择地点');});
  const [cloudMap,night]=await Promise.all([loadImageTexture('earth-clouds-2048.webp',{mask:true,optional:true}),loadImageTexture('earth-night-2048.webp',{optional:true})]);if(destroyed||failed)return;
  if(night)nightUniform.value=night;
  if(cloudMap){const cm=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{cloudMap:{value:cloudMap},sunDirection:sunVector},vertexShader:'varying vec2 cloudUv;varying vec3 cloudNormal;void main(){cloudUv=uv;cloudNormal=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'uniform sampler2D cloudMap;uniform vec3 sunDirection;varying vec2 cloudUv;varying vec3 cloudNormal;void main(){float coverage=texture2D(cloudMap,cloudUv).r;float day=smoothstep(-.1,.8,dot(normalize(cloudNormal),sunDirection));vec3 color=mix(vec3(.18,.25,.35),vec3(1.0,.99,.96),day);gl_FragColor=vec4(color,pow(coverage,1.2)*.72);}'});clouds=new T.Mesh(new T.SphereGeometry(1.004,low?72:96,48),cm);scene.add(clouds);}
  gpuReady=true;surface.dataset.textureWidth=String(textureWidth);surface.dataset.textureBytes=String(stats.textureBytes+stats.maskBytes);if(mode==='overview'&&!options.initialView){target.distance=overviewDistance();view={...target};}if(active())draw();invalidate();
 }catch(error){if(!destroyed)fallback(error.name==='AbortError'?'地球加载已取消':error.message||'当前设备使用平面地图预览');}}
 function gestureDistance(requested){if(requested>MIN_DISTANCE+.12)nearSent=false;if(typeof options.onNear==='function'&&shouldGlobeEnterNear({distance:target.distance,requested,latched:nearSent})){const center=globeCenterSurface(view);if(center){nearSent=true;options.onNear(center);}}target.distance=clamp(requested,MIN_DISTANCE,MAX_DISTANCE);}
 const getGap=()=>{const a=[...pointers.values()];return a.length<2?0:Math.hypot(a[1].x-a[0].x,a[1].y-a[0].y);};
 listen(surface,'pointerdown',event=>{if(event.target.closest?.('.globe-point')||event.button>0||failed)return;pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});surface.setPointerCapture?.(event.pointerId);pinchDistance=getGap();surface.classList.add('is-dragging');});
 listen(surface,'pointermove',event=>{const old=pointers.get(event.pointerId);if(!old||failed)return;event.preventDefault();pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});if(pointers.size>1){const gap=getGap();if(pinchDistance>0&&gap>0)gestureDistance(target.distance*pinchDistance/gap);pinchDistance=gap;}else{const sensitivity=target.distance<2.2?.16:.28;target.lon=wrap(target.lon-(event.clientX-old.x)*sensitivity);target.lat=clamp(target.lat+(event.clientY-old.y)*sensitivity*.82,-75,75);}if(target.distance>2.85){mode='overview';stats.mode=mode;}else{mode='orbit';stats.mode=mode;}invalidate();},{passive:false});
 const up=event=>{pointers.delete(event.pointerId);pinchDistance=getGap();if(!pointers.size)surface.classList.remove('is-dragging');};['pointerup','pointercancel','lostpointercapture'].forEach(type=>listen(surface,type,up));
 listen(surface,'wheel',event=>{if(failed)return;event.preventDefault();gestureDistance(target.distance*Math.exp(clamp(event.deltaY,-160,160)*.0015));mode=target.distance>2.85?'overview':'orbit';stats.mode=mode;invalidate();},{passive:false});listen(document,'visibilitychange',()=>{if(document.hidden)stop();else invalidate();});listen(window,'resize',invalidate);
 if(typeof ResizeObserver==='function'){resizeObserver=new ResizeObserver(invalidate);resizeObserver.observe(element);}if(typeof IntersectionObserver==='function'){intersectionObserver=new IntersectionObserver(entries=>{inView=entries.some(x=>x.isIntersecting);if(inView)invalidate();else stop();});intersectionObserver.observe(element);}
 const controller={ready,stats,
  select(id,{animate=true}={}){if(destroyed)return;const point=points.find(p=>p.id===id&&isGlobePointDiscovered(p,hasPassport));if(!point)return;selectedId=id;if(filter&&!filter.has(id))filter=null;syncSelected();if(!failed){mode='orbit';stats.mode=mode;target=globeFocusView(point);if(!animate||reduced)view={...target};}if(failed)labelPositions();invalidate();},
  setMode(next){if(destroyed)return;mode=next==='overview'?'overview':'orbit';stats.mode=mode;if(mode==='overview')target={lat:view.lat,lon:view.lon,distance:overviewDistance()};else target=globeFocusView(points.find(p=>p.id===selectedId));if(reduced)view={...target};invalidate();},
  setFilter(ids){filter=Array.isArray(ids)?new Set(ids):null;invalidate();},
  zoomIn(){if(destroyed||failed)return;target.distance=clamp(target.distance*.86,MIN_DISTANCE,MAX_DISTANCE);mode=target.distance>2.85?'overview':'orbit';stats.mode=mode;invalidate();},
  zoomOut(){if(destroyed||failed)return;target.distance=clamp(target.distance/.86,MIN_DISTANCE,MAX_DISTANCE);mode=target.distance>2.85?'overview':'orbit';stats.mode=mode;invalidate();},
  reset(){if(destroyed)return;mode='orbit';stats.mode=mode;target=globeFocusView(points.find(p=>p.id===selectedId));if(reduced)view={...target};invalidate();},
  setPassport(value){if(destroyed)return;hasPassport=value===true;passportUniform.value=hasPassport?1:0;poster.src=asset(hasPassport?'earth-blue-marble-2048.webp':'earth-home-cn-2048.webp');syncSelected();invalidate();},
  pause(){paused=true;pointers.clear();surface.classList.remove('is-dragging');stop();},resume(){if(destroyed)return;paused=false;nearSent=false;invalidate();},getView(){return {...view,mode};},getSurfaceCenter(){return destroyed||failed?null:globeCenterSurface(view);},
  destroy(){if(destroyed)return;destroyed=true;abort.abort();stop();events.splice(0).forEach(off=>off());resizeObserver?.disconnect();intersectionObserver?.disconnect();pointers.clear();releaseGpu();surface.remove();stats.state='destroyed';resolveReady(false);},
 };
 syncSelected();state('loading','正在载入NASA历史地球影像');initialize();return controller;
}
