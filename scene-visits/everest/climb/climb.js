import {createSummitCharacterLight} from '../summit/character-light.js';
import * as T from 'three';
import {connectJourneyScene} from '../shared/journey-scene.js';
import {createEquipmentSnapshot} from '../journey/gear.js';
import {climbingIceMaterial} from './ice-surface.js?v=apron-powder-7';
import {createClimber} from './climber.js?v=climb-flow-3';
import {createBackdrop} from './backdrop.js';
import {createIceWall} from './ice-wall.js?v=apron-powder-7';
import {createContactMotion} from './contact-motion.mjs';
import {createClimb,WALL_HEIGHT} from './climb-model.mjs';
import {createGripTiming} from './grip-timing.js';
const $=s=>document.querySelector(s),journey=connectJourneyScene('climb');
const reviewMode=new URLSearchParams(location.search).get('review')==='1';
document.body.classList.toggle('scene-review',reviewMode);
if (!reviewMode) document.body.classList.add('journey-scene');
// Some preview servers serve the original directory index alongside updated modules.
// Reuse the normal control markup there too so opening the route needs no special URL.
if (!$('#grip-timing')) {
  const reply=await fetch('./index.html');
  const controls=new DOMParser().parseFromString(await reply.text(),'text/html').querySelector('#interaction');
  if (!reply.ok || !controls?.querySelector('#grip-timing')) throw new Error('抓点面板未能载入');
  $('#interaction').replaceWith(controls);
  const style=document.createElement('link');
  style.rel='stylesheet';
  style.href='./grip-timing.css';
  document.head.append(style);
}
$('#scene').tabIndex=-1;
let loadout=createEquipmentSnapshot('grip'),game=createClimb(loadout),climber,ready=false,completeSent=false,queue={},orbit=0,drag=null,shot=null,accumulator=0,last=performance.now(),feedbackUntil=0;
const timing=createGripTiming($('#grip-timing'));
const canvas=$('#scene'),renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:journey.cinema,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;
const scene=new T.Scene();scene.background=new T.Color(0x264659);scene.fog=new T.Fog(0xabc4d3,24,95);const camera=new T.PerspectiveCamera(45,1,.05,200);
scene.add(new T.HemisphereLight(0xd9e9f2,0x76838b,1.15));const sun=new T.DirectionalLight(0xfff1df,2.15);sun.position.set(-9,11,-4);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-7,right:7,top:10,bottom:-12,near:.1,far:55});sun.shadow.intensity=.76;sun.shadow.normalBias=.008;sun.shadow.bias=-.000035;scene.add(sun);sun.target.position.set(0,2,0);scene.add(sun.target);
// Three lights are filtered by camera layers, not linked to individual meshes.
// Use a real low front bounce; the previous layer-1-only fill was never visible.
const personFill=new T.DirectionalLight(0xd9e7ed,.85);personFill.position.set(3,4,-6);scene.add(personFill);
const loader=new T.TextureLoader();async function texture(file){const t=await loader.loadAsync('../trail/assets/'+file);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;}
let characterLight;
window.addEventListener('pagehide',()=>characterLight?.dispose(),{once:true});
let wallMat,backdrop,wall,motion,pose,lastPosePhase='rest';
const ropeGeometry=new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]);const safety=new T.Line(ropeGeometry,new T.LineBasicMaterial({color:0xb98550}));scene.add(safety);
const target=new T.Mesh(new T.TorusGeometry(.075,.008,6,30),new T.MeshBasicMaterial({color:0xffd591,transparent:true,opacity:.8,depthTest:true}));scene.add(target);
const chips=new T.InstancedMesh(new T.IcosahedronGeometry(.013,0),new T.MeshStandardMaterial({color:0xc0e0ee,roughness:.45}),18);chips.visible=false;scene.add(chips);const chipState=[];const dummy=new T.Object3D();
function strike(point){if(!journey.cinema)journey.emit('contact',{kind:'ice-axe'});wallMat?.userData.addContact(new T.Vector3(...point).add(new T.Vector3(0,.35,.125)),.024);chipState.length=0;for(let i=0;i<18;i++)chipState.push({p:new T.Vector3(...point).add(new T.Vector3(0,.35,.12)),v:new T.Vector3(Math.sin(i*2.4)*.5,.25+(i%4)*.1,-.2-(i%3)*.14),life:.75});chips.visible=true;if(!journey.cinema)navigator.vibrate?.(12);}
function updateChips(dt){let any=false;chipState.forEach((c,i)=>{c.life-=dt;c.v.y-=2.8*dt;c.p.addScaledVector(c.v,dt);dummy.position.copy(c.p);dummy.scale.setScalar(Math.max(0,c.life)*1.3);dummy.rotation.set(i+c.life,i*.4,c.life);dummy.updateMatrix();chips.setMatrixAt(i,dummy.matrix);any ||= c.life>0;});chips.instanceMatrix.needsUpdate=true;chips.visible=any;}
function notify(text){$('#feedback').textContent=text;feedbackUntil=performance.now()+2400;}
function command(direction) {
  if (!ready || journey.cinema || document.hidden || game.completed || game.run.finished) return;
  if (game.run.pending || queue.wallMove || game.run.local.phase!=='ready') return;
  const expected=game.direction;
  const result=timing.strike(direction,expected,performance.now());
  if (!result) return;
  const key=expected<0?'A 左镐':'D 右镐';
  if (result==='hit') {
    queue = {wallMove:true,wallAim:direction};
    notify('时机命中 · '+key+'出手');
  } else if(result==='wrong') notify('方向错了 · 下次按 '+key+'，脚点保留');
  else if(result==='early') notify('出手太早 · 等白针进入中央色带再按');
  else notify('出手太晚 · 等下一次白针进入中央色带');
}
document.querySelectorAll('[data-direction]').forEach(b=>b.addEventListener('click',()=>command(Number(b.dataset.direction))));
let touch;
$('#pad').addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;touch={id:e.pointerId,x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);});
$('#pad').addEventListener('pointerup',e=>{if(!touch||e.pointerId!==touch.id)return;const dx=e.clientX-touch.x,dy=e.clientY-touch.y;touch=null;if(dy< -18&&Math.abs(dx)>12)command(Math.sign(dx));else notify('向左上或右上划出，再松手；也可以点方向键。');});
$('#pad').addEventListener('pointercancel',()=>{touch=null;});
window.addEventListener('keydown', e => {
  if (e.repeat || journey.cinema || e.ctrlKey || e.metaKey || e.altKey) return;
  const key = ({KeyA:'a',KeyD:'d',ArrowLeft:'arrowleft',ArrowRight:'arrowright'})[e.code] ?? e.key.toLowerCase();
  if (!['a','d','arrowleft','arrowright'].includes(key)) return;
  e.preventDefault();
  command(key === 'a' || key === 'arrowleft' ? -1 : 1);
});
canvas.addEventListener('pointerdown',e=>{if(journey.cinema)return;drag={id:e.pointerId,x:e.clientX};canvas.setPointerCapture(e.pointerId);});canvas.addEventListener('pointermove',e=>{if(drag?.id!==e.pointerId)return;orbit=T.MathUtils.clamp(orbit+(e.clientX-drag.x)*.004,-.30,.34);drag.x=e.clientX;});for(const name of ['pointerup','pointercancel'])canvas.addEventListener(name,()=>{drag=null;});
function restart(){game=createClimb(loadout);timing.reset();motion?.reset();wallMat?.userData.clearContacts();lastProgress=-1;completeSent=false;queue={};shot=null;orbit=0;accumulator=0;if(ready){pose=motion.update(game,0);updateCamera(0,true);}document.body.classList.remove('completed');notify('白针进入中央色带时，按亮起的方向');}
$('#restart').addEventListener('click',restart);
journey.on('equip',value=>{try{loadout=createEquipmentSnapshot(value);climber?.equip(loadout);if(climber)characterLight?.apply(climber.root);if(!game.run.wallChoices.length&&game.run.local.phase==='select')game=createClimb(loadout);else{game.run.equipmentSnapshot=structuredClone(loadout);game.run.gear=structuredClone(loadout.totals);}journey.emit('equipped',{slots:loadout.slots});}catch(error){notify('装备未能应用，请重新选择装备。');journey.emit('error',{message:error.message});}});
journey.on('pause',()=>{queue={};timing.reset();accumulator=0;});
journey.on('shot',value=>{shot=value;});journey.on('play',()=>{shot=null;queue={};timing.reset();accumulator=0;$('#hud').hidden=!ready;canvas.focus();});journey.on('cinema',()=>{queue={};timing.reset();accumulator=0;$('#hud').hidden=true;});journey.on('guide',()=>notify('白针进入中央色带时，按亮起的 A 或 D；也可点方向按钮。'));
document.addEventListener('visibilitychange',()=>timing.reset());
function hud(){
 const run=game.run,l=run.local,shownHeight=T.MathUtils.clamp(pose?.position[1]??0,0,WALL_HEIGHT);$('#height').textContent=`↑ ${shownHeight.toFixed(1)} m`;$('#progress').style.width=`${shownHeight/WALL_HEIGHT*100}%`;$('#stage').textContent=game.completed?(pose?.landed?'已越过这一段冰壁':'正在翻越顶缘 · 等待双脚落地'):`第 ${Math.min(3,(l.group||0)+1)} 段 / 共 3 段`;$('#resources').textContent=`体力 ${Math.max(0,Math.round(run.r.stamina))} · 已踩稳 ${run.events.filter(e=>e.type==='footholdSaved').length} 个支点`;
 const available=ready&&!journey.cinema&&!document.hidden&&l.phase==='ready'&&!run.pending&&!run.finished&&!game.completed&&!queue.wallMove;
 timing.update(available,l.group??0,performance.now());
 for(const b of document.querySelectorAll('[data-direction]')){b.classList.toggle('active',Number(b.dataset.direction)===game.direction&&available);b.disabled=!available;}
 const cue=game.completed?(pose?.landed?'已越过冰壁':'翻越顶缘 · 双脚站稳'):run.finished?'安全绳保护 · 请重新攀登':l.phase==='select'?'准备下一个抓点':run.pending?'收回这一步 · 脚点保留':l.phase==='bearing'?'正在承重 · 等待踩稳':l.phase==='moving'?(pose?.phase==='reach'?'伸镐 · 找准冰缝':pose?.phase==='step'?'冰爪换点 · 向上踩稳':'镐点固定 · 转移重心'):`${game.direction<0?'A ↖ 左镐':'D ↗ 右镐'} · 抓下一个冰点`;
 $('#cue').textContent=cue;$('#hint').textContent=game.completed?(pose?.landed?'三段支点已全部踩稳，前方可以继续前进。':'收镐压住顶缘，等待双脚落地。'):l.phase==='moving'||l.phase==='bearing'?'等待脚点站稳，再抓下一处。':'白针进入中央色带时，按键或点对应方向。';
 if(performance.now()>feedbackUntil)$('#feedback').textContent='';
}
const cameraGoal = new T.Vector3();
const aim = new T.Vector3();
const aimGoal = new T.Vector3();

function updateCamera(dt, immediate = false) {
  const [x, y, z] = pose.position;
  const narrow = camera.aspect < 0.82;
  const opening = game.progress === 0;
  const overLip = game.completed && pose.landed;
  let distance = opening ? 4.65 : 4.18;
  let yaw = 0.38 + orbit;
  let height = y + (opening ? 0.70 : 0.87);
  let lookHeight = y + (narrow ? 1.15 : 1.55);
  let targetX = x - (narrow ? 0.03 : 0.45);
  let lookAhead = 0.45;
  const halfWideAngle = T.MathUtils.degToRad(40);
  const maxVerticalFov = T.MathUtils.radToDeg(2 * Math.atan(Math.tan(halfWideAngle) / camera.aspect));
  let fov = Math.min(47, maxVerticalFov);
  if (overLip) {
    distance += 0.7;
    height = y + 1.90;
    lookHeight = y + 0.94;
    lookAhead = 0.95;
  }
  if (journey.cinema) {
    const progress = shot?.progress || 0;
    const exit = shot?.id === 'climb-exit';
    distance = exit ? 5.7 + progress * 2.1 : 7.5 - progress * 2.5;
    yaw = exit ? 0.55 - progress * 0.32 : -0.48 + progress * 0.78;
    lookHeight = y + (exit ? 1 : 1.75 - progress * 0.65);
    height = lookHeight + 1;
    targetX = 0;
    fov = 52;
  }
  cameraGoal.set(x + Math.sin(yaw) * distance, height, z - Math.cos(yaw) * distance);
  cameraGoal.y = Math.max(cameraGoal.y, wall.groundY(cameraGoal.x, cameraGoal.z) + 0.55);
  aimGoal.set(targetX, lookHeight, z + lookAhead);
  const ease = immediate ? 1 : 1 - Math.exp(-dt * 5);
  camera.position.lerp(cameraGoal, ease);
  aim.lerp(aimGoal, ease);
  camera.lookAt(aim);
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = T.MathUtils.lerp(camera.fov, fov, ease);
    camera.updateProjectionMatrix();
  }
}

let lastProgress=-1;
function frame(now){requestAnimationFrame(frame);const dt=Math.min(.08,(now-last)/1000);last=now;if(!ready||journey.paused)return;
 if(!journey.cinema&&!document.hidden&&!game.completed){accumulator+=dt;while(accumulator>=.05){
  const selecting = !game.run.finished && game.run.local.phase === 'select';
  const events=game.tick(.05,selecting ? {path:'near'} : queue);
  if(!selecting) queue={};
  accumulator-=.05;for(const event of events){if(event.type==='wallAimMiss')notify('方向不对，先收回。已踩稳的支点保留。');if(event.type==='footholdSaved'){journey.emit('contact',{kind:'ice-grip'});notify('脚点已踩稳，继续抓下一处。');if(pose)for(const side of ['Left','Right'])wallMat.userData.addContact(new T.Vector3(...pose.contacts[side+'Foot']).add(new T.Vector3(0,-.085,.10)),.018);}if(event.type==='invalidPath')notify(event.reason);if(event.type==='protection')notify('安全绳接住了你，返回上一脚点。');}}}
 const exitPose=journey.cinema&&shot?.id==='climb-exit';pose=motion.update(game,dt,{exitPose});climber.update(pose,dt);if(reviewMode){const contactReport=climber.stats();canvas.dataset.contact=JSON.stringify({phase:pose.phase,progress:game.progress,body:pose.position,hands:contactReport.handTargetErrorsM,feet:contactReport.footTargetErrorsM,landed:pose.landed});}
 const progress=game.progress;if(Math.abs(progress-lastProgress)>.025){lastProgress=progress;journey.emit('progress',{progress,heightMeters:progress*WALL_HEIGHT,elapsedSeconds:game.run.time});}
 if(game.completed&&pose.landed&&!exitPose&&!completeSent){completeSent=true;document.body.classList.add('completed');journey.emit('complete',{progress:1,heightMeters:WALL_HEIGHT,elapsedSeconds:game.run.time,footholdsSaved:game.run.events.filter(e=>e.type==='footholdSaved').length,groupsPassed:3,ruleEngine:'V25-wallDirectionalGestures'});}
 const a=climber.harness(),b=wall.anchor;ropeGeometry.setFromPoints([a,b]);
 target.visible=!journey.cinema&&!game.completed&&game.run.local.phase==='ready'&&!!pose.nextGrip;
 if(pose.nextGrip){target.position.fromArray(pose.nextGrip).add(new T.Vector3(0,.35,.105));target.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),wall.normal(target.position.x,target.position.y));}
 if(lastPosePhase==='reach'&&pose.phase==='pull'&&pose.nextGrip)strike(pose.nextGrip);lastPosePhase=pose.phase;updateChips(dt);
 updateCamera(dt);hud();backdrop?.update(camera);renderer.render(scene,camera);
}
function resize(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}addEventListener('resize',resize);resize();
try{const [snowColor,iceColor,photograph]=await Promise.all([texture('snow-color.jpg'),texture('khumbu-seamless-ice.jpg'),loader.loadAsync('../bridge/photo-patch/texture-clean.webp')]);photograph.colorSpace=T.SRGBColorSpace;photograph.wrapS=photograph.wrapT=T.ClampToEdgeWrapping;photograph.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());wallMat=climbingIceMaterial({snowColor,iceColor,photograph});wall=createIceWall(scene,wallMat,iceColor);motion=createContactMotion(wall);[climber,backdrop]=await Promise.all([createClimber(scene,loadout,wall.landingHeight),createBackdrop(scene)]);characterLight=createSummitCharacterLight(renderer,sun.position.clone().sub(sun.target.position).normalize());characterLight.apply(climber.root);ready=true;$('#hud').hidden=journey.cinema;pose=motion.update(game,0);climber.update(pose,0);updateCamera(0,true);hud();backdrop.update(camera);renderer.render(scene,camera);$('#loading').hidden=true;journey.emit('ready',{stage:'climb',heightMeters:WALL_HEIGHT,ruleEngine:'V25-wallDirectionalGestures'});}catch(error){console.error(error);$('#loading').textContent=reviewMode?'冰壁加载失败：'+error.message:'冰壁暂时未能加载，请刷新重试。';journey.emit('error',{message:error.message});}
requestAnimationFrame(frame);
// Read-only state for integration diagnostics. No finish/skip hook.
if(reviewMode)window.__climb={snapshot:()=>({ready,cinema:journey.cinema,progress:game.progress,completed:game.completed,phase:game.run.local.phase,group:game.run.local.group,direction:game.direction,events:game.run.events.map(e=>e.type),position:climber?.root.position.toArray(),gear:loadout.slots,character:climber?.stats(),motion:pose,wall:wall?.geometrySource})};
