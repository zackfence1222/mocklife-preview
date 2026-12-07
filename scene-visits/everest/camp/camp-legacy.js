import * as T from 'three';
import {buildCampTents,scatterDebris} from './camp-objects.js';

const $=s=>document.querySelector(s);
const canvas=$('#scene'), renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.0;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene();
scene.background=new T.Color('#a5bdce');
scene.fog=new T.FogExp2('#b8cbd6',.000067);
const camera=new T.PerspectiveCamera(62,1,.06,45000);
camera.rotation.order='YXZ';
const sky=new T.Mesh(new T.SphereGeometry(28000,48,24),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,
 uniforms:{haze:{value:new T.Color('#c3d5dc')},zenith:{value:new T.Color('#2369a1')}},
 vertexShader:'varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 ray; uniform vec3 haze,zenith;
 float cell(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float cloudNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(cell(i),cell(i+vec2(1.,0.)),f.x),mix(cell(i+vec2(0.,1.)),cell(i+1.),f.x),f.y);
 }
 void main(){
  vec3 d=normalize(ray);
  float h=pow(max(d.y,0.),.43);
  vec2 cloudUV=d.xz/(max(d.y,0.)+.21)*3.8;
  float cloud=smoothstep(.56,.81,cloudNoise(cloudUV)*.65+cloudNoise(cloudUV*2.07+19.3)*.24+cloudNoise(cloudUV*4.64-6.7)*.11);
  cloud*=smoothstep(.09,.39,d.y)*.43;
  gl_FragColor=vec4(mix(mix(haze,zenith,h),vec3(.81,.87,.92),cloud),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`
}));
sky.renderOrder=-1;scene.add(sky);
scene.add(new T.HemisphereLight(0xbde6ff,0x7f6954,1.28));
const sun=new T.DirectionalLight(0xffefda,2.65);
sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-23,right:23,top:23,bottom:-23,near:1,far:115});
sun.shadow.bias=-.00019;sun.shadow.normalBias=.024;
scene.add(sun,sun.target);

async function read(name,Type){
 const r=await fetch('assets/'+name);
 if(!r.ok)throw new Error(name);
 return new Type(await r.arrayBuffer());
}
function geom(pos,inds,uv){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(pos,3));
 g.setAttribute('uv',new T.BufferAttribute(uv,2));
 g.setIndex(new T.BufferAttribute(inds,1));g.computeVertexNormals();return g;
}
function terrain(heights,n,size,omit){
 const positions=new Float32Array(n*n*3),uv=new Float32Array(n*n*2),inds=[];
 const s=size/(n-1);
 for(let iy=0;iy<n;iy++)for(let ix=0;ix<n;ix++){
  const i=iy*n+ix,x=ix*s-size/2,z=iy*s-size/2;
  positions.set([x,heights[i],z],i*3);
  uv.set([x*.46,z*.46],i*2);
  if(ix<n-1&&iy<n-1&&Math.max(Math.abs(x+s*.5),Math.abs(z+s*.5))>=omit){
   inds.push(i,i+n,i+1,i+1,i+n,i+n+1);
  }
 }
 return geom(positions,new Uint32Array(inds),uv);
}
function envMaterial(base,normal){
 const m=new T.MeshStandardMaterial({map:base,normalMap:normal,normalScale:new T.Vector2(.37,.37),roughness:.97,color:0xe2dfd6});
 m.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 groundPos;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\ngroundPos=position;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
    varying vec3 groundPos;
    vec2 offsets(vec2 cell) {
     return fract(sin(vec2(dot(cell,vec2(127.1,311.7)),dot(cell,vec2(269.5,183.3))))*43758.54);
    }
    float snowNoise(vec2 p){
     vec2 i=floor(p),f=smoothstep(0.,1.,fract(p));
     return mix(mix(offsets(i).x,offsets(i+vec2(1.,0.)).x,f.x),mix(offsets(i+vec2(0.,1.)).x,offsets(i+1.).x,f.x),f.y);
    }
    vec3 moraine(sampler2D source,vec2 uv){
     vec2 p=uv*.38;
     vec2 cell=floor(p),f=fract(p);
     f=f*f*(3.-2.*f);
     vec3 a=texture2D(source,uv+offsets(cell)).rgb;
     vec3 b=texture2D(source,uv+offsets(cell+vec2(1.,0.))).rgb;
     vec3 c=texture2D(source,uv+offsets(cell+vec2(0.,1.))).rgb;
     vec3 d=texture2D(source,uv+offsets(cell+vec2(1.))).rgb;
     return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
    }
   `).replace('#include <map_fragment>',`
    vec2 drift=groundPos.xz;
    drift+=.25*vec2(snowNoise(drift*1.2+17.),snowNoise(drift*.92-2.));
    vec3 stone=moraine(map,vec2(.81*drift.x-.41*drift.y,.41*drift.x+.81*drift.y)*.66);
    float gravelBed=snowNoise(drift*.31+11.)*.7+snowNoise(drift*1.31)*.3;
    stone=mix(mix(vec3(.165,.159,.141),vec3(.34,.33,.30),gravelBed),stone,.72);
    float bands=snowNoise(drift*.17)*.62+snowNoise(drift*.78+3.)*.21+snowNoise(drift*3.1)*.17;
    float slopeMask=smoothstep(.18,1.,abs(normalize(cross(dFdx(groundPos),dFdy(groundPos))).y));
    float snow=smoothstep(.59,.81,bands)*slopeMask*.78;
    float mixFar=smoothstep(38.,150.,length(vViewPosition));
    float macro=.83+.26*snowNoise(groundPos.xz*.074);
    diffuseColor.rgb*=mix(stone,vec3(.21,.20,.18)*macro,mixFar);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.61,.66),snow);
   `);
 };
 return m;
}

function mountainMaterial(imagery,stone,central){
 const material=new T.MeshStandardMaterial({map:imagery,color:0xdfe4e8,roughness:.98,side:T.DoubleSide});
 material.onBeforeCompile=shader=>{
  shader.uniforms.stoneMap={value:stone};
  shader.uniforms.centralMap={value:central};
  shader.vertexShader=shader.vertexShader.replace('#include <common>',
   '#include <common>\nattribute vec2 surveyDetail;varying vec2 survey;varying vec3 summitPos;varying vec3 summitN;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nsummitPos=position;summitN=normal;survey=surveyDetail;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 summitPos;varying vec3 summitN;varying vec2 survey;uniform sampler2D stoneMap,centralMap;')
   .replace('#include <map_fragment>',`#include <map_fragment>
    vec2 uvDetail=(vMapUv-vec2(.266666667,.38))/vec2(.533333333,.4);
    vec2 edge=min(uvDetail,1.-uvDetail);
    float centerFade=smoothstep(.008,.055,min(edge.x,edge.y));
    vec3 centerColor=texture2D(centralMap,clamp(uvDetail,0.,1.)).rgb;
    diffuseColor.rgb=mix(diffuseColor.rgb,centerColor*vec3(.88,.91,.94),centerFade*.9);
    vec3 n=abs(normalize(summitN));
    vec3 blend=pow(n,vec3(3.));blend/=max(dot(blend,vec3(1.)),.01);
    vec3 p=summitPos*.027;
    vec3 micro=texture2D(stoneMap,p.zy).rgb*blend.x+texture2D(stoneMap,p.xz).rgb*blend.y+texture2D(stoneMap,p.xy).rgb*blend.z;
    float fine=dot(micro,vec3(.22,.72,.06));
    float relief=sin(summitPos.y*.072+summitPos.z*.024+sin(summitPos.x*.026)*1.9)*.5+.5;
    vec3 shoulder=vec3(summitPos.x+summitPos.y*.32,summitPos.y,summitPos.z-.2*summitPos.y)*.117;
    vec3 closeStone=texture2D(stoneMap,shoulder.zy).rgb*blend.x+
       texture2D(stoneMap,shoulder.xz).rgb*blend.y+texture2D(stoneMap,shoulder.xy).rgb*blend.z;
    float grain=dot(closeStone,vec3(.22,.72,.06));
    float exposed=smoothstep(.18,.89, max(1.-n.y,survey.y));
    float maxOptical=smoothstep(.5,.79,dot(diffuseColor.rgb,vec3(.22,.72,.06)));
    float broadTone=mix(.74,1.32,fine)*mix(.87,1.14,relief);
    float surveyTone=mix(.79,1.30,grain)*mix(.99,.84,exposed);
    diffuseColor.rgb*=mix(broadTone,surveyTone,survey.x);
    float groundJoin=1.-smoothstep(51.,210.,max(abs(summitPos.x),abs(summitPos.z)));
    vec3 nearGround=vec3(.173,.157,.13)*mix(.67,1.44,fine);
    diffuseColor.rgb=mix(diffuseColor.rgb,nearGround,groundJoin);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.67,.72,.76),maxOptical*.32*(1.-groundJoin));
   `);
 };
 return material;
}

const keys=new Set(),pos=new T.Vector3(),vel=new T.Vector2(),joy=new T.Vector2();
const direction=$('#direction'),marker=new T.Group();
const steps=[{x:-1.4,z:2.7,text:'穿过帐篷间的碎石小径'},
 {x:-.75,z:-3.9,text:'走到营帐旁，继续向冰川方向'},
 {x:0,z:-11.5,text:'抵达冰川观察点'}];
let doc,heights,footprints,goal=0,auto=false,yaw=0,pitch=.02,travel=0,last=0,ground,drawn=0;
const campAngle=1.35;
function campPoint(x,z){
 const c=Math.cos(campAngle),s=Math.sin(campAngle);
 return [doc.coreCenter[0]+c*x-s*z,doc.coreCenter[1]+s*x+c*z];
}
function clear(){keys.clear();joy.set(0,0);$('#stick div').style.transform='';}
function checkInside(p,x,z){
 const dx=x-p.x,dz=z-p.z,c=Math.cos(p.angle),s=Math.sin(p.angle);
 return Math.abs(c*dx-s*dz)<p.w+.19&&Math.abs(s*dx+c*dz)<p.l+.19;
}
function placeMarker(){
 const target=steps[goal];
 if(!target){marker.visible=false;$('#objective').textContent='已到达冰川观察点';return;}
 const [x,z]=campPoint(target.x,target.z);
 marker.visible=true;
 marker.position.set(x,ground(x,z),z);
 $('#objective').textContent=target.text;
}
function useAuto(value){
 auto=value;
 $('#guide').textContent=value?'暂停行进':'沿路线行进';
}
function restart(){
 const [x,z]=campPoint(1,9.2);
 pos.set(x,ground(x,z)+1.62,z);
 yaw=-campAngle-.08;pitch=.038;
 travel=0;goal=0;vel.set(0,0);clear();useAuto(false);placeMarker();
}
function move(dx,dz){
 const allow=(x,z)=>{
  return Math.hypot(x-doc.coreCenter[0],z-doc.coreCenter[1])<doc.playRadius&&
   Math.abs(ground(x,z)-ground(pos.x,pos.z))<.20&&
   !footprints.some(p=>checkInside(p,x,z));
 };
 const x=pos.x,z=pos.z;
 if(allow(x+dx,z))pos.x+=dx;
 if(allow(pos.x,z+dz))pos.z+=dz;
 travel+=Math.hypot(pos.x-x,pos.z-z);
}
function resize(){
 camera.aspect=innerWidth/innerHeight;
 camera.updateProjectionMatrix();
 renderer.setSize(innerWidth,innerHeight);
}
addEventListener('resize',resize);resize();

try{
 doc=await fetch('assets/survey.json').then(r=>r.json());
 const loader=new T.TextureLoader();
 const [h,mountainPos,mountainUV,mountainIndices,surveyDetail,rock,rockNormal,nylon,mountainTexture,flysheet,central]=await Promise.all([
  read('elevation.bin',Float32Array),read('mountains.bin',Float32Array),
  read('mountains-uv.bin',Float32Array),read('mountains-indices.bin',Uint32Array),read('mountains-survey.bin',Uint8Array),
  ...['rock','rock-normal','nylon','mountains','flysheet','central'].map(name=>loader.loadAsync('assets/'+name+'.webp')),
 ]);
 heights=h;
 for(const t of [rock,rockNormal,nylon]){
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 }
 central.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 for(const t of [rock,nylon,mountainTexture,flysheet,central])t.colorSpace=T.SRGBColorSpace;
 ground=(x,z)=>{
  const u=T.MathUtils.clamp((x+56)*2,0,223.999),v=T.MathUtils.clamp((z+56)*2,0,223.999);
  const i=Math.floor(u),j=Math.floor(v),a=j*225+i,dx=u-i,dz=v-j;
  // Same diagonal as the two triangles in the rendering mesh.
  if(dx+dz<1)return heights[a]+dx*(heights[a+1]-heights[a])+dz*(heights[a+225]-heights[a]);
  const b=a+226;
  return heights[b]+(1-dx)*(heights[b-1]-heights[b])+(1-dz)*(heights[b-225]-heights[b]);
 };
 const near=new T.Mesh(terrain(heights,doc.grid,doc.sizeM,0),envMaterial(rock,rockNormal));
 near.receiveShadow=true;scene.add(near);
 if (mountainPos.length / 3 * 2 !== surveyDetail.length) throw new Error('营地地形数据不完整');
 const backdropGeometry=geom(mountainPos,mountainIndices,mountainUV);
 backdropGeometry.setAttribute('surveyDetail',new T.BufferAttribute(surveyDetail,2,true));
 const mountains=new T.Mesh(backdropGeometry,mountainMaterial(mountainTexture,rock,central));
 scene.add(mountains);
 sun.target.position.set(doc.coreCenter[0],0,doc.coreCenter[1]);
 sun.position.copy(sun.target.position).add(new T.Vector3(-28,46,30));
 footprints=buildCampTents(scene,ground,campPoint,campAngle,nylon,flysheet);
 scatterDebris(scene,ground,doc.coreCenter,footprints,rock);
 const stake=new T.Mesh(new T.CylinderGeometry(.025,.025,.95,8),new T.MeshBasicMaterial({color:0x67553b}));
 stake.position.y=.47;marker.add(stake);
 const flag=new T.Mesh(new T.PlaneGeometry(.27,.19),new T.MeshBasicMaterial({color:0xe29439,side:T.DoubleSide}));
 flag.position.set(.13,.83,0);marker.add(flag);scene.add(marker);
 restart();
 $('#loading').hidden=true;$('#guide').disabled=false;canvas.dataset.ready='true';
 requestAnimationFrame(frame);
}catch(error){
 $('#loading').textContent='载入失败：'+error.message;
 throw error;
}

$('#about').onclick=()=>{useAuto(false);clear();$('#credits').showModal();};
$('#close').onclick=()=>$('#credits').close();
$('#guide').onclick=()=>{if(goal>=steps.length)restart();useAuto(!auto);};
$('#reset').onclick=()=>{if(ground)restart();};
function frame(now){
 const dt=Math.min((now-(last||now))/1000,.04);last=now;
 const tx=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)+joy.x;
 const tz=(keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0)-joy.y;
 const [xGoal,zGoal]=goal<steps.length?campPoint(steps[goal].x,steps[goal].z):[null,null];
 if(tx||tz){
  useAuto(false);
  vel.set(Math.cos(yaw)*tx-Math.sin(yaw)*tz,-Math.sin(yaw)*tx-Math.cos(yaw)*tz);
 }else if(auto&&xGoal!==null){
  vel.set(xGoal-pos.x,zGoal-pos.z);
  const want=Math.atan2(-vel.x,-vel.y);
  yaw+=T.MathUtils.euclideanModulo(want-yaw+Math.PI,Math.PI*2)*dt*1.9-Math.PI*dt*1.9;
 }else vel.set(0,0);
 if(vel.lengthSq()>0){vel.normalize().multiplyScalar(dt*1.32);move(vel.x,vel.y);}
 if(xGoal!==null&&Math.hypot(xGoal-pos.x,zGoal-pos.z)<.7){
  goal++;placeMarker();if(goal>=steps.length)useAuto(false);
 }
 pos.y=T.MathUtils.damp(pos.y,ground(pos.x,pos.z)+1.62,12,dt);
 camera.position.copy(pos);camera.rotation.set(pitch,yaw,0);
 sky.position.copy(camera.position);
 if((drawn++%8)===0){
  direction.textContent=Math.round(T.MathUtils.euclideanModulo(-T.MathUtils.radToDeg(yaw),360))%360+'°';
  canvas.dataset.position=pos.toArray().map(v=>v.toFixed(3)).join(',');
  canvas.dataset.yaw=yaw.toFixed(3);
  canvas.dataset.distance=travel.toFixed(2);
  canvas.dataset.goal=String(goal);
 }
 renderer.render(scene,camera);requestAnimationFrame(frame);
}

const moveKeys=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'];
window.addEventListener('keydown',e=>{
 const key=e.key.toLowerCase();
 if(!$('#credits').open&&moveKeys.includes(key)){e.preventDefault();keys.add(key);}
});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>{clear();useAuto(false);});
document.addEventListener('visibilitychange',()=>{if(document.hidden){clear();useAuto(false);}});
let drag;
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];};
canvas.onpointermove=e=>{
 if(!drag)return;
 yaw-=(e.clientX-drag[0])*.006;
 pitch=T.MathUtils.clamp(pitch+(e.clientY-drag[1])*.004,-.95,1.05);
 drag=[e.clientX,e.clientY];
};
canvas.onlostpointercapture=()=>{drag=null;};
const joystick=$('#stick');
function slide(e){
 const b=joystick.getBoundingClientRect(),range=b.width*.31;
 joy.set(e.clientX-b.x-b.width*.5,e.clientY-b.y-b.height*.5).divideScalar(range).clampLength(0,1);
 joystick.firstElementChild.style.transform=`translate(${joy.x*range}px,${joy.y*range}px)`;
}
joystick.onpointerdown=e=>{joystick.setPointerCapture(e.pointerId);slide(e);};
joystick.onpointermove=e=>{if(joystick.hasPointerCapture(e.pointerId))slide(e);};
joystick.onlostpointercapture=()=>{joy.set(0,0);joystick.firstElementChild.style.transform='';};
