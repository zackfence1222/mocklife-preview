import {MASSIF_HERO} from './destination-view.mjs?build=massif-k3-20261110';
import {placePanoramaSummit} from './massif-observer.mjs?build=massif-observation-2';
import {MASSIF_SURROUND_PREVIEW} from './massif-opening-preview.mjs?build=massif-observation-3';

const sides={north:'',east:'rotateY(-90deg)',south:'rotateY(180deg)',west:'rotateY(90deg)',up:'rotateX(-90deg)',down:'rotateX(90deg)'};
const clamp=(value,lo,hi)=>Math.max(lo,Math.min(hi,value));
const rad=Math.PI/180;

// Return the face intersected by a screen ray, starting with the centre of the lens.
function visibleFaces(yaw,pitch,fov,width,height){
 const spread=Math.tan(fov*rad/2),length=Math.max(1,width,height);
 const a=yaw*rad,b=pitch*rad,faces=new Set();
 for(const [sx,sy] of [[0,0],[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]]){
  const side=sx*spread*width/length,vertical=sy*spread*height/length;
  const forward=Math.cos(b)-vertical*Math.sin(b),east=side*Math.cos(a)+forward*Math.sin(a);
  const north=forward*Math.cos(a)-side*Math.sin(a),up=Math.sin(b)+vertical*Math.cos(b);
  const largest=Math.max(Math.abs(east),Math.abs(north),Math.abs(up));
  faces.add(largest===Math.abs(up)?(up>0?'up':'down'):largest===Math.abs(east)?(east>0?'east':'west'):(north>0?'north':'south'));
 }
 return [...faces];
}

export function mountMassifPanorama(host,onReleased){
 const summit=host.querySelector('[data-massif-summit]');
 const surface=document.createElement('div');
 surface.tabIndex=0;surface.setAttribute('role','region');surface.setAttribute('aria-label','环视珠峰群山，拖动或使用方向键观察，双指缩放');
 surface.style.cssText='position:absolute;inset:0;overflow:hidden;touch-action:none;pointer-events:auto;outline-offset:-4px;';
 const cube=document.createElement('div');
 cube.style.cssText='position:absolute;left:50%;top:50%;width:0;height:0;transform-style:preserve-3d;pointer-events:none;visibility:hidden;';
 cube.style.setProperty('--massif-quick-faces',`url("${MASSIF_SURROUND_PREVIEW}")`);
 const faces=new Map();
 Object.entries(sides).forEach(([side,rotation],i)=>{
  const panel=document.createElement('div');
  panel.style.cssText=`position:absolute;left:-512.25px;top:-512.25px;width:1024.5px;height:1024.5px;backface-visibility:hidden;transform:${rotation} translateZ(-512px);background-image:var(--massif-quick-faces);background-size:300% 200%;background-position:${(i%3)*50}% ${Math.floor(i/3)*100}%;`;
  faces.set(side,{panel,status:'small'});cube.append(panel);
 });
 const readyImage=new Image();readyImage.src=MASSIF_SURROUND_PREVIEW;
 // Decode the embedded sheet while the high-detail opening and globe use the network.
 readyImage.decode().catch(()=>{});
 surface.append(cube);host.append(surface);
 const abort=new AbortController(),pointers=new Map();
 const listen=(name,fn,opt={})=>surface.addEventListener(name,fn,{...opt,signal:abort.signal});
 let bearing=MASSIF_HERO.heading,tilt=MASSIF_HERO.pitch,fov=MASSIF_HERO.fov,exploring=false,revision=0,frame=0,fetching=0;
 function refine(){
  if(!exploring||abort.signal.aborted)return;
  for(const side of visibleFaces(bearing,tilt,fov,surface.clientWidth,surface.clientHeight)){
   const face=faces.get(side);if(fetching>=2)break;if(face.status!=='small')continue;
   face.status='loading';fetching++;
   const image=new Image();image.alt='';image.draggable=false;image.decoding='async';image.fetchPriority=fetching===1?'high':'low';
   image.style.cssText='display:block;width:100%;height:100%;max-width:none;';
   image.src=new URL(`./assets/massif-preview/${side}.webp`,import.meta.url).href;
   image.decode().then(()=>{if(!abort.signal.aborted){face.panel.append(image);face.status='ready';}})
    .catch(()=>{face.status='failed';}).finally(()=>{fetching--;if(!abort.signal.aborted)refine();});
  }
 }
 function render(){
  frame=0;if(!exploring||abort.signal.aborted)return;
  const depth=Math.max(surface.clientWidth,surface.clientHeight)/(2*Math.tan(fov*rad/2));
  surface.style.perspective=`${depth}px`;
  cube.style.transform=`translateZ(${depth}px) rotateX(${tilt}deg) rotateY(${bearing}deg)`;
  cube.style.visibility='visible';surface.dataset.panoramaReady='true';
  placePanoramaSummit(summit,surface.clientWidth,surface.clientHeight,bearing,tilt,fov);
  refine();
 }
 function repaint(){if(!frame&&exploring)frame=requestAnimationFrame(render);}
 function change(dYaw=0,dPitch=0,scale=1){
  exploring=true;revision++;bearing=(bearing+dYaw+360)%360;tilt=clamp(tilt+dPitch,-85,85);fov=clamp(fov*scale,36,78);repaint();
 }
 function distance(){if(pointers.size!==2)return 0;const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y);}
 listen('pointerdown',e=>{
  if(e.button!==0||pointers.size>=2)return;
  surface.focus({preventScroll:true});pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});surface.setPointerCapture(e.pointerId);
 });
 listen('pointermove',e=>{
  const old=pointers.get(e.pointerId);if(!old)return;
  const d=distance(),dx=e.clientX-old.x,dy=e.clientY-old.y;if(dx===0&&dy===0)return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===1){const angular=fov/Math.max(surface.clientWidth,surface.clientHeight);change(-dx*angular*1.5,dy*angular*1.5);}
  else if(d>1)change(0,0,d/Math.max(1,distance()));
 });
 for(const name of ['pointerup','pointercancel','lostpointercapture'])listen(name,e=>{
  if(pointers.delete(e.pointerId)&&pointers.size===0)onReleased?.();
 });
 listen('wheel',e=>{e.preventDefault();change(0,0,Math.exp(clamp(e.deltaY,-400,400)*.001));},{passive:false});
 listen('keydown',e=>{
  const input={ArrowLeft:[-7,0,1],ArrowRight:[7,0,1],ArrowUp:[0,5,1],ArrowDown:[0,-5,1],'+':[0,0,.85],'-':[0,0,1.15]}[e.key];
  if(!input)return;e.preventDefault();change(...input);
 });
 window.addEventListener('blur',()=>pointers.clear(),{signal:abort.signal});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pointers.clear();},{signal:abort.signal});
 function reset(){
  exploring=false;revision++;bearing=MASSIF_HERO.heading;tilt=MASSIF_HERO.pitch;fov=MASSIF_HERO.fov;cube.style.visibility='hidden';
  placePanoramaSummit(summit,surface.clientWidth,surface.clientHeight,bearing,tilt,fov);
 }
 const resize=new ResizeObserver(repaint);resize.observe(surface);
 return {isExploring:()=>exploring,isHolding:()=>pointers.size>0,getPose:()=>({bearing,pitch:tilt,fov,revision}),reset,
  destroy(){abort.abort();resize.disconnect();pointers.clear();if(frame)cancelAnimationFrame(frame);surface.remove();}};
}
