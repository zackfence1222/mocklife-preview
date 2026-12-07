import * as T from 'three';
import {buildSurroundings} from './surroundings.js?v=bridge-valley';
import {computeBoundsTree,acceleratedRaycast} from '../vendor/mesh-bvh.js';
import {loadClimber} from './walk-character.js?v=r16';
import {loadApprovedCharacter,addGuideRopes,setBridgeSlope,setBridgeAnchors} from './challenge-character.js?v=bridge-h3';
import {createLadder,applyHardwareDisplayResponse} from './ladder-hardware.js?v=r16';
import {configurePhotoLighting} from './photo-lighting.js?v=r11';
import {addBankContacts} from './bank-contact.js';
import {connectJourneyScene} from '../../shared/journey-scene.js';
import {equipClimber} from '../../journey/gear.js';
import {createBridgePlay} from './bridge-play.mjs';
import {createBridgeCamera} from './bridge-camera.js?v=bridge-h3-edge';
import {createGlacierDetail} from './glacier-detail.js?v=bridge-valley';
import {approachTransfers,farRail,footholds,journeyTransfers,nearRail} from './opening-layout.mjs';
import {loadOpeningTerrain} from './opening-terrain.js?v=bridge-valley';
import {loadOpeningProjection} from './opening-projection.js?v=bridge-valley';
import {farSnowShelf} from './opening/shelf.js';
T.BufferGeometry.prototype.computeBoundsTree=computeBoundsTree;
T.Mesh.prototype.raycast=acceleratedRaycast;
const $=s=>document.querySelector(s),canvas=$('#scene');
const journey = connectJourneyScene('bridge');
if (journey.embedded) {
  canvas.setAttribute('aria-label', '冰缝梯桥。拖动观察。按住向前踏步，向左右调整重心。');
  $('#loading').textContent = '正在进入梯桥…';
  $('#reset').textContent = '重新过桥';
}
const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
const previousHardware=new URLSearchParams(location.search).has('qa')&&new URLSearchParams(location.search).get('hardware')==='previous';
const scene=new T.Scene();scene.background=new T.Color('#083454');
const camera=new T.PerspectiveCamera(45,1,.04,3000);
let photoLighting,bankContacts,ropeSystem,ropeNeedsReset=true,lastPoseTime=-1,lastPoseBalance=NaN;const ropeGroundCache=new Map();
let shadowReceiver,bridgeGroup,bridgeCharacter,ladder,bridgeTime=0,bridgeBalance=0,autoBridge=false;
const velocity=new T.Vector3();
let bridgeAudit={frames:0,maxStanceGap:0,minStanceGap:1,maxStanceHorizontalError:0,maxPalmError:0,unsupportedStance:0,maxRopeSegmentStrain:0,maxRopeLengthError:0,maxRopeHandError:0};
let surroundings;
let shoulderCamera;
let meta,mesh,backdrop,photoMat,whiteMat,climber,pinocOverlay=null,ready=false,mode='photo',view='walk',auto=false;
const keys=new Set(),buttons=new Set(),player={position:new T.Vector3(),facing:Math.PI,speed:0,grounded:true},originCamera=new T.Vector3(),lookBase=new T.Vector3();
function syncPinocBridge(dt=0){
 const wantPinoc=Boolean(pinocOverlay?.ready&&view==='walk'&&mode!=='white');
 if(climber)climber.setVisible(view!=='bridge'&&!wantPinoc);
 if(!pinocOverlay?.ready)return;
 pinocOverlay.sync({
  visible:wantPinoc,
  camera,
  playerPos:player.position,
  playerYawRad:player.facing,
  speedMps:player.speed,
  dt,
 });
}
let inverseRotation,photoOrigin;
const autoRoute=[[-.65,0],[.45,-.45],[.65,.35],[0,0]];let autoIndex=0;
const worldUp=new T.Vector3(0,1,0), orbitOffset=new T.Vector3();
const orbitLimit=Math.PI;
let orbit=0;
let yaw=0,pitch=0,zoom=1,moved=0,camChanges=0,blocked=0,frames=0,timeTotal=0;
let completedCrossing = false;
let progressQuarter = 0;
let activeSeconds = 0;
let crossing;
let crossingState;
const farEdge = farRail;
const journeySteps = journeyTransfers;
const hud = $('#crossing-hud');
const level = $('#crossing-balance');
const stepCount = $('#crossing-steps');
const tip = $('#crossing-tip');
const forwardControl = document.querySelector('[data-dir="forward"]');
const sideControls = {
  left: document.querySelector('[data-dir="left"]'),
  right: document.querySelector('[data-dir="right"]'),
};
const soundControl = $('#crossing-sound');
const contacts = journey.embedded ? [] : ['rung-a.ogg', 'rung-b.ogg'].map(
  (file) => new Audio(new URL(`./audio/${file}`, import.meta.url)),
);
let crossingSound = false;
contacts.forEach((audio) => { audio.preload = 'none'; audio.volume = .38; });
if (journey.embedded) soundControl.hidden = true;
else soundControl.onclick = () => {
  crossingSound = !crossingSound;
  soundControl.setAttribute('aria-pressed', crossingSound);
  soundControl.textContent = crossingSound ? '脚步声已开' : '开启脚步声';
};
const ray=new T.Raycaster();ray.firstHitOnly=true;
const floor=(x,z)=>{if(!mesh)return null;ray.set(new T.Vector3(x,40,z),new T.Vector3(0,-1,0));const hit=ray.intersectObject(mesh,false)[0];return hit&&hit.face.normal.y>.55?hit.point.y:null;};
function worldPoint(u,v){const a=mesh.geometry.attributes.position,i=Math.round(v*(meta.height-1))*meta.width+Math.round(u*(meta.width-1));return new T.Vector3().fromBufferAttribute(a,i);}
function resize(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}addEventListener('resize',resize);resize();
function chooseView(next){view=next;orbit=0;updateOrbitControl();yaw=pitch=0;zoom=1;auto=false;autoBridge=false;shoulderCamera?.reset();$('#auto').textContent=next==='bridge'?'▷ 开始过梯':'▷ 走一段';
 if(bankContacts)bankContacts.setVisible(next==='bridge');
 if(climber)climber.setVisible(next!=='bridge'&&!(pinocOverlay?.ready&&next==='walk'&&mode!=='white'));if(bridgeGroup)bridgeGroup.visible=next==='bridge';
 document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
 if(view==='bridge'){lookBase.copy(bridgeGroup.position).add(new T.Vector3(0,.85,0));}
 else if(view==='walk'){lookBase.copy(player.position).add(new T.Vector3(0,.85,0));}
 else if(view==='ice')lookBase.copy(worldPoint(.28,.77));
 else lookBase.copy(worldPoint(.50,.48));
 syncPinocBridge(0);
}
const orbitInput=$('#orbit-angle');
function updateOrbitControl() {
 orbitInput.value=Math.round(T.MathUtils.radToDeg(orbit));
 $('#orbit-degrees').value=orbitInput.value+'°';
}
function setOrbit(value){
 orbit=value>=-orbitLimit&&value<=orbitLimit?value:T.MathUtils.euclideanModulo(value+orbitLimit,2*orbitLimit)-orbitLimit;
 updateOrbitControl();
 camChanges++;
}
orbitInput.addEventListener('input',()=>setOrbit(T.MathUtils.degToRad(Number(orbitInput.value))));
$('#orbit-left').addEventListener('click',()=>setOrbit(-Math.PI/2));
$('#orbit-home').addEventListener('click',()=>{setOrbit(0);pitch=0;});
$('#orbit-right').addEventListener('click',()=>setOrbit(Math.PI/2));
$('#orbit-back').addEventListener('click',()=>setOrbit(Math.PI));

function cameraUpdate(dt = 1 / 60){
 if (journey.embedded && view === 'bridge' && shoulderCamera) {
  shoulderCamera.update(bridgeCharacter.root, { orbit, pitch, zoom, dt, time: bridgeTime });
  surroundings.update(orbit, camera, false);
  return;
 }
 const q=lookBase.clone().sub(originCamera),dist=q.length();q.normalize();
 const right=new T.Vector3().crossVectors(q,new T.Vector3(0,1,0)).normalize(),up=new T.Vector3().crossVectors(right,q).normalize();
 camera.position.copy(originCamera).addScaledVector(right,yaw*3.2).addScaledVector(up,pitch*1.2);
 const target=lookBase.clone().addScaledVector(right,yaw*dist*.45).addScaledVector(up,pitch*dist*.45);
 if(view==='bridge' && orbit!==0){
  orbitOffset.copy(camera.position).sub(lookBase).applyAxisAngle(worldUp,orbit);
  camera.position.copy(lookBase).add(orbitOffset);
 }
 camera.lookAt(target);
 surroundings?.update(orbit,camera,mode==='white');
 const wideFov=Math.min(meta.fovY*.86,T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(meta.fovY/2))*meta.photoAspect/camera.aspect))*.86);
 const base=view==='wide'?wideFov:view==='bridge'?(camera.aspect<.8?40:24):view==='ice'?34:36;
 camera.fov=T.MathUtils.clamp(base/zoom,16,wideFov);camera.updateProjectionMatrix();camera.updateMatrixWorld();
 // Keep the camera inside the actual photographed frustum. No blank blue borders.
 function fits(){for(const x of [-1,1])for(const y of [-1,1]){const dir=new T.Vector3(x,y,.5).unproject(camera).sub(camera.position).normalize().applyQuaternion(inverseRotation),pos=camera.position.clone().applyQuaternion(inverseRotation).add(photoOrigin);const t=(-1000-pos.z)/dir.z;if(t<=0)return false;const q=pos.addScaledVector(dir,t),u=q.x/1000*meta.intrinsics[0][0]+.5,v=-q.y/1000*meta.intrinsics[1][1]+.5;if(u<.015||u>.985||v<.015||v>.985)return false;}return true;}
 for(let i=0;i<24&&orbit===0&&!fits();i++){camera.fov*=.94;camera.updateProjectionMatrix();}
}
function toggleMode(next){mode=next;mesh.material=mode==='white'?whiteMat:photoMat;backdrop.visible=mode!=='white';shadowReceiver.visible=mode!=='white';scene.background.set(mode==='white'?'#7896a6':'#083454');document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));}
function reset(){if(view==='bridge'){resetCrossing();return;}velocity.set(0,0,0);player.position.set(0,floor(0,0)??0,0);player.facing=Math.PI;player.speed=0;chooseView(view);}
function resetCrossing() {
  ropeNeedsReset = true;
  completedCrossing = false;
  progressQuarter = 0;
  activeSeconds = 0;
  crossing = createBridgePlay(journeySteps,approachTransfers);
  crossingState = crossing.snapshot();
  bridgeTime = 0;
  bridgeBalance = 0;
  lastPoseTime = -1;
  keys.clear();
  buttons.clear();
  chooseView('bridge');
  updateCrossingHUD();
}
function drawCrossingShot({ id, progress }) {
  if (id !== 'ladder-crossing') return;
  const eased = progress * progress * (3 - 2 * progress);
  bridgeTime = meta.bridge.endTime * (.19 + .22 * eased);
  bridgeBalance = 0;
  orbit = -.10 + .20 * eased;
  zoom = 1.12 - .08 * eased;
  poseBridge();
  updateRopes(progress > 0 && progress < 1 ? 1 / 30 : 0);
  cameraUpdate(1 / 30);
  renderer.render(scene, camera);
}
function trackCrossing() {
  if (!journey.embedded || completedCrossing) return;
  const progress = bridgeTime / meta.bridge.endTime;
  const quarter = Math.floor(progress * 4);
  if (quarter > progressQuarter) {
    progressQuarter = quarter;
    journey.emit('progress', { progress });
  }
  if (progress < 1) return;
  const feet = bridgeCharacter.diagnostics().feet;
  if (!Object.values(feet).every((foot) =>
    foot.phase === 'stance' && foot.rungZ < farEdge && Number.isFinite(foot.actualSupportY) &&
    Math.abs(foot.soleGap) < .045
  )) return;
  completedCrossing = true;
  journey.emit('complete', { elapsedSeconds: activeSeconds, progress });
}
function updateCrossingHUD() {
  if (!journey.embedded || view !== 'bridge') return;
  const { planted, steps, prompt, balance, gust, started } = crossingState;
  hud.hidden = false;
  level.value = balance;
  hud.style.setProperty('--balance', `${(balance + 1) * 50}%`);
  hud.style.setProperty('--balance-color', Math.abs(balance) > .29 ? '#efb279' : '#a8e1d4');
  stepCount.value = `${planted} / ${steps} 步`;
  for (const [direction, control] of Object.entries(sideControls)) {
    control.classList.toggle('correct-balance', prompt === direction);
  }
  forwardControl.classList.toggle('correct-balance', prompt === 'forward' && started);
  const messages = {
    forward: started ? (Math.abs(gust) > .25 ? '重心稳住了，继续往前。' : '看准横档，继续往前。') : '按住 ↑ / W 前进，侧风来时用 ← → 或 A / D 稳住。',
    stepping: '踩稳横档，再迈下一步。',
    left: '重心偏右，向左稳住。',
    right: '重心偏左，向右稳住。',
    landed: '双脚落在对岸雪地。',
  };
  const message = messages[prompt];
  if (tip.textContent !== message) tip.textContent = message;
}
function poseBridge(){if(bridgeTime===lastPoseTime&&bridgeBalance===lastPoseBalance)return;lastPoseTime=bridgeTime;lastPoseBalance=bridgeBalance;bridgeGroup.position.set(0,0,0);bridgeGroup.rotation.set(0,0,0);bridgeGroup.updateMatrixWorld(true);try{bridgeCharacter.pose(bridgeTime,bridgeBalance);
 const d=bridgeCharacter.diagnostics();bridgeAudit.frames++;for(const foot of Object.values(d.feet)){if(foot.phase==='stance'){bridgeAudit.maxStanceGap=Math.max(bridgeAudit.maxStanceGap,foot.soleGap);bridgeAudit.minStanceGap=Math.min(bridgeAudit.minStanceGap,foot.soleGap);bridgeAudit.maxStanceHorizontalError=Math.max(bridgeAudit.maxStanceHorizontalError,foot.anchorHorizontalError);if(foot.actualSupportY===null)bridgeAudit.unsupportedStance++;}}for(const hand of Object.values(d.hands))bridgeAudit.maxPalmError=Math.max(bridgeAudit.maxPalmError,hand.palmTargetError);
 }finally{bridgeGroup.position.fromArray(meta.bridge.center);bridgeGroup.rotation.y=meta.bridge.yaw;bridgeGroup.updateMatrixWorld(true);}}
function contactStats(){const rows=[];for(const z of [-1.54,1.54])for(const x of [-.32,.32]){const p=bridgeGroup.localToWorld(new T.Vector3(x,.05+meta.bridge.slope*z+(meta.bridge.crossSlope||0)*x,z)),h=floor(p.x,p.z);rows.push({x,z,railBottom:p.y,snowY:h,gap:h===null?null:p.y-h});}return rows;}
function ropeGround(x,z){const ix=Math.round(x/.025),iz=Math.round(z/.025),key=ix+','+iz;if(ropeGroundCache.has(key))return ropeGroundCache.get(key);const p=bridgeGroup.localToWorld(new T.Vector3(ix*.025,0,iz*.025)),h=floor(p.x,p.z),y=h===null?null:h-bridgeGroup.position.y;ropeGroundCache.set(key,y);return y;}
function updateRopes(dt){const d=bridgeCharacter.diagnostics(),hands={Left:d.hands.Left.palmCenter,Right:d.hands.Right.palmCenter};if(ropeNeedsReset){ropeSystem.reset(hands,ropeGround);ropeNeedsReset=false;}ropeSystem.update(dt,hands,ropeGround);const r=ropeSystem.diagnostics();for(const side of ['Left','Right']){const d=r[side];if(!d)continue;bridgeAudit.maxRopeSegmentStrain=Math.max(bridgeAudit.maxRopeSegmentStrain,d.maxSegmentStrain);bridgeAudit.maxRopeLengthError=Math.max(bridgeAudit.maxRopeLengthError,Math.abs(d.totalLength/d.restLength-1));bridgeAudit.maxRopeHandError=Math.max(bridgeAudit.maxRopeHandError,d.handPinError);}}
function movement(dt){
 if(view==='bridge'){
  const forward=keys.has('w')||keys.has('ArrowUp')||buttons.has('forward'),back=keys.has('s')||keys.has('ArrowDown')||buttons.has('back');
  const previousTime = bridgeTime;
  const lean=(keys.has('d')||keys.has('ArrowRight')||buttons.has('right')?1:0)-(keys.has('a')||keys.has('ArrowLeft')||buttons.has('left')?1:0);
  if (journey.embedded) {
    const last = crossingState;
    crossingState = crossing.update(dt, { forward, reverse: back, lateral: lean });
    bridgeTime = crossingState.time;
    bridgeBalance = crossingState.balance;
    activeSeconds = crossingState.elapsed;
    poseBridge();
    if (!back && crossingState.planted > last.planted) {
      const side = crossingState.planted % 2 === 1 ? 'Left' : 'Right';
      const foot = bridgeCharacter.diagnostics().feet[side];
      if (foot?.phase === 'stance' && Number.isFinite(foot.actualSupportY)) {
        journey.emit('contact', { kind: foot.rungZ > nearRail || foot.rungZ < farRail ? 'snow' : 'rung' });
      }
    }
    trackCrossing();
    updateCrossingHUD();
    return;
  }
  bridgeBalance=T.MathUtils.damp(bridgeBalance,lean*.6,5,dt);
  bridgeTime=T.MathUtils.clamp(bridgeTime+dt*(autoBridge||forward?1:back?-1:0),0,meta.bridge.endTime);
  if (bridgeTime !== previousTime) activeSeconds += dt;
  if(bridgeTime>=meta.bridge.endTime){autoBridge=false;$('#auto').textContent='✓ 已到对岸';}else if(!autoBridge){$('#auto').textContent=bridgeTime>0?'▷ 继续过梯':'▷ 开始过梯';}
  poseBridge();
  if (crossingSound && Math.floor(bridgeTime) > Math.floor(previousTime)) {
    const audio = contacts[Math.floor(bridgeTime) % contacts.length];
    audio.currentTime = .02;
    audio.play().catch(() => {});
  }
  trackCrossing();
  return;
 }
 let x=(keys.has('d')||keys.has('ArrowRight')||buttons.has('right')?1:0)-(keys.has('a')||keys.has('ArrowLeft')||buttons.has('left')?1:0),z=(keys.has('s')||keys.has('ArrowDown')||buttons.has('back')?1:0)-(keys.has('w')||keys.has('ArrowUp')||buttons.has('forward')?1:0);
 if(auto){const target=autoRoute[autoIndex];x=target[0]-player.position.x;z=target[1]-player.position.z;if(Math.hypot(x,z)<.06){autoIndex++;if(autoIndex>=autoRoute.length){auto=false;x=z=0;$('#auto').textContent='▷ 再走一段';}}}
 const len=Math.hypot(x,z);player.speed=0;const wish=new T.Vector3(x,0,z);if(len)wish.normalize().multiplyScalar(.48);velocity.lerp(wish,1-Math.exp(-dt*8));
 if(velocity.length()>.005&&view==='walk'){x=velocity.x*dt;z=velocity.z*dt;const next=player.position.clone().add(new T.Vector3(x,0,z)),h=floor(next.x,next.z);
  if(Math.hypot(next.x,next.z)<=meta.walkRadius&&h!==null&&Math.abs(h-player.position.y)<.12){next.y=h;moved+=player.position.distanceTo(next);player.position.copy(next);player.facing=Math.atan2(x,z);player.speed=velocity.length();}else{velocity.set(0,0,0);blocked++;if(auto){auto=false;$('#auto').textContent='▷ 走一段';}}
 }
}
function report(dt){frames++;timeTotal+=dt;canvas.dataset.qa=JSON.stringify({ready,view,mode,orbitDegrees:T.MathUtils.radToDeg(orbit),vertices:mesh.geometry.attributes.position.count,triangles:mesh.geometry.index.count/3,position:player.position.toArray(),moved,grounded:player.grounded,camera:camera.position.toArray(),fov:camera.fov,camChanges,blocked,lighting:photoLighting?.profile,ladder:ladder?.diagnostics?.(),averageFPS:frames/timeTotal,...climber.stats(),bridge:view==='bridge'?{time:bridgeTime,complete:bridgeTime>=meta.bridge.endTime,ropePhysics:ropeSystem?.diagnostics(),contacts:contactStats(),audit:bridgeAudit,diagnostics:bridgeCharacter.diagnostics()}:null});
 const goal=$('#crossing-goal');const message=bridgeTime>=meta.bridge.endTime?'已到达对岸':'从梯桥到对岸';if(goal.textContent!==message)goal.textContent=message;
 $('#readout').textContent=view==='bridge'?`前进 / 后退 · 过梯 ${Math.round(bridgeTime/meta.bridge.endTime*100)}% · 左右调整重心`:view==='walk'?`WASD / 箭头走动 · 已走 ${moved.toFixed(2)} m（推断尺度）`:'拖动查看 · 滚轮 / 双指缩放';}
try{
 meta=await(await fetch('photo-patch/scene.json')).json();
 const bridgeCenter = new T.Vector3(...meta.bridge.center);
 const bridgeYaw=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),meta.bridge.yaw);
 const [data,texture,openingProjection]=await Promise.all([
   fetch(meta.points).then(r=>{if(!r.ok)throw Error('点图加载失败');return r.arrayBuffer();}),
   new T.TextureLoader().loadAsync(meta.texture),
   journey.embedded?loadOpeningProjection(renderer,bridgeCenter,bridgeYaw):undefined,
 ]);
 surroundings=await buildSurroundings(scene,renderer,meta.bridge.center,{follow:journey.embedded,projection:openingProjection});
 photoLighting=configurePhotoLighting(renderer,scene,texture,meta);
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 const raw=new Float32Array(data),p=new Float32Array(raw.length),uv=new Float32Array(meta.width*meta.height*2),valid=new Uint8Array(meta.width*meta.height);
 const rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(...meta.groundNormal),new T.Vector3(0,1,0)),origin=new T.Vector3(...meta.origin),temp=new T.Vector3();
 inverseRotation=rotation.clone().invert();photoOrigin=origin.clone();
 originCamera.copy(origin).negate().applyQuaternion(rotation);
 for(let j=0;j<meta.height;j++)for(let i=0;i<meta.width;i++){const k=j*meta.width+i,s=k*3;valid[k]=raw[s+2]>0&&Number.isFinite(raw[s+2])?1:0;temp.set(raw[s],-raw[s+1],-raw[s+2]).sub(origin).applyQuaternion(rotation).toArray(p,s);uv[k*2]=(i+.5)/meta.width;uv[k*2+1]=1-(j+.5)/meta.height;}
 const indices=[];
 function tri(a,b,c){if(!valid[a]||!valid[b]||!valid[c])return;const d=[raw[a*3+2],raw[b*3+2],raw[c*3+2]];if(Math.max(...d)>Math.min(...d)*1.7)return;indices.push(a,c,b);}
 for(let y=0;y<meta.height-1;y++)for(let x=0;x<meta.width-1;x++){const a=y*meta.width+x,b=a+1,c=a+meta.width,d=c+1;tri(a,b,c);tri(b,d,c);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundsTree();
 const flank = {
     legacyFlank:true,
     bridgeRight:new T.Vector3(1,0,0).applyQuaternion(bridgeYaw),
     bridgeForward:new T.Vector3(0,0,1).applyQuaternion(bridgeYaw),
     openingProjection,
 };
 if(journey.embedded) {
   const [core,fringe]=await Promise.all([false,true].map(legacyFringe=>
     createGlacierDetail(renderer,texture,meta.bridge.center,photoLighting.profile.sunDirection,originCamera,{...flank,legacyFringe})
   ));
   photoMat=core;
   const edge=new T.Mesh(g,fringe);
   edge.renderOrder=1;
   scene.add(edge);
 } else photoMat=new T.MeshBasicMaterial({map:texture,side:T.DoubleSide,toneMapped:false});
 whiteMat=new T.MeshStandardMaterial({color:0xe6eef0,roughness:.85,side:T.DoubleSide});
 mesh=new T.Mesh(g,photoMat);scene.add(mesh);
 shadowReceiver=new T.Mesh(g,photoLighting.shadowMaterial());shadowReceiver.receiveShadow=true;shadowReceiver.renderOrder=journey.embedded?3:2;scene.add(shadowReceiver);
 // Distant photo layer only fills sky and tiny newly exposed slivers; it is not counted as geometry.
 const bg=new T.PlaneGeometry(1000/meta.intrinsics[0][0],1000/meta.intrinsics[1][1]);bg.translate(0,0,-1000);bg.translate(-origin.x,-origin.y,-origin.z);bg.applyQuaternion(rotation);backdrop=new T.Mesh(bg,new T.MeshBasicMaterial({map:texture,side:T.DoubleSide,toneMapped:false}));backdrop.visible=!journey.embedded;scene.add(backdrop);
 if (!journey.embedded) $('#loading').textContent='正在放入登山人物与过梯动作…';
 climber=await loadClimber(scene,floor);
 import('../../../../assets/pinoc-avatar/pinoc-avatar-runtime.mjs').then(({createPinocSceneOverlay,isPinocAvatarPreferred})=>{
  let allowAlpinePinoc=false;try{allowAlpinePinoc=window.localStorage?.getItem('mocklife.v3.everest_pinoc')==='1';}catch{}
  if(!allowAlpinePinoc||!isPinocAvatarPreferred())return;
  pinocOverlay=createPinocSceneOverlay(canvas.parentElement||document.body,{
   baseCanvas:canvas,
   tint:[0.89,0.96,1.0],
   tintStrength:0.14,
   onReady:()=>{if(ready){syncPinocBridge(0);renderer.render(scene,camera);}},
   onFallback:()=>{pinocOverlay=null;if(climber)climber.setVisible(view!=='bridge');if(ready)renderer.render(scene,camera);},
  });
  addEventListener('pagehide',()=>{pinocOverlay?.destroy();pinocOverlay=null;},{once:true});
 }).catch(()=>{});
 bridgeGroup=new T.Group();bridgeGroup.name='PhotoCrevasseChallenge';scene.add(bridgeGroup);
 const ladderBuilder=previousHardware?(await import('./ladder-reference-r15.js')).createLadder:createLadder;
 setBridgeSlope(meta.bridge.slope,meta.bridge.crossSlope||0);ladder=ladderBuilder(bridgeGroup,meta.bridge.slope,meta.bridge.crossSlope||0);const anchorHeights={};for(const side of ['Left','Right'])for(const bank of ['near','far']){const x=side==='Left'?-.62:.62,z=bank==='near'?2.5:-2.5,p=new T.Vector3(x,0,z).applyQuaternion(bridgeYaw).add(new T.Vector3(...meta.bridge.center)),y=floor(p.x,p.z);anchorHeights[side+'-'+bank]=(y??(meta.bridge.center[1]+.05+meta.bridge.slope*z+(meta.bridge.crossSlope||0)*x))-meta.bridge.center[1]+.003;}setBridgeAnchors(anchorHeights);ropeSystem=addGuideRopes(bridgeGroup);
 const bankSample = new T.Vector3();
 let landingShelf;
 const snowBankHeight = (x,z) => {
   bankSample.set(x,0,z).applyQuaternion(bridgeYaw).add(bridgeCenter);
   const floorHeight = floor(bankSample.x,bankSample.z);
   return floorHeight === null ? null : floorHeight-meta.bridge.center[1];
 };
 // Support uses the scene's rendered far-bank triangles in bridge-local coordinates.
 const landingRay=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0));
 const bankSamples=new Map();
 function sampledBank(x,z) {
   const grid=.01,ix=Math.floor(x/grid),iz=Math.floor(z/grid),fx=x/grid-ix,fz=z/grid-iz;
   function cell(i,j) {
     const key=i+','+j;
     if(bankSamples.has(key))return bankSamples.get(key);
     const px=i*grid,pz=j*grid;
     let height=snowBankHeight(px,pz);
     if(landingShelf && pz<farEdge) {
       landingRay.origin.set(px,2,pz);
       const hit=landingShelf.geometry.boundsTree.raycastFirst(landingRay,T.DoubleSide);
       if(hit && hit.face.normal.y>.3)height=height===null?hit.point.y:Math.max(height,hit.point.y);
     }
     bankSamples.set(key,height);return height;
   }
   const a=cell(ix,iz),b=cell(ix+1,iz),c=cell(ix,iz+1),d=cell(ix+1,iz+1);
   if([a,b,c,d].some(v=>v===null))return snowBankHeight(x,z);
   return T.MathUtils.lerp(T.MathUtils.lerp(a,b,fx),T.MathUtils.lerp(c,d,fx),fz);
 }
 const gameplayEndTime = journey.embedded ? journeySteps : meta.bridge.endTime;
 meta.bridge.endTime = gameplayEndTime;
 bridgeCharacter=await loadApprovedCharacter(bridgeGroup,(x,z)=>journey.embedded&&(z<farEdge||z>nearRail)?sampledBank(x,z):ladder.surface(x,z),{farBankSupport:journey.embedded,gait:{endTime:gameplayEndTime,stepSeconds:1,startRungZ:1.4,bodyStartZ:1.375,stepLength:.28,bodyAdvance:.14,footLift:.065,bodyShift:.035,bodyDrop:.012,footholds:journey.embedded?{...footholds,Left:[footholds.Left[0],1.79,...footholds.Left.slice(2)]}:undefined}});
 if(journey.embedded) {
   const openingTerrain = await loadOpeningTerrain(renderer, bridgeCenter, bridgeYaw, photoLighting, openingProjection);
   scene.add(openingTerrain);
   farSnowShelf(bridgeGroup,snowBankHeight,meta.bridge.slope,meta.bridge.crossSlope||0,openingTerrain.userData.source,photoLighting);
   landingShelf=bridgeGroup.getObjectByName('Snow shelf beneath far ladder bearing');
   landingShelf.geometry.computeBoundsTree();bankSamples.clear();
 }
 if (journey.embedded) shoulderCamera = createBridgeCamera(camera, bridgeGroup);
 poseBridge();bankContacts=addBankContacts(scene,bridgeGroup,meta,texture,floor,()=>photoLighting.shadowMaterial());bankContacts.setVisible(false);if(!previousHardware)applyHardwareDisplayResponse(renderer,scene);whiteMat.toneMapped=false;bridgeGroup.visible=false;reset();resetCrossing();
 journey.on('equip', (loadout) => {
   try {
     equipClimber(T, bridgeCharacter.root, loadout);
     lastPoseTime = -1;
     poseBridge();
     if (ready) renderer.render(scene, camera);
   } catch (error) {
     journey.emit('error', { message: error.message });
     console.error(error);
   }
 });
 journey.on('shot', drawCrossingShot);
 journey.on('play', () => {
   if (!completedCrossing) resetCrossing();
   poseBridge();
   updateRopes(0);
   cameraUpdate();
   renderer.render(scene, camera);
 });
 journey.on('cinema', () => {
   autoBridge = false;
   keys.clear();
   buttons.clear();
   ropeNeedsReset = true;
 });
 cameraUpdate();
 renderer.render(scene, camera);
 ready=true;$('#loading').remove();
 journey.emit('ready');
 let last=performance.now();
 function tick(now) {
   const dt = Math.min((now-last)/1000,.04);
   last = now;
   if (!journey.cinema && !journey.paused && !document.hidden) {
     movement(dt);
     if (view === 'bridge') updateRopes(dt);
     else climber.update(player,dt);
     cameraUpdate(dt);
     syncPinocBridge(dt);
     renderer.render(scene,camera);
     report(dt);
   }
   requestAnimationFrame(tick);
 }
 requestAnimationFrame(tick);
}catch(e){$('#loading').textContent=journey.embedded?'暂时无法进入梯桥，请重试。':'加载失败：'+e.message;canvas.dataset.error=e.stack;console.error(e);journey.emit('error',{message:'暂时无法进入梯桥，请重试。'});}
let active=new Map(),lastPinch=0;
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);active.set(e.pointerId,[e.clientX,e.clientY]);lastPinch=0;});
canvas.addEventListener('pointermove',e=>{if(!active.has(e.pointerId))return;const old=active.get(e.pointerId);active.set(e.pointerId,[e.clientX,e.clientY]);if(active.size===2){const a=[...active.values()],d=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);if(lastPinch)zoom=T.MathUtils.clamp(zoom*d/lastPinch,.85,1.55);lastPinch=d;}else{setOrbit(orbit+(e.clientX-old[0])*.0035);pitch=T.MathUtils.clamp(pitch+(e.clientY-old[1])*.0004,-.07,.07);}camChanges++;});
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{active.delete(e.pointerId);lastPinch=0;});
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.85,1.55);camChanges++;},{passive:false});
const keyDirection = { w:'forward', a:'left', s:'back', d:'right', ArrowUp:'forward', ArrowDown:'back', ArrowLeft:'left', ArrowRight:'right' };
addEventListener('keydown', (event) => {
  if (event.target === orbitInput || journey.cinema) return;
  if (Object.hasOwn(keyDirection, event.key)) {
    keys.add(event.key);
    if (journey.embedded && !event.repeat && view === 'bridge') {
      const direction = keyDirection[event.key];
      if (direction === 'forward') crossing?.stepOnce();
      else if (direction === 'left' || direction === 'right') crossing?.adjust(direction === 'left' ? -1 : 1);
    }
    event.preventDefault();
  } else if (journey.embedded && event.code === 'Space' && event.target.matches?.('[data-dir]')) {
    buttons.add(event.target.dataset.dir);
    event.preventDefault();
  }
});
addEventListener('keyup', (event) => {
  keys.delete(event.key);
  if (event.code === 'Space' && event.target.matches?.('[data-dir]')) {
    buttons.delete(event.target.dataset.dir);
    event.preventDefault();
  }
});
addEventListener('blur',()=>{keys.clear();buttons.clear();autoBridge=false;});
for (const button of document.querySelectorAll('[data-dir]')) {
  button.onpointerdown = (event) => {
    if (journey.cinema) return;
    button.setPointerCapture(event.pointerId);
    buttons.add(button.dataset.dir);
  };
  if (journey.embedded) button.addEventListener('click', () => {
    if (!ready || journey.cinema || view !== 'bridge') return;
    if (button.dataset.dir === 'forward') crossing.stepOnce();
    else if (button.dataset.dir === 'left' || button.dataset.dir === 'right')
      crossing.adjust(button.dataset.dir === 'left' ? -1 : 1);
  });
  button.onpointerup = button.onpointercancel = button.onlostpointercapture = () => buttons.delete(button.dataset.dir);
}
if (journey.embedded) {
  canvas.tabIndex = 0;
  canvas.addEventListener('pointerdown', () => canvas.focus({preventScroll:true}));
}
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>chooseView(b.dataset.view);
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>toggleMode(b.dataset.mode);
$('#reset').onclick=reset;$('#auto').onclick=()=>{if(!ready||journey.embedded)return;if(view==='bridge'){if(bridgeTime>=meta.bridge.endTime){bridgeTime=0;ropeNeedsReset=true;}autoBridge=!autoBridge;$('#auto').textContent=autoBridge?'Ⅱ 暂停过梯':'▷ 继续过梯';return;}if(view!=='walk')chooseView('walk');auto=!auto;autoIndex=0;$('#auto').textContent=auto?'Ⅱ 停止走动':'▷ 走一段';};
$('#info').onclick=()=>$('#about').showModal();$('#close').onclick=()=>$('#about').close();$('#source').onclick=()=>{$('#photo-overlay').hidden=false;};$('#close-photo').onclick=()=>{$('#photo-overlay').hidden=true;};
if(!journey.embedded&&new URLSearchParams(location.search).has('qa')){const b=document.createElement('button');b.id='capture';b.textContent='保存验收帧';b.style='position:absolute;right:4px;bottom:4px;z-index:30;padding:3px;font-size:9px';document.body.append(b);b.onclick=()=>{renderer.render(scene,camera);const capturedView=view==='bridge'?(bridgeTime<.01?'bridge-start':bridgeTime>=meta.bridge.endTime?'bridge-finish':'bridge-mid'):mode==='white'?'white':view!=='walk'?view:moved>.1?'moved':camChanges?'rotated':view;canvas.toBlob(blob=>fetch('/__capture',{method:'POST',headers:{'X-View':capturedView},body:blob}));};}

if(!journey.embedded&&new URLSearchParams(location.search).has('qa')&&typeof MediaRecorder!=='undefined'){
 const b=document.createElement('button');b.id='record';b.textContent='记录过梯视频';b.style='position:absolute;right:85px;bottom:4px;z-index:30;padding:3px;font-size:9px';document.body.append(b);b.onclick=()=>{
  try{chooseView('bridge');bridgeTime=0;ropeNeedsReset=true;autoBridge=true;$('#auto').textContent='Ⅱ 暂停过梯';const mime=['video/webm;codecs=vp9','video/webm','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t));const stream=canvas.captureStream(30),recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:3000000}),chunks=[];b.disabled=true;b.textContent='正在记录…';recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onstop=async()=>{const blob=new Blob(chunks,{type:mime});await fetch('/__recording',{method:'POST',headers:{'Content-Type':mime},body:blob});stream.getTracks().forEach(t=>t.stop());b.textContent='动态验收已保存';b.disabled=false;};recorder.start();setTimeout(()=>recorder.stop(),22500);
  }catch(e){b.textContent='录制不可用：'+e.message;}
 };
}
