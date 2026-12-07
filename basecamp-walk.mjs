// Independent, along-route practice. No renderer, WASM, saves or expedition commands.
import {basecampMap} from './basecamp-walk-data.mjs?build=v21.2-20261105-route-stories';
const {stations,projection}=basecampMap;
const endM=stations.at(-1)[0];
const screenPoint=([,x,,z])=>[projection.originX+x*projection.unitsPerMetre,projection.originY+z*projection.unitsPerMetre];

export function basecampPose(station){
 const distance=Math.max(0,Math.min(endM,station));
 let i=1;while(i<stations.length-1&&stations[i][0]<distance)i++;
 const a=stations[i-1],b=stations[i],fraction=(distance-a[0])/(b[0]-a[0]);
 const point=a.map((v,k)=>v+(b[k]-v)*fraction);
 return {distance,point:screenPoint(point),height:point[2],heading:Math.atan2(b[1]-a[1],a[3]-b[3])*180/Math.PI};
}

export function mountBasecampWalk(host,{onExit}){
 const [sx,sy]=screenPoint(stations[0]),[ex,ey]=screenPoint(stations.at(-1));
 const path=stations.map((p,i)=>(i?'L':'M')+screenPoint(p).map(v=>v.toFixed(2)).join(' ')).join('');
 host.innerHTML=`<section class="bc-walk" aria-label="大本营轻量路线视图">
  <header><button type="button" class="bc-back" aria-label="返回珠峰路线">← 路线</button><span>轻量路线视图</span></header>
  <div class="bc-titles"><h1>大本营</h1><p>沿线走到第一面路旗，再返回营地。</p></div>
  <svg class="bc-map" viewBox="0 0 320 300" role="img" aria-label="北向上地形图，浅色箭头表示你的位置和行走方向">
   <rect width="320" height="300" fill="#293e47"/><path d="${basecampMap.contours}" fill="none" stroke="#87a6a8" stroke-opacity=".29" stroke-width=".9"/>
   <path d="${path}" fill="none" stroke="#dfc697" stroke-width="3" stroke-linecap="round"/>
   <path d="M${sx-8} ${sy+4}l8 -14 8 14z" fill="#d0a571"/><text x="${sx-8}" y="${sy+22}">大本营</text>
   <path d="M${ex} ${ey}v-15l10 3-10 4" fill="#e6bd7d" stroke="#e6bd7d"/><text x="${ex+10}" y="${ey+7}">第一面路旗</text>
   <g class="bc-position"><circle r="8" fill="#17303a" stroke="#edf0e6"/><path d="M0 -6l4 10-4-2-4 2z" fill="#fff5db"/></g><text x="289" y="24">↑ 北</text>
  </svg><div class="bc-control"><div class="bc-readout" role="status" aria-live="off"></div>
   <div class="bc-buttons"><button type="button" data-bc-step="-1">← 向营地</button><button type="button" data-bc-step="1">向路旗 →</button></div>
   <p>按住行走，松手停步 · 也可用 ↑ ↓ 键</p><small>1:${Math.round(1/basecampMap.scale)} 缩编路线 · 独立练习，不计入正式旅程</small></div>
 </section>`;
 const root=host.firstElementChild,marker=root.querySelector('.bc-position'),readout=root.querySelector('.bc-readout');
 const controls=[...root.querySelectorAll('[data-bc-step]')];
 const events=new AbortController(),listen=(target,name,callback)=>target.addEventListener(name,callback,{signal:events.signal});
 let station=0,facing=1,frame=0,last=null,active=null,visited=false,closed=false;
 function draw(){
  const pose=basecampPose(station),[x,y]=pose.point;
  marker.setAttribute('transform',`translate(${x} ${y}) rotate(${pose.heading+(facing<0?180:0)})`);
  const status=station===0?(visited?'已回到大本营':'位于大本营'):station===endM?'已到路旗，沿原线返回':`离营 ${pose.distance.toFixed(1)} 缩编米`;
  readout.textContent=status;
  for(const button of controls)button.setAttribute('aria-disabled',String(button.dataset.bcStep==='1'?station===endM:station===0));
 }
 function stop(){
  cancelAnimationFrame(frame);frame=0;last=null;
  const previous=active;active=null;
  if(previous?.button?.hasPointerCapture(previous.pointer))previous.button.releasePointerCapture(previous.pointer);
 }
 function move(metres){
  station=Math.max(0,Math.min(endM,station+metres));if(station===endM)visited=true;draw();
  if(station===0||station===endM)stop();
 }
 function tick(now){
  if(!active||closed)return;
  const dt=last===null?0:Math.min(.08,(now-last)/1000);last=now;
  if(dt>0)move(facing*dt);
  if(active)frame=requestAnimationFrame(tick);
 }
 function start(dir,source){
  if(active||closed||document.hidden||(dir<0&&station===0)||(dir>0&&station===endM))return false;
  facing=dir;active=source;last=null;frame=requestAnimationFrame(tick);return true;
 }
 for(const button of controls){
  const dir=Number(button.dataset.bcStep);
  listen(button,'pointerdown',e=>{
   if(e.button!==0||!start(dir,{button,pointer:e.pointerId}))return;
   button.setPointerCapture(e.pointerId);e.preventDefault();
  });
  for(const kind of ['pointerup','pointercancel','lostpointercapture'])listen(button,kind,e=>{if(active?.pointer===e.pointerId)stop();});
  // Browser/assistive activation without a held pointer makes one short step.
  listen(button,'click',e=>{if(!e.detail&&!active&&button.getAttribute('aria-disabled')!=='true'){facing=dir;move(dir*.25);}});
 }
 const keyDirection={ArrowUp:1,ArrowDown:-1,KeyW:1,KeyS:-1};
 listen(window,'keydown',e=>{
  const dir=keyDirection[e.code];if(!dir||e.ctrlKey||e.metaKey||e.altKey)return;
  e.preventDefault();if(!e.repeat)start(dir,{key:e.code});
 });
 listen(window,'keyup',e=>{if(active?.key===e.code)stop();});
 listen(window,'blur',stop);listen(document,'visibilitychange',()=>{if(document.hidden)stop();});
 const back=root.querySelector('.bc-back');listen(back,'click',()=>{destroy();onExit();});
 function destroy(){if(closed)return;closed=true;stop();events.abort();}
 draw();back.focus({preventScroll:true});
 return {destroy};
}
