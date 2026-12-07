import terrain from './media/trail/relief-map.mjs';
const tile = new URL('./media/trail/relief.webp', import.meta.url).href;
const renderers=new WeakMap;
const NS='http://www.w3.org/2000/svg',size=100,R=size/2,rangeM=13,scale=R/rangeM;
const sx=terrain.width/(terrain.maxX-terrain.minX),sz=terrain.height/(terrain.maxZ-terrain.minZ);
export function localMapPoint(p,origin,angle){
  const dx=p[0]-origin[0],dz=p[2]-origin[2],c=Math.cos(angle),s=Math.sin(angle);
  return [50+(dx*c+dz*s)*scale,50+(-dx*s+dz*c)*scale];
}
const onRim=(p,r=40)=>{const dx=p[0]-50,dy=p[1]-50,k=Math.min(1,r/(Math.hypot(dx,dy)||1));return [50+dx*k,50+dy*k,k<1]};
function mount(button){
 const disc=document.createElement('span');disc.className='trail-disc';disc.setAttribute('aria-hidden','true');
 const img=new Image();img.className='trail-base';img.width=terrain.width;img.height=terrain.height;img.decoding='async';img.src=tile;
 const svg=document.createElementNS(NS,'svg');svg.classList.add('trail-overlay');svg.setAttribute('viewBox','0 0 100 100');
 svg.innerHTML='<path class="trail-past"/><path class="trail-line"/><g class="trail-goal"><path class="trail-flag" d="M0 4v-9l7 1-2.2 2.3L7 0 .5-1"/><path class="trail-edge" d="m-3 2 3-5 3 5"/></g><text class="trail-n" text-anchor="middle" dominant-baseline="central">N</text><path class="trail-me" d="m50 44 4.2 10-4.2-2-4.2 2Z"/>';
 disc.append(img,svg);button.prepend(disc);
 const label=document.createElement('b');label.className='trail-caption';button.append(label);
 const state={img,disc,svg,label,line:svg.querySelector('.trail-line'),past:svg.querySelector('.trail-past'),track:[],goal:svg.querySelector('.trail-goal'),north:svg.querySelector('.trail-n'),lastTime:-Infinity,lastKey:null,draws:0,width:button.clientWidth};
 if(window.ResizeObserver){state.resize=new ResizeObserver(entries=>{state.width=entries[0].contentRect.width;state.lastKey=null;});state.resize.observe(button);}
 renderers.set(button,state);return state;
}
export function syncTrailMini(button,nav,visible){
 if(!visible||!nav?.player?.position||!Number.isFinite(nav.map?.viewAzimuthRad)){
   const suspended=renderers.get(button);if(suspended){suspended.gap=true;suspended.lastKey=null;}return;
 }
 const h=renderers.get(button)||mount(button),now=performance.now(),p=nav.player.position,angle=nav.map.viewAzimuthRad;
 const supported=nav.target?.walkable===true&&nav.path?.status==='supported';
 const key=[p[0].toFixed(3),p[2].toFixed(3),angle.toFixed(3),nav.direction,nav.target?.kind,supported,nav.target?.position?.[0],nav.target?.position?.[2]].join(':');
 if(now-h.lastTime<50||key===h.lastKey)return;h.lastKey=key;h.lastTime=now;h.draws++;
 // Coordinates are in the fixed SVG logical frame. Convert to device CSS pixels
 // without taking a new DOM measurement every frame.
 const cssSize=h.width||90,fac=cssSize/size,c=Math.cos(angle),s=Math.sin(angle);
 const ax=fac*scale*c/sx,bx=-fac*scale*s/sx,az=fac*scale*s/sz,bz=fac*scale*c/sz;
 const ix=(p[0]-terrain.minX)*sx,iz=(p[2]-terrain.minZ)*sz;
 h.img.style.transform='matrix('+[ax,bx,az,bz,cssSize/2-ax*ix-az*iz,cssSize/2-bx*ix-bz*iz].map(v=>v.toFixed(5)).join(',')+')';
 const north=onRim(localMapPoint([p[0],p[1],p[2]-100],p,angle),41);
 h.north.setAttribute('x',north[0]);h.north.setAttribute('y',north[1]);
 h.goal.style.display=supported?'':'none';
 const last=h.track.at(-1),step=last?Math.hypot(last[0]-p[0],last[2]-p[2]):0;
 if(h.gap){if(step>.05||h.direction!==nav.direction)h.track=[];h.gap=false;}
 if(!h.track.length||!last||step>.35){
   if(step>3||h.direction!==nav.direction)h.track=[];
   h.track.push(p.slice());if(h.track.length>48)h.track.shift();
 }
 h.direction=nav.direction;
 h.past.setAttribute('d',h.track.map((pt,i)=>(i?'L':'M')+localMapPoint(pt,p,angle).map(v=>v.toFixed(2)).join(' ')).join(' '));
 h.line.setAttribute('d',supported?(nav.path.points||[]).map((point,i)=>(i?'L':'M')+localMapPoint(point,p,angle).map(v=>v.toFixed(2)).join(' ')).join(' '):'');
 if(supported){
  const q=localMapPoint(nav.target.position,p,angle),[x,y,edge]=onRim(q);
  h.goal.setAttribute('transform','translate('+x+' '+y+')');h.goal.setAttribute('data-edge',String(edge));
  h.goal.querySelector('.trail-edge').setAttribute('transform','rotate('+(Math.atan2(q[0]-50,50-q[1])*180/Math.PI)+')');
 }
 h.label.textContent=!supported?'查看地形':(nav.target.label||'前方路点');
 button.dataset.mapTrace=JSON.stringify({x:p[0],z:p[2],azimuth:angle,rangeM,supported,draws:h.draws,
    goal:supported?onRim(localMapPoint(nav.target.position,p,angle)):null});
}
export function disposeTrailMini(button){const h=button&&renderers.get(button);if(h){h.resize?.disconnect();renderers.delete(button);}}

// Same target on the full-route view. The leader may move for legibility; the dot never does.
export function addOverviewTarget(container,nav){
 const t=nav?.target,p=t?.screen;
 if(!container||nav?.path?.status!=='supported'||!t?.walkable||!p?.inFrustum||p.behind||!Number.isFinite(p.pixelX)||!Number.isFinite(p.pixelY))return;
 const w=container.clientWidth,h=container.clientHeight;if(!w||!h)return;
 const x=p.pixelX,y=p.pixelY;if(x<1||x>=w||y<1||y>=h)return;
 const svg=document.createElementNS(NS,'svg');svg.setAttribute('class','trail-overview-waypoint');
 svg.setAttribute('viewBox','0 0 '+w+' '+h);svg.setAttribute('role','img');svg.setAttribute('aria-label','当前导航目标：'+t.label);
 const dir=x<w-95?1:-1,ex=x+dir*18,ey=y-22,tx=ex+dir*12;
 svg.innerHTML='<path d="M'+x+' '+y+'L'+ex+' '+ey+'H'+tx+'" class="trail-leader"/><circle cx="'+x+'" cy="'+y+'" r="4" class="trail-point"/><text x="'+(tx+dir*4)+'" y="'+(ey+3)+'" text-anchor="'+(dir>0?'start':'end')+'"></text>';
 svg.querySelector('text').textContent='下一路点';svg.dataset.anchor=JSON.stringify([x,y]);container.append(svg);
}
export function mountOverviewTarget(container,read){
 let frame=0;
 const paint=()=>{container.querySelector('.trail-overview-waypoint')?.remove();addOverviewTarget(container,read());};
 const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(paint);};
 const observer=window.ResizeObserver?new ResizeObserver(schedule):null;observer?.observe(container);paint();
 return ()=>{cancelAnimationFrame(frame);observer?.disconnect();container.querySelector('.trail-overview-waypoint')?.remove();};
}
