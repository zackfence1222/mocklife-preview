// A bounded, photo-derived Khumbu scene. Gameplay state belongs to the caller.
// The original repository ladder, character contact IK and soft ropes are reused.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const finite=(v,fallback=0)=>Number.isFinite(Number(v))?Number(v):fallback;
const asset=path=>new URL(`./assets/map3d/${path}`,import.meta.url).href;
const BASE_GAIT=Object.freeze({endTime:20,stepSeconds:1,startRungZ:1.4,bodyStartZ:1.375,stepLength:.28,bodyAdvance:.14,footLift:.065,bodyShift:.035,bodyDrop:.012,balanceTravel:.015});

// Presentation consumes the rule's gait and active clock; it never starts a step.
export function photoBridgeInput(next={},previous={}){
 const value=(key,fallback=0)=>finite(next[key],finite(previous[key],fallback));
 const state=next.stepState??previous.stepState;
 return {progress:clamp(value('progress'),0,1),balance:clamp(value('balance'),-1,1),held:!!(next.held??previous.held),wind:value('wind'),daylight:clamp(value('daylight',1),0,1),activeSeconds:Math.max(0,value('activeSeconds')),paused:!!(next.paused??previous.paused),footsteps:!!(next.footsteps??previous.footsteps),loadRatio:clamp(value('loadRatio'),0,1.5),landingId:Math.max(0,Math.floor(value('landingId'))),landingAt:Math.max(0,value('landingAt')),stepState:['idle','stepping','settling'].includes(state)?state:'idle'};
}
export function bridgePosePresentation(next={}, {reducedMotion=false}={}){
 const input=photoBridgeInput(next),poseTime=input.progress*BASE_GAIT.endTime,step=Math.min(19,Math.floor(poseTime+1e-9)),phase=poseTime-step,side=step%2?-1:1;
 const swing=phase>.16&&phase<.85,burden=input.footsteps?input.loadRatio/1.5:0,windStrength=clamp(Math.abs(input.wind)/40,0,1),age=input.activeSeconds-input.landingAt;
 const landingPulse=input.footsteps&&!reducedMotion&&input.landingId>0&&age>=0&&age<.45?Math.sin(Math.PI*age/.45)**2:0;
 // Mutable gait parameters are applied before the approved rig solves its feet
 // and palms. The real rungs, banks and rope contact targets stay authored.
 const windShift=input.footsteps?Math.sign(input.wind)*windStrength*.018:0;
 // This is game visual amplification of the rule's balance offset, not a
 // measured biomechanical response. Original foot and palm IK targets stay fixed.
 const gait={bodyShift:BASE_GAIT.bodyShift+burden*.006+side*windShift,bodyDrop:BASE_GAIT.bodyDrop+burden*.010+landingPulse*.010,footLift:BASE_GAIT.footLift-burden*.008,balanceTravel:input.footsteps?.06:BASE_GAIT.balanceTravel};
 return {poseTime,step,phase,footSide:step%2?'Right':'Left',swing,landingPulse,gait,balance:input.balance,stepState:input.stepState,wind:input.wind,loadRatio:input.loadRatio};
}
export function bridgeDiagnosticsDataset(contact={},rope={}){
 const number=value=>Number.isFinite(value)?String(value):'';
 const maximum=key=>{const values=['Left','Right'].map(side=>rope[side]?.[key]).filter(Number.isFinite);return values.length?String(Math.max(...values)):'';};
 return {maxStanceSoleGap:number(contact.maxStanceSoleGap),maxFootError:number(contact.maxFootError),maxPalmError:number(contact.maxPalmError),ropeMaxHandPinError:maximum('handPinError'),ropeMaxEndpointError:maximum('endpointError'),ropeMaxSegmentStrain:maximum('maxSegmentStrain')};
}

// A small X/Z triangle index replaces an expensive whole-photo raycast per rope node.
// It only serves the two inferred banks around this authored ladder.
function groundSampler(geometry,center){
 const p=geometry.attributes.position.array,ids=geometry.index.array,bins=new Map(),cell=.3,radius=5;
 const left=center[0]-radius,right=center[0]+radius,near=center[2]-radius,far=center[2]+radius;
 const key=(x,z)=>`${x},${z}`;
 for(let n=0;n<ids.length;n+=3){
  const a=ids[n]*3,b=ids[n+1]*3,c=ids[n+2]*3;
  const ax=p[a],ay=p[a+1],az=p[a+2],bx=p[b],by=p[b+1],bz=p[b+2],cx=p[c],cy=p[c+1],cz=p[c+2];
  const minX=Math.max(left,Math.min(ax,bx,cx)),maxX=Math.min(right,Math.max(ax,bx,cx)),minZ=Math.max(near,Math.min(az,bz,cz)),maxZ=Math.min(far,Math.max(az,bz,cz));
  if(minX>maxX||minZ>maxZ)continue;
  const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az,ny=uz*vx-ux*vz,nx=uy*vz-uz*vy,nz=ux*vy-uy*vx;
  if(ny/Math.hypot(nx,ny,nz)<=.55||Math.abs(ny)<1e-10)continue;
  const triangle={ax,ay,az,ux,uy,uz,vx,vy,vz,den:-ny};
  for(let x=Math.floor(minX/cell);x<=Math.floor(maxX/cell);x++)for(let z=Math.floor(minZ/cell);z<=Math.floor(maxZ/cell);z++){const k=key(x,z);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(triangle);}
 }
 return (x,z)=>{let highest=-Infinity;for(const t of bins.get(key(Math.floor(x/cell),Math.floor(z/cell)))||[]){const px=x-t.ax,pz=z-t.az,u=(px*t.vz-pz*t.vx)/t.den,v=(t.ux*pz-t.uz*px)/t.den;if(u>=-1e-5&&v>=-1e-5&&u+v<=1.00001){const y=t.ay+t.uy*u+t.vy*v;if(y<=40)highest=Math.max(highest,y);}}return Number.isFinite(highest)?highest:null;};
}

function photoGeometry(T,raw,grid,meta){
 const w=grid.width,h=grid.height,count=w*h;
 if(raw.length!==count*3)throw Error('照片深度网格长度不匹配');
 const positions=new Float32Array(raw.length),uv=new Float32Array(count*2),valid=new Uint8Array(count),indices=[];
 const rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(...meta.groundNormal),new T.Vector3(0,1,0));
 const origin=new T.Vector3(...meta.origin),point=new T.Vector3();
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=y*w+x,s=k*3;valid[k]=raw[s+2]>0&&Number.isFinite(raw[s])&&Number.isFinite(raw[s+1])&&Number.isFinite(raw[s+2])?1:0;if(valid[k])point.set(raw[s],-raw[s+1],-raw[s+2]).sub(origin).applyQuaternion(rotation).toArray(positions,s);uv[k*2]=((grid.sourceColumns?.[x]??x)+.5)/(grid.sourceWidth||w);uv[k*2+1]=1-((grid.sourceRows?.[y]??y)+.5)/(grid.sourceHeight||h);}
 const triangle=(a,b,c)=>{if(!valid[a]||!valid[b]||!valid[c])return;const da=raw[a*3+2],db=raw[b*3+2],dc=raw[c*3+2];if(Math.max(da,db,dc)>Math.min(da,db,dc)*1.7)return;indices.push(a,c,b);};
 for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){const a=y*w+x,b=a+1,c=a+w;triangle(a,b,c);triangle(b,c+1,c);}
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(positions,3));geometry.setAttribute('uv',new T.BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
 return {geometry,rotation,origin,vertices:count,triangles:indices.length/3};
}

export async function mountPhotoBridge(container,options={}){
 if(!container)throw new TypeError('需要照片梯桥容器');
 const low=options.lowPower??((navigator.hardwareConcurrency||4)<=4||(navigator.deviceMemory||8)<=4);
 const reducedMotion=typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const start=performance.now(),abort=new AbortController();
 let destroyed=false,manualPaused=false,inView=true,frame=null,lastFrame=-Infinity,pending=true,readyState=false;
 let renderer=null,scene=null,camera=null,mesh=null,bridge=null,character=null,rope=null,ladder=null,lighting=null,meta=null,T=null;
 let floor=null,clearContext=null,texture=null,lastPoseTime=NaN,lastBalance=NaN,lastActiveSeconds=NaN,lastGait=null,ropeReset=true,firstFrameResolve=null;
 const gait={...BASE_GAIT};
 const groundCache=new Map(),ownedTextures=new Set();
 let input=photoBridgeInput();
 const stats={state:'loading',quality:low?'balanced':'detailed',frames:0,drawCalls:0,meshVertices:0,meshTriangles:0,triangles:0,grid:[],dpr:1,bufferBytes:0,downloadBytes:0,loadMs:0,cpuFrameMs:0,maxCpuFrameMs:0,lastProgress:0,lastPoseTime:0,ready:false};
 const host=document.createElement('div');host.className='photo-bridge-surface';host.style.cssText='position:absolute;inset:0;overflow:hidden;background:#143746;pointer-events:none';host.dataset.state='loading';
 const night=document.createElement('div');night.className='photo-bridge-night';night.style.cssText='position:absolute;inset:0;background:#06192e;opacity:0;pointer-events:none';
 container.append(host);let canvas=null;
 const emit=(state,message='')=>{if(destroyed)return;stats.state=state;stats.ready=readyState;host.dataset.state=state;if(canvas)canvas.dataset.state=state;try{options.onState?.({state,message,stats:{...stats}});}catch{}};
 const allowed=()=>!destroyed&&readyState&&(stats.frames===0||(!manualPaused&&!input.paused))&&inView&&!document.hidden;
 const stop=()=>{if(frame!==null)cancelAnimationFrame(frame);frame=null;};
 const invalidate=()=>{pending=true;if(allowed()&&frame===null)frame=requestAnimationFrame(render);};
 function resize(){if(!renderer||!camera)return;const rect=container.getBoundingClientRect(),w=Math.max(1,rect.width),h=Math.max(1,rect.height),dpr=Math.min(window.devicePixelRatio||1,low?1.25:1.5);stats.dpr=dpr;if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);}camera.aspect=w/h;camera.updateProjectionMatrix();}
 function cameraUpdate(){
  const origin=new T.Vector3(...meta.origin),rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(...meta.groundNormal),new T.Vector3(0,1,0)),inverse=rotation.clone().invert();
  const eye=origin.clone().negate().applyQuaternion(rotation),look=new T.Vector3(...meta.bridge.center).add(new T.Vector3(0,.85,0));
  // The camera stays inside the original photograph's supported frustum.
  camera.position.copy(eye);camera.lookAt(look);
  const wide=Math.min(meta.fovY*.86,T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(meta.fovY/2))*meta.photoAspect/camera.aspect))*.86);
  camera.fov=Math.max(16,Math.min(wide,camera.aspect<.8?40:24));camera.updateProjectionMatrix();camera.updateMatrixWorld();
  const fits=()=>{for(const x of [-1,1])for(const y of [-1,1]){const dir=new T.Vector3(x,y,.5).unproject(camera).sub(camera.position).normalize().applyQuaternion(inverse),pos=camera.position.clone().applyQuaternion(inverse).add(origin),t=(-1000-pos.z)/dir.z;if(t<=0)return false;const q=pos.addScaledVector(dir,t),u=q.x/1000*meta.intrinsics[0][0]+.5,v=-q.y/1000*meta.intrinsics[1][1]+.5;if(u<.015||u>.985||v<.015||v>.985)return false;}return true;};
  for(let i=0;i<24&&!fits();i++){camera.fov*=.94;camera.updateProjectionMatrix();}
 }
 function ropeGround(x,z){const step=low?.05:.025,ix=Math.round(x/step),iz=Math.round(z/step),key=`${ix},${iz}`;if(groundCache.has(key))return groundCache.get(key);const p=bridge.localToWorld(new T.Vector3(ix*step,0,iz*step)),h=floor(p.x,p.z),y=h===null?null:h-bridge.position.y;groundCache.set(key,y);return y;}
 function updatePose(){
  const presentation=bridgePosePresentation(input,{reducedMotion}),time=presentation.poseTime,changed=Math.abs(time-lastPoseTime)>.0002||Math.abs(input.balance-lastBalance)>.0002||!lastGait||Object.keys(presentation.gait).some(key=>Math.abs(presentation.gait[key]-lastGait[key])>.000001);
  if(changed){if(!Number.isFinite(lastPoseTime)||time<lastPoseTime||Math.abs(time-lastPoseTime)>.5||input.activeSeconds===lastActiveSeconds&&time!==lastPoseTime)ropeReset=true;Object.assign(gait,presentation.gait);bridge.position.set(0,0,0);bridge.rotation.set(0,0,0);bridge.updateMatrixWorld(true);try{character.pose(time,input.balance);}finally{bridge.position.fromArray(meta.bridge.center);bridge.rotation.y=meta.bridge.yaw;bridge.updateMatrixWorld(true);}lastPoseTime=time;lastBalance=input.balance;lastGait={...presentation.gait};}
  const d=character.diagnostics(),hands={Left:d.hands.Left.palmCenter,Right:d.hands.Right.palmCenter};
  if(ropeReset){rope.reset(hands,ropeGround);ropeReset=false;}
  const dt=Number.isFinite(lastActiveSeconds)?clamp(input.activeSeconds-lastActiveSeconds,0,.04):0;lastActiveSeconds=input.activeSeconds;
  // No local clock or autonomous crossing: the caller supplies elapsed active time.
  rope.update(dt,hands,ropeGround);
  stats.lastProgress=input.progress;stats.lastPoseTime=time;stats.held=input.held;
  stats.footsteps=input.footsteps;stats.step=presentation.step;stats.phase=presentation.phase;stats.footSide=presentation.footSide;stats.stepState=input.stepState;stats.landingId=input.landingId;stats.landingPulse=presentation.landingPulse;stats.wind=input.wind;stats.loadRatio=input.loadRatio;stats.gait={...presentation.gait};stats.cameraMotion=false;
  stats.contact={maxStanceSoleGap:Math.max(0,...Object.values(d.feet).filter(foot=>foot.phase==='stance').map(foot=>Math.abs(foot.soleGap))),maxFootError:Math.max(...Object.values(d.feet).map(foot=>foot.anchorHorizontalError)),maxPalmError:Math.max(...Object.values(d.hands).map(hand=>hand.palmTargetError))};
  stats.rope=rope.diagnostics();Object.assign(canvas.dataset,bridgeDiagnosticsDataset(stats.contact,stats.rope));canvas.dataset.stepState=input.stepState;canvas.dataset.footSide=presentation.footSide;canvas.dataset.phase=String(presentation.phase);canvas.dataset.landingId=String(input.landingId);canvas.dataset.balanceTravel=String(presentation.gait.balanceTravel);canvas.dataset.bodyX=String(d.bodyPosition[0]);canvas.dataset.visualAmplification=input.footsteps?'game-balance-response':'';
  night.style.opacity=String((1-input.daylight)*.48);lighting.sun.intensity=lighting.profile.keyIntensity*(.32+input.daylight*.68);
 }
 function render(now){frame=null;if(!allowed())return;if(now-lastFrame<1000/(low?24:30)){frame=requestAnimationFrame(render);return;}lastFrame=now;if(!pending)return;pending=false;
  try{const begin=performance.now();resize();cameraUpdate();updatePose();renderer.render(scene,camera);stats.frames++;stats.drawCalls=renderer.info.render.calls;stats.triangles=renderer.info.render.triangles;stats.cpuFrameMs=+(performance.now()-begin).toFixed(2);stats.maxCpuFrameMs=Math.max(stats.maxCpuFrameMs,stats.cpuFrameMs);host.dataset.renderCount=String(stats.frames);canvas.dataset.renderCount=String(stats.frames);canvas.dataset.dpr=String(stats.dpr);canvas.dataset.progress=String(input.progress);canvas.dataset.poseTime=String(input.progress*20);canvas.dataset.drawCalls=String(stats.drawCalls);if(stats.frames===1){stats.loadMs=+(performance.now()-start).toFixed(1);emit('ready','');firstFrameResolve?.(true);firstFrameResolve=null;}}catch(e){readyState=false;stop();emit('error',e.message||'照片梯桥暂时不可用');firstFrameResolve?.(false);firstFrameResolve=null;}
 }
 function releaseScene(){
  const geometries=new Set(),materials=new Set(),textures=new Set(ownedTextures);
  for(const root of new Set([scene,character?.root?.parent].filter(Boolean)))root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material]){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}o.shadow?.dispose?.();});
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());lighting?.environmentTarget?.dispose();clearContext?.();ownedTextures.clear();groundCache.clear();
  renderer?.renderLists.dispose();renderer?.dispose();renderer?.forceContextLoss();renderer=null;scene=null;mesh=null;bridge=null;character=null;rope=null;ladder=null;lighting=null;floor=null;texture=null;camera=null;meta=null;
 }
 const resizeObserver=typeof ResizeObserver!=='undefined'?new ResizeObserver(invalidate):null;resizeObserver?.observe(container);
 const intersection=typeof IntersectionObserver!=='undefined'?new IntersectionObserver(entries=>{inView=entries.some(e=>e.isIntersecting);if(inView)invalidate();else stop();},{threshold:.01}):null;intersection?.observe(container);
 const visibility=()=>{if(document.hidden)stop();else invalidate();};document.addEventListener('visibilitychange',visibility);
 let contextLostHandler=null;
 async function initialize(){
  emit('loading','正在放入实拍冰缝与登山者');
  try{
   const [three,config,helpers]=await Promise.all([import('./assets/map3d/vendor/three.module.js'),fetch(asset('photo-patch/scene-mobile.json'),{signal:abort.signal}).then(r=>{if(!r.ok)throw Error('照片场景资料加载失败');return r.json();}),Promise.all([import('./assets/map3d/photo-patch/challenge-character.js'),import('./assets/map3d/photo-patch/ladder-hardware.js'),import('./assets/map3d/photo-patch/photo-lighting.js'),import('./assets/map3d/photo-patch/bank-contact.js')])]);
   if(destroyed)return false;T=three;meta=config;const [characterModule,hardwareApi,lightApi,contactApi]=helpers,characterApi=characterModule.createBridgeApi();clearContext=characterApi.clearBridgeContext;
   canvas=document.createElement('canvas');canvas.className='photo-bridge-canvas';canvas.setAttribute('role','img');canvas.setAttribute('aria-label','昆布冰瀑实拍局部。登山者沿三维梯桥前进，使用页面下方控件调整重心。');canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none';host.append(canvas,night);
   renderer=new T.WebGLRenderer({canvas,antialias:!low,preserveDrawingBuffer:false,alpha:false,powerPreference:'low-power'});renderer.outputColorSpace=T.SRGBColorSpace;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
   contextLostHandler=e=>{e.preventDefault();readyState=false;stop();emit('error','图形资源已暂停，请重新进入挑战。');firstFrameResolve?.(false);firstFrameResolve=null;};canvas.addEventListener('webglcontextlost',contextLostHandler);
   scene=new T.Scene();scene.background=new T.Color('#143746');camera=new T.PerspectiveCamera(40,1,.04,3000);
   let managerLoading=false,managerWait=[];const assetErrors=[];const manager=new T.LoadingManager();manager.onStart=()=>{managerLoading=true;};manager.onLoad=()=>{managerLoading=false;for(const done of managerWait.splice(0))done();};manager.onError=url=>assetErrors.push(url);
   const grid=low?meta.mobileGrids.balanced:meta.mobileGrids.detailed;
   const [buffer,photo]=await Promise.all([fetch(new URL(grid.url,asset('photo-patch/scene-mobile.json')),{signal:abort.signal,cache:'force-cache'}).then(r=>{if(!r.ok)throw Error('照片深度网格加载失败');return r.arrayBuffer();}),new T.TextureLoader(manager).loadAsync(asset('photo-patch/texture-clean.webp'))]);
   ownedTextures.add(photo);texture=photo;if(destroyed){releaseScene();return false;}stats.downloadBytes=buffer.byteLength;photo.colorSpace=T.SRGBColorSpace;photo.anisotropy=Math.min(low?2:4,renderer.capabilities.getMaxAnisotropy());
   const built=photoGeometry(T,new Float32Array(buffer),grid,meta);stats.grid=[grid.width,grid.height];stats.meshVertices=built.vertices;stats.meshTriangles=built.triangles;stats.meshBufferBytes=Object.values(built.geometry.attributes).reduce((n,a)=>n+a.array.byteLength,0)+built.geometry.index.array.byteLength;
   mesh=new T.Mesh(built.geometry,new T.MeshBasicMaterial({map:photo,side:T.DoubleSide,toneMapped:false}));scene.add(mesh);floor=groundSampler(built.geometry,meta.bridge.center);
   lighting=lightApi.configurePhotoLighting(renderer,scene,photo,meta,{lowPower:low});
   const receiver=new T.Mesh(built.geometry,lighting.shadowMaterial());receiver.receiveShadow=true;receiver.renderOrder=2;scene.add(receiver);
   const backgroundGeometry=new T.PlaneGeometry(1000/meta.intrinsics[0][0],1000/meta.intrinsics[1][1]);backgroundGeometry.translate(0,0,-1000);backgroundGeometry.translate(-built.origin.x,-built.origin.y,-built.origin.z);backgroundGeometry.applyQuaternion(built.rotation);scene.add(new T.Mesh(backgroundGeometry,new T.MeshBasicMaterial({map:photo,side:T.DoubleSide,toneMapped:false})));
   bridge=new T.Group();bridge.name='GameplayPhotoBridge';scene.add(bridge);characterApi.setBridgeSlope(meta.bridge.slope,meta.bridge.crossSlope||0);ladder=hardwareApi.createLadder(bridge,meta.bridge.slope,meta.bridge.crossSlope||0,{manager,lowPower:low});
   const anchorHeights={},q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),meta.bridge.yaw);for(const side of ['Left','Right'])for(const bank of ['near','far']){const x=side==='Left'?-.62:.62,z=bank==='near'?2.5:-2.5,p=new T.Vector3(x,0,z).applyQuaternion(q).add(new T.Vector3(...meta.bridge.center)),y=floor(p.x,p.z);anchorHeights[`${side}-${bank}`]=(y??(meta.bridge.center[1]+.05+meta.bridge.slope*z+(meta.bridge.crossSlope||0)*x))-meta.bridge.center[1]+.003;}
   characterApi.setBridgeAnchors(anchorHeights);rope=characterApi.addGuideRopes(bridge,{manager,lowPower:low});
   character=await characterApi.loadApprovedCharacter(bridge,(x,z)=>ladder.surface(x,z),{manager,signal:abort.signal,lowPower:low,gait});
   if(destroyed){releaseScene();return false;}
   bridge.position.fromArray(meta.bridge.center);bridge.rotation.y=meta.bridge.yaw;bridge.updateMatrixWorld(true);contactApi.addBankContacts(scene,bridge,meta,texture,floor,()=>lighting.shadowMaterial()).setVisible(true);hardwareApi.applyHardwareDisplayResponse(renderer,scene);
   if(managerLoading)await new Promise(resolve=>managerWait.push(resolve));if(destroyed){releaseScene();return false;}if(assetErrors.length)throw Error('部分人物或梯桥材质加载失败，请重新进入挑战。');
   // Collect unshared helper textures before adapting their anisotropy.
   const geometries=new Set();scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[])for(const v of Object.values(m))if(v?.isTexture)v.anisotropy=Math.min(v.anisotropy||1,low?2:4);});stats.bufferBytes=[...geometries].reduce((n,g)=>n+Object.values(g.attributes).reduce((a,b)=>a+b.array.byteLength,0)+(g.index?.array.byteLength||0),0);
   host.dataset.meshVertices=String(stats.meshVertices);host.dataset.meshTriangles=String(stats.meshTriangles);canvas.dataset.vertexCount=String(stats.meshVertices);readyState=true;const painted=new Promise(resolve=>{firstFrameResolve=resolve;});invalidate();return await painted;
  }catch(e){if(!destroyed&&e.name!=='AbortError'){readyState=false;stop();releaseScene();emit('error',e.message||'照片梯桥暂时不可用');}return false;}
 }
 const ready=initialize();
 return {ready,update(next={}){if(destroyed)return;input=photoBridgeInput(next,input);if(input.paused&&stats.frames>0)stop();else invalidate();},pause(){manualPaused=true;if(stats.frames>0)stop();},resume(){manualPaused=false;invalidate();},get stats(){return {...stats,ready:readyState&&stats.frames>0,scheduled:frame!==null,paused:manualPaused||input.paused};},destroy(){if(destroyed)return;destroyed=true;readyState=false;stats.state='destroyed';stats.ready=false;firstFrameResolve?.(false);firstFrameResolve=null;abort.abort();stop();resizeObserver?.disconnect();intersection?.disconnect();document.removeEventListener('visibilitychange',visibility);if(canvas&&contextLostHandler)canvas.removeEventListener('webglcontextlost',contextLostHandler);releaseScene();host.dataset.state='destroyed';host.remove();canvas=null;}};
}
