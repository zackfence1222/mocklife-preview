import {attachTraverseHud} from './traverse-hud.mjs?build=khumbu-camera-33';
import {drawStageLeg,stageRelief,formatRouteDistance} from './traverse-route-instrument.mjs?build=khumbu-camera-33';
import {symbol} from './field-symbols.mjs';

export function attachStageHud(api){
 const {root,cmd,sceneRef,now,play,pause,exit,clock,changePanel,switchMarkup}=api;
 const base=attachTraverseHud(api),image=stageRelief(),link=document.createElement('button');
 link.type='button';link.className='stage-depart';link.hidden=true;
 root.classList.add('sc-stages');root.querySelector('.sc-instrument').append(link);
 root.querySelector('.sc-mini').setAttribute('aria-label','查看这次试走路线');
 let panel='',raf=0,leg=null;
 const scene=()=>sceneRef(),state=()=>scene().status();
 const halt=()=>{cancelAnimationFrame(raf);raf=0;leg=null;};
 function show(markup,kind){halt();panel=kind;changePanel(markup);}
 function go(){halt();panel='';play();}
 function paused(){
   const s=state();
   if(s.stageFinished||s.phase==='done'){result();return;}
   show('<section class="cwm-menu"><span>珠峰南坡 · 分段试走</span><h2>'+s.journey.name+'</h2><p>'+clock(s.time)+'　·　'+Math.round(s.altM).toLocaleString('zh-CN')+' m</p>'+
     cmd('继续探索','resume','cwm-main')+switchMarkup()+'<div class="sc-elt">'+cmd(symbol('return')+'保存并离开','stage-leave','cwm-quiet')+cmd('结束本次试走','stage-stop','cwm-quiet')+'</div></section>','pause');
 }
 function showMap(travel){
   if(now()==='walking')pause();
   const s=state(),sc=scene(),loc=sc.stageLocations,curr=s.journey.stageIndex;
   const planned=travel?sc.planStage():null;
   if(travel&&!planned){go();return;}
   if(planned?.blocked){
     show('<section class="cwm-menu stage-menu"><h2>先在这里停一停</h2><p>'+planned.blocked+'</p>'+cmd('回到现场','stage-cancel','cwm-main')+'</section>','notice');return;
   }
   const goal=travel?loc[curr+1]:loc.at(-1);
   const altGain=travel?Math.round(goal.start.y-s.altM):0;
   const timeline=travel?loc.slice(curr,curr+2):loc;
   const marks=timeline.map(q=>'<span'+(q.id===loc[travel?curr+1:curr].id?' aria-current="location"':'')+'>'+q.name+'</span>').join('');
   const heading=travel?'前往'+goal.name:'这次试走的路线';
   const context=travel?formatRouteDistance(planned.metres)+'　·　'+(altGain>=0?'爬升 ':'下降 ')+Math.abs(altGain)+' m<br>山中约 '+Math.round(planned.seconds/60)+' 分钟　·　体力 '+Math.round(s.journey.body.stamina)+'% → '+Math.round(planned.body.stamina)+'%':'大本营至洛子壁脚';
   const back=travel?cmd('留在这里','stage-cancel','stage-back'):'';
   show('<section class="cwm-menu stage-menu"><span>珠峰南坡</span><h2>'+heading+'</h2><div class="stage-map-wrap"><canvas class="stage-map" role="img" aria-label="'+heading+'，沿本次南坡路线"></canvas></div><div class="stage-chain">'+marks+'</div><p>'+context+'</p>'+cmd(travel?'抵达'+goal.name:'回到现场',travel?'stage-arrive':'stage-cancel','cwm-main')+back+'</section>',travel?'transfer':'map');
   const canvas=root.querySelector('.stage-map');
   leg=planned || {start:loc[0].stationM,end:goal.stationM,stops:loc.map(q=>q.stationM)};
   const pins=travel?[{s:leg.start,label:loc[curr].name},{s:leg.end,label:goal.name}]:loc.map(q=>({s:q.stationM,label:q.name}));
   const route=leg,startTime=performance.now(),motion=travel&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
   const paint=()=>{
     if(!canvas.isConnected||route!==leg)return;
     const fraction=motion?Math.min(1,(performance.now()-startTime)/1650):1;
     drawStageLeg(canvas,sc.mapData,image,route,fraction,pins);
     if(fraction<1)raf=requestAnimationFrame(paint);
   };
   if(!image.complete)image.onload=()=>{cancelAnimationFrame(raf);paint();};
   paint();
   root.querySelector('[data-cmd="'+(travel?'stage-arrive':'stage-cancel')+'"]')?.focus({preventScroll:true});
 }
 function result(){
   const s=state(),a=s.journey,cleared=a.passed.out;
   const title=s.phase==='done'&&a.reason==='cold'?'在寒冷中结束试走':cleared.includes('rope')?'抵达绳端雪台':'在'+a.name+'收步';
   const reached=cleared.includes('rope')?'已亲手过梯桥、攀过洛子壁':cleared.includes('bridge')?'已亲手过昆布梯桥':'已探索'+a.name;
   show('<section class="cwm-menu stage-menu"><span>珠峰南坡 · 分段试走</span><h2>'+title+'</h2><p>'+reached+'<br>现场步行 '+formatRouteDistance(s.distanceM)+'　·　转场 '+formatRouteDistance(s.stageTravelM)+'</p>'+cmd('返回珠峰路线','stage-leave','cwm-main')+cmd('从大本营再走一次','stage-again','stage-back')+'</section>','result');
 }
 function refresh(s){
   base.refresh(s);const walking=now()==='walking',a=s.journey;
   if(walking&&panel){halt();panel='';}
   const next=a.stageAction,showLink=walking&&!!next&&!s.stageFinished;
   root.toggleAttribute('data-stage-depart',showLink);
   if(showLink){
     link.dataset.cmd=next.key;
     if(link.textContent!==next.label)link.textContent=next.label;
   }
   link.hidden=!showLink;
   root.querySelector('[data-read=place]').textContent='珠峰南坡 · 分段试走';
 }
 function command(k){
   if(k==='stage-next'){showMap(true);return true;}
   if(k==='route-map'){showMap(false);return true;}
   if(k==='stage-arrive'){
     if(panel!=='transfer'||!leg)return true;
     if(scene().enterStage()){go();}else{paused();api.announce('暂时无法在下一处落脚，可以继续探索这里');}
     return true;
   }
   if(k==='stage-cancel'){go();return true;}
   if(k==='stage-leave'){exit({stageLeave:true});return true;}
   if(k==='stage-again'&&panel==='result'){exit({restartStages:true});return true;}
   if(k==='stage-stop'||(k==='action'&&state().journey.primary?.key==='stage-shelter')){
     if(now()==='walking')pause();
     show('<section class="cwm-menu stage-menu"><h2>在这里收步？</h2><p>会留下本次试走实际抵达的位置。</p>'+cmd('继续探索','stage-cancel','cwm-main')+cmd('结束试走','stage-end','stage-back')+'</section>','confirm');return true;
   }
   if(k==='stage-end'||(k==='action'&&state().phase==='done')){
     if(now()==='walking')pause();scene().finishStage();result();return true;
   }
   return base.command(k);
 }
 return {...base,refresh,command,paused,
   backFromPanel(){if(['map','transfer','notice','confirm'].includes(panel)){go();return true;}if(panel==='result')return true;return base.backFromPanel();},
   dispose(){halt();image.onload=null;base.dispose();}};
}
