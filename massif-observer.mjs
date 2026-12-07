import {MASSIF_VIEW} from './massif-view-data.mjs?build=massif-k3-20261110';
import {MASSIF_SUMMIT,MASSIF_EYE_ALTITUDES,MASSIF_ORBIT_RADII} from './massif-observation-data.mjs?build=massif-observation-2';

const radians=Math.PI/180;
const metresPerLat=6371008.8*radians;
const metresPerLon=metresPerLat*Math.cos(28*radians);
const orbitRadius=MASSIF_VIEW.range*Math.cos(MASSIF_VIEW.pitch*radians);
const originalHeading=MASSIF_VIEW.heading*radians;
const focusLon=MASSIF_VIEW.eye[0]+orbitRadius*Math.sin(originalHeading)/metresPerLon;
const focusLat=MASSIF_VIEW.eye[1]+orbitRadius*Math.cos(originalHeading)/metresPerLat;
const focusHeight=MASSIF_VIEW.eye[2]+MASSIF_VIEW.range*Math.sin(MASSIF_VIEW.pitch*radians);
const wrap=angle=>((angle%360)+360)%360;
const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));

export function massifOrbitCamera(bearing,look,fov,facingOffset=0){
 const degrees=wrap(bearing),at=Math.floor(degrees),t=degrees-at;
 const height=MASSIF_EYE_ALTITUDES[at]*(1-t)+MASSIF_EYE_ALTITUDES[(at+1)%360]*t;
 const direction=degrees*radians;
 const sampledRadius=MASSIF_ORBIT_RADII[at]*(1-t)+MASSIF_ORBIT_RADII[(at+1)%360]*t;
 // Keep the camera well clear of nearby slopes at every azimuth. The view
 // angle is independent, so orbiting and inspecting the sky or valley can be combined.
 return {lon:focusLon-sampledRadius*Math.sin(direction)/metresPerLon,
  lat:focusLat-sampledRadius*Math.cos(direction)/metresPerLat,height,orbitBearing:degrees,bearing:wrap(degrees+facingOffset),fov,
  pitch:clamp(Math.atan2(focusHeight-height,sampledRadius)/radians+look,-85,85)};
}

function summitProjection(bearing,pitch,fov){
 const elevation=MASSIF_SUMMIT.elevation*radians,heading=(MASSIF_SUMMIT.bearing-bearing)*radians;
 const east=Math.cos(elevation)*Math.sin(heading),ahead=Math.cos(elevation)*Math.cos(heading),up=Math.sin(elevation);
 const tilt=pitch*radians,depth=ahead*Math.cos(tilt)+up*Math.sin(tilt);
 if(depth<=0)return null;
 const scale=.5/(Math.tan(fov*radians/2)*depth);
 return {x:east*scale,y:-(up*Math.cos(tilt)-ahead*Math.sin(tilt))*scale};
}

export function openingSummitMarkup(){
 const point=summitProjection(MASSIF_VIEW.heading,MASSIF_VIEW.pitch,MASSIF_VIEW.fov);
 const where=p=>`calc(50% + max(100cqw,100cqh) * ${p.toFixed(7)})`;
 return `<span data-massif-summit aria-hidden="true" style="position:absolute;left:${where(point.x)};top:${where(point.y)};z-index:2;pointer-events:none;line-height:1"><i style="position:absolute;left:-3px;top:-3px;width:6px;height:6px;border-radius:50%;background:#f1d294;box-shadow:0 0 0 2px #39332968"></i><span style="position:absolute;left:8px;top:-9px;padding:4px 6px;color:#faf4df;background:#172b36c9;border-radius:3px;font:500 10px/1 system-ui;white-space:nowrap">珠峰</span></span>`;
}

export function placePanoramaSummit(marker,width,height,bearing,pitch,fov){
 if(!marker)return;
 const p=summitProjection(bearing,pitch,fov),size=Math.max(width,height);
 const x=p?width/2+size*p.x:-100,y=p?height/2+size*p.y:-100;
 marker.hidden=x<3||x>width-3||y<3||y>height-3;
 if(marker.hidden)return;
 marker.style.left=`${x}px`;marker.style.top=`${y}px`;
 const text=marker.lastElementChild;
 text.style.left=x>width-46?'auto':'8px';text.style.right=x>width-46?'8px':'auto';
}

export function mountMassifOrbit(canvas,{active,draw}){
 const abort=new AbortController(),pointers=new Map();
 let bearing=MASSIF_VIEW.heading,look=0,fov=MASSIF_VIEW.fov,facingOffset=0;
 const update=()=>draw(massifOrbitCamera(bearing,look,fov,facingOffset));
 function turn(delta){
  if(!facingOffset){bearing=wrap(bearing+delta);return;}
  // A look begun at the fixed west station continues from that exact sightline.
  // Reaching the original facing through the player's own gesture resumes the orbit.
  const next=facingOffset+delta;
  if(next*facingOffset<=0||Math.abs(next)>=360){bearing=wrap(bearing+next%360);facingOffset=0;}
  else facingOffset=next;
 }
 const stop=e=>{e.preventDefault();e.stopImmediatePropagation();};
 function listen(name,fn){canvas.addEventListener(name,fn,{capture:true,passive:false,signal:abort.signal});}
 function span(){if(pointers.size!==2)return null;const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y);}
 function zoom(scale){fov=clamp(fov*scale,36,78);}
 listen('pointerdown',event=>{
  if(!active()||event.button!==0)return;stop(event);
  if(pointers.size>=2)return;
  pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});canvas.focus({preventScroll:true});canvas.setPointerCapture(event.pointerId);
 });
 listen('pointermove',event=>{
  const old=pointers.get(event.pointerId);if(!old||!active())return;stop(event);
  const previous=span(),dx=event.clientX-old.x,dy=event.clientY-old.y;
  pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  if(previous!==null){zoom(previous/Math.max(1,span()));}
  else{const degrees=fov/Math.max(canvas.clientWidth,canvas.clientHeight);turn(-dx*degrees*1.65);look=clamp(look+dy*degrees*1.3,-78,78);}
  update();
 });
 for(const event of ['pointerup','pointercancel'])listen(event,e=>{if(!pointers.has(e.pointerId))return;stop(e);pointers.delete(e.pointerId);});
 listen('lostpointercapture',e=>pointers.delete(e.pointerId));
 listen('wheel',event=>{if(!active())return;stop(event);zoom(Math.exp(clamp(event.deltaY*(event.deltaMode===1?16:1),-400,400)*.0015));update();});
 listen('keydown',event=>{
  if(!active())return;
  const steps={ArrowLeft:[-7,0,1],ArrowRight:[7,0,1],ArrowUp:[0,5,1],ArrowDown:[0,-5,1],'+':[0,0,.85],'=':[0,0,.85],'-':[0,0,1.15]}[event.key];
  if(!steps)return;stop(event);turn(steps[0]);look=clamp(look+steps[1],-78,78);zoom(steps[2]);update();
 });
 function clear(){pointers.clear();}
 window.addEventListener('blur',clear,{signal:abort.signal});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();},{signal:abort.signal});
 return {clear,adopt(pose){
  clear();bearing=MASSIF_VIEW.heading;look=pose.pitch-MASSIF_VIEW.pitch;fov=pose.fov;
  facingOffset=wrap(pose.bearing-MASSIF_VIEW.heading+180)-180;update();
 },reset(){clear();bearing=MASSIF_VIEW.heading;look=0;fov=MASSIF_VIEW.fov;facingOffset=0;},destroy(){clear();abort.abort();}};
}
