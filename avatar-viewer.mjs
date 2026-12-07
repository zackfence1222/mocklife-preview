// One approved source character, one bounded renderer, and an optional loadout.
// Omitting loadout preserves the existing profile appearance.
import {createEquipmentAppearance,resolveAppearance} from './equipment-appearance.mjs?build=khumbu-field-30';

import {mountExpeditionPortrait} from './portrait/expedition-portrait.mjs?build=khumbu-field-30';

const SLOT_IDS=['shell','footwear','gloves','iceTool','oxygen'];
// Equipment lives on the actual wearer. A tool clipped to the far side of the
// pack can't be inspected through a jacket. Only choosing/inspecting a piece
// can reveal its side; browsing categories never spins the character.
const wearViews={shell:-.29,footwear:-.43,gloves:.54,iceTool:2.55,oxygen:-2.91};
const angleTo=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
// The active inspection explicitly permits a crop; normal mode still fits the
// full person. This uses the same camera and preserves the user's character yaw.
export function avatarCameraPose(T,{box,width,height,inspection=false,rootMatrix,fov=32}){
  const center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3()),aspect=Math.max(.15,width/Math.max(1,height)),halfFov=T.MathUtils.degToRad(fov/2);
  if(!inspection){
    const radius=Math.max(Math.abs(box.min.x),Math.abs(box.max.x),Math.abs(box.min.z),Math.abs(box.max.z),.36),distance=Math.max(size.y*.61/Math.tan(halfFov),radius*1.14/(Math.tan(halfFov)*aspect))+radius*.68;
    return {position:new T.Vector3(.03,center.y+.01,distance),target:new T.Vector3(0,center.y-.045,0)};
  }
  const radius=Math.max(.075,Math.hypot(size.x,size.z)*.5),distance=Math.max(size.y*.59/Math.tan(halfFov),radius*1.18/(Math.tan(halfFov)*aspect))+radius*.72;
  const target=rootMatrix?center.applyMatrix4(rootMatrix):center;
  return {position:target.clone().add(new T.Vector3(.025,.025,distance)),target};
}
export function blendAvatarCameraPose(T,{from,to,elapsedMs,reduceMotion=false}){
  const t=reduceMotion?1:Math.max(0,Math.min(1,elapsedMs/180)),ease=t*t*(3-2*t);
  if(t>=1)return {position:to.position.clone(),target:to.target.clone(),done:true};
  return {position:new T.Vector3().lerpVectors(from.position,to.position,ease),target:new T.Vector3().lerpVectors(from.target,to.target,ease),done:t>=1};
}

export async function mountAvatar(host,{onState,theme='expedition',loadout,profilePortrait=false}={}) {
  const abort=new AbortController(),events=[],owned=new Set();
  let destroyed=false,paused=false,inView=true,contextLost=false,frame=null;
  let T,renderer,scene,camera,root,model,observer,intersection,canvas,mixer,appearance,portrait;
  const initialYaw=profilePortrait?-.10:-.35;
  let yaw=initialYaw,pointer=null,lastX=0,pressX=0,pressY=0,dragDistance=0,portraitClose=false,focusedSlot=null,requestRevision=0,displayedRevision=-1;
  let faceEnvelope=null;
  let portraitSettled=false,detailTimer=null;
  let turn=null,inspectionEntryYaw=null,portraitEntryYaw=null;
  let requested=resolveAppearance(loadout),prepared=null,renderEnvelope=null,inspectionEnvelope=null,inspectionSlot=null,inspectionRevision=0,displayedInspectionRevision=-1,cameraTransition=null,currentCameraTarget=null;
  const reducedMotion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const stats={state:'loading',frames:0,drawCalls:0,triangles:0,dpr:1,appearanceStatus:requested?'queued':'original',appearanceRevision:0,appliedSlots:null,inspectionSlot:null,inspectionStatus:'full'};

  function emit(state,message='') {
    stats.state=state;
    if(!destroyed) {
      host.dataset.state=state;
      onState?.({state,message,portraitClose,appearanceStatus:stats.appearanceStatus,appearanceRevision:stats.appearanceRevision,appliedSlots:stats.appliedSlots?{...stats.appliedSlots}:null,focusedSlot,inspectionSlot,inspectionStatus:stats.inspectionStatus});
    }
  }
  const stop=()=>{if(frame!==null)cancelAnimationFrame(frame);frame=null;};
  const visible=()=>!destroyed&&!paused&&inView&&!document.hidden&&!contextLost;
  const request=()=>{if(visible()&&frame===null&&renderer)frame=requestAnimationFrame(draw);};
  function interruptDetail(){
    clearTimeout(detailTimer);detailTimer=null;portraitSettled=false;
  }
  function scheduleDetail(){
    if(detailTimer!==null||portraitSettled||pointer!==null||cameraTransition||turn||!visible())return;
    detailTimer=setTimeout(()=>{
      detailTimer=null;
      if(!visible()||pointer!==null||cameraTransition||turn)return;
      portraitSettled=true;request();
    },200);
  }
  const listen=(node,name,fn,options)=>{node.addEventListener(name,fn,options);events.push(()=>node.removeEventListener(name,fn,options));};
  function clearPointer() {
    if(pointer!==null&&canvas?.hasPointerCapture?.(pointer))canvas.releasePointerCapture(pointer);
    pointer=null;
  }
  function release(extra=null) {
    interruptDetail();
    cameraTransition=null;turn=null;
    portrait?.dispose();portrait=null;
    appearance?.destroy();appearance=null;
    const geometries=new Set(),materials=new Set(),textures=new Set(owned),skeletons=new Set(),shadows=new Set();
    for(const tree of new Set([scene,model,extra].filter(Boolean)))tree.traverse(o=>{
      if(o.skeleton)skeletons.add(o.skeleton);if(o.shadow)shadows.add(o.shadow);if(o.geometry)geometries.add(o.geometry);
      for(const material of o.material?(Array.isArray(o.material)?o.material:[o.material]):[]) {
        materials.add(material);for(const value of Object.values(material))if(value?.isTexture)textures.add(value);
      }
    });
    geometries.forEach(x=>x.dispose());materials.forEach(x=>x.dispose());skeletons.forEach(x=>x.dispose());shadows.forEach(x=>x.dispose());
    textures.forEach(x=>{x.dispose();x.image?.close?.();});
    mixer?.stopAllAction();if(model)mixer?.uncacheRoot(model);
    renderer?.renderLists.dispose();renderer?.dispose();renderer?.forceContextLoss();
    renderer=null;scene=null;model=null;root=null;mixer=null;camera=null;currentCameraTarget=null;owned.clear();canvas?.remove();
  }
  function prepareAppearance() {
    if(!root||!model)return;
    if(requested&&!appearance)appearance=createEquipmentAppearance(T,{root,model,shelteredPortrait:profilePortrait});
    if(appearance)appearance.setLoadout(requested);
    appearance?.focusSlot(focusedSlot);
    prepared=requested;
    stats.appearanceStatus='updating';
    stats.appearance=appearance?.stats()||null;
    const previousYaw=root.rotation.y;root.rotation.y=0;root.updateMatrixWorld(true);
    renderEnvelope=new T.Box3().setFromObject(root,true);root.rotation.y=previousYaw;root.updateMatrixWorld(true);
    if(inspectionSlot&&!refreshInspectionBounds()){inspectionSlot=null;stats.inspectionSlot=null;stats.inspectionStatus='unavailable';inspectionRevision++;cameraTransition=null;}
  }
  function refreshInspectionBounds(){
    if(!inspectionSlot){inspectionEnvelope=null;return true;}
    const bounds=appearance?.getInspectionBounds(inspectionSlot);
    if(!bounds)return false;
    inspectionEnvelope=new T.Box3(new T.Vector3().fromArray(bounds.min),new T.Vector3().fromArray(bounds.max));return true;
  }
  function fitCamera(width,height,now) {
    camera.aspect=width/Math.max(1,height);
    const close=!!inspectionSlot&&!!inspectionEnvelope&&!turn;
    let pose;
    if(faceEnvelope&&(profilePortrait||portraitClose)){
      const center=faceEnvelope.getCenter(new T.Vector3()).applyMatrix4(root.matrixWorld);
      // Frame the posed face and helmet, leaving space for the shoulders and the
      // profile caption. Rotation follows the same rig, including its head offset.
      const faceHeight=faceEnvelope.max.y-faceEnvelope.min.y;
      const frameHeight=Math.max(faceHeight*(portraitClose?2.0:3.15),.285/camera.aspect);
      const distance=frameHeight/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)));
      center.y+=faceHeight*(portraitClose?.08:-.40);
      if(profilePortrait)center.x-=frameHeight*camera.aspect*(portraitClose?.035:.090);
      pose={target:center,position:center.clone().add(new T.Vector3(0,0,distance+.025))};
    }else{
      pose=avatarCameraPose(T,{box:close?inspectionEnvelope:renderEnvelope,width,height,inspection:close,rootMatrix:root.matrixWorld,fov:camera.fov});
    }
    if(cameraTransition&&!reducedMotion?.matches){
      const blended=blendAvatarCameraPose(T,{from:cameraTransition,to:pose,elapsedMs:now-cameraTransition.start});
      camera.position.copy(blended.position);currentCameraTarget.copy(blended.target);if(blended.done)cameraTransition=null;
    }else{cameraTransition=null;camera.position.copy(pose.position);if(!currentCameraTarget)currentCameraTarget=pose.target.clone();else currentCameraTarget.copy(pose.target);}
    camera.lookAt(currentCameraTarget);camera.updateProjectionMatrix();
  }
  function setPortraitClose(value){interruptDetail();portraitClose=value;stats.portraitClose=value;host.dataset.portraitClose=String(value);}
  function changePortraitView(value){
    if(!portrait||inspectionSlot||!renderer||contextLost)return;
    if(profilePortrait){
      if(value){
        portraitEntryYaw=yaw;
        // Keep the chosen frontal / three-quarter inspection angle. Only a
        // rear view needs to turn around in order to show a face at all.
        if(Math.abs(angleTo(yaw,initialYaw))>Math.PI*.52)reveal(null,initialYaw);
      }else if(portraitEntryYaw!=null){
        if(Math.abs(angleTo(yaw,portraitEntryYaw))>.015)reveal(null,portraitEntryYaw);
        portraitEntryYaw=null;
      }
    }
    setPortraitClose(value);
    cameraTransition=currentCameraTarget&&!reducedMotion?.matches?{position:camera.position.clone(),target:currentCameraTarget.clone(),start:performance.now()}:null;
    emit(stats.state);request();
  }
  function measureFace(){
    const face=portrait?.face;if(!face||!root)return null;
    // Attached-mode skins update their inverse bind transform in updateMatrixWorld.
    // Synchronize the newly inserted surface before its first GPU draw.
    root.updateMatrixWorld(true);
    const box=new T.Box3(),sample=new T.Vector3(),toRoot=root.matrixWorld.clone().invert().multiply(face.matrixWorld);
    face.skeleton.update();
    const count=face.geometry.attributes.position.count,step=Math.max(1,Math.floor(count/2200));
    for(let i=0;i<count;i+=step)box.expandByPoint(face.getVertexPosition(i,sample).applyMatrix4(toRoot));
    return box.isEmpty()?null:box;
  }
  function togglePortrait(event){
    if(inspectionSlot||!portrait||dragDistance>6||!camera)return;
    if(!faceEnvelope)return;
    const center=faceEnvelope.getCenter(new T.Vector3()).applyMatrix4(root.matrixWorld).project(camera);
    const rect=canvas.getBoundingClientRect(),x=rect.left+(center.x*.5+.5)*rect.width,y=rect.top+(.5-center.y*.5)*rect.height;
    const radius=profilePortrait?rect.height*.16:27;
    if(!portraitClose&&(Math.abs(event.clientX-x)>radius||Math.abs(event.clientY-y)>radius))return;
    changePortraitView(!portraitClose);
  }
  function draw(now=performance.now()) {
    frame=null;if(!visible()||!renderer)return;
    if(turn){
      const elapsed=Math.max(0,Math.min(1,(now-turn.start)/turn.duration)),e=elapsed*elapsed*(3-2*elapsed);
      yaw=turn.from+turn.delta*e;
      if(elapsed>=1){turn=null;if(inspectionSlot&&stats.inspectionStatus==='turning'&&currentCameraTarget)cameraTransition={position:camera.position.clone(),target:currentCameraTarget.clone(),start:now};}
    }
    const rect=host.getBoundingClientRect(),width=Math.max(1,rect.width),height=Math.max(1,rect.height);
    const nativeDpr=window.devicePixelRatio||1,movingDpr=Math.min(nativeDpr,1.75);
    const portraitVisible=faceEnvelope&&(profilePortrait||portraitClose);
    const detailDpr=portraitVisible?Math.min(nativeDpr,2.5,Math.sqrt(1200000/(width*height))):Math.min(nativeDpr,2.15,Math.sqrt(960000/(width*height)));
    const canRefine=detailDpr>movingDpr+.05;
    const resized=stats.width!==width||stats.height!==height;
    if(resized)interruptDetail();
    const dpr=portraitSettled&&canRefine?detailDpr:movingDpr;
    if(stats.dpr!==dpr||resized) {
      stats.dpr=dpr;stats.width=width;stats.height=height;
      renderer.setDrawingBufferSize(width,height,dpr);
    }
    root.rotation.y=yaw;root.updateMatrixWorld(true);fitCamera(width,height,now);renderer.render(scene,camera);
    stats.frames++;stats.drawCalls=renderer.info.render.calls;stats.triangles=renderer.info.render.triangles;host.dataset.renderCount=String(stats.frames);
    const changed=displayedRevision!==requestRevision;
    if(changed) {
      displayedRevision=requestRevision;stats.appearanceRevision=requestRevision;
      stats.appliedSlots=prepared?{...prepared.slots}:null;
      stats.appearanceStatus=prepared?'applied':'original';host.dataset.appearanceStatus=stats.appearanceStatus;
    }
    const inspectionStatus=turn&&inspectionSlot?'turning':cameraTransition?'transitioning':inspectionSlot?'applied':'full',inspectionChanged=displayedInspectionRevision!==inspectionRevision||stats.inspectionStatus!==inspectionStatus;
    stats.inspectionSlot=inspectionSlot;stats.inspectionStatus=inspectionStatus;stats.yaw=yaw;displayedInspectionRevision=inspectionRevision;
    if(stats.state!=='ready'||changed||inspectionChanged)emit('ready');
    if(cameraTransition||turn)request();
    else if(canRefine)scheduleDetail();
  }
  function reveal(slot,restore=null){
    const target=restore??wearViews[slot];if(!Number.isFinite(target))return;
    const delta=angleTo(yaw,target);
    if(restore===null&&Math.abs(delta)<(slot==='oxygen'||slot==='iceTool'?.31:.74))return;
    if(reducedMotion?.matches||!renderer){yaw+=delta;turn=null;return;}
    turn={from:yaw,delta,start:performance.now(),duration:200+95*Math.abs(delta)};request();
  }
  function inspectSlot(slotId){
    if(destroyed)return {status:'destroyed',inspectionSlot};
    if(slotId!==null&&!SLOT_IDS.includes(slotId))return {status:'error',message:'无法识别这个穿戴部位。',inspectionSlot};
    if(slotId!==null&&!requested)return {status:'error',message:'当前没有可观察的已选装备。',inspectionSlot};
    if(!renderer&&stats.state==='fallback')return {status:'error',message:'人物预览暂不可用，无法观察穿戴细节。',inspectionSlot};
    if(slotId===inspectionSlot)return {status:renderer&&['applied','full'].includes(stats.inspectionStatus)?'applied':'queued',inspectionSlot};
    setPortraitClose(false);const previous=inspectionSlot;inspectionSlot=slotId;
    if(root&&!refreshInspectionBounds()){inspectionSlot=previous;refreshInspectionBounds();const message='这个穿戴部位尚未就绪，无法展开细节。';emit(stats.state,message);return {status:'error',message,inspectionSlot};}
    if(slotId){inspectionEntryYaw=turn?turn.from+turn.delta:yaw;reveal(slotId);}else if(inspectionEntryYaw!=null){reveal(null,inspectionEntryYaw);inspectionEntryYaw=null;}
    inspectionRevision++;stats.inspectionSlot=inspectionSlot;stats.inspectionStatus='queued';
    cameraTransition=renderer&&currentCameraTarget&&!paused&&!reducedMotion?.matches?{position:camera.position.clone(),target:currentCameraTarget.clone(),start:performance.now()}:null;
    emit(stats.state);request();return {status:'queued',inspectionSlot};
  }
  function setLoadout(nextLoadout) {
    if(destroyed)return {status:'destroyed',revision:requestRevision};
    if(!renderer&&stats.state==='fallback')return {status:'error',message:'人物预览暂不可用，装备外观尚未显示。',revision:requestRevision};
    let next;
    try {next=resolveAppearance(nextLoadout);}catch(error){return {status:'error',message:error.message,revision:requestRevision};}
    if(next?.key===requested?.key&&Boolean(next)===Boolean(requested))return {status:displayedRevision===requestRevision?'applied':'queued',revision:requestRevision,slots:next?.slots||null};
    const previous=requested;requested=next;
    try {prepareAppearance();}catch(error) {
      requested=previous;stats.appearanceStatus='error';emit(renderer?'ready':'loading',error.message);
      return {status:'error',message:error.message,revision:requestRevision};
    }
    const differences=previous&&next?SLOT_IDS.filter(slot=>previous.slots[slot]!==next.slots[slot]):[];
    if(differences.length===1&&differences[0]===focusedSlot)reveal(focusedSlot);
    requestRevision++;stats.appearanceStatus='queued';request();
    return {status:'queued',revision:requestRevision,slots:next?.slots||null};
  }

  const ready=(async()=>{try {
    if(typeof window.WebGL2RenderingContext!=='function')throw Error('分身预览暂不可用，身体档案仍可使用');
    const [three,loader]=await Promise.all([import('./assets/snow-trek-pr7/vendor/three.module.js'),import('./assets/snow-trek-pr7/vendor/loaders/GLTFLoader.js')]);
    if(destroyed)return false;T=three;
    const response=await fetch(new URL('./assets/map3d/assets/climber-web.glb',import.meta.url),{cache:'force-cache'});
    if(!response.ok)throw Error('分身模型暂未加载');
    const bytes=await response.arrayBuffer();if(destroyed)return false;
    const gltf=await new loader.GLTFLoader().parseAsync(bytes,new URL('./assets/map3d/assets/',import.meta.url).href);
    model=gltf.scene;if(destroyed){release(model);return false;}
    mixer=new T.AnimationMixer(model);
    if(gltf.animations[0]){mixer.clipAction(gltf.animations[0]).play();mixer.setTime(.3125);}
    const oldMaterials=new Set();model.traverse(o=>{for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[])oldMaterials.add(m);});
    let materialsReplaced=false;
    try {
      const loadAvatarTexture = async (name, maxSide) => {
        const href = new URL(`./assets/map3d/photo-patch/${name}`, import.meta.url).href;
        if (typeof createImageBitmap === 'function' && typeof fetch === 'function') {
          const resp = await fetch(href, { cache: 'force-cache' });
          if (!resp.ok) throw Error(`分身贴图暂未载入: ${name}`);
          const blob = await resp.blob();
          const bmp = await createImageBitmap(blob, {
            resizeWidth: maxSide,
            resizeHeight: maxSide,
            resizeQuality: 'high',
            imageOrientation: 'none',
            premultiplyAlpha: 'none',
            colorSpaceConversion: 'none',
          });
          if (destroyed) {
            bmp.close?.();
            throw new DOMException('Preview cancelled', 'AbortError');
          }
          const texture = new T.Texture(bmp);
          texture.needsUpdate = true;
          owned.add(texture);
          return texture;
        }
        return new T.TextureLoader().loadAsync(href).then(texture => {
          if (destroyed) { texture.dispose(); texture.image?.close?.(); throw new DOMException('Preview cancelled', 'AbortError'); }
          owned.add(texture);
          return texture;
        });
      };
      const settled=await Promise.allSettled([loadAvatarTexture('climber-refined.webp',1024),loadAvatarTexture('climber-orm.png',512)]);
      if(destroyed)throw new DOMException('Preview cancelled','AbortError');
      const failed=settled.find(result=>result.status==='rejected');if(failed)throw failed.reason;
      const [color,orm]=settled.map(result=>result.value);color.flipY=false;orm.flipY=false;color.colorSpace=T.SRGBColorSpace;
      model.traverse(o=>{if(!o.isMesh||o.userData.portraitSurface)return;const materials=(Array.isArray(o.material)?o.material:[o.material]).map(old=>{
        const material=old.clone();material.map=color;material.roughnessMap=orm;material.metalnessMap=orm;material.roughness=1;material.metalness=.18;material.normalScale?.setScalar(.65);return material;
      });o.material=Array.isArray(o.material)?materials:materials[0];});materialsReplaced=true;
    }finally{if(materialsReplaced)oldMaterials.forEach(material=>material.dispose());}
    if(destroyed){release(model);return false;}
    scene=new T.Scene();scene.background=theme==='expedition'?null:new T.Color('#e4e9df');root=new T.Group();root.add(model);scene.add(root);
    model.updateMatrixWorld(true);let box=new T.Box3().setFromObject(model,true);model.scale.multiplyScalar(1.8/Math.max(.01,box.getSize(new T.Vector3()).y));
    model.updateMatrixWorld(true);box=new T.Box3().setFromObject(model,true);const center=box.getCenter(new T.Vector3());model.position.add(new T.Vector3(-center.x,-box.min.y,-center.z));root.updateMatrixWorld(true);
    model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;for(const material of Array.isArray(o.material)?o.material:[o.material])for(const value of Object.values(material))if(value?.isTexture){value.anisotropy=2;owned.add(value);}}});
    prepareAppearance();
    portrait=await mountExpeditionPortrait(T,model,{signal:abort.signal,isCancelled:()=>destroyed});
    if(destroyed){release(model);return false;}
    stats.portrait=portrait?.stats||null;host.dataset.portrait=portrait?'fitted':'stock';setPortraitClose(false);
    if(profilePortrait&&!portrait)throw Error('分身面容暂未加载');
    faceEnvelope=measureFace();
    // In the transparent portrait window the visible floor is the area immediately under the boots.
    // Fade projected shadows out before the viewport edge; a hard cropped body silhouette looks like a black board.
    const contactShade=new T.ShadowMaterial({opacity:.24});
    contactShade.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 bootFloorXZ;')
      .replace('#include <project_vertex>','#include <project_vertex>\nbootFloorXZ=(modelMatrix*vec4(transformed,1.)).xz;');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 bootFloorXZ;')
      .replace('#include <tonemapping_fragment>','gl_FragColor.a *= 1.-smoothstep(.22,.80,length(bootFloorXZ));\n#include <tonemapping_fragment>');};
    const floor=new T.Mesh(new T.CircleGeometry(1.35,48),contactShade);floor.rotation.x=-Math.PI/2;floor.position.y=-.008;floor.receiveShadow=true;scene.add(floor);
    if(theme==='expedition'){
      const ringGeo=new T.RingGeometry(.46,.475,64);
      const ringMat=new T.MeshBasicMaterial({color:0xe8d1a7,transparent:true,opacity:.22,side:T.DoubleSide});
      const ring=new T.Mesh(ringGeo,ringMat);ring.rotation.x=-Math.PI/2;ring.position.y=-.006;scene.add(ring);
    }
    scene.add(new T.HemisphereLight(0xf7faf1,0x769875,3));
    const key=new T.DirectionalLight(0xfff6e6,3.15);key.position.set(-2.1,6.7,2.8);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-2;key.shadow.camera.right=2;key.shadow.camera.top=3;key.shadow.camera.bottom=-1;key.shadow.bias=-.001;key.shadow.normalBias=.025;scene.add(key);
    const rim=new T.DirectionalLight(0xdbe9f2,1.85);rim.position.set(3,3.2,-2.2);scene.add(rim);
    const fill=new T.DirectionalLight(0xf3ece0,1.25);fill.position.set(1.8,2.1,3.6);scene.add(fill);
    camera=new T.PerspectiveCamera(32,1,.05,30);
    renderer=new T.WebGLRenderer({antialias:true,alpha:theme==='expedition',powerPreference:'high-performance',preserveDrawingBuffer:false});
    if(theme==='expedition')renderer.setClearColor(0x07131e,0);
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
    canvas=renderer.domElement;canvas.style.cssText='width:100%;height:100%;display:block;touch-action:pan-y;outline:none;';canvas.tabIndex=0;canvas.setAttribute('aria-label',portrait?'三维分身与装备。左右拖动转身；点面部或按回车近看，再点一次还原。':'三维分身与当前装备，左右拖动观察');host.append(canvas);
    listen(canvas,'keydown',event=>{
      if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();interruptDetail();turn=null;yaw+=(event.key==='ArrowLeft'?-1:1)*.17;request();}
      else if((event.key==='Enter'||event.key===' ')&&portrait&&!inspectionSlot){event.preventDefault();changePortraitView(!portraitClose);}
      else if(event.key==='Escape'&&portraitClose){event.preventDefault();event.stopPropagation();changePortraitView(false);}
    });
    listen(canvas,'pointerdown',event=>{if(event.button>0)return;cameraTransition=null;turn=null;pointer=event.pointerId;lastX=pressX=event.clientX;pressY=event.clientY;dragDistance=0;canvas.setPointerCapture(pointer);});
    listen(canvas,'pointermove',event=>{if(pointer!==event.pointerId)return;dragDistance=Math.max(dragDistance,Math.hypot(event.clientX-pressX,event.clientY-pressY));const dx=event.clientX-lastX;lastX=event.clientX;if(dx){interruptDetail();yaw+=dx*.012;request();}});
    listen(canvas,'pointerup',event=>{if(pointer===event.pointerId)togglePortrait(event);clearPointer();request();});
    listen(canvas,'pointercancel',()=>{clearPointer();request();});listen(canvas,'lostpointercapture',()=>{pointer=null;request();});
    listen(canvas,'webglcontextlost',event=>{event.preventDefault();contextLost=true;cameraTransition=null;interruptDetail();clearPointer();stop();stats.appearanceStatus='unavailable';emit('fallback','图形预览已暂停，所选配置保留');});
    listen(canvas,'webglcontextrestored',()=>{contextLost=false;displayedRevision=-1;request();});
    observer=typeof ResizeObserver==='function'?new ResizeObserver(request):null;observer?.observe(host);
    intersection=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{inView=entries[0]?.isIntersecting!==false;if(inView)request();else{cameraTransition=null;interruptDetail();clearPointer();stop();}}):null;intersection?.observe(host);
    listen(document,'visibilitychange',()=>{if(document.hidden){cameraTransition=null;interruptDetail();clearPointer();stop();}else request();});
    if(reducedMotion?.addEventListener)listen(reducedMotion,'change',()=>{if(reducedMotion.matches){cameraTransition=null;request();}});
    request();return true;
  }catch(error) {
    if(!destroyed&&error.name!=='AbortError'){release();stats.appearanceStatus='unavailable';emit('fallback',error.message||'分身预览暂不可用');}
    else if(destroyed)release();
    return false;
  }})();
  return {
    ready,stats,setLoadout,inspectSlot,togglePortraitView(){changePortraitView(!portraitClose);},
    focusSlot(slotId){if(destroyed)return false;if(slotId!==null&&!SLOT_IDS.includes(slotId))return false;if(portraitClose&&focusedSlot!==slotId)setPortraitClose(false);focusedSlot=slotId;stats.focusedSlot=slotId;appearance?.focusSlot(slotId);if(inspectionSlot!==null&&inspectionSlot!==slotId)inspectSlot(null);request();return true;},
    pause(){paused=true;cameraTransition=null;interruptDetail();clearPointer();stop();},
    resume(){if(destroyed)return;paused=false;request();},
    reset(){if(destroyed)return;yaw=initialYaw;turn=null;inspectionEntryYaw=null;portraitEntryYaw=null;setPortraitClose(false);focusedSlot=null;inspectionSlot=null;inspectionEnvelope=null;cameraTransition=null;inspectionRevision++;stats.focusedSlot=null;stats.inspectionSlot=null;appearance?.focusSlot(null);clearPointer();request();},
    destroy(){if(destroyed)return;destroyed=true;inspectionSlot=null;stats.inspectionSlot=null;stats.inspectionStatus='destroyed';abort.abort();clearPointer();stop();observer?.disconnect();intersection?.disconnect();events.forEach(remove=>remove());release();stats.state='destroyed';stats.appearanceStatus='destroyed';},
  };
}
