import {isGlobePointDiscovered,globeRegionsFor,layoutGlobeMarkers} from './globe-layout.mjs?build=v21.2-20261105-route-stories';
import {R,clamp,wrap,frameAt,orbitFrame,pick,project,projectFast,anchorAt} from './orbit-camera.mjs';
import {createOrbitSurface,hasRegionalSurveyAt} from './orbit-surface.mjs';
import {createMotionResolutionPolicy} from './world-performance.mjs?build=v21.2-20261105-route-stories';
const styleURL=new URL('./continuous-world.css?build=v21.2-20261105-route-stories',import.meta.url).href;
// Keep place selection at 780–950 km inside buttery-smooth 60fps orbital-world;
// only hand off to full 3D Cesium terrain when zooming down below 380 km!
const deepRange=380000;
export function mountOrbitalWorld(host,options) {
 if(!document.querySelector('link[href="'+styleURL+'"]')){
  const style=document.createElement('link');style.rel='stylesheet';style.href=styleURL;document.head.append(style);
 }
 const surface=document.createElement('div');surface.className='continuous-world-surface orbital-world';surface.style.cssText='position:absolute;inset:0;overflow:hidden;touch-action:none;isolation:isolate;z-index:3;contain:layout style paint';
 const canvas=document.createElement('canvas');canvas.dataset.orbitEarth='wgs84';canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';
 canvas.tabIndex=0;canvas.setAttribute('aria-label','可拖动的地球，双指或加减键缩放，方向键转动');
 const labels=document.createElement('div');labels.className='continuous-world-labels';labels.style.cssText='position:absolute;inset:0;pointer-events:none;contain:layout style';
 surface.append(canvas,labels);host.append(surface);
 const events=new AbortController(),listen=(el,type,fn,opts={})=>el.addEventListener(type,fn,{...opts,signal:events.signal});
 const points=options.points.map(p=>({...p,label:p.shortName||p.name||p.id,...(p.country&&p.country!=='CN'?{visible:undefined}:{})}));
 let selected=options.selectedId,hasPassport=options.hasPassport,filter=null,season='summer',mode='orbit';
 const initial=points.find(p=>p.id===selected)||{lon:86.925,lat:27.988};
 const pose={lon:initial.lon,lat:initial.lat,range:host.clientWidth<host.clientHeight?13800000:16000000};
 let targetRange=pose.range,flight=null,velocity={lon:0,lat:0},raf=0,clock=0,paused=false,destroyed=false,ready=false,lost=false;
 let frames=0,width=0,height=0,rect=null,frame=null,lastLayout=-Infinity,lastLayoutKey='',nearRequested=false,resolutionScale=1,settleTimer=0;
 let gripAnchor=null,zoomAnchor=null,previousGrip=null,lastMove=-Infinity,moved=false,previousPinch=false,down=null;
 let valid=[],regions=[],groups=[],layoutTools=null,groupsLoaded=false,layout=[],previousGroups=[],neighbors=[],expanded=null,counts={};
 let obstacles=[],markers=new Map(),pointers=new Map();
 let safeOffset=typeof options.viewportOffset==='function'?options.viewportOffset():{x:0,y:0};
 function currentSafeOffset(){
  if(typeof options.viewportOffset==='function'){
   try{const v=options.viewportOffset();if(v&&Number.isFinite(v.x)&&Number.isFinite(v.y))safeOffset=v;}catch{}
  }
  return safeOffset||{x:0,y:0};
 }
 function currentPrincipalShift(range=pose.range){
  const off=currentSafeOffset();
  if(!off||(!off.x&&!off.y))return {x:0,y:0};
  // At global/continental overview (>= 1,500..5,200 km), shift optical principal point so the Earth sphere
  // centers cleanly in the visible open canvas (e.g. x ≈ 928px right of desktop's 416px sheet).
  // Taper to 0 below 1,500 km so close-range pins and 380 km Cesium handoff align with symmetric frustum!
  const t=clamp((range-1500000)/3700000,0,1),s=t*t*(3-2*t);
  return {x:off.x*s,y:off.y*s};
 }
 function offsetTargetCoord(point,range){
  const off=currentSafeOffset();
  if(!off||(!off.x&&!off.y)||!width||!height)return {lon:point.lon,lat:point.lat};
  const t=clamp((range-1500000)/3700000,0,1),rem=1-t*t*(3-2*t);
  if(rem<=.001)return {lon:point.lon,lat:point.lat};
  const focal=Math.max(width,height)*.5/Math.tan(((pose.fov??60)*Math.PI/180)/2);
  const degPx=(range/R)/Math.max(120,focal)*(180/Math.PI);
  const cosLat=Math.max(.26,Math.cos(point.lat*Math.PI/180));
  return {
   lon:wrap(point.lon-(off.x*rem*degPx)/cosLat),
   lat:clamp(point.lat+off.y*rem*degPx,-85,85),
  };
 }
 const sampleMotionScale=createMotionResolutionPolicy();
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const scratchProj={x:0,y:0,visible:false};

 function changed(){if(!raf&&!destroyed&&!paused&&!lost)raf=requestAnimationFrame(draw);}
 function failure(){options.onError?.('地球影像暂未载入，可重试或浏览地点');}
 let gpu;
 try{gpu=createOrbitSurface(canvas,changed,failure);}catch(err){surface.remove();throw err;}
 function measure(){
  rect=surface.getBoundingClientRect();width=Math.max(1,rect.width);height=Math.max(1,rect.height);
  sizeBuffer(false);
  obstacles=(options.labelObstacles?.()||[]).map(r=>({left:r.left-rect.left,top:r.top-rect.top,width:r.width,height:r.height}));
  frame=orbitFrame(pose,width,height,currentPrincipalShift());lastLayout=-Infinity;changed();
 }
 function sizeBuffer(moving=false){
  if(paused||surface.hidden)return;
  // Step down only during active motion; once stationary (0 fps ongoing cost), render a razor-sharp 1.85x-2.0x Retina frame (< 65 MB VRAM).
  const budget=gpu.software?1150000:(moving?1680000:4800000);
  const nativeDpr=Math.min(2,Math.max(1,devicePixelRatio||1));
  const dpr=Math.min(2,nativeDpr*(moving?resolutionScale:1),Math.sqrt(budget/Math.max(1,width*height)));
  const w=Math.max(1,Math.round(width*dpr)),h=Math.max(1,Math.round(height*dpr));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 }
 function catalog(){
  const ids=filter?new Set(filter):null;
  valid=points.filter(p=>isGlobePointDiscovered(p,hasPassport)&&(!ids||ids.has(p.id))).map(p=>({...p,geo:frameAt(p.lon,p.lat)}));
  regions=globeRegionsFor(valid,{hasPassport}).map(p=>({...p,geo:frameAt(p.lon,p.lat)}));
  groups=(layoutTools?.catalogNeighborhoods(valid,{hasPassport})||[]).map(p=>({...p,geo:frameAt(p.lon,p.lat)}));
  lastLayout=-Infinity;changed();
 }
 function position(p){
  const pos=project(p.geo.point,p.geo.up,frame);
  return {...p,...pos,selected:p.id===selected,visible:pos.visible&&pos.x>=-22&&pos.x<=width+22&&pos.y>=-22&&pos.y<=height+22};
 }
 function refreshMarkers(now) {
  if(now-lastLayout>=135){
   const small=pose.range<4800000;
   if(small&&!groupsLoaded){
    groupsLoaded=true;
    import('./globe-exploration.mjs?build=khumbu-field-30').then(tools=>{if(!destroyed){layoutTools=tools;catalog();}}).catch(()=>{groupsLoaded=false;});
   }
   if(options.labelObstacles&&rect){
    obstacles=(options.labelObstacles()||[]).map(r=>({left:r.left-rect.left,top:r.top-rect.top,width:r.width,height:r.height}));
   }
   const obsSig=obstacles.map(o=>Math.round(o.left)+':'+Math.round(o.top)+':'+Math.round(o.width)+':'+Math.round(o.height)).join(',');
   const nextLayoutKey=[pose.lon.toFixed(3),pose.lat.toFixed(3),Math.round(pose.range/250),selected||'',expanded||'',width,height,obsSig].join('|');
   if(nextLayoutKey!==lastLayoutKey){
    lastLayoutKey=nextLayoutKey;
    let pool;
    if(small){
     pool=[...valid,...groups];
    }else{
     // Highlight all 20 playable 3D coordinates in global overview alongside region anchors
     const seenPool=new Set();
     pool=[];
     for(const item of [valid.find(p=>p.id===selected),...valid.filter(p=>p.playable||p.has3DScene),...regions]){
      if(!item||seenPool.has(item.id))continue;
      seenPool.add(item.id);
      pool.push(item);
     }
    }
    const projected=pool.map(position).filter(p=>p.visible);
    const disclosure=small&&layoutTools?layoutTools.explorationDisclosure(projected,{range:pose.range,previousGroups,expandedGroups:expanded?[expanded]:[]}):{points:projected,groups:[]};
    previousGroups=disclosure.groups;
    const opts={width,height,obstacles,previousIds:layout.map(p=>p.id)};
    const result=layoutTools?layoutTools.layoutExplorationMarkers(disclosure.points,opts):layoutGlobeMarkers(disclosure.points,opts);
    layout=result.markers;neighbors=result.neighborIds||[];counts=result.counts;
    const kept=new Set(layout.map(p=>p.id));
    for(const [id,node] of markers)if(!kept.has(id)){node.el.remove();markers.delete(id);}
    for(const p of layout){
     let entry=markers.get(p.id);
     if(!entry){
      const b=document.createElement('button');b.type='button';b.dataset.worldPoint=p.id;b.style.cssText='position:absolute;left:0;top:0;width:44px;height:44px;min-height:44px;pointer-events:auto;touch-action:none;will-change:transform';
      const dot=document.createElement('span');dot.className='continuous-world-dot';
      const name=document.createElement('span');name.className='continuous-world-label';name.style.pointerEvents='auto';
      b.append(dot,name);labels.append(b);
      entry={el:b,labelEl:name,x:-9999,y:-9999,vis:null};
      markers.set(p.id,entry);
     }
     const b=entry.el;
     const cls='continuous-world-point'+(p.type==='region'?' region':'')+(p.selected?' selected':'')+(p.playable||p.has3DScene?' playable':'');
     if(b.className!==cls)b.className=cls;
     if(b.dataset.labelSide!==p.labelSide)b.dataset.labelSide=p.labelSide;
     b.setAttribute('aria-pressed',String(!!p.selected));
     b.setAttribute('aria-label',p.label+(p.type==='region'?'，浏览附近地点':'，地点预览'));
     entry.labelEl.hidden=!p.showLabel;
     const copy=(p.labelSecondary&&width>420&&p.label.length<=5)?p.label+' · '+p.labelSecondary:p.label;
     if(entry.labelEl.textContent!==copy)entry.labelEl.textContent=copy;
    }
   }
   lastLayout=now;
  }
  for(let i=0;i<layout.length;i++){
   const p=layout[i],entry=markers.get(p.id);
   if(!entry)continue;
   projectFast(p.geo.point,p.geo.up,frame,scratchProj);
   const vis=scratchProj.visible&&scratchProj.x>=-22&&scratchProj.x<=width+22&&scratchProj.y>=-22&&scratchProj.y<=height+22;
   if(entry.vis!==vis){entry.vis=vis;entry.el.style.visibility=vis?'visible':'hidden';}
   if(vis){
    const tx=Math.round((scratchProj.x-22)*10)/10,ty=Math.round((scratchProj.y-22)*10)/10;
    if(Math.abs(tx-entry.x)>.08||Math.abs(ty-entry.y)>.08){
     entry.x=tx;entry.y=ty;
     entry.el.style.transform=`translate3d(${tx}px,${ty}px,0)`;
    }
   }
  }
 }
 function progress(){return {surfacePresented:ready,openingTexturePresented:ready,centerSourceWidth:gpu.centerSourceWidth,frames,camera:{moving:!!flight||inMotion(),paused,pending:false},tilesLoaded:ready};}
 function getView(){return {...pose,selectedId:selected,mode,season,paused,flight:!!flight,target:{lon:pose.lon,lat:pose.lat,height:0},height:pose.range,pitch:-90,bearing:0,presentationProgress:progress()};}
 function inMotion(){return Math.abs(Math.log(targetRange/pose.range))>.00005||Math.hypot(velocity.lon,velocity.lat)>.0008;}
 function notice(){options.onView?.({mode,view:getView(),counts,detail:'globe'});}
 function stop(){
  targetRange=pose.range;flight=null;velocity={lon:0,lat:0};zoomAnchor=null;nearRequested=false;gpu?.clearPrefetch?.();
 }
 function draw(now){
  raf=0;if(paused||destroyed||lost)return;
  const rawGap=clock?now-clock:16.7;
  const dt=Math.min(.08,Math.max(0,rawGap/1000));clock=now;
  if(flight){
   const t=clamp((now-flight.start)/flight.duration,0,1),s=t*t*(3-2*t);
   pose.lon=wrap(flight.lon+s*flight.dx);pose.lat=flight.lat+s*flight.dy;
   pose.range=Math.exp(flight.log+s*flight.dLog);targetRange=pose.range;
   if(t===1){const arrived=flight.arrived;flight=null;gpu.clearPrefetch?.();arrived?.();}
  }else{
   const gap=Math.log(targetRange/pose.range);
   if(Math.abs(gap)>.00005){
    pose.range*=Math.exp(gap*-Math.expm1(-14*dt));
    if(zoomAnchor)anchorAt(pose,zoomAnchor.point,zoomAnchor.pixel,width,height,currentPrincipalShift());
   }else{pose.range=targetRange;zoomAnchor=null;}
   if(!pointers.size&&Math.hypot(velocity.lon,velocity.lat)>.0008){
    const decay=Math.exp(-dt/.22),step=200*(1-decay);
    pose.lon=wrap(pose.lon+velocity.lon*step);pose.lat=clamp(pose.lat+velocity.lat*step,-89.8,89.8);
    velocity.lon*=decay;velocity.lat*=decay;
   }
  }
  const moving=!!flight||!!pointers.size||inMotion();
  resolutionScale=sampleMotionScale(now,rawGap,moving);
  sizeBuffer(moving);
  frame=orbitFrame(pose,width,height,currentPrincipalShift());
  if(gpu.draw(frame,pose.range,now,moving,currentSafeOffset())){
   frames++;refreshMarkers(now);
   const first=!ready;ready=true;canvas.dataset.textured='true';
   if(first){surface.dataset.state='ready';options.onState?.({state:'ready'});changed();}
   canvas.dataset.sourceWidth=String(gpu.sourceWidth);
   if(first||frames%8===0||!moving){
    const info={lon:pose.lon,lat:pose.lat,range:pose.range,sourceWidth:gpu.sourceWidth,centerSourceWidth:gpu.centerSourceWidth,frame:frames};
    canvas.dispatchEvent(new CustomEvent('orbitdraw',{detail:info}));
    notice();
   }
  }
  if((pose.range<680000||targetRange<680000)&&!flight&&!pointers.size){options.onWarmTerrain?.();}
  if(!nearRequested&&!pointers.size&&!flight&&(pose.range<=deepRange||targetRange<=deepRange)){nearRequested=true;options.onApproach?.();}
  if(flight||inMotion()){
   if(settleTimer){clearTimeout(settleTimer);settleTimer=0;}
   changed();
  }else if(resolutionScale<1&&!pointers.size&&!settleTimer){
   settleTimer=setTimeout(()=>{settleTimer=0;changed();},830);
  }
 }
 function fly(to,range,arrived,customDuration=null){
  stop();const delta=wrap(to.lon-pose.lon);
  const destLon=wrap(pose.lon+delta);
  if(width>0&&height>0&&range<4500000){
   gpu.prefetch?.(orbitFrame({...pose,lon:destLon,lat:to.lat,range},width,height,currentPrincipalShift(range)),range,currentSafeOffset());
  }
  const dur=customDuration??Math.min(1250,300+Math.abs(delta)*3.6+Math.abs(Math.log(range/pose.range))*135);
  flight={start:performance.now(),duration:reduce?1:dur,
   lon:pose.lon,lat:pose.lat,dx:delta,dy:to.lat-pose.lat,log:Math.log(pose.range),dLog:Math.log(range/pose.range),arrived};changed();return true;
 }
 function zoom(log,pixel){
  if(paused||!Number.isFinite(log))return false;
  if(flight)stop();const p=pixel||{x:width/2,y:height/2};
  const curFrame=orbitFrame(pose,width,height,currentPrincipalShift());
  if(!zoomAnchor||Math.hypot(p.x-zoomAnchor.pixel.x,p.y-zoomAnchor.pixel.y)>4)zoomAnchor={point:pick(p,curFrame),pixel:p};
  targetRange=clamp(targetRange*Math.exp(log),100000,90000000);if(targetRange>deepRange)nearRequested=false;
  velocity={lon:0,lat:0};changed();return true;
 }
 function select(id,{detail=false,entry=false}={}){
  const point=valid.find(p=>p.id===id);if(!point||paused)return false;
  selected=id;mode='orbit';expanded=null;lastLayout=-Infinity;
  if(entry){notice();changed();return true;}
  const hasHiResPatch=hasRegionalSurveyAt(point.lon,point.lat);
  const destRange=hasHiResPatch?(detail?920000:1080000):(detail?1180000:1360000);
  const framedTarget=offsetTargetCoord(point,destRange);
  return fly(framedTarget,destRange,()=>{
   notice();
  });
 }
 function local(e){return {x:e.clientX-rect.left,y:e.clientY-rect.top};}
 function grip(){
  const [a,b]=pointers.values();return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.hypot(a.x-b.x,a.y-b.y)}:{...a,span:0};
 }
 function resetGrip(){if(!pointers.size)return;previousGrip=grip();gripAnchor=pick(previousGrip,orbitFrame(pose,width,height,currentPrincipalShift()));lastMove=performance.now();velocity={lon:0,lat:0};}
 listen(surface,'pointerdown',e=>{
  if(paused||e.button!==0||pointers.size>=2)return;
  options.onManual?.();stop();rect=surface.getBoundingClientRect();
  if(!pointers.size){down=local(e);moved=false;previousPinch=false;}
  pointers.set(e.pointerId,local(e));if(pointers.size>1){previousPinch=true;moved=true;}
  try{(e.target.closest('button')||canvas).setPointerCapture(e.pointerId);}catch{}
  resetGrip();changed();
 });
 listen(surface,'pointermove',e=>{
  if(paused||!pointers.has(e.pointerId))return;
  const p=local(e);if(!moved&&pointers.size===1&&Math.hypot(p.x-down.x,p.y-down.y)<3)return;
  if(!moved){try{canvas.setPointerCapture(e.pointerId);}catch{}}
  moved=true;pointers.set(e.pointerId,p);
  const g=grip(),time=performance.now(),ms=clamp(time-lastMove,3,80),beforeLon=pose.lon,beforeLat=pose.lat;
  const dx=g.x-previousGrip.x,dy=g.y-previousGrip.y;
  if(g.span&&previousGrip.span){
   targetRange=clamp(targetRange*previousGrip.span/Math.max(1,g.span),100000,90000000);
   zoomAnchor={point:gripAnchor,pixel:g};
  }
  if(gripAnchor)anchorAt(pose,gripAnchor,g,width,height,currentPrincipalShift());
  else{
   const degPx=pose.range/R/frame.focal*180/Math.PI;
   pose.lon=wrap(pose.lon-dx*degPx/Math.max(.22,Math.cos(pose.lat*Math.PI/180)));pose.lat=clamp(pose.lat+dy*degPx,-89.8,89.8);
  }
  const blend=1-Math.exp(-ms/25);
  velocity.lon+=(clamp(wrap(pose.lon-beforeLon)/ms,-.42,.42)-velocity.lon)*blend;
  velocity.lat+=(clamp((pose.lat-beforeLat)/ms,-.32,.32)-velocity.lat)*blend;
  lastMove=time;previousGrip=g;changed();
 });
 function lift(e){
  if(!pointers.delete(e.pointerId))return;
  if(e.type==='pointercancel'){
   for(const id of pointers.keys()){try{if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);}catch{}}
   pointers.clear();gripAnchor=null;previousGrip=null;down=null;moved=true;stop();changed();return;
  }
  if(pointers.size){resetGrip();return;}
  if(previousPinch||performance.now()-lastMove>90||reduce){velocity={lon:0,lat:0};}
  gripAnchor=null;changed();
 }
 listen(surface,'pointerup',lift);listen(surface,'pointercancel',lift);
 listen(surface,'click',e=>{
  const b=e.target.closest('[data-world-point]');if(!b||paused||(moved&&e.detail))return;
  const item=layout.find(p=>p.id===b.dataset.worldPoint);if(!item)return;
  if(item.type==='region'){expanded=item.id;fly(item,item.neighborhood?Math.max(100000,item.range*1.5):3800000);options.onRegion?.({region:item.id,name:item.name,ids:item.ids});}
  else if(item.id===selected&&neighbors.length>1){options.onPlaceList?.(neighbors);}
  else{select(item.id);options.onSelect?.(item.id);}
 });
 listen(surface,'wheel',e=>{
  if(paused)return;e.preventDefault();
  const unit=e.deltaMode===1?16:e.deltaMode===2?height:1;
  const step=clamp(e.deltaY*unit*.00193,-1.38,1.38);
  const nextTarget=clamp(targetRange*Math.exp(step),100000,90000000);
  // Do NOT cancel Cesium approach on inward wheel zoom (`step <= 0`) when crossing <= deepRange!
  if(step>0&&nextTarget>deepRange)options.onManual?.();
  zoom(step,local(e));
  if(step<0&&nextTarget<=deepRange&&!nearRequested&&!pointers.size&&!flight){
   nearRequested=true;options.onApproach?.();
  }
 },{passive:false});
 listen(canvas,'keydown',e=>{
  if(paused||e.ctrlKey||e.metaKey||e.altKey)return;
  const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
  if(dir){e.preventDefault();options.onManual?.();const step=clamp(pose.range/R*3,1,18);fly({lon:pose.lon+dir[0]*step,lat:clamp(pose.lat+dir[1]*step,-89,89)},pose.range);}
  else if(['+','=','-'].includes(e.key)){e.preventDefault();zoom(e.key==='-'?.33:-.33);}
 });
 listen(canvas,'webglcontextlost',e=>{e.preventDefault();lost=true;ready=false;canvas.dataset.textured='false';stop();options.onContextLost?.();});
 listen(canvas,'webglcontextrestored',()=>{if(destroyed)return;gpu.destroy();lost=false;gpu=createOrbitSurface(canvas,changed,failure);changed();});
 function suspend(){paused=true;stop();pointers.clear();gpu.suspendRefinement();if(settleTimer){clearTimeout(settleTimer);settleTimer=0;}cancelAnimationFrame(raf);raf=0;}
 listen(window,'blur',()=>{pointers.clear();stop();});
 listen(window,'online',()=>{if(!paused){changed();}});
 const observer=new ResizeObserver(measure);observer.observe(host);observer.observe(surface);
 catalog();measure();surface.dataset.state='loading';options.onState?.({state:'loading',message:'正在展开地球'});
 return {getView,getPresentationProgress:progress,select,
  flyTo(coord,range=9500000){if(!coord||paused)return false;mode='orbit';return fly({lon:coord.lon,lat:clamp(coord.lat,-85,85)},range);},
  setMode(value){mode=value==='overview'?'overview':'orbit';if(mode==='orbit')return select(selected);const radius=.42*Math.min(width,height),range=R*(Math.sqrt(1+(frame.focal/radius)**2)-1);return fly(pose,Math.max(range,20000000));},
  reset(){return this.setMode('overview');},zoomIn(){return zoom(Math.log(.68));},zoomOut(){return zoom(Math.log(1.47));},
  setView(value){return fly(valid.find(p=>p.id===selected)||pose,850000,()=>{nearRequested=true;options.onApproach?.({method:'setView',args:[value]});});},
  setPassport(v){if(v!==hasPassport){hasPassport=v;lastLayoutKey='';catalog();}},setSeason(v){season=v;},
  setFilter(ids){if(!filter&&!ids)return;filter=ids;lastLayoutKey='';catalog();},
  setViewportOffset(off){
   if(!off||!Number.isFinite(off.x)||!Number.isFinite(off.y))return;
   const prev=safeOffset||{x:0,y:0};
   safeOffset={x:off.x,y:off.y};
   lastLayout=-Infinity;lastLayoutKey='';
   frame=orbitFrame(pose,width,height,currentPrincipalShift());
   if(Math.hypot(off.x-prev.x,off.y-prev.y)>8){
    setTimeout(()=>{if(!destroyed&&!paused){lastLayout=-Infinity;lastLayoutKey='';changed();}},360);
    if(!paused&&!pointers.size&&selected&&mode==='orbit'&&pose.range<3600000){
     const point=valid.find(p=>p.id===selected);
     if(point){
      const destRange=flight?Math.exp(flight.log+flight.dLog):targetRange;
      const framed=offsetTargetCoord(point,destRange);
      fly(framed,destRange,()=>notice(),320);
      return;
     }
    }
   }
   changed();
  },
  hibernate(){suspend();gpu.releaseDetail({full:true});canvas.width=1;canvas.height=1;},
  wake(){if(destroyed)return;paused=false;clock=0;measure();},
  adopt(p){stop();Object.assign(pose,{lon:p.lon,lat:p.lat,range:p.range,axes:p.axes,fov:p.fov});selected=p.selectedId;mode=p.mode||mode;lastLayout=-Infinity;lastLayoutKey='';targetRange=pose.range;changed();},
  elementHidden(value){
   surface.hidden=value;surface.style.display=value?'none':'';
   if(value){
    gpu.releaseDetail({full:true});
    canvas.width=1;canvas.height=1;
    for(const node of markers.values()){node.vis=false;node.el.style.visibility='hidden';}
   }else{
    lastLayout=-Infinity;lastLayoutKey='';measure();
   }
  },
  drawNow(){cancelAnimationFrame(raf);raf=0;draw(performance.now());},
  primeReturn(quality){
   gpu.restoreFootprint(orbitFrame(pose,width,height,currentPrincipalShift()),quality?.orbit);changed();
  },
  captureReturnCanvas(){
   if(!ready||lost||!frame)return null;
   stop();gpu.draw(frame,pose.range,performance.now(),false,currentSafeOffset());
   return {canvas,quality:{orbit:gpu.qualityFootprint(frame)}};
  },
  restoredPixels(quality){return ready&&!!frame&&gpu.qualityFootprint(frame).every((n,i)=>n>=(quality.orbit?.[i]??0));},
  retryApproach(){nearRequested=false;},
  canHandoff(){return !pointers.size&&!flight&&!paused;},
  resume(){if(destroyed)return;paused=false;clock=0;measure();},pause:suspend,
  destroy(){destroyed=true;suspend();observer.disconnect();events.abort();gpu.destroy();surface.remove();}
 };
}
