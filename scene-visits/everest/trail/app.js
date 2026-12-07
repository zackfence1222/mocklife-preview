import * as T from 'three';
import {createTrailObjectives} from './objectives.js';
import {computeBoundsTree,acceleratedRaycast} from './vendor/mesh-bvh.js';
T.BufferGeometry.prototype.computeBoundsTree=computeBoundsTree;T.Mesh.prototype.raycast=acceleratedRaycast;
import {iceMaterial} from './terrain-material.js?v=20261116-photo-strata';
import {loadClimber} from './character.js?v=journey-1';
import {MeasuredSurface} from './surface.js';
import {loadPhysics,GlacierWalker} from './physics.js?v=journey-1';
import {loadPhysicalEnvironment} from './physical-environment.js?v=20261102-r8';
import {HDRLoader} from './vendor/loaders/HDRLoader.js';
import {connectJourneyScene} from '../shared/journey-scene.js';
const journey=connectJourneyScene('trail');
const reviewMode=!journey.embedded||new URLSearchParams(location.search).get('review')==='1';
document.body.classList.toggle('scene-review',reviewMode);
const physicsReady=loadPhysics();
const $=s=>document.querySelector(s),canvas=$('#scene');
const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(57,1,.10,60000);
scene.fog=new T.FogExp2(0xc5dfeb,.000065);
const sky=new T.Mesh(new T.SphereGeometry(26000,32,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{top:{value:new T.Color('#064579')},bottom:{value:new T.Color('#91bbcf')}},vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 dir;uniform vec3 top;uniform vec3 bottom;void main(){float h=normalize(dir).y;gl_FragColor=vec4(mix(bottom,top,pow(max(0.,h),.55)),1.);#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));
// Shader include directives must start on their own line.
sky.material.fragmentShader=sky.material.fragmentShader.replace(';#include',';\n#include');scene.add(sky);
const environmentReady=new HDRLoader().loadAsync('assets/alpine-light-web.hdr').then(texture=>{const pmrem=new T.PMREMGenerator(renderer);scene.environment=pmrem.fromEquirectangular(texture).texture;scene.environmentIntensity=.32;texture.dispose();pmrem.dispose();});
scene.add(new T.HemisphereLight(0x8dc5ef,0x456779,.18));
const sun=new T.DirectionalLight(0xfff9ef,2.7);sun.position.set(-30,45,-30);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-78;sun.shadow.camera.right=78;sun.shadow.camera.top=78;sun.shadow.camera.bottom=-78;sun.shadow.camera.near=1;sun.shadow.camera.far=280;sun.shadow.bias=-.00015;sun.shadow.normalBias=.035;sun.shadow.radius=2;scene.add(sun);
sun.shadow.camera.left=-45;sun.shadow.camera.right=45;sun.shadow.camera.top=45;sun.shadow.camera.bottom=-45;sun.shadow.bias=-.00002;sun.shadow.normalBias=.025;
const characterFill=new T.DirectionalLight(0xc9e9ff,1.5);characterFill.position.set(15,8,-20);characterFill.layers.set(1);scene.add(characterFill);
let terrain,surface,walker,climber,meta,ground,mask,iceBodies,ready=false,auto=false,autoStall=0,routeIndex=0,view='follow',noticeTimer,physicsStepped=false;
let physical, objectives, shotFrame=0, previousShot=null, previousProgress=0, pace=1,junction=false;
let appearance='projected';
let pinocOverlay=null,lastTrailDt=0.016;
function syncPinocTrail(dt=0){
 const showDepth=appearance==='depth';
 const wantPinoc=Boolean(pinocOverlay?.ready&&!showDepth&&view!=='overview'&&player.posture!=='climb');
 if(climber?.root)climber.root.visible=!wantPinoc;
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
const depthBackground=new T.Color(0x000000);
const iceRayMeshes=[];
const depthDisplay=new T.ShaderMaterial({
 side:T.DoubleSide, toneMapped:false,
 vertexShader:`varying float distanceM;
 #include <common>
 #include <skinning_pars_vertex>
 void main(){
   #include <skinbase_vertex>
   #include <begin_vertex>
   #include <skinning_vertex>
   vec4 cameraSpace=modelViewMatrix*vec4(transformed,1.);
   distanceM=-cameraSpace.z;
   gl_Position=projectionMatrix*cameraSpace;
 }`,
 fragmentShader:`varying float distanceM;
 void main(){
   float part=clamp((distanceM-0.1)/49.9,0.,1.);
   gl_FragColor=vec4(vec3(1.-part),1.);
 }`
});
function renderView(dt=lastTrailDt) {
 const showDepth=appearance==='depth';
 sky.visible=!showDepth;
 scene.overrideMaterial=showDepth?depthDisplay:null;
 scene.background=showDepth?depthBackground:null;
 syncPinocTrail(dt);
 renderer.render(scene,camera);
}

const player={position:new T.Vector3(),facing:0,speed:0,distance:0,grounded:false,verticalVelocity:0};
const controls={yaw:4.6,pitch:.06,distance:5.4,targetDistance:5.4,keys:new Set(),joyX:0,joyY:0};
const lastMove=new T.Vector3();
function notice(text){$('#notice').textContent=text;$('#notice').classList.add('show');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('#notice').classList.remove('show'),1800);}
function loadProgress(value,text){$('#load-fill').style.width=value+'%';$('#load-detail').textContent=reviewMode?text:'正在进入冰瀑…';}
async function bytes(name){const r=await fetch('assets/'+name);if(!r.ok)throw Error(name+' 加载失败（'+r.status+'）');return r.arrayBuffer();}
function makeGeometry(p,i,uv){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(p),3));g.setIndex(new T.BufferAttribute(new Uint32Array(i),1));if(uv)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(uv),2));g.computeVertexNormals();g.computeBoundingSphere();return g;}
function sample(x,z){return surface?.height(x,z)??null;}
function sampleSupport(x,z){let y=sample(x,z);const h=physical?.support.height(x,z,player.position.y+.38);if(h!==null&&h!==undefined&&(y===null||h>y))y=h;return y;}
function canStand(x,z){return x>=-24.6&&x<=24.6&&z>=-24.6&&z<=24.6;}
const walkForward=new T.Vector3(),wish=new T.Vector3();
function moveBy(dx,dz,dt){
 const old=player.position.clone(),intent=Math.hypot(dx,dz);let blocked=false;
 if(intent>0&&!canStand(old.x+dx,old.z+dz)){if(canStand(old.x+dx,old.z))dz=0;else if(canStand(old.x,old.z+dz))dx=0;else{dx=dz=0;blocked=true;}}
 const state=walker.step(dx,dz,dt);physicsStepped=true;player.position.set(state.x,state.y,state.z);player.grounded=state.grounded;player.verticalVelocity=state.verticalVelocity;
 const travel=intent>0?Math.hypot(state.x-old.x,state.z-old.z):0;player.distance+=travel;if(intent===0)player.speed=0;else if(state.simulated)player.speed=T.MathUtils.damp(player.speed,travel/Math.max(dt,.001),10,dt);
 if(travel>.0001){const desired=Math.atan2(player.position.x-old.x,player.position.z-old.z),difference=T.MathUtils.euclideanModulo(desired-player.facing+Math.PI,Math.PI*2)-Math.PI;player.facing+=difference*Math.min(1,dt*12);lastMove.copy(player.position).sub(old);}
 return {travel,blocked:blocked||(state.simulated&&intent>.001&&travel<intent*.15)};
}
function toggleAuto(state){auto=state;autoStall=0;$('#auto').classList.toggle('active',auto);$('#auto').innerHTML=auto?'<span>Ⅱ</span> 暂停漫游':'<span>▷</span> 沿路线行进';if(auto){view='follow';$('#follow').classList.add('active');$('#overview').classList.remove('active');}}
function reset(){if(!ready)return;toggleAuto(false);objectives.reset();walker.reset(meta.spawn,.08);player.position.fromArray(meta.spawn);player.distance=0;player.speed=0;player.facing=0;player.grounded=false;routeIndex=1;view='follow';controls.yaw=4.6;controls.pitch=.06;controls.targetDistance=5.4;controls.keys.clear();$('#follow').classList.add('active');$('#overview').classList.remove('active');climber.update(player,.016);updateCamera(true);}
const camTarget=new T.Vector3(),camPosition=new T.Vector3(),ray=new T.Raycaster();ray.firstHitOnly=true;
function updateCamera(immediate=false){
 const overview=view==='overview';const target=player.position.clone().add(new T.Vector3(0,overview?2:1.35,0));
 controls.distance=T.MathUtils.lerp(controls.distance,controls.targetDistance,.12);
 const pitch=overview?.83:controls.pitch,dist=overview?66:controls.distance;
 const offset=new T.Vector3(Math.sin(controls.yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(controls.yaw)*Math.cos(pitch));
 let available=dist;
 if(!overview&&terrain){ray.set(target,offset);ray.far=dist;const hit=ray.intersectObjects([terrain,...iceRayMeshes],false)[0];if(hit)available=Math.max(1.15,hit.distance-.4);}
 const destination=target.clone().addScaledVector(offset,available);camTarget.lerp(target,immediate?1:.14);camPosition.lerp(destination,immediate?1:.16);
 // A clear ray from the player remains the final camera constraint while smoothing.
 if(!overview&&terrain){const direction=camPosition.clone().sub(target),length=direction.length();ray.set(target,direction.normalize());ray.far=length;const hit=ray.intersectObjects([terrain,...iceRayMeshes],false)[0];if(hit&&hit.distance> .4)camPosition.copy(target).addScaledVector(direction,Math.max(.6,hit.distance-.25));}
 camera.position.copy(camPosition);camera.lookAt(camTarget);sky.position.copy(camera.position);
 $('#bearing').textContent=['N','NW','W','SW','S','SE','E','NE'][Math.round(T.MathUtils.euclideanModulo(controls.yaw,2*Math.PI)/(Math.PI/4))%8];
}
const mapCanvas=$('#minimap'),mapCtx=mapCanvas.getContext('2d');let mapBase;
function buildMap(){
 const c=document.createElement('canvas');c.width=c.height=201;const ctx=c.getContext('2d'),image=ctx.createImageData(201,201);
 for(let row=0;row<201;row++)for(let col=0;col<201;col++){
  const src=(200-row)*201+col,i=(row*201+col)*4,h=ground[src],shade=T.MathUtils.clamp(.70+(ground[Math.min(40400,src+1)]-h)*.7,.25,.95);let rgb=mask[src]?[116,178,190]:[175,202,215];for(let k=0;k<3;k++)image.data[i+k]=rgb[k]*shade;image.data[i+3]=235;
 }
 ctx.putImageData(image,0,0);mapBase=c;
}
function drawMap(){if(!mapBase)return;mapCtx.clearRect(0,0,300,300);mapCtx.drawImage(mapBase,0,0,300,300);const target=objectives.target();if(target){mapCtx.fillStyle='#ffe09b';mapCtx.beginPath();mapCtx.arc((target[0]+25)*6,(target[2]+25)*6,8,0,Math.PI*2);mapCtx.fill();}const x=(player.position.x+25)*6,y=(player.position.z+25)*6;mapCtx.fillStyle='#ffa66e';mapCtx.strokeStyle='#fff';mapCtx.lineWidth=2;mapCtx.beginPath();mapCtx.arc(x,y,5,0,Math.PI*2);mapCtx.fill();mapCtx.stroke();const yaw=player.facing;mapCtx.strokeStyle='#fff9';mapCtx.beginPath();mapCtx.moveTo(x,y);mapCtx.lineTo(x+Math.sin(yaw)*12,y+Math.cos(yaw)*12);mapCtx.stroke();}
function resize(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}window.addEventListener('resize',resize);resize();
try{
 const description=await fetch('assets/scene.json');
 if(!description.ok)throw Error('冰瀑地形说明加载失败（'+description.status+'）');
 meta=await description.json();loadProgress(15,'正在载入实测地形…');
 const [p,i,h,w,co,cf,rp,ri,ao]=await Promise.all(['terrain.positions.bin','terrain.indices.bin','ground.f32','walk.u8','collider.offsets.bin','collider.faces.bin','ice-detail.positions.bin','ice-detail.indices.bin','ice-detail.cavity.bin'].map(bytes));ground=new Float32Array(h);mask=new Uint8Array(w);
 surface=new MeasuredSurface(new Float32Array(p),new Uint32Array(i),new Uint32Array(co),new Uint32Array(cf));
 const texLoader=new T.TextureLoader();const [color,normal,rough,iceColor,strata]=await Promise.all(['snow-color.jpg','snow-normal.jpg','snow-rough.jpg','khumbu-seamless-ice.jpg','ice-strata.webp'].map(n=>texLoader.loadAsync('assets/'+n)));
 for(const t of [color,normal,rough,iceColor,strata]){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());}color.colorSpace=iceColor.colorSpace=strata.colorSpace=T.SRGBColorSpace;
 const material=iceMaterial({color,normal,rough,iceColor,strata});terrain=new T.Mesh(makeGeometry(p,i),material);terrain.visible=false;scene.add(terrain);terrain.updateMatrixWorld();terrain.geometry.computeBoundsTree({indirect:true});
 const detailGeometry=makeGeometry(rp,ri);detailGeometry.setAttribute('cavity',new T.BufferAttribute(new Float32Array(ao),1));const visualTerrain=new T.Mesh(detailGeometry,iceMaterial({color,normal,rough,iceColor,strata},true));visualTerrain.castShadow=true;visualTerrain.receiveShadow=true;scene.add(visualTerrain);
 physical=await loadPhysicalEnvironment(scene,renderer);iceBodies=physical.ice;iceRayMeshes.push(...physical.rays);await Promise.all([physicsReady,environmentReady]);walker=new GlacierWalker(new Float32Array(p),new Uint32Array(i),meta.spawn,physical.collider);loadProgress(42,'正在准备铺图与登山人物…');
 climber=await loadClimber(scene,sampleSupport,{cinematic:journey.embedded});loadProgress(76,'正在准备周围山壁…');
 import('../../../assets/pinoc-avatar/pinoc-avatar-runtime.mjs').then(({createPinocSceneOverlay,isPinocAvatarPreferred})=>{
  let allowAlpinePinoc=false;try{allowAlpinePinoc=window.localStorage?.getItem('mocklife.v3.everest_pinoc')==='1';}catch{}
  if(!allowAlpinePinoc||!isPinocAvatarPreferred())return;
  pinocOverlay=createPinocSceneOverlay(canvas.parentElement||document.body,{
   baseCanvas:canvas,
   tint:[0.89,0.96,1.0],
   tintStrength:0.14,
   onReady:()=>{if(ready)renderView(0);},
   onFallback:()=>{pinocOverlay=null;if(climber?.root)climber.root.visible=true;if(ready)renderView(0);},
  });
 }).catch(()=>{});
 if(journey.embedded){
  const {equipClimber,createEquipmentSnapshot}=await import('../journey/gear.js');
  journey.on('equip',loadout=>{
   const equipment=createEquipmentSnapshot(loadout);
   equipClimber(T,climber.root,equipment);
   pace=T.MathUtils.clamp(1+(10-equipment.totals.weightKg)*.05,.88,1.12);
   walker.setIceGrip(equipment.totals.iceGripBonus);
  });
 }
 const [mp,mi,mu,mt,cp,ci]=await Promise.all([bytes('mountains.positions.bin'),bytes('mountains.indices.bin'),bytes('mountains.uv.bin'),texLoader.loadAsync('assets/mountains.jpg'),bytes('context.positions.bin'),bytes('context.indices.bin')]);mt.colorSpace=T.SRGBColorSpace;mt.anisotropy=4;
 const contextGeometry=makeGeometry(cp,ci);contextGeometry.setAttribute('cavity',new T.BufferAttribute(new Float32Array(contextGeometry.attributes.position.count).fill(1),1));const context=new T.Mesh(contextGeometry,terrain.material);context.receiveShadow=false;scene.add(context);
 const mountainMaterial=new T.MeshStandardMaterial({map:mt,color:0xffffff,roughness:1,side:T.DoubleSide});
 mountainMaterial.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 mountainP;varying vec3 mountainN;').replace('#include <begin_vertex>','#include <begin_vertex>\nmountainP=position;mountainN=normal;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 mountainP;varying vec3 mountainN;');s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
float facing=abs(normalize(mountainN).y);float luma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
float snow=smoothstep(.30,.62,facing);snow=max(snow,smoothstep(500.,2000.,mountainP.y)*.8);snow=max(snow,smoothstep(.25,.7,luma));
vec3 rock=mix(vec3(luma),diffuseColor.rgb,.35)*vec3(.8,.87,.94);
diffuseColor.rgb=mix(rock,mix(vec3(.60,.72,.80),vec3(.88,.94,.97),smoothstep(.3,.8,luma)),snow*.91);
`);};
 const mountains=new T.Mesh(makeGeometry(mp,mi,mu),mountainMaterial);mountains.receiveShadow=false;scene.add(mountains);
 objectives=createTrailObjectives(meta.route,scene,$('#goal'),progress=>{
  journey.emit('progress',progress);
  if(progress.checkpoints===progress.total){
   if(journey.embedded)toggleAuto(false);
   journey.emit('complete',{...progress,distance:player.distance});
  }
 });
 buildMap();ready=true;canvas.dataset.ready='true';reset();loadProgress(100,'准备好了');$('#loading').classList.add('hidden');$('#loading').setAttribute('aria-hidden','true');$('#walk-state').textContent='自由探索';canvas.focus();
 objectives.setVisible(!journey.cinema);
 renderView(0);
 journey.emit('ready');
}catch(e){console.error(e);$('#load-detail').textContent=reviewMode?'未能完成加载：'+e.message:'冰瀑暂时未能加载，请刷新重试。';$('#load-fill').style.background='#efb2a0';journey.emit('error',{message:'冰瀑加载失败：'+e.message});}
let last=performance.now(),hud=0,noticeCooldown=0,frameAverage=1/60,walkFrame=0;
function animate(now){walkFrame=requestAnimationFrame(animate);const elapsed=(now-last)/1000;const dt=Math.min(elapsed,.045);last=now;if(!ready||journey.paused)return;frameAverage=T.MathUtils.lerp(frameAverage,elapsed,.025);
 if(document.hidden||journey.cinema){player.speed=0;return;}physicsStepped=false;const keys=controls.keys;let f=(keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0)-controls.joyY;
 let r=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)+controls.joyX;
 if(f||r){if(auto)toggleAuto(false);const n=Math.max(1,Math.hypot(f,r));f/=n;r/=n;wish.set(-Math.sin(controls.yaw)*f+Math.cos(controls.yaw)*r,0,-Math.cos(controls.yaw)*f-Math.sin(controls.yaw)*r).multiplyScalar(1.35*pace*dt);const result=moveBy(wish.x,wish.z,dt);if(result.blocked&&now>noticeCooldown){notice(reviewMode?'前方是冰壁、陡坡或热区边界，换个方向走':'前方不易通行，换个方向走');noticeCooldown=now+3000;}}
 else if(auto){const route=meta.route;if(routeIndex>=route.length){toggleAuto(false);notice('路线行进结束，可以继续观察');player.speed=0;}else{const point=route[routeIndex];wish.set(point[0]-player.position.x,0,point[2]-player.position.z);if(wish.length()<.20){routeIndex++;player.speed=0;}else{const d=Math.min(wish.length(),1.1*pace*dt);wish.normalize().multiplyScalar(d);const result=moveBy(wish.x,wish.z,dt);if(result.blocked&&result.travel<.001)autoStall+=dt;else autoStall=0;if(autoStall>.9){toggleAuto(false);notice('这里较陡，已停下；可手动选择方向');}}}}
 else player.speed=0;
 if(!physicsStepped)moveBy(0,0,dt);
 if(!junction)objectives.update(player.position,player.grounded);
 lastTrailDt=dt;
 climber.update(player,dt);updateCamera();renderView(dt);
 hud+=dt;if(hud>.15){hud=0;$('#distance').textContent='已走 '+player.distance.toFixed(1)+' 米';$('#walk-state').textContent=!player.grounded?'正在落脚':auto?'自动漫游':player.speed>.03?'正在行走':'自由探索';drawMap();if(reviewMode){canvas.dataset.position=player.position.toArray().map(v=>v.toFixed(3)).join(',');canvas.dataset.mode=view;canvas.dataset.distance=player.distance.toFixed(3);canvas.dataset.footGaps=JSON.stringify(climber.stats());canvas.dataset.fps=(1/frameAverage).toFixed(1);canvas.dataset.grounded=String(player.grounded);canvas.dataset.verticalVelocity=player.verticalVelocity.toFixed(3);}}
}walkFrame=requestAnimationFrame(animate);
$('#reset').onclick=reset;$('#follow').onclick=()=>{view='follow';$('#follow').classList.add('active');$('#overview').classList.remove('active');};$('#overview').onclick=()=>{view=view==='overview'?'follow':'overview';$('#follow').classList.toggle('active',view==='follow');$('#overview').classList.toggle('active',view==='overview');};
$('#auto').onclick=()=>{if(!ready)return;if(auto){toggleAuto(false);return;}if(routeIndex>=meta.route.length)reset();toggleAuto(true);};
journey.on('guide',()=>{if(ready&&!auto)$('#auto').click();});
journey.on('cinema',()=>{
 if(!ready)return;
 toggleAuto(false);
 objectives.setVisible(false);
 controls.keys.clear();
 controls.joyX=controls.joyY=0;
 view='follow';
});
journey.on('play',()=>{
 if(!ready)return;
 document.body.classList.remove('journey-junction');
 scene.fog.density=.000065;
 scene.fog.color.setHex(0xc5dfeb);
 player.posture=null;
 player.handContact=null;
 camera.fov=57;
 camera.updateProjectionMatrix();
 reset();
 renderView();
});
journey.on('junction',()=>{
 if(!ready)return;
 junction=true;
 document.body.classList.add('journey-junction');
 const route=meta.route;
 const target=route.at(-1),previous=route.at(-2);
 toggleAuto(false);
 objectives.setVisible(false);
 walker.reset(target,.08);
 player.position.fromArray(target);
 player.facing=Math.atan2(target[0]-previous[0],target[2]-previous[2]);
 player.speed=0;
 player.distance=0;
 player.grounded=false;
 routeIndex=route.length;
 controls.yaw=player.facing+Math.PI;
 updateCamera(true);
 climber.update(player,0.05);
 $('#goal').textContent='冰瀑岔路，选择梯桥或冰壁';
 $('#reset').hidden=true;
 $('#auto').hidden=true;
 renderView();
});
const shots={
 'icefield-approach':{start:4,end:7.8,yaw:2.5,pitch:.22,range:6,fov:54,seconds:3.4},
 'icewall-crossing':{start:19.3,end:22.1,yaw:2.25,pitch:.18,range:3.6,fov:52,seconds:3.4,posture:'climb',wallBrace:true},
 'ice-climb':{start:24.4,end:27.7,yaw:2.10,pitch:.06,range:3.2,fov:46,seconds:3.6,posture:'climb'},
 'whiteout':{start:42.6,end:45.2,yaw:2.55,pitch:.12,range:3.3,fov:47,fog:.068,seconds:3.7,posture:'brace'},
 'ridge-approach':{start:59,end:62.8,yaw:-.35,pitch:.30,range:6.7,fov:61,seconds:3.7},
 'junction-arrival':{start:63.1,end:66,yaw:2.95,pitch:.24,range:5.6,fov:54,seconds:3.4},
};
const handRay=new T.Raycaster();
handRay.firstHitOnly=true;
handRay.far=.69;
function braceAgainstIce(side, shoulder, forward, right) {
  if (side !== "Right") return null;
  const direction = forward.clone().multiplyScalar(0.2).addScaledVector(right, -1);
  direction.y -= 0.08;
  handRay.set(shoulder, direction.normalize());
  const contact = handRay.intersectObjects(iceRayMeshes, false)[0];
  return contact?.point.clone().addScaledVector(direction, -0.035) ?? null;
}
function drawShot(id, progress) {
  if (!ready || !Object.hasOwn(shots, id)) return;
  const { start, end, yaw, pitch, range, fov, fog, seconds, posture, wallBrace } = shots[id];
  const route = meta.route;
  const index = T.MathUtils.lerp(start, end, progress);
  const segment = Math.min(Math.floor(index), route.length - 2);
  const from = route[segment], to = route[segment + 1];
  const stepX = to[0] - from[0], stepZ = to[2] - from[2];
  const stepLength = Math.hypot(stepX, stepZ);
  player.position.fromArray(from).lerp(walkForward.fromArray(to), index - segment);
  if (wallBrace) player.position.z += 0.92 + 0.14 * Math.sin(Math.PI * progress);
  player.position.y = sampleSupport(player.position.x, player.position.z) ?? player.position.y;
  const travelFacing = Math.atan2(stepX, stepZ);
  player.facing = travelFacing - (wallBrace ? 0.36 : 0);
  player.speed = stepLength * (end - start) / seconds;
  player.grade = T.MathUtils.clamp((to[1] - from[1]) / Math.max(0.01, stepLength), 0, 1);
  player.posture = posture;
  player.handContact = wallBrace ? braceAgainstIce : null;
  player.grounded = true;
  const elapsed = previousShot === id ? (progress - previousProgress) * seconds : 0.033;
  previousShot = id;
  previousProgress = progress;
  climber.update(player, T.MathUtils.clamp(elapsed, 0.001, 0.06));
  controls.yaw = travelFacing + yaw + 0.15 * progress;
  controls.pitch = pitch;
  controls.distance = controls.targetDistance = range;
  scene.fog.density = fog ?? 0.000065;
  scene.fog.color.setHex(fog ? 0xe2eef5 : 0xc5dfeb);
  camera.fov = fov;
  camera.updateProjectionMatrix();
  updateCamera(true);
  renderView();
}
let pendingShot;
journey.on('shot',shot=>{
 pendingShot=shot;
 if(shotFrame)return;
 shotFrame=requestAnimationFrame(()=>{
  shotFrame=0;
  if(journey.cinema)drawShot(pendingShot.id,pendingShot.progress);
 });
});
$('#info').onclick=()=>{toggleAuto(false);controls.keys.clear();$('#about').showModal();};$('#close-info').onclick=()=>$('#about').close();$('#about').addEventListener('click',e=>{if(e.target===$('#about'))$('#about').close();});
window.addEventListener('keydown',e=>{const key=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(key)&&!$('#about').open){e.preventDefault();controls.keys.add(key);}});window.addEventListener('keyup',e=>controls.keys.delete(e.key.toLowerCase()));
function release(){controls.keys.clear();controls.joyX=controls.joyY=0;$('#stick').style.transform='';toggleAuto(false);}window.addEventListener('blur',release);document.addEventListener('visibilitychange',()=>{if(document.hidden)release();});
const pointers=new Map();let pinch=0;
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);});
canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;const old=pointers.get(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);if(pointers.size===1){controls.yaw-=(e.clientX-old[0])*.005;controls.pitch=T.MathUtils.clamp(controls.pitch+(e.clientY-old[1])*.004,-.08,1.2);}else{const [a,b]=[...pointers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)controls.targetDistance=T.MathUtils.clamp(controls.targetDistance*pinch/d,2.7,17);pinch=d;}});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{pointers.delete(e.pointerId);pinch=0;});canvas.addEventListener('wheel',e=>{e.preventDefault();controls.targetDistance=T.MathUtils.clamp(controls.targetDistance*Math.exp(e.deltaY*.001),2.7,17);},{passive:false});
const joy=$('#joystick');let joystickPointer=null;
function joystickMove(e){const b=joy.querySelector('.joy-ring').getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2,limit=b.width*.32,len=Math.hypot(x,y),scale=len>limit?limit/len:1;controls.joyX=x*scale/limit;controls.joyY=y*scale/limit;$('#stick').style.transform=`translate(${x*scale}px,${y*scale}px)`;}
joy.addEventListener('pointerdown',e=>{e.preventDefault();joy.setPointerCapture(e.pointerId);joystickPointer=e.pointerId;joystickMove(e);});joy.addEventListener('pointermove',e=>{if(e.pointerId===joystickPointer)joystickMove(e);});for(const type of ['pointerup','pointercancel','lostpointercapture'])joy.addEventListener(type,()=>{joystickPointer=null;controls.joyX=controls.joyY=0;$('#stick').style.transform='';});

for(const button of document.querySelectorAll('.appearance button')){
 button.onclick=()=>{
  if(!physical)return;
  appearance=button.dataset.appearance;
  physical.setAppearance(appearance);
  canvas.dataset.appearance=appearance;
  $('#depth-legend').hidden=appearance!=='depth';
  for(const q of document.querySelectorAll('.appearance button')){
   q.classList.toggle('active',q===button);
   q.setAttribute('aria-pressed',String(q===button));
  }
 };
}
canvas.dataset.appearance=appearance;
window.addEventListener('pagehide',()=>{
 pinocOverlay?.destroy();
 pinocOverlay=null;
 if(journey.embedded){
  cancelAnimationFrame(walkFrame);
  cancelAnimationFrame(shotFrame);
  walker?.free();
  renderer.dispose();
 }
},{once:true});

