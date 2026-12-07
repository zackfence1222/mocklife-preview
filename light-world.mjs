import {globeRegionsFor,isGlobePointDiscovered} from './globe-layout.mjs?build=v21.2-20261105-route-stories';
import {catalogNeighborhoods,explorationDisclosure,layoutExplorationMarkers} from './globe-exploration.mjs?build=khumbu-field-30';

const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const longitude=value=>((value+180)%360+360)%360-180;
const maxTextureWidth=4096;
const earthUrl=new URL('./assets/world/earth-blue-marble-4096.webp',import.meta.url).href;

// NASA Blue Marble uses a 2:1 equirectangular grid. All panning, zooming and
// landmark projection use the same scale, including across the dateline.
export function lightWorldProjection(point,camera,width,height){
 const scale=camera.worldWidth/360;
 return {x:width/2+longitude(point.lon-camera.lon)*scale,y:height/2-(point.lat-camera.lat)*scale};
}
export function lightWorldCoordinate(screen,camera,width,height){
 const scale=camera.worldWidth/360;
 return {lon:longitude(camera.lon+(screen.x-width/2)/scale),lat:camera.lat-(screen.y-height/2)/scale};
}
function imageExtent(width,height){
 const min=Math.max(width,2*height);
 return {min,max:Math.max(min,maxTextureWidth)};
}
function bound(camera,width,height){
 const extent=imageExtent(width,height),worldWidth=clamp(camera.worldWidth,extent.min,extent.max);
 const maxLat=Math.max(0,90-height*180/worldWidth);
 return {lon:longitude(camera.lon),lat:clamp(camera.lat,-maxLat,maxLat),worldWidth};
}

// Keep the geographic point from "from" beneath "to", including a pinch
// with a moving midpoint. Polar limits take precedence over pointer anchoring.
export function lightWorldGesture(camera,from,to,factor,width,height){
 const here=lightWorldCoordinate(from,camera,width,height);
 const extent=imageExtent(width,height),worldWidth=clamp(camera.worldWidth*factor,extent.min,extent.max);
 const pxToDegrees=360/worldWidth;
 return bound({lon:here.lon-(to.x-width/2)*pxToDegrees,lat:here.lat+(to.y-height/2)*pxToDegrees,worldWidth},width,height);
}

export function mountLightWorld(host,options={}){
 if(!host||!Array.isArray(options.points))throw TypeError('平面浏览需要容器与地点坐标');
 const doc=host.ownerDocument,win=doc.defaultView;
 const css=new URL('./light-world.css?build=v21.2-20261105-route-stories',import.meta.url).href;
 if(!doc.querySelector('link[href="'+css+'"]')){
  const link=doc.createElement('link');link.rel='stylesheet';link.href=css;doc.head.append(link);
 }
 const surface=doc.createElement('div');surface.className='light-world';surface.tabIndex=0;
 surface.setAttribute('role','region');surface.setAttribute('aria-label','世界地图，可拖动、双指缩放或用方向键与加减键浏览');
 const images=Array.from({length:3},()=>{
  const img=doc.createElement('img');img.className='light-world-image';img.alt='';img.draggable=false;img.width=1024;img.height=512;surface.append(img);return img;
 });
 const labels=doc.createElement('div');labels.className='light-world-labels';surface.append(labels);
 const imageStatus=doc.createElement('p');imageStatus.className='light-world-status';imageStatus.setAttribute('role','status');imageStatus.textContent='正在展开世界地图…';surface.append(imageStatus);
 host.replaceChildren(surface);
 const nodes=new Map(),pointers=new Map(),points=options.points;
 let hasPassport=options.hasPassport===true,selectedId=options.selectedId||null,paused=false,destroyed=false,frame=0;
 let width=0,height=0,rect,obstacles=[],eligible=[],regions=[],neighborhoods=[],neighbors=[],previousIds=[],previousGroups=[];
 let camera,expanded=null,down=null,suppressClick=false,moved=false;
 const abort=new AbortController(),listen=(el,type,fn,opt={})=>el.addEventListener(type,fn,{...opt,signal:abort.signal});
 function syncCatalog(){
  const allowed=points.filter(point=>isGlobePointDiscovered(point,hasPassport)&&Number.isFinite(point.lat)&&Number.isFinite(point.lon));
  eligible=allowed.map(point=>({...point,label:point.shortName||point.name||point.id}));
  regions=globeRegionsFor(eligible,{hasPassport});neighborhoods=catalogNeighborhoods(eligible,{hasPassport});expanded=null;
  if(!eligible.some(p=>p.id===selectedId))selectedId=eligible[0]?.id||null;
  previousGroups=[];previousIds=[];neighbors=[];
 }
 function measure(){
  rect=host.getBoundingClientRect();width=Math.max(1,rect.width||host.clientWidth);height=Math.max(1,rect.height||host.clientHeight);
  // Chrome belongs to the surrounding world screen. Sample its bounds only
  // when that screen lays out or changes destination, never on pointermove.
  const chrome=options.labelObstacles?.()||[];
  obstacles=Array.from(chrome).filter(Boolean).map(r=>({left:r.left-rect.left,top:r.top-rect.top,width:r.width,height:r.height}));
  if(camera)camera=bound(camera,width,height);
 }
 function getView(){return {...camera,selectedId,engine:'light',mode:overview()?'overview':'orbit'};}
 function overview(){return camera.worldWidth<=imageExtent(width,height).min*1.08;}
 function invalidate(){if(!frame&&!destroyed&&!paused)frame=win.requestAnimationFrame(draw);}
 function renderMarker(marker){
  let node=nodes.get(marker.id);
  if(!node){
   const button=doc.createElement('button');button.type='button';button.className='light-world-pin';button.dataset.lightPlace=marker.id;
   const label=doc.createElement('span');label.className='light-world-name';
   const title=doc.createElement('span'),nearby=doc.createElement('small');label.append(title,nearby);button.append(label);labels.append(button);
   node={button,label,title,nearby};nodes.set(marker.id,node);
  }
  node.marker=marker;
  const {button,label,title,nearby}=node,name=marker.label;
  button.dataset.kind=marker.type==='region'?'group':'place';button.dataset.selected=String(!!marker.selected);
  button.dataset.side=marker.labelSide;button.setAttribute('aria-label',name+(marker.type==='region'?'，浏览附近地点':'，地点预览')+(marker.labelSecondary?'，'+marker.labelSecondary:''));
  button.setAttribute('aria-pressed',String(!!marker.selected));
  button.style.transform='translate3d('+marker.x+'px,'+marker.y+'px,0)';
  if(title.textContent!==name)title.textContent=name;
  const second=options.onPlaceList?marker.labelSecondary||'':'';
  if(nearby.textContent!==second)nearby.textContent=second;
  nearby.hidden=!second;
  label.hidden=!marker.showLabel;
 }
 function draw(){
  frame=0;if(destroyed||paused)return;
  const st=camera.worldWidth/1024,topleft=lightWorldProjection({lon:-180,lat:90},camera,width,height);
  for(let i=0;i<3;i++)images[i].style.transform='matrix('+st+',0,0,'+st+','+(topleft.x+(i-1)*camera.worldWidth)+','+topleft.y+')';
  const projected=[...eligible,...regions,...neighborhoods].map(point=>{
   const pos=lightWorldProjection(point,camera,width,height);
   return {...point,...pos,selected:point.id===selectedId,visible:pos.x>=-44&&pos.x<=width+44&&pos.y>=-44&&pos.y<=height+44};
  });
  const global=overview(),local=explorationDisclosure(projected,{range:global?6000000:0,previousGroups,expandedGroups:expanded?[expanded]:[]});
  const selected=global?projected.find(p=>p.selected&&p.visible):null;
  const candidates=selected?[selected,...local.points]:local.points;
  const layout=layoutExplorationMarkers(candidates,{width,height,obstacles,previousIds});
  previousGroups=local.groups;neighbors=layout.neighborIds;previousIds=layout.markers.map(p=>p.id);
  const kept=new Set(previousIds);for(const [id,node] of nodes)if(!kept.has(id)){node.button.remove();nodes.delete(id);}
  // Project to device-independent CSS coordinates once per animation frame.
  layout.markers.forEach(renderMarker);
 }
 function select(id,{detail=false}={}){
  const p=eligible.find(place=>place.id===id);if(!p||destroyed)return false;
  selectedId=id;expanded=null;measure();
  const extent=imageExtent(width,height);
  camera=bound({lat:p.lat,lon:p.lon,worldWidth:detail?extent.max:Math.max(camera.worldWidth,extent.min*1.45)},width,height);
  invalidate();return true;
 }
 function zoom(factor,anchor={x:width/2,y:height/2}){
  if(destroyed||paused)return false;
  camera=lightWorldGesture(camera,anchor,anchor,factor,width,height);invalidate();return true;
 }
 function setMode(mode){
  if(destroyed||paused)return false;
  if(mode!=='overview')return select(selectedId);
  camera=bound({...camera,worldWidth:imageExtent(width,height).min},width,height);expanded=null;invalidate();return true;
 }
 function activate(event){
  const button=event.target.closest?.('[data-light-place]');if(!button||paused||destroyed)return;
  if(event.detail&&suppressClick){event.preventDefault();return;}
  const marker=nodes.get(button.dataset.lightPlace)?.marker;if(!marker)return;
  if(marker.type==='region'){
   expanded=marker.id;const extent=imageExtent(width,height);
   camera=bound({lat:marker.lat,lon:marker.lon,worldWidth:marker.neighborhood?extent.max:Math.max(camera.worldWidth,extent.min*1.4)},width,height);
   invalidate();options.onRegion?.({region:marker.id,name:marker.name,ids:marker.ids});return;
  }
  if(marker.id===selectedId&&neighbors.length>1&&options.onPlaceList){options.onPlaceList([...neighbors]);return;}
  select(marker.id);options.onSelect?.(marker.id);
 }
 function localPoint(event){return {x:event.clientX-rect.left,y:event.clientY-rect.top};}
 function grip(){
  const [a,b]=pointers.values();
  if(!b)return {mid:a,distance:0};
  return {mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},distance:Math.hypot(a.x-b.x,a.y-b.y)};
 }
 function clearGesture(){for(const id of pointers.keys()){try{surface.releasePointerCapture(id);}catch{}}pointers.clear();down=null;}
 listen(surface,'pointerdown',event=>{
  if(paused||event.button!==0||pointers.size>=2)return;
  rect=surface.getBoundingClientRect();const p=localPoint(event);
  if(!pointers.size){down=p;suppressClick=false;moved=false;}else suppressClick=true;
  pointers.set(event.pointerId,p);
  try{(event.target.closest('button')||surface).setPointerCapture(event.pointerId);}catch{}
 });
 listen(surface,'pointermove',event=>{
  if(!pointers.has(event.pointerId)||paused)return;
  const next=localPoint(event),before=grip();
  if(!moved&&down&&pointers.size===1&&Math.hypot(next.x-down.x,next.y-down.y)<4)return;
  moved=true;suppressClick=true;
  try{surface.setPointerCapture(event.pointerId);}catch{}
  pointers.set(event.pointerId,next);const after=grip(),factor=before.distance>1&&after.distance>0?after.distance/before.distance:1;
  camera=lightWorldGesture(camera,before.mid,after.mid,factor,width,height);
  invalidate();
 });
 const lift=event=>{if(!pointers.delete(event.pointerId))return;try{surface.releasePointerCapture(event.pointerId);}catch{}if(!pointers.size)down=null;};
 listen(surface,'pointerup',lift);listen(surface,'pointercancel',lift);listen(surface,'click',activate);
 listen(win,'blur',clearGesture);listen(doc,'visibilitychange',()=>{if(doc.hidden)clearGesture();});
 listen(surface,'wheel',event=>{
  if(paused)return;event.preventDefault();
  const unit=event.deltaMode===1?16:event.deltaMode===2?height:1;
  zoom(Math.exp(-clamp(event.deltaY*unit,-280,280)*.002),localPoint(event));
 },{passive:false});
 listen(surface,'keydown',event=>{
  if(paused||event.ctrlKey||event.metaKey||event.altKey)return;
  const delta={ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[event.key];
  if(delta){
   event.preventDefault();camera=lightWorldGesture(camera,{x:0,y:0},{x:delta[0]*76,y:delta[1]*76},1,width,height);invalidate();
  }else if(['+','=','-'].includes(event.key)){event.preventDefault();zoom(event.key==='-'?.8:1.25);}
 });
 listen(images[1],'load',()=>{imageStatus.hidden=true;});
 listen(images[1],'error',()=>{imageStatus.textContent='底图暂未载入，仍可选择地点。';});
 for(const img of images)img.src=earthUrl;
 syncCatalog();measure();
 const first=eligible.find(p=>p.id===selectedId)||{lat:20,lon:85};
 const last=options.initialView,restore=last?.selectedId===selectedId&&Number.isFinite(last?.lat)&&Number.isFinite(last?.lon)&&Number.isFinite(last?.worldWidth);
 camera=bound(restore?last:{lat:first.lat,lon:first.lon,worldWidth:imageExtent(width,height).min*1.45},width,height);
 const resize=()=>{measure();invalidate();};
 const observer=win.ResizeObserver?new win.ResizeObserver(resize):null;observer?.observe(host);listen(win,'resize',resize);
 invalidate();
 return {select,getView,setMode,setView:()=>setMode('overview'),reset:()=>setMode('overview'),
  zoomIn:()=>zoom(1.4),zoomOut:()=>zoom(1/1.4),resize,
  setPassport(value){
   const enabled=value===true;if(hasPassport===enabled||destroyed)return;
   const before=selectedId;hasPassport=enabled;syncCatalog();
   if(selectedId!==before&&selectedId)select(selectedId);else invalidate();
  },
  pause(){paused=true;clearGesture();if(frame)win.cancelAnimationFrame(frame);frame=0;},
  resume(){if(destroyed)return;paused=false;resize();},
  destroy(){if(destroyed)return;destroyed=true;clearGesture();if(frame)win.cancelAnimationFrame(frame);observer?.disconnect();abort.abort();surface.remove();nodes.clear();},
 };
}
