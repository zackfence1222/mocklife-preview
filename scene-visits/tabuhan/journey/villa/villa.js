import * as T from 'three';
import {GLTFLoader} from './runtime/vendor/loaders/GLTFLoader.js';
import {createLagoon,SUBMERGED_LAYER,POOL_LINER_LAYER} from './environment.js';
import {applyVillaDaylight} from './villa-daylight.js';
import {navigation} from './navigation.mjs';

const byId=id=>document.getElementById(id),canvas=byId('view'),dialog=byId('equipment'),kit=byId('kit');
const isStreamMode=new URLSearchParams(location.search).get('stream')==='1';
const embedded=parent!==window&&!isStreamMode,station=new T.Vector3(-33.56,2.36,62.97),approach=[-35.10,62.07];
const state={active:!embedded||isStreamMode,ready:false,confirmed:false,near:false,position:[-35.13,1.46,59.95],distance:Infinity};
if(isStreamMode&&typeof document!=='undefined'){
  const st=document.createElement('style');
  st.textContent='#hud,#marker,#loading,#stick,#station,#villa-view-toggle{display:none!important}';
  document.head.appendChild(st);
}
const keys=new Set(),stick={x:0,y:0},kitDefaults={mask:'clear',fins:'cruise',camera:true};
let choice={...kitDefaults},path=null,nav,camera,gear,scene,render,lagoon,bake;
let gearShadowDirty=false;
let yaw=Math.atan2(station.x-state.position[0],state.position[2]-station.z),pitch=-.035,last=0,elapsed=0;
let baseStreamYaw=yaw,streamPauseUntil=0,streamDisposed=false,streamRafId=0;
let drag=null;
let pinocOverlay=null,viewMode='first',avatarYaw=Math.PI-yaw,avatarSpeed=0;
function syncPinocVilla(dt=0,visible=false){
  if(!pinocOverlay?.ready)return;
  pinocOverlay.sync({
    visible,
    camera,
    playerPos:state.position,
    playerYawRad:avatarYaw,
    speedMps:avatarSpeed,
    dt:dt||0.016,
  });
}
function tell(type,more={}){if(embedded||isStreamMode)parent.postMessage({type,...more},location.origin);}
function focusView(){if(!isStreamMode)canvas.focus({preventScroll:true});}
function inputIdle(){keys.clear();stick.x=stick.y=0;const s=byId('stick');if(s?.firstElementChild)s.firstElementChild.style.transform='';}
window.addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==parent)return;
  if(e.data?.type==='reef-journey:play'){state.active=true;last=0;focusView();}
  if(e.data?.type==='reef-journey:pause'){state.active=false;inputIdle();path=null;if(dialog.open)dialog.close();}
  if(e.data?.type==='reef-journey:equipment-state')restore(e.data.equipment);
  if(e.data?.type==='ml-stream-orbit'&&state.ready){
    yaw-=(Number(e.data.dx)||0)*.0044;
    pitch=T.MathUtils.clamp(pitch+(Number(e.data.dy)||0)*.0028,-.72,.68);
    baseStreamYaw=yaw;
    streamPauseUntil=performance.now()+4800;
  }
  if(e.data?.type==='ml-stream-anchor'&&state.ready&&e.data.pose){
    if(Number.isFinite(e.data.pose.yaw)){yaw=e.data.pose.yaw;baseStreamYaw=yaw;}
    if(Number.isFinite(e.data.pose.pitch)){pitch=T.MathUtils.clamp(e.data.pose.pitch,-.72,.68);}
    streamPauseUntil=performance.now()+5200;
  }
  if(e.data?.type==='ml-stream-dispose'){
    window.__mlStreamDispose?.();
  }
});
window.__mlStreamDispose=()=>{
  streamDisposed=true;
  state.active=false;
  if(streamRafId)cancelAnimationFrame(streamRafId);
  try{pinocOverlay?.destroy?.();}catch{}
  try{render?.dispose?.();render?.forceContextLoss?.();}catch{}
};
document.addEventListener('visibilitychange',()=>{last=0;if(document.hidden)inputIdle();});
window.addEventListener('blur',inputIdle);

function restore(saved){
  if(!saved)return;
  choice={mask:saved.mask==='tinted'?'tinted':'clear',fins:saved.fins==='agile'?'agile':'cruise',camera:saved.camera!==false};
  kit.elements.mask.value=choice.mask;kit.elements.fins.value=choice.fins;kit.elements.camera.checked=choice.camera;
  applyGear();
}
try{restore(JSON.parse(localStorage.getItem('reef-journey-villa-kit')));}catch{}
function readKit(){return {mask:kit.elements.mask.value,fins:kit.elements.fins.value,camera:kit.elements.camera.checked};}
function applyGear(){
  if(!gear)return;
  for(const m of gear.lenses)m.color.set(choice.mask==='tinted'?0x446f6c:0x88b4bc);
  for(const obj of gear.fins){obj.scale.z=choice.fins==='agile'?.78:1;}
  gear.actionCamera.visible=choice.camera;
  gearShadowDirty=true;
}
function equip(){
  if(!state.ready||!state.near||dialog.open)return;
  inputIdle();path=null;dialog.showModal();kit.elements.mask[0].focus();
}
kit.addEventListener('change',()=>{choice=readKit();applyGear();});
kit.addEventListener('submit',event=>{
  event.preventDefault();choice=readKit();state.confirmed=true;
  try{localStorage.setItem('reef-journey-villa-kit',JSON.stringify(choice));}catch{}
  dialog.close();byId('hint').textContent='装备已确认';focusView();
  tell('reef-journey:equipment-confirmed',{equipment:{...choice}});
});
byId('close').onclick=()=>{dialog.close();focusView();};
dialog.addEventListener('close',()=>{inputIdle();focusView();});

function findRoute(){
  const [startX,,startZ]=state.position,step=.29;
  const key=(x,z)=>x+','+z,heuristic=(x,z)=>Math.hypot(startX+x*step-approach[0],startZ+z*step-approach[1]);
  const frontier=[{x:0,z:0,cost:0,score:heuristic(0,0),parent:null}],best=new Map([[key(0,0),0]]);
  for(let i=0;i<10000&&frontier.length;i++){
    let winner=0;for(let j=1;j<frontier.length;j++)if(frontier[j].score<frontier[winner].score)winner=j;
    const p=frontier.splice(winner,1)[0];if(p.cost>best.get(key(p.x,p.z)))continue;
    const wx=startX+p.x*step,wz=startZ+p.z*step;
    if(Math.hypot(wx-station.x,wz-station.z)<2.05){
      const nodes=[];for(let n=p;n.parent;n=n.parent)nodes.push([startX+n.x*step,startZ+n.z*step]);
      return nodes.reverse();
    }
    for(const [dx,dz] of [[0,1],[0,-1],[1,0],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]]){
      const x=p.x+dx,z=p.z+dz,id=key(x,z),g=p.cost+step*Math.hypot(dx,dz);
      if(g>32||g>=(best.get(id)??Infinity)||!nav.canStand(startX+x*step,startZ+z*step))continue;
      if(!nav.canStand(wx+.5*dx*step,wz+.5*dz*step))continue;
      best.set(id,g);frontier.push({x,z,cost:g,score:g+heuristic(x,z),parent:p});
    }
  }
  return null;
}
byId('station').onclick=()=>{
  if(state.near){equip();return;}
  if(path){path=null;focusView();return;}
  path=findRoute();if(!path)byId('hint').textContent='沿卧室过道靠近旅行箱';focusView();
};
const controls={KeyW:'w',ArrowUp:'w',KeyS:'s',ArrowDown:'s',KeyA:'a',ArrowLeft:'a',KeyD:'d',ArrowRight:'d'};
window.addEventListener('keydown',e=>{
  if(!state.active||dialog.open||!state.ready||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.code==='KeyE'){if(!e.repeat)equip();return;}
  const k=controls[e.code];if(k){e.preventDefault();keys.add(k);path=null;}
});
window.addEventListener('keyup',e=>keys.delete(controls[e.code]));
canvas.addEventListener('pointerdown',e=>{
  if(!state.ready||!state.active||e.button!==0)return;focusView();canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};
});
canvas.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId||dialog.open)return;
  yaw-=(e.clientX-drag.x)*.0035;pitch=T.MathUtils.clamp(pitch+(e.clientY-drag.y)*.0032,-1.24,1.12);
  drag.x=e.clientX;drag.y=e.clientY;
});
canvas.addEventListener('lostpointercapture',()=>{drag=null;});
const pad=byId('stick');
function movePad(e){const b=pad.getBoundingClientRect();let x=(e.clientX-b.x-b.width/2)/28,y=(b.y+b.height/2-e.clientY)/28;
  const l=Math.max(1,Math.hypot(x,y));stick.x=x/l;stick.y=y/l;pad.firstElementChild.style.transform='translate('+stick.x*24+'px,'+(-stick.y*24)+'px)';path=null;}
pad.onpointerdown=e=>{if(!dialog.open){pad.setPointerCapture(e.pointerId);movePad(e);}};
pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))movePad(e);};pad.onlostpointercapture=inputIdle;

function addEquipment(gltf){
  const group=new T.Group();group.position.copy(station);group.rotation.y=-.501;scene.add(group);
  const mask=gltf.scene.getObjectByName('Mask'),fins=[gltf.scene.getObjectByName('FinL'),gltf.scene.getObjectByName('FinR')];
  const lenses=[];mask.traverse(o=>{if(o.material?.name==='Lens')lenses.push(o.material);});
  mask.position.set(.35,.002,-.03);mask.rotation.y=.14;group.add(mask);
  const strapMat=new T.MeshStandardMaterial({color:0x273530,roughness:.79});
  const strap=new T.Mesh(new T.TorusGeometry(.085,.0075,8,42),strapMat);strap.rotation.x=Math.PI/2;strap.scale.y=.64;strap.position.set(.35,.014,-.10);group.add(strap);
  fins.forEach((f,i)=>{f.position.set(-.18,.004,i? .115:-.105);f.rotation.y=-Math.PI/2+(i?.04:-.02);group.add(f);});
  const actionCamera=new T.Group();actionCamera.position.set(.47,.037,.15);actionCamera.rotation.y=.24;
  const shell=new T.Mesh(new T.BoxGeometry(.089,.061,.035),strapMat),lens=new T.Mesh(new T.CylinderGeometry(.018,.020,.014,20),new T.MeshStandardMaterial({color:0x202f32,roughness:.16,metalness:.5}));
  lens.rotation.x=Math.PI/2;lens.position.set(.02,.009,.023);actionCamera.add(shell,lens);group.add(actionCamera);
  group.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
  gear={group,lenses,fins,actionCamera};applyGear();
}

const aim=new T.Vector3(),labelPosition=new T.Vector3(),stationLabel=byId('marker');
let lastVillaPos=[...state.position];
function update(dt){
  let [x,y,z]=state.position;
  let movedDist=0;
  if(!dialog.open&&dt>0){
    let f=Number(keys.has('w'))-Number(keys.has('s'))+stick.y,r=Number(keys.has('d'))-Number(keys.has('a'))+stick.x;
    let dx=0,dz=0;
    if(path?.length){
      const [tx,tz]=path[0],d=Math.hypot(tx-x,tz-z),n=Math.min(d,dt*1.65);
      if(d<.025)path.shift();
      else {dx=(tx-x)*n/d;dz=(tz-z)*n/d;const a=Math.atan2(dx,-dz)-yaw;yaw+=Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*5);}
    }else if(!path){
      const n=dt*1.95/Math.max(1,Math.hypot(f,r));dx=(f*Math.sin(yaw)+r*Math.cos(yaw))*n;dz=(-f*Math.cos(yaw)+r*Math.sin(yaw))*n;
    }
    if(dx||dz){
      const oldX=x,oldZ=z;
      [x,y,z]=nav.move(x,z,dx,dz);
      movedDist=Math.hypot(x-oldX,z-oldZ);
      if(movedDist>0.001){
        const desiredYaw=Math.atan2(x-oldX,z-oldZ);
        const diff=Math.atan2(Math.sin(desiredYaw-avatarYaw),Math.cos(desiredYaw-avatarYaw));
        avatarYaw+=diff*Math.min(1,dt*10);
      }
    }
  }
  avatarSpeed=dt>0?T.MathUtils.lerp(avatarSpeed,movedDist/Math.max(0.001,dt),Math.min(1,dt*10)):0;
  if(avatarSpeed<0.02)avatarSpeed=0;
  lastVillaPos=[x,y,z];
  state.position=[x,y,z];state.distance=Math.hypot(x-station.x,z-station.z);state.near=state.distance<=2.25;
  if(path&&state.near){
    path=null;yaw=Math.atan2(station.x-x,z-station.z);pitch=-.20;
    byId('hint').textContent='按 E 检查装备';
  }else if(path&&!path.length)path=null;
  byId('station').textContent=state.near?'检查装备 · E':path?'停止前往':'前往装备台';
  const wantThird=viewMode==='third'&&!dialog.open&&Boolean(pinocOverlay?.ready);
  let showPinoc=false;
  if(wantThird){
    const backX=-Math.sin(yaw),backZ=Math.cos(yaw);
    let safeDist=0;
    for(let step=0.25;step<=2.15;step+=0.22){
      if(nav.canStand(x+backX*step,z+backZ*step))safeDist=step;
      else break;
    }
    if(safeDist>=0.95){
      showPinoc=true;
      const camPitch=T.MathUtils.clamp(pitch,-0.45,0.55);
      camera.position.set(
        x+backX*safeDist*Math.cos(camPitch),
        y+1.66-Math.sin(camPitch)*safeDist*0.55,
        z+backZ*safeDist*Math.cos(camPitch),
      );
      camera.lookAt(x,y+1.26,z);
      camera.updateMatrixWorld();
    }
  }
  if(!showPinoc){
    camera.position.set(x,y+1.62,z);
    aim.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));camera.lookAt(aim.add(camera.position));camera.updateMatrixWorld();
  }
  syncPinocVilla(dt,showPinoc);
  labelPosition.copy(station);labelPosition.y+=.25;labelPosition.project(camera);
  const onScreen=labelPosition.z>=-1&&labelPosition.z<=1&&Math.abs(labelPosition.x)<.83&&Math.abs(labelPosition.y)<.78;
  stationLabel.hidden=!onScreen||dialog.open;
  if(onScreen)stationLabel.style.transform='translate('+((labelPosition.x+1)*innerWidth*.5)+'px,'+((1-labelPosition.y)*innerHeight*.5)+'px) translate(-50%,-100%)';
}
async function start(){
  const loader=new GLTFLoader(),read=async path=>{const response=await fetch('./runtime/'+path);if(!response.ok)throw Error(path+' '+response.status);return response.json();};
  const data=await read('walking.json');data.lightingSurface.bake=await read(data.lightingSurface.lightingFile);nav=navigation(data);
  scene=new T.Scene();scene.fog=new T.FogExp2(0xbcdae4,.00059);
  camera=new T.PerspectiveCamera(60,1,.07,27000);
  render=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});render.outputColorSpace=T.SRGBColorSpace;
  render.toneMapping=T.ACESFilmicToneMapping;render.toneMappingExposure=1.21;render.shadowMap.enabled=true;render.shadowMap.type=T.PCFShadowMap;
  render.shadowMap.autoUpdate=false;
  const limited=isStreamMode||matchMedia('(pointer:coarse)').matches;
  function resize(){const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);render.setPixelRatio(Math.min(devicePixelRatio,limited?1.15:1.45,1700/w));render.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
  resize();window.addEventListener('resize',resize);
  const day=data.lightingSurface.daylight,hemi=new T.HemisphereLight(0xc2e9ff,0x749993,day.hemisphereIntensity);
  const sun=new T.DirectionalLight(0xfff2d9,2.52),ambient=new T.AmbientLight(0xe0f5ee,day.ambientIntensity);
  sun.target.position.set(-39,1.46,59.5);sun.position.copy(sun.target.position).addScaledVector(new T.Vector3(...day.direction).normalize(),135);
  sun.castShadow=true;sun.shadow.mapSize.setScalar(limited?1024:2048);
  Object.assign(sun.shadow.camera,{left:-21,right:21,top:21,bottom:-21,near:82,far:192});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=limited?-.00025:-.00018;sun.shadow.normalBias=limited?.016:.012;sun.shadow.radius=1.35;
  for(const light of [hemi,sun,ambient]){light.layers.enable(SUBMERGED_LAYER);light.layers.enable(POOL_LINER_LAYER);}
  scene.add(hemi,sun,sun.target,ambient);
  const bakeEnabled={value:1};
  const [building,water,equipment]=await Promise.all([loader.loadAsync('./runtime/villa.glb',ev=>{if(isStreamMode&&ev?.lengthComputable)tell('ml-stream-progress',{loaded:ev.loaded,total:ev.total});}),createLagoon(scene,data.lightingSurface,bakeEnabled,limited?480:800),loader.loadAsync('./runtime/gear.glb')]);
  lagoon=water;const room=building.scene;scene.add(room);room.updateMatrixWorld(true);
  bake=await applyVillaDaylight(scene,render,lagoon,data,room,bakeEnabled);
  addEquipment(equipment);
  // Water renders only submerged geometry into a second camera before the main pass.
  // Populate the shared static shadow map from the full villa layer first.
  const shadowTarget=new T.WebGLRenderTarget(1,1);
  const shadowCamera=new T.OrthographicCamera(-1,1,1,-1,.1,1);
  shadowCamera.position.set(0,20000,0);shadowCamera.lookAt(0,20001,-1);
  function refreshSunShadow(){
    if(!gearShadowDirty)return;
    render.shadowMap.needsUpdate=true;
    const previousTarget=render.getRenderTarget();
    render.setRenderTarget(shadowTarget);
    render.render(scene,shadowCamera);
    render.setRenderTarget(previousTarget);
    gearShadowDirty=false;
  }
  update(0);refreshSunShadow();lagoon.update(render,camera,0);render.render(scene,camera);
  state.ready=true;byId('loading').hidden=true;byId('hud').hidden=false;
  const stickEl=byId('stick');
  if(stickEl){
    stickEl.classList.remove('is-faded');
    let stickFadeTimer=setTimeout(()=>stickEl.classList.add('is-faded'),3200);
    stickEl.addEventListener('pointerdown',()=>{clearTimeout(stickFadeTimer);stickEl.classList.remove('is-faded');stickEl.classList.add('is-active');});
    const releaseStick=()=>{stickEl.classList.remove('is-active');clearTimeout(stickFadeTimer);stickFadeTimer=setTimeout(()=>stickEl.classList.add('is-faded'),2200);};
    stickEl.addEventListener('pointerup',releaseStick);
    stickEl.addEventListener('pointercancel',releaseStick);
  }
  if(!isStreamMode)import('../../../../assets/pinoc-avatar/pinoc-avatar-runtime.mjs').then(({createPinocSceneOverlay,isPinocAvatarPreferred})=>{
    if(!isPinocAvatarPreferred())return;
    pinocOverlay=createPinocSceneOverlay(canvas.parentElement||document.body,{
      baseCanvas:canvas,
      zIndex:2,
      tint:[1.0,0.97,0.92],
      tintStrength:0.10,
      onReady:()=>{
        viewMode='third';
        const stationBtn=byId('station');
        if(stationBtn&&!byId('villa-view-toggle')){
          const toggle=document.createElement('button');
          toggle.id='villa-view-toggle';
          toggle.type='button';
          toggle.textContent='第三人称';
          toggle.style.cssText='margin-left:8px;padding:7px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.3);background:rgba(16,28,32,.66);backdrop-filter:blur(10px);color:#f4f8f7;font:600 12px/1.2 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;cursor:pointer;';
          toggle.onclick=()=>{
            viewMode=viewMode==='third'?'first':'third';
            toggle.textContent=viewMode==='third'?'第三人称':'第一人称';
            focusView();
          };
          stationBtn.insertAdjacentElement('afterend',toggle);
        }
        update(0);
        render.render(scene,camera);
      },
      onFallback:()=>{pinocOverlay=null;viewMode='first';},
    });
    window.addEventListener('pagehide',()=>{pinocOverlay?.destroy();pinocOverlay=null;},{once:true});
  }).catch(()=>{});
  tell('reef-journey:villa-ready');
  if(isStreamMode){baseStreamYaw=yaw;tell('ml-stream-ready',{engine:'villa'});}
  if(state.active)focusView();
  window.villaStatus=()=>({...state,choice:{...choice},yaw,pitch,viewMode,daylight:bake,triangleCount:render.info.render.triangles});
  let streamLastRenderAt=0,streamLastRenderMs=8;
  function frame(now){
    if(streamDisposed)return;
    streamRafId=requestAnimationFrame(frame);
    if(!state.active||document.hidden){last=0;return;}
    if(isStreamMode&&now>streamPauseUntil){
      const minGap=Math.min(900,Math.max(32,streamLastRenderMs*3.2));
      if(now-streamLastRenderAt<minGap)return;
      streamLastRenderAt=now;
    }
    const dt=last?Math.min(.07,(now-last)/1000):.016;last=now;elapsed+=dt;
    if(isStreamMode&&now>streamPauseUntil){
      yaw=baseStreamYaw+Math.sin(elapsed*.28)*.16;
    }
    const tRender=performance.now();
    update(dt);
    refreshSunShadow();lagoon.update(render,camera,elapsed);render.render(scene,camera);
    streamLastRenderMs=performance.now()-tRender;
  }
  streamRafId=requestAnimationFrame(frame);
}
start().catch(e=>{console.error(e);byId('loading').textContent='水屋载入失败 · '+e.message;tell('reef-journey:villa-error',{detail:e.message});});
