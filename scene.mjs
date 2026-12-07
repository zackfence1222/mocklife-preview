// Real source photographs with gameplay overlays. These views are explicitly
// photo-based interaction, not unmeasured free-roaming reconstruction.
import {environment,MAP,wallGestureTarget,getRidgePosture} from './model.mjs?build=khumbu-field-30';
import {getWallTechnique} from './participant.mjs?build=v21.2-20261105-route-stories';
import {getPlayIntent} from './play-intent.mjs?build=khumbu-field-30';
import {getJourneyTime} from './journey-time.mjs?build=khumbu-field-30';
import {wallPhotoView,drawWallPhotoInteraction} from './wall-photo-view.mjs?build=v21.2-20261105-route-stories';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const finite=(v,fallback=0)=>Number.isFinite(Number(v))?Number(v):fallback;
export function ridgePhotoPresentation({progress=0,height=360,enabled=false,posture='upright',fromPosture=posture,transitionProgress=1,wind=0,activeSeconds=0,held=false,u=0,instability=0,reducedMotion=false}={}){
 const q=clamp(finite(progress),0,1),t=Math.max(0,finite(activeSeconds)),low=posture==='low',fromLow=fromPosture==='low',transition=clamp(finite(transitionProgress,1),0,1),lowered=enabled?(reducedMotion?Number(low):mix(Number(fromLow),Number(low),transition*transition*(3-2*transition))):0;
 if(enabled)return {zoom:1.12+q*.24+lowered*.035,focusX:.48,focusY:.57-q*.10+lowered*.055,dx:0,dy:0,roll:0,lowered,posture:low?'low':'upright'};
 return {zoom:1.12+q*.24,focusX:.48,focusY:.62-q*.14,dx:reducedMotion?0:Math.sin(t*2.4)*Math.min(5,Math.abs(finite(wind))/6)*(held?1:.25),dy:reducedMotion?0:held?Math.sin(t*4)*1.5:finite(height,360)*.025,roll:reducedMotion?0:Math.sign(finite(wind))*finite(instability)/10*.075-(held?finite(u)*.018:0),lowered:0,posture:'upright'};
}
export function sceneSnowPresentation({wind=0,activeSeconds=0,cold=false,reducedMotion=false}={}){
 const signedWind=finite(wind),strength=Math.abs(signedWind);
 return {amount:Math.min(100,Math.round((cold?27:10)+Math.max(0,strength-12)*1.25)),direction:signedWind<0?-1:1,time:reducedMotion?0:Math.max(0,finite(activeSeconds)),speed:30+strength*5,streak:5+strength*.7,opacity:strength>18?.52:.25};
}
const images=new Map();
const urls=Object.fromEntries(Object.entries({everest:'./assets/photography/everest.webp',wall:'./assets/photography/wall.webp',ridge:'./assets/photography/ridge.webp',khumbu:'./assets/map3d/photo-patch/texture-clean.webp',cwm:'./assets/photography/cwm.webp'}).map(([key,path])=>[key,new URL(path,import.meta.url).href]));
function imageFor(key){if(!images.has(key)){const im=new Image();im.decoding='async';im.src=urls[key];images.set(key,im);}return images.get(key);}
export function preloadSceneAssets(){return Promise.all(Object.keys(urls).map(key=>{const im=imageFor(key);return im.complete?Promise.resolve():new Promise(resolve=>{im.addEventListener('load',resolve,{once:true});im.addEventListener('error',resolve,{once:true});});}));}
function photo(ctx,key,w,h,{zoom=1,focusX=.5,focusY=.5,dx=0,dy=0,transform=null}={}){
 const im=imageFor(key);if(!im.complete||!im.naturalWidth){ctx.fillStyle='#193746';ctx.fillRect(0,0,w,h);ctx.fillStyle='#d9e6e7';ctx.font='14px -apple-system,sans-serif';ctx.textAlign='center';ctx.fillText('正在载入实景…',w/2,h/2);return false;}
 if(transform){ctx.drawImage(im,transform.x,transform.y,transform.width,transform.height);return true;}
 const scale=Math.max(w/im.naturalWidth,h/im.naturalHeight)*zoom,sw=im.naturalWidth*scale,sh=im.naturalHeight*scale;
 const x=clamp(w/2-sw*focusX+dx,w-sw,0),y=clamp(h/2-sh*focusY+dy,h-sh,0);ctx.drawImage(im,x,y,sw,sh);return true;
}
function pill(ctx,text,x,y,{color='#f4f5ef',bg='rgba(12,33,39,.72)',size=12}={}){ctx.font=`500 ${size}px -apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif`;const width=ctx.measureText(text).width+20;ctx.fillStyle=bg;ctx.beginPath();ctx.roundRect(x-width/2,y-13,width,26,9);ctx.fill();ctx.fillStyle=color;ctx.textAlign='center';ctx.fillText(text,x,y+4);}
function snow(ctx,w,h,{amount,direction:dir,time:t,speed,streak,opacity}){
 ctx.save();ctx.strokeStyle=`rgba(237,246,247,${opacity})`;ctx.lineWidth=.9;
 for(let i=0;i<amount;i++){const x=((i*83+t*speed*dir)%(w+120)+w+120)%(w+120)-60,y=(i*71+t*22)%(h+40)-20;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-dir*streak,y+3);ctx.stroke();}ctx.restore();
}
function grading(ctx,w,h,daylight,light){
 const night=1-daylight;if(night>.05){ctx.fillStyle=`rgba(6,19,43,${night*.64})`;ctx.fillRect(0,0,w,h);const lamp=ctx.createRadialGradient(w*.5,h*.64,12,w*.5,h*.64,w*.58);lamp.addColorStop(0,`rgba(226,235,217,${night*.13})`);lamp.addColorStop(.65,'rgba(0,0,0,0)');lamp.addColorStop(1,`rgba(0,8,20,${night*.18})`);ctx.fillStyle=lamp;ctx.fillRect(0,0,w,h);}
 if(light==='dawn'||light==='dusk'){ctx.fillStyle='rgba(219,153,99,.08)';ctx.fillRect(0,0,w,h);}
 const shade=ctx.createLinearGradient(0,0,0,h);shade.addColorStop(0,'rgba(3,18,26,.40)');shade.addColorStop(.32,'rgba(3,18,26,0)');shade.addColorStop(.68,'rgba(3,18,26,0)');shade.addColorStop(1,'rgba(3,18,26,.7)');ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
}
export function drawScene(canvas,run,{now=0,held=false,u=0,hud='legacy',playIntent=null}={}){
 if(!canvas||!run)return;const rect=canvas.getBoundingClientRect(),w=rect.width||390,h=rect.height||360,dpr=Math.min(globalThis.devicePixelRatio||1,1.5);
 const pw=Math.round(w*dpr),ph=Math.round(h*dpr);if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
 const ctx=canvas.getContext('2d');if(!ctx)return;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
 const intent=playIntent||getPlayIntent(run);canvas.dataset.playIntent=intent.kind;canvas.dataset.forwardTarget=String(intent.showForwardTarget);
 const s=run.stage,l=run.local||{},e=environment(run),clock=getJourneyTime(run),q=clamp(run.p/(MAP[s]?.length||1),0,1),returning=run.phase==='returning',reducedMotion=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 // run.time freezes with the rules. Wall time is never an animation source for
 // the footstep or posture challenges, including their paused/result views.
 const activeTime=Math.max(0,finite(run.time)),ridgeEnabled=s==='ridge'&&run.config?.ridgePosture===true,posture=ridgeEnabled?getRidgePosture(run):null;
 const ridge=ridgePhotoPresentation({progress:q,height:h,enabled:ridgeEnabled,posture:posture?.id,fromPosture:posture?.fromId,transitionProgress:posture?.transitionProgress,wind:e.wind,activeSeconds:activeTime,held,u,instability:l.z,reducedMotion});
 const wall=s==='wall'&&!returning?wallPhotoView(run,{width:w,height:h,direction:wallGestureTarget(run),bearingSeconds:getWallTechnique(run).bearingSeconds}):null;
 let key=s==='wall'?'wall':s==='ridge'?'ridge':s==='basin'?'cwm':['approach','bridge'].includes(s)?'khumbu':'everest';if(returning)key='everest';
 let zoom=1.05,focusX=.5,focusY=.5,dx=0,dy=0;
 if(wall){zoom=wall.transform.zoom;}
 else if(s==='ridge'&&!returning){({zoom,focusX,focusY,dx,dy}=ridge);}
 else if(s==='bridge'&&!returning){zoom=1.1;focusX=.56;focusY=.6;dx=run.config?.bridgeFootsteps===true?0:-(l.x||0)*12;}
 else{zoom=1.04+q*.08;focusY=.55-q*.06;dy=!run.pending?Math.sin(activeTime*3)*1.2:0;}
 if(reducedMotion){dx=0;dy=0;}
 const roll=s==='ridge'&&!returning?ridge.roll:0;ctx.save();if(roll){ctx.translate(w/2,h/2);ctx.rotate(roll);ctx.translate(-w/2,-h/2);zoom+=.06;}photo(ctx,key,w,h,{zoom,focusX,focusY,dx,dy,transform:wall?.transform});ctx.restore();grading(ctx,w,h,clock.daylight,clock.light);snow(ctx,w,h,sceneSnowPresentation({wind:e.wind,activeSeconds:activeTime,cold:run.forecast==='cold',reducedMotion}));
 canvas.dataset.posture=ridgeEnabled?ridge.posture:'';canvas.dataset.postureLowered=ridgeEnabled?String(ridge.lowered):'';canvas.dataset.visualClock=String(activeTime);canvas.dataset.reducedMotion=String(reducedMotion);canvas.dataset.photoRoll=String(roll);canvas.dataset.photoDx=String(dx);canvas.dataset.wind=String(e.wind);
 if(wall){canvas.dataset.wallDirection=String(wall.ruleDirection);canvas.dataset.wallDirectionMatches=String(wall.directionMatches);canvas.dataset.wallStableUv=`${wall.stable.u},${wall.stable.v}`;canvas.dataset.wallTargetUv=wall.target?`${wall.target.u},${wall.target.v}`:'';canvas.dataset.wallTargetX=wall.target?String(wall.target.x):'';canvas.dataset.wallTargetY=wall.target?String(wall.target.y):'';canvas.dataset.wallPhotoTransform=JSON.stringify(wall.transform);if(!run.pending)drawWallPhotoInteraction(ctx,wall);}
 if(s==='ridge'&&!returning&&!run.pending){
  const strong=Math.abs(e.wind)>15,compact=ridgeEnabled&&h<240,nextPoint=l.saved>=6?'峰顶':'下一旗点';
  if((l.z||0)>3){const vg=ctx.createRadialGradient(w*.5,h*.5,w*.18,w*.5,h*.5,w*.72);vg.addColorStop(0,'rgba(150,37,17,0)');vg.addColorStop(1,`rgba(150,37,17,${Math.min(.38,(l.z-3)*.055)})`);ctx.fillStyle=vg;ctx.fillRect(0,0,w,h);}
  if(!ridgeEnabled&&e.windZone==='exposed'&&held&&run.observations?.ridge?.margin>=0)pill(ctx,'撑住了 · 保持方向',w*.5,h*.57,{color:'#c3f5d4'});
  if(!compact&&intent.showForwardTarget)pill(ctx,nextPoint,w*.52,hud==='scene-v11'?Math.max(h*.29,220):h*.29,{color:'#fff1cc'});
  if(ridgeEnabled&&hud!=='scene-v11'){
   const caption=posture.transitioning?'正在换姿 · 原地支撑':ridge.posture==='low'?(compact?'低姿慢行':'低姿慢行 · 风仍在吹'):!held?(compact?'原地支撑 · 低姿需按钮切换':'松手原地支撑 · 低姿需按钮切换'):strong?'直立快走 · 逆风支撑':'直立快走 · 留意阵风';
   pill(ctx,caption,w*.5,h*(compact?.43:.67),{color:ridge.posture==='low'?'#c3f5d4':'#ffe0b0'});
  }else if(!ridgeEnabled&&strong&&hud!=='scene-v11')pill(ctx,held?'阵风推向你 · 逆风支撑':'压低身体 · 稳住再走',w*.5,h*.67,{color:'#ffe0b0'});
 }
 if((s==='bridge'||l.patch==='manual')&&!returning){const x=clamp(l.x||0,-1.2,1.2);if(Math.abs(x)>.65){ctx.fillStyle=`rgba(166,47,30,${Math.max(0,Math.abs(x)-.6)*.32})`;ctx.fillRect(x>0?w*.84:0,0,w*.16,h);if(hud!=='scene-v11')pill(ctx,x>0?'右侧失稳 · 向左拖':'左侧失稳 · 向右拖',w*.5,h*.65,{color:'#ffdcbd'});}}
 if(run.pending&&['protect','withdraw','retract','backtrack'].includes(run.pending.kind)){ctx.fillStyle='rgba(4,19,31,.28)';ctx.fillRect(0,0,w,h);if(hud!=='scene-v11')pill(ctx,run.pending.kind==='protect'?'安全绳绷紧 · 正在拉回':run.pending.kind==='retract'?'回到刚才的支点':'沿绳安全收回',w*.5,h*.53,{color:'#ffe1b3'});}
 if(s==='camp'&&!returning)pill(ctx,'南坳 · 短暂补给',w*.5,h*.55,{color:'#fff1cf'});
}
