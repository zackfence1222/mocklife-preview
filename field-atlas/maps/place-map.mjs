// Local metre coordinates use the same latitude-adjusted Web Mercator as the build step.
import {bindGeoInput} from './map-input.mjs';
const C=40075016.6856,TAU=Math.PI*2;
const dataRoot=new URL('./data/',import.meta.url);
const DRAW={building:'#bcb5a9',street:'#fffaf1',main:'#e8d3a9',motor:'#d1ac8a',rail:'#6c6c62',river:'#77aeb7',stream:'#8fbec2',path:'#9d907b',water:'#9dc9c8',court:'#a8bdab'};
const icons={
 mountain:'M-8 5 0-7 8 5ZM-3 -2 0 0 2-3',water:'M-8 0Q-5 -4-2 0T4 0T10 0M-8 5Q-5 1-2 5T4 5',view:'M-8 0Q0-9 8 0Q0 9-8 0ZM-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
 culture:'M-8-3 0-7 8-3ZM-6 4v-5M-1 4v-5M4 4v-5M-8 6H8',park:'M0-8-6 0h3l-4 5H7L3 0h3ZM0 5v3',sport:'M-6-6H6V6H-6ZM0-6V6M-6 0H6',rail:'M-5-6H5V3H-5ZM-5-1H5M-3 3l-3 5M3 3l3 5',
 camp:'M-8 6 0-6 8 6ZM-3 6 0 1 3 6',camera:'M-8-3h4l2-3h4l2 3h4v9H-8ZM-3 1a3 3 0 1 0 6 0a3 3 0 1 0-6 0',place:'M0 6Q-6 0-5-3a5 5 0 0 1 10 0Q6 0 0 6ZM-1-3a1 1 0 1 0 2 0a1 1 0 1 0-2 0'
};
const paths=new Map();
function path(s){if(!paths.has(s))paths.set(s,new Path2D(s));return paths.get(s);}
function icon(p){
 const s=p.kind+' '+(p.home?p.group||'':'');
 if(/mountain|peak|山峰|山口|火山|冰川/.test(s))return 'mountain';
 if(/sea|water|海|河|潜|diving|island|sport-water|岛|礁|港|渡|湖|surf|湾/.test(s))return 'water';
 if(/view|观景|观测|展望/.test(s))return 'view';
 if(/馆|寺|神社|宗教|教堂|遗址|城堡|古迹|纪念碑|艺术|堂|culture|museum/.test(s))return 'culture';
 if(/公园|步道|森林|树|自然保护|花园|trail|hiking|wilderness/.test(s))return 'park';
 if(/sport|球场|球馆|体育|tennis|滑雪/.test(s))return 'sport';
 if(/车站|rail|乘降/.test(s))return 'rail';
 if(/营|山屋|camp/.test(s))return 'camp';
 if(/机位|camera|photo|巡礼/.test(s))return 'camera';
 return 'place';
}
function mercY(lat){return (1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2;}
function local(p,entry){const factor=C*Math.cos(p.lat*Math.PI/180);return {x:(((entry.lon-p.lon+540)%360)-180)*factor/360,y:(mercY(entry.lat)-mercY(p.lat))*factor};}
function clamp(v,min,max){return Math.min(max,Math.max(min,v));}
function styleSheet(){const target=new URL('./place-map.css',import.meta.url).href;if(!document.querySelector('link[data-place-map-style]')){const tag=document.createElement('link');tag.rel='stylesheet';tag.href=target;tag.dataset.placeMapStyle='';document.head.append(tag);}}
function element(tag,cls,at){const e=document.createElement(tag);if(cls)e.className=cls;if(at)Object.entries(at).forEach(([k,v])=>e.setAttribute(k,v));return e;}
const ZH_EXACT={'photo spot':'摄影机位','postcard picture':'明信片取景点','free view point':'开放观景台','free viewpoint':'开放观景台',viewpoint:'观景台','view point':'观景台',lookout:'瞭望点','lookout hill':'瞭望山丘',overlook:'观景台','overlook over the east':'东向观景台','northwest overlook':'西北观景台','southeast overlook':'东南观景台',parking:'停车场','parking lot':'停车场','parking area':'停车区','car park':'停车场',trailhead:'步道起点','trail head':'步道起点',information:'游客问询处','tourist information':'游客问询处','tourist information office':'游客问询处','tourist information, rest area':'问询与休息区','travel information':'旅行问询处','information booth':'问询亭','visitor center':'访客中心','visitor centre':'访客中心',waterfront:'滨水岸线',restroom:'公共洗手间',restrooms:'公共洗手间',toilet:'公共洗手间',toilets:'公共洗手间',campground:'露营地',campsite:'露营地','picnic area':'野餐休息区',entrance:'入口'};
function localizePoiName(raw){
 const s=String(raw||'').trim();if(!s||/[\u4e00-\u9fff]/.test(s))return s;
 const low=s.toLowerCase().replace(/\s+/g,' ');if(ZH_EXACT[low])return ZH_EXACT[low];
 const ps=s.match(/^photo\s*spot\s*#?\s*(\d+)$/i);if(ps)return '摄影机位 #'+ps[1];
 return s.replace(/\bTourist Information Office\b/gi,'游客问询处').replace(/\bInformation Booth\b/gi,'问询亭').replace(/\bVisitor Cent(?:er|re)\b/gi,'访客中心').replace(/\bFree View\s*Point\b/gi,'开放观景台').replace(/\bView\s*Point\b/gi,'观景台').replace(/\bViewpoint\b/gi,'观景台').replace(/\bOverlook\b/gi,'观景台').replace(/\bFire Lookout\b/gi,'山火瞭望台').replace(/\bLookout\b/gi,'瞭望点').replace(/\bParking Lot\b/gi,'停车场').replace(/\bParking Area\b/gi,'停车区').replace(/\bTrailhead\b/gi,'步道起点').replace(/\bCampground\b/gi,'露营地');
}
function marks(list,place){
 const out=[];
 for(const point of list){
  if(!point||!point.id||!point.name||!Number.isFinite(point.lon)||!Number.isFinite(point.lat))continue;
  const localizedName=localizePoiName(point.name);
  const {x,y}=local(place,point);
  const nameKey=localizedName.trim().toLocaleLowerCase().replace(/[\s·・]/g,'');
  const previous=out.find(other=>{
   const gap=Math.hypot(x-other.x,y-other.y);
   return other.id===point.id||(other.nameKey===nameKey&&gap<120)||(!other.home&&point.destinationId&&gap<4);
  });
  if(previous){
   if(point.destinationId){previous.destinationId=point.destinationId;if(!previous.photo)previous.photo=point.photo;}
   if(!previous.source&&point.source)previous.source=point.source;
   continue;
  }
  out.push({...point,name:localizedName,nameKey,x,y,source:point.source||point.sourceUrl});
 }
 return out;
}
const symbols={out:'M4 12h16',in:'M4 12h16M12 4v16',reset:'M5 8a8 8 0 1 1 0 9M5 3v5h5'};
function fadeBorder(image){
 const cv=document.createElement('canvas');cv.width=image.naturalWidth;cv.height=image.naturalHeight;
 const c=cv.getContext('2d'),w=cv.width,h=cv.height,n=Math.max(12,Math.round(w*.09));
 c.drawImage(image,0,0);c.globalCompositeOperation='destination-in';
 for(const [x,y,ex,ey] of [[0,0,n,0],[w,0,w-n,0],[0,0,0,n],[0,h,0,h-n]]){
  const g=c.createLinearGradient(x,y,ex,ey);g.addColorStop(0,'transparent');g.addColorStop(1,'black');c.fillStyle=g;c.fillRect(0,0,w,h);
 }
 return cv;
}
function loadImage(src){return new Promise((resolve,reject)=>{const im=new Image();im.decoding='async';im.onload=()=>resolve(im);im.onerror=reject;im.src=src;});}
function initial(place,route,points){
 const environment=place.group||place.kind;let span=({mountain:11500,hiking:7800,nature:6800,hike:7200,ski:6200,dive:10500,tennis:900,wilderness:8500,island:5600,water:5500,domestic:1500,culture:1000,city:1450,sport:1300})[environment]||2600;
 let x=0,y=0;
 if(route.length){const measured=route.flat().filter(p=>Math.abs(p.x)<24500&&Math.abs(p.y)<24500);if(measured.length>1){const xs=measured.map(p=>p.x),ys=measured.map(p=>p.y),minx=Math.min(...xs),maxx=Math.max(...xs),miny=Math.min(...ys),maxy=Math.max(...ys);x=(minx+maxx)/2;y=(miny+maxy)/2;span=clamp(Math.max(maxx-minx,(maxy-miny)*1.35)*1.33,720,30000);}}
 else if(place.id==='hida-furukawa-station'){x=-150;y=80;span=1450;}
 else if((environment==='city'||environment==='culture')&&points.length===1){span=1400;}
 return {x,y,span};
}
function prepareRoutes(place,route){if(!route)return [];const paths=route.segments?.length?route.segments:[route.coordinates];return paths.filter(Array.isArray).map(seg=>seg.filter(q=>Array.isArray(q)&&q.length>=2&&Number.isFinite(q[0])&&Number.isFinite(q[1])).map(([lon,lat])=>local(place,{lon,lat}))).filter(p=>p.length>1);}
export function mountPlaceMap(host,{place,anchors=place.anchors||[],route=place.route,onSelect=()=>{},onPoints=()=>{},restore}){
 if(!host||!place||!Number.isFinite(place.lat)||!Number.isFinite(place.lon))throw Error('地点缺少有效地理坐标');
 return setup(host,{place,anchors,route,onSelect,onPoints,restore});
}
async function setup(host,{place,anchors,route,onSelect,onPoints,restore}){
 styleSheet();
 const res=await fetch(new URL(encodeURIComponent(place.id)+'.json',dataRoot));
 if(!res.ok)throw Error('未能载入地点底图 '+res.status);
 const pack=await res.json();
 const known=anchors.some(p=>Math.abs(p.lat-place.lat)<.00002&&Math.abs(p.lon-place.lon)<.00002)?anchors:[{id:'home',name:place.shortName||place.name,kind:place.group,lat:place.lat,lon:place.lon},...anchors];
 const mapped=marks([...known.map(a=>({...a,curated:true,home:Math.abs(a.lat-place.lat)<.000025&&Math.abs(a.lon-place.lon)<.000025,group:place.group})),...(pack.related||[]),...pack.points],place);
 const coords=prepareRoutes(place,route);
 const byId=new Map(mapped.map(p=>[p.id,p]));
 for(const p of mapped)if(p.destinationId)byId.set('catalog-'+p.destinationId,p);
 const original=initial(place,coords,mapped),cam={...original};
 if(restore&&[restore.x,restore.y,restore.span].every(Number.isFinite))Object.assign(cam,{x:restore.x,y:restore.y,span:restore.span});
 let chosen=byId.get(restore?.selected)||mapped.find(p=>p.home)||mapped[0],width=0,height=0,dpr=1,raf=0,buttons=[],hits=[],alive=true;
 const root=element('div','pmap'),surface=element('div','pmap-surface',{'aria-label':place.name+'地图，可拖动或使用方向键平移，加减键缩放',role:'region',tabindex:'0'});
 const canvas=element('canvas');surface.append(canvas);root.append(surface);
 const controls=element('div','pmap-controls geo-controls',{'aria-label':'地图视野',role:'group'});root.append(controls);
 const scale=element('div','pmap-scale',{'aria-hidden':'true'}),scaleText=element('span'),ruler=element('i');scale.append(scaleText,ruler);root.append(scale);
 const credit=element('a','pmap-credit',{href:new URL('./sources.html',import.meta.url).href,target:'_blank',rel:'noopener','aria-label':'地图与高程来源'});credit.textContent='© OpenStreetMap · 地图来源';root.append(credit);host.replaceChildren(root);
 const ctx=canvas.getContext('2d'),images=[],vector={};
 function compileGeometry(groups){
   const layers={};
   for(const [name,body] of Object.entries(groups||{})){
    const input=atob(body);let offset=0;const line=new Path2D();
    function integer(){let n=0,shift=0,b;do{b=input.charCodeAt(offset++);n+=(b&127)*2**shift;shift+=7;}while(b&128);return n;}
    function delta(){const u=integer();return (u&1)?-(u+1)/2:u/2;}
    while(offset<input.length){const count=integer();let x=0,y=0;for(let i=0;i<count;i++){x+=delta();y+=delta();if(i)line.lineTo(x,y);else line.moveTo(x,y);}if(name.endsWith('+'))line.closePath();}
    layers[name]=line;
   }
   return layers;
 }
 const mid=compileGeometry(pack.levels[1].encoded),detail=compileGeometry(pack.levels[2].encoded);Object.assign(vector,detail);
 const mapSize=()=>Math.max(1,width);
 const project=(x,y)=>({x:(x-cam.x)*mapSize()/cam.span+width/2,y:(y-cam.y)*mapSize()/cam.span+height/2});
 function minimum(){const radius=Math.max(Math.abs(cam.x),Math.abs(cam.y));return radius<540&&Object.keys(vector).length?46:radius<2100&&pack.levels[1]?.geom?360:radius<2100&&pack.terrain?1200:2300;}
 function limit(){
  cam.span=clamp(cam.span,minimum(),32000);
  const hw=cam.span/2,hh=hw*height/mapSize();
  cam.x=clamp(cam.x,-25000+Math.min(23000,hw),25000-Math.min(23000,hw));
  cam.y=clamp(cam.y,-25000+Math.min(23000,hh),25000-Math.min(23000,hh));
 }
 function schedule(){if(!raf&&alive)raf=requestAnimationFrame(()=>{raf=0;render();});}
 function zoom(by,anchor){
  const prev=cam.span;cam.span=clamp(prev/by,minimum(),32000);const diff=(prev-cam.span)/mapSize();
  cam.x+=(anchor.x-width/2)*diff;cam.y+=(anchor.y-height/2)*diff;limit();schedule();
 }
 function pan(dx,dy){cam.x-=dx*cam.span/mapSize();cam.y-=dy*cam.span/mapSize();limit();schedule();}
 function reset(){Object.assign(cam,original);limit();schedule();}
 function focus(id){const p=byId.get(typeof id==='string'?id:id?.id);if(!p)return false;chosen=p;cam.x=p.x;cam.y=p.y;cam.span=clamp(Math.min(cam.span,850),minimum(),32000);limit();schedule();onSelect(p);return true;}
 function choose(p){chosen=p;schedule();onSelect(p);}
 for(const [key,title] of [['out','缩小地图'],['in','放大地图'],['reset','回到地点全貌']]){
  const b=element('button','',{type:'button','aria-label':title,title});b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+symbols[key]+'"/></svg>';
  b.onclick=()=>key==='reset'?reset():zoom(key==='in'?1.85:1/1.85,{x:width/2,y:height/2});controls.append(b);buttons.push(b);
 }
 const unbind=bindGeoInput(surface,{zoom,drag:pan,twoDrag:pan,reset});
 const click=e=>{const rect=surface.getBoundingClientRect(),px=e.clientX-rect.left,py=e.clientY-rect.top;let candidate=null,best=Infinity;for(const hit of hits){const d=Math.hypot(px-hit.x,py-hit.y);if((d<19||hit.text&&px>=hit.text[0]&&px<=hit.text[2]&&py>=hit.text[1]&&py<=hit.text[3])&&d<best){best=d;candidate=hit.p;}}if(candidate)choose(candidate);};
 surface.addEventListener('click',click);
 const frame=()=>{const b=host.getBoundingClientRect();width=Math.round(b.width);height=Math.round(b.height);dpr=clamp(window.devicePixelRatio||1,1,2);canvas.width=Math.max(1,Math.round(width*dpr));canvas.height=Math.max(1,Math.round(height*dpr));limit();schedule();};
 const observer=new ResizeObserver(frame);observer.observe(host);
 function layers(){
  ctx.save();ctx.translate(width/2-cam.x*width/cam.span,height/2-cam.y*width/cam.span);const k=width/cam.span;ctx.scale(k,k);
  for(let i=0;i<pack.levels.length;i++){
   const lv=pack.levels[i],im=images[i];if(!im)continue;
   const h=lv.half;if(i>0&&cam.span>h*(i===1?6:5))continue;
   ctx.drawImage(im,-h,-h,h*2,h*2);
  }
  const colors=Object.assign({},DRAW,{wood:'#becbb0',grass:'#d2d8b6',field:'#dedfbc',sand:'#e8dab7',ice:'#ecf4f2',urban:'#dfdacf',runway:'#b3b4ac',border:'#afa5a3'});
  function survey(shapes,half,visible){
   if(cam.span>=visible||!Object.keys(shapes).length)return;
   ctx.save();ctx.beginPath();ctx.rect(-half,-half,2*half,2*half);ctx.clip();ctx.lineCap='round';ctx.lineJoin='round';
   for(const name of ['wood','grass','field','sand','ice','urban','court','water','river','stream','border','runway','building','street','main','motor','rail','path']){
    const area=shapes[name+'+'],line=shapes[name+'-'];
    if(area){ctx.fillStyle=colors[name];ctx.fill(area,'evenodd');if(name==='building'&&half===570){ctx.lineWidth=.5;ctx.strokeStyle='#b0a699';ctx.stroke(area);}}
    if(line){ctx.lineWidth=Math.max((half===570?.72:1)/k,({motor:6,main:5,street:3.3,path:1,rail:1.4,river:4,stream:1.2})[name]||1);ctx.strokeStyle=colors[name];ctx.stroke(line);}
   }ctx.restore();
  }
  survey(mid,2300,13800);survey(detail,570,2850);
  if(coords.length){ctx.lineCap='round';ctx.lineJoin='round';for(const line of coords){ctx.beginPath();line.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.lineWidth=4.4/k;ctx.strokeStyle='#fff7e7';ctx.stroke();ctx.lineWidth=2.25/k;ctx.strokeStyle='#a55235';ctx.stroke();}}
  ctx.restore();
 }
 function overlay(){
  hits=[];const occupied=[[width-155,0,width,58],[0,height-20,70,height],[width-137,height-18,width,height]];
  const room=r=>r[0]>3&&r[1]>3&&r[2]<width-3&&r[3]<height-3&&!occupied.some(b=>r[0]<b[2]&&r[2]>b[0]&&r[1]<b[3]&&r[3]>b[1]);
  const sorted=mapped.slice().sort((a,b)=>Number(b===chosen)-Number(a===chosen)||Number(b.home)-Number(a.home)||Number(!!b.curated)-Number(!!a.curated)||Math.hypot(a.x-cam.x,a.y-cam.y)-Math.hypot(b.x-cam.x,b.y-cam.y));
  for(const p of sorted){
   let {x,y}=project(p.x,p.y);const selected=p===chosen,r=selected?11:p.curated?8:6.8;
   const footprint=[x-r-4,y-r-4,x+r+4,y+r+4];if(!room(footprint))continue;occupied.push(footprint);
   ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fillStyle=selected?'#9a452a':p.curated?'#385e50':'#5c7566';ctx.fill();ctx.lineWidth=1.7;ctx.strokeStyle='#fff7e4';ctx.stroke();
   ctx.save();ctx.translate(x,y);ctx.scale(r/10,r/10);ctx.lineWidth=1.5;ctx.strokeStyle='#fffbed';ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke(path(icons[icon(p)]));ctx.restore();
   const hit={x,y,p};hits.push(hit);
   let nm=p.name;if(nm.length>23)nm=nm.slice(0,21)+'…';
   ctx.font=(selected?'650 12px':'550 11px')+' -apple-system, system-ui, sans-serif';const w=ctx.measureText(nm).width;
   const right=[x+r+5,y-9,x+r+8+w,y+9],left=[x-r-8-w,y-9,x-r-5,y+9];
   const label=room(right)?right:room(left)?left:null;
   if(label){occupied.push(label);hit.text=label;ctx.textAlign='left';ctx.textBaseline='middle';ctx.lineWidth=3.8;ctx.strokeStyle='#f8f5e7';ctx.strokeText(nm,label[0]+1,y);ctx.fillStyle=selected?'#703318':'#31463d';ctx.fillText(nm,label[0]+1,y);}
  }
  for(const [n,x,y,k] of pack.labels){
   const q=project(x,y);if(q.x<0||q.y<0||q.x>width||q.y>height)continue;
   if(cam.span>4300&&k==='road')continue;
   const ln=localizePoiName(n);const nm=ln.length>26?ln.slice(0,24)+'…':ln;ctx.font='500 '+(k==='town'?11:10)+'px -apple-system, system-ui, sans-serif';
   const w=ctx.measureText(nm).width,r=[q.x-w/2-4,q.y-7,q.x+w/2+4,q.y+7];if(!room(r))continue;occupied.push(r);
   ctx.textBaseline='middle';ctx.textAlign='center';ctx.strokeStyle='#f3f0e0';ctx.lineWidth=2.7;ctx.strokeText(nm,q.x,q.y);ctx.fillStyle=k==='water'?'#477783':k==='road'?'#756957':'#56644d';ctx.fillText(nm,q.x,q.y);
  }
 }
 function render(){if(!alive||!width||!height)return;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#e8e6da';ctx.fillRect(0,0,width,height);layers();overlay();buttons[0].disabled=cam.span>=31999;buttons[1].disabled=cam.span<=minimum()+.1;
  const limitM=cam.span/width*65;const power=10**Math.floor(Math.log10(limitM));const unit=([5,2,1].find(a=>a*power<=limitM)||1)*power;
  scaleText.textContent=unit>=1000?unit/1000+' km':unit+' m';ruler.style.width=(unit/cam.span*width)+'px';root.dataset.span=String(Math.round(cam.span));root.dataset.points=String(mapped.length);
 }
 const imageReady=pack.levels.map(async(l,i)=>{if(!l.file)return;const bitmap=await loadImage(new URL(l.file,dataRoot).href);images[i]=i?fadeBorder(bitmap):bitmap;schedule();});
 frame();onPoints(mapped);
 try{await Promise.all(imageReady);}catch(e){alive=false;unbind();observer.disconnect();cancelAnimationFrame(raf);root.remove();throw e;}
 const controller={focus,reset,snapshot:()=>({x:cam.x,y:cam.y,span:cam.span,selected:chosen?.id||null}),getPoints:()=>mapped.slice(),destroy(){alive=false;unbind();observer.disconnect();cancelAnimationFrame(raf);surface.removeEventListener('click',click);root.remove();}};
 return controller;
}
