// A single copy of the south-col alignment feeds both scales. x is east, z is south.
const cap=(x,a,b)=>Math.max(a,Math.min(b,x));
const wideCameraM = 240;
export function formatRouteDistance(metres) {
 return metres >= 1000 ? (metres / 1000).toFixed(1) + '\u00A0km' : Math.round(metres) + '\u00A0m';
}
export function remainingRouteLabel(journey) {
 const returning = journey.phase === 'back' || journey.phase === 'summit';
 return (returning ? '沿线回营 ' : '沿线至顶 ') + formatRouteDistance(journey.routeDistances.remainingSurfaceM);
}
function routeBounds(map) {
 const first = map.points[0];
 let minX = first.x, maxX = first.x, minZ = first.z, maxZ = first.z;
 for (const p of map.points) {
  minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
  minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
 }
 if (map.peak) {
  minX = Math.min(minX, map.peak.x); maxX = Math.max(maxX, map.peak.x);
  minZ = Math.min(minZ, map.peak.z); maxZ = Math.max(maxZ, map.peak.z);
 }
 return {minX, maxX, minZ, maxZ};
}
function boundsWithPlayer(bounds, x, z) {
 const minX = Math.min(bounds.minX, x), maxX = Math.max(bounds.maxX, x);
 const minZ = Math.min(bounds.minZ, z), maxZ = Math.max(bounds.maxZ, z);
 return {x: (minX + maxX) / 2, z: (minZ + maxZ) / 2, widthM: maxX - minX, depthM: maxZ - minZ};
}
export function localMapFrame(bounds, status) {
 const {journey, position, zoom} = status;
 // At tent-aisle scale a four-metre bend should cover several screen pixels.
 const localM = journey.campPath?.mode==='camp' ? 19 : journey.campPath?.mode==='rejoin' ? cap(journey.acrossM*1.12+10,26,84) :
   cap(Math.max(journey.attached ? 27 : 84, journey.acrossM * 1.28 + 24), 26, 20000);
 const full = boundsWithPlayer(bounds, position[0], position[2]);
 // Keep the route legible once it fits. The surrounding scene can continue up to orbit.
 const fullM = Math.max(localM, Math.hypot(full.widthM, full.depthM) * .65);
 const cameraSpanM = Math.max(0, zoom - 8) * .9;
 const radiusM = Math.min(fullM, localM + cameraSpanM);
 const t = cap((cameraSpanM / Math.max(localM, fullM - localM) - .20) / .80, 0, 1);
 const blend = t * t * (3 - 2 * t);
 return {x: position[0] + (full.x - position[0]) * blend,
         z: position[2] + (full.z - position[2]) * blend, radiusM};
}
export function mapScaleBar(pixelsPerMetre, maxWidthPx) {
 const targetM = maxWidthPx / pixelsPerMetre;
 const magnitude = 10 ** Math.floor(Math.log10(targetM));
 const unit = [5, 2.5, 2, 1].find(n => n * magnitude <= targetM);
 const metres = (unit ?? 1) * magnitude;
 return {metres, pixels: metres * pixelsPerMetre};
}
function index(points,s){let l=0,r=points.length-1;while(l+1<r){const m=(l+r)>>1;if(points[m].stationM<=s)l=m;else r=m;}return l;}
function at(p,s){let a=index(p,s),v=p[a],w=p[a+1],t=cap((s-v.stationM)/(w.stationM-v.stationM||1),0,1);return {x:v.x+t*(w.x-v.x),z:v.z+t*(w.z-v.z)};}
const reliefUrl=new URL('./assets/traverse-ground/route-relief.webp?build=khumbu-field-30',import.meta.url);
function canvasView(canvas,cx,cz,scale){
 const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return null;
 const d=Math.min(2,window.devicePixelRatio||1),W=Math.round(w*d),H=Math.round(h*d);
 if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
 const c=canvas.getContext('2d');if(!c)return null;c.setTransform(W/w,0,0,H/h,0,0);c.clearRect(0,0,w,h);
 return {c,w,h,xy:p=>[w*.5+(p.x-cx)*scale,h*.5+(p.z-cz)*scale]};
}
function base(v,img,g){
 const {c,w,h,xy}=v;c.fillStyle='#2c4046';c.fillRect(0,0,w,h);
 if(img.complete&&img.naturalWidth&&g){
  const [x,y]=xy({x:g.minX,z:g.minZ}),[X,Y]=xy({x:g.maxX,z:g.maxZ});
  c.drawImage(img,x,y,X-x,Y-y);
 }
}
function trail(v,p,s,e,dash=false){
 if(e<=s)return;const {c,xy}=v;
 let [lastX,lastY]=xy(at(p,s));c.beginPath();c.moveTo(lastX,lastY);
 const lastIndex=index(p,e);
 for(let i=index(p,s)+1;i<=lastIndex;i++){
  const [x,y]=xy(p[i]);
  if(Math.abs(x-lastX)+Math.abs(y-lastY)<.65)continue;
  c.lineTo(x,y);lastX=x;lastY=y;
 }
 c.lineTo(...xy(at(p,e)));
 c.lineJoin='round';c.lineCap='round';c.setLineDash([]);c.strokeStyle='#182930bb';c.lineWidth=dash?2.4:3.7;c.stroke();
 c.setLineDash(dash?[2,3]:[]);c.strokeStyle=dash?'#d0dad0a6':'#f0d19a';c.lineWidth=dash?1.2:1.8;c.stroke();c.setLineDash([]);
}
function circle(c,x,y,r,stroke,fill){c.beginPath();c.arc(x,y,r,0,2*Math.PI);if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.lineWidth=1.3;c.strokeStyle=stroke;c.stroke();}}
function player(v,pos,yaw,size=1){const {c,xy}=v,[x,y]=xy({x:pos[0],z:pos[2]});c.save();c.translate(x,y);c.rotate(Math.PI-yaw);c.scale(size,size);
 c.beginPath();c.moveTo(0,-6.7);c.lineTo(4.4,4.3);c.lineTo(0,2.6);c.lineTo(-4.4,4.3);c.closePath();c.lineJoin='round';c.lineWidth=2.1;c.strokeStyle='#122931';c.stroke();c.fillStyle='#fffdf1';c.fill();c.restore();}
function chevron(v,a,b){const {c,xy}=v,[x,y]=xy(a),[xx,yy]=xy(b);if(Math.hypot(xx-x,yy-y)<1.5)return;c.save();c.translate(x,y);c.rotate(Math.atan2(yy-y,xx-x));c.beginPath();c.moveTo(-2.8,-2.8);c.lineTo(1.1,0);c.lineTo(-2.8,2.8);c.strokeStyle='#ffe3aa';c.lineWidth=1.55;c.stroke();c.restore();}
function campTrail(v,points){
 const {c,xy}=v;c.beginPath();c.moveTo(...xy(points[0]));
 for(const point of points.slice(1))c.lineTo(...xy(point));
 c.lineJoin='round';c.lineCap='round';c.strokeStyle='#172a30';c.lineWidth=4.5;c.stroke();c.strokeStyle='#ffda94';c.lineWidth=2.1;c.stroke();
 // The arrow just beyond the first turn shows which side of the obstacle to take.
 // On a straight leg it simply shows travel direction ahead of the player.
 const a=points[1],b=points[2]||a;
 if(points.length>2&&Math.hypot(a.x-points[0].x,a.z-points[0].z)<22){
  const fraction=Math.min(.65,4/(Math.hypot(b.x-a.x,b.z-a.z)||1));
  chevron(v,{x:a.x+(b.x-a.x)*fraction,z:a.z+(b.z-a.z)*fraction},b);
 }else{
  const start=points[0],span=Math.hypot(a.x-start.x,a.z-start.z),t=Math.min(.58,10/(span||1));
  chevron(v,{x:start.x+(a.x-start.x)*t,z:start.z+(a.z-start.z)*t},a);
 }
}
const north=(c,x,y)=>{c.save();c.textAlign='center';c.font='bold 9px system-ui';c.fillStyle='#f0f1e9';c.shadowBlur=2;c.shadowColor='#152d36';c.fillText('N',x,y);c.restore();};
// The transfer traces the same registered polyline and shaded-relief map as the walking compass.
export function stageRelief(){const img=new Image();img.decoding='async';img.src=reliefUrl;return img;}
export function drawStageLeg(canvas,map,img,leg,fraction,pins=[]){
 const subset=map.points.slice(index(map.points,leg.start),index(map.points,leg.end)+2);
 const bounds=routeBounds({points:subset}),box=boundsWithPlayer(bounds,subset[0].x,subset[0].z);
 const scale=Math.min((canvas.clientWidth-46)/Math.max(box.widthM,100),(canvas.clientHeight-36)/Math.max(box.depthM,100));
 if(scale<=0)return;
 const v=canvasView(canvas,box.x,box.z,scale);if(!v)return;
 base(v,img,map.reliefBounds);
 const p=map.points,n=leg.start+(leg.end-leg.start)*fraction;
 trail(v,p,leg.start,leg.end,true);trail(v,p,leg.start,n);
 for(const m of leg.stops??[leg.start,leg.end])circle(v.c,...v.xy(at(p,m)),4.5,'#f2e7c9','#304449');
 const basin=map.stations.find(s=>s.id==='c2');
 if(basin&&basin.stationM>leg.start&&basin.stationM<leg.end){const [x,y]=v.xy(basin),c=v.c;
   circle(c,x,y,2.4,'#e6d9bf','#425650');c.font='11px system-ui';c.textAlign='center';
   const tx=cap(x,25,v.w-25),ty=cap(y-9,14,v.h-5);c.lineWidth=2.8;c.strokeStyle='#203339';c.strokeText('西冰斗',tx,ty);c.fillStyle='#eee5d3';c.fillText('西冰斗',tx,ty);}
 circle(v.c,...v.xy(at(p,n)),3,'#fbefcf','#ffe1a4');north(v.c,v.w-13,15);
 const c=v.c;c.font='600 12px system-ui';c.lineWidth=2.8;c.lineJoin='round';
 for(const pin of pins){const [x,y]=v.xy(at(p,pin.s)),w=c.measureText(pin.label).width;
   const tx=cap(x<=v.w/2?x+8:x-w-8,4,v.w-w-4),ty=cap(y<24?y+15:y-7,14,v.h-4);
   c.textAlign='left';c.strokeStyle='#273b42';c.strokeText(pin.label,tx,ty);c.fillStyle='#fff1d1';c.fillText(pin.label,tx,ty);}
}
export function createRouteInstrument(root){
 const shell=document.createElement('div');shell.className='sc-instrument';shell.dataset.peakAvoid='';
 const btn=document.createElement('button');btn.type='button';btn.className='sc-mini';btn.dataset.cmd='route-map';btn.setAttribute('aria-label','查看全程路线');
 const cn=document.createElement('canvas');cn.setAttribute('aria-hidden','true');btn.append(cn);shell.append(btn);root.append(shell);
 const course=root.querySelector('.cwm-course');shell.append(course);
 const goal=course.querySelector('[data-read="goal"]');
 const distance=document.createElement('span');distance.className='sc-mini-distance';
 distance.dataset.peakAvoid='';distance.hidden=true;shell.append(distance);
 const img=new Image();img.decoding='async';img.src=reliefUrl;let previous=null,lastKey='';
 let boundedMap=null,bounds=null;
 function extent(map) {
  if(map!==boundedMap){boundedMap=map;bounds=routeBounds(map);}
  return bounds;
 }
 function render(map,status,force=false){
  if(!map||!status?.journey||btn.offsetWidth===0)return;
  const {journey:a,position:q,heading}=status,p=map.points,back=a.phase==='back',dir=back?-1:1;
  const wide=status.zoom>=wideCameraM;
  const active=a.phase==='out'||back;
  if(wide&&document.activeElement===course)btn.focus({preventScroll:true});
  course.hidden=!active||wide;course.disabled=Boolean(a.campPath?.waiting);distance.hidden=!active||!wide;
  const readout=wide?distance:goal;
  const label=status.descent?(status.descent.waypointLabel+'　'+formatRouteDistance(status.descent.waypointDistM)):wide?(a.stageName||remainingRouteLabel(a)):a.campPath?.waiting?a.goal:a.goal+'　'+(a.campPath?.complete===false?'约 ':'')+formatRouteDistance(a.leftM);
  if(readout.textContent!==label)readout.textContent=label;
  const frame=localMapFrame(extent(map),status),r=frame.radiusM;
  const pixelsPerMetre=cn.clientWidth*.49/r;
  const key=[Math.round(q[0]*3),Math.round(q[2]*3),Math.round(heading*80),Math.round(Math.log(r)*600),
   Math.round(frame.x*pixelsPerMetre*4),Math.round(frame.z*pixelsPerMetre*4),wide,a.phase,a.attached,a.targetStationM,
   a.campPath?.points?.[1]?.x.toFixed(1),a.campPath?.points?.[1]?.z.toFixed(1),cn.clientWidth].join('/');
  previous=[map,status];if(!force&&key===lastKey)return;lastKey=key;
  const v=canvasView(cn,frame.x,frame.z,pixelsPerMetre);if(!v)return;
  const {c,w,h,xy}=v;base(v,img,map.reliefBounds);
  const start=wide?0:Math.max(0,a.stationM-r*2.8),end=wide?p.at(-1).stationM:Math.min(p.at(-1).stationM,a.stationM+r*2.8);
  if(!wide&&a.campPath?.points?.length>1){
   if(a.campPath.mode==='rejoin'){trail(v,p,start,a.campPath.endStation,!back);trail(v,p,a.campPath.endStation,end,back);}
   else if(!back&&a.campPath.complete)trail(v,p,a.campPath.endStation,end);
   campTrail(v,a.campPath.points);
  }else{
   trail(v,p,start,a.stationM,!back);trail(v,p,a.stationM,end,back);
   const s=a.stationM+dir*r*.58;if(s>0&&s<p.at(-1).stationM)chevron(v,at(p,s),at(p,s+dir*Math.max(2,r*.09)));
  }
  const targetM=wide&&!a.stageName?(back?0:p.at(-1).stationM):a.targetStationM;
  if(Number.isFinite(targetM)){const [x,y]=xy(at(p,targetM));if(Math.hypot(x-w/2,y-h/2)<w*.44&&Math.abs(targetM-a.stationM)>2)circle(c,x,y,3,'#f4d595','#354a50');}
  // The nearest named camp remains a landmark when walking a little off its platform.
  const [playerX,playerY]=xy({x:q[0],z:q[2]});
  for(const stop of map.stations){if(!['base','c1','c2','c3','south-col'].includes(stop.id))continue;const [x,y]=xy(stop);
   if(Math.hypot(x-playerX,y-playerY)<9||Math.hypot(x-w/2,y-h/2)>w*.39)continue;
   c.beginPath();c.moveTo(x-3.5,y+2);c.lineTo(x,y-3);c.lineTo(x+3.5,y+2);c.closePath();c.strokeStyle='#d6dfd7';c.lineWidth=1;c.stroke();}
  player(v,q,heading,!wide&&a.campPath ? .78 : 1);north(c,w*.5,10);
  const {metres,pixels}=mapScaleBar(pixelsPerMetre,w*.24);
  const y=h-5;c.lineWidth=1;c.strokeStyle='#e0e6dd';c.beginPath();
  c.moveTo((w-pixels)/2,y-2);c.lineTo((w-pixels)/2,y);c.lineTo((w+pixels)/2,y);c.lineTo((w+pixels)/2,y-2);c.stroke();
  c.font='9px system-ui';c.fillStyle='#f0f1e9';c.textAlign='center';
  c.fillText(metres>=1000?(metres/1000)+' km':metres+' m',w/2,y-3);c.textAlign='start';
 }
 function updateMapZoom(cameraM) {
  if(!previous||!Number.isFinite(cameraM))return;
  const [map,status]=previous,old=status.zoom;
  if(cameraM===old||cameraM<=8&&old<=8)return;
  if(Math.abs(cameraM-old)<old*.006&&(cameraM>=wideCameraM)===(old>=wideCameraM))return;
  render(map,{...status,zoom:cameraM});
 }
 let overviewCache=null;
 function overview(canvas,map,v){
  if(!canvas||!map)return;overviewCache=[canvas,map,v];const p=map.points,b=map.reliefBounds;
  const full=boundsWithPlayer(extent(map),v.position[0],v.position[2]);
  const scale=Math.min((canvas.clientWidth-52)/Math.max(1,full.widthM),(canvas.clientHeight-66)/Math.max(1,full.depthM));const a=canvasView(canvas,full.x,full.z,scale);if(!a)return;
  const {c,xy,w,h}=a;base(a,img,b);const j=v.journey,back=j.phase==='back'||j.phase==='summit';trail(a,p,0,j.stationM,!back);trail(a,p,j.stationM,p.at(-1).stationM,back);
  const names={base:'大本营',c2:'西冰斗','face-foot':'洛子壁','south-col':'南坳'};
  const labels=map.stations.filter(q=>names[q.id]).map(q=>({...q,name:names[q.id]}));if(map.peak)labels.push({...map.peak,name:'珠峰'});
  const claimed=[];for(const q of labels){const [x,y]=xy(q);const e=q.name==='珠峰';circle(c,x,y,e?3.3:2.3,e?'#fff1c9':'#e6dbc1','#33484d');
   c.font=(e?'600 ':'')+'11px system-ui';const tw=c.measureText(q.name).width;
   for(const [dx,dy] of [[7,-6],[-tw-6,-6],[7,14],[-tw-6,14],[3,26]]){
    const l=cap(x+dx,4,w-tw-4),t=cap(y+dy,13,h-4),box=[l-1,t-12,l+tw+1,t+2];
    if(claimed.some(k=>k[0]<box[2]&&k[2]>box[0]&&k[1]<box[3]&&k[3]>box[1]))continue;claimed.push(box);
    c.lineWidth=2.7;c.lineJoin='round';c.strokeStyle='#22383b';c.strokeText(q.name,l,t);c.fillStyle=e?'#fff0ca':'#edf0e7';c.fillText(q.name,l,t);break;}
  }
  player(a,v.position,v.heading);north(c,w-15,18);
  const bar=mapScaleBar(scale,w*.17);c.fillStyle='#e0e6dd';c.fillRect(12,h-13,bar.pixels,1);
  c.font='10px system-ui';c.fillText(bar.metres>=1000?(bar.metres/1000)+' km':bar.metres+' m',12,h-18);
 }
 img.onload=()=>{if(previous)render(...previous,true);if(overviewCache&&overviewCache[0].isConnected)overview(...overviewCache);};
 const ro=new ResizeObserver(()=>{if(previous)render(...previous,true);if(overviewCache&&overviewCache[0].isConnected)overview(...overviewCache);});ro.observe(root);
 return {render,updateMapZoom,overview,dispose(){ro.disconnect();img.onload=null;overviewCache=previous=null;}};
}
