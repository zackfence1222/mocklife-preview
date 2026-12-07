import {getTimeOfDay} from './journey-time.mjs?build=khumbu-field-30';
// Presentation only. Helpers read completed snapshots; no model state is mutated.
export const SUMMIT_DURATION_MS = 4800;
const clamp01 = n => Math.max(0,Math.min(1,Number(n)||0));
const esc = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ridgePhotoUrl = new URL('./assets/photography/ridge.webp',import.meta.url).href;
const photoUrl = new URL('./assets/photography/summit.webp',import.meta.url).href;
let preload;
export function preloadSummitExperience(){
 if(preload||typeof Image!=='function')return preload??Promise.resolve(false);
 preload=new Promise(resolve=>{const image=new Image();image.onload=()=>resolve(true);image.onerror=()=>resolve(false);image.src=photoUrl;});return preload;
}
export function getSummitMoment(elapsed,{reducedMotion=false}={}){
 const ms=reducedMotion?SUMMIT_DURATION_MS:Math.max(0,Number(elapsed)||0);
 return {elapsed:ms,progress:clamp01(ms/SUMMIT_DURATION_MS),transition:clamp01(ms/400),view:clamp01((ms-900)/900),grounded:ms<900?clamp01((ms-100)/250)*clamp01((900-ms)/250):0,altitude:clamp01((ms-3000)/600),arrival:clamp01((ms-3600)/600),controls:clamp01((ms-4400)/400),ready:ms>=4400};
}
export function getPhotographGrade(moment={}){
 let climate=moment;
 if(!Number.isFinite(moment.daylight)&&/^\d{2}:\d{2}$/.test(moment.time??'')){const [hh,mm]=moment.time.split(':').map(Number);climate={...getTimeOfDay(hh+mm/60),...moment};}
 const light=climate.light??'day',daylight=Number.isFinite(climate.daylight)?clamp01(climate.daylight):light==='night'?0:['dawn','dusk'].includes(light)?.4:1;
 return {light,daylight,lightLabel:climate.lightLabel??({day:'白昼',dawn:'晨光',dusk:'暮色',night:'夜间'}[light]??'白昼'),shade:Number(((1-daylight)*.56).toFixed(3)),warm:['dawn','dusk'].includes(light)?.08:0};
}
export function getAftermathBackdrop(run,{practice=null}={}){
 const high=!!run.oxygenEnabled||['snow','ridge'].includes(run.pending?.sourceStage??run.stage);
 return {src:new URL(`./assets/photography/camp-${high?'high':'base'}.jpg`,import.meta.url).href,context:practice?'training-camp':high?'high-camp':'base-camp',objectPosition:'50% 65%'};
}
// Renderer contract: prepare / play / pause / resume / destroy. The local
// photograph additionally supports seek for deterministic QA and the UI clock.
export function createPhotographRenderer(host,{source=photoUrl}={}){
 const doc=host.ownerDocument;const image=doc.createElement('img');image.src=source;image.alt='Carlos Pauner于2013年拍摄的珠峰峰顶远眺历史照片';image.draggable=false;host.append(image);
 let destroyed=false,paused=false,onComplete=null,completed=false;
 const seek=progress=>{if(destroyed||paused)return;const t=clamp01(progress),e=1-Math.pow(1-t,2);image.style.transform=`translate3d(0,${(1-e)*4.4}%,0) scale(${1+(1-e)*.16})`;if(t>=1&&!completed){completed=true;onComplete?.();}};
 return {kind:'photograph',prepare:async()=>({ready:true,kind:'photograph'}),play:({reducedMotion=false,onComplete:done}={})=>{onComplete=done;seek(reducedMotion?1:0);return Promise.resolve({started:true});},seek,pause(){paused=true;},resume(){paused=false;},destroy(){destroyed=true;image.remove();}};
}
export function mountSummitExperience(host,options={}){
 const doc=host.ownerDocument??globalThis.document,view=doc.defaultView??globalThis.window;
 const reducedMotion=options.reducedMotion??view.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;
 const arrival=options.arrival??{},grade=getPhotographGrade(arrival),practice=!!options.practice,entryImage=options.entryImage??options.departureImage??ridgePhotoUrl;
 host.innerHTML=`<section class="summit-experience" role="dialog" aria-modal="true" aria-label="${practice?'山脊练习抵达峰顶':'抵达珠峰峰顶'}，画面演出期间体力与供氧暂停" tabindex="-1" data-phase="opening" data-practice="${practice}"><div class="summit-photograph"><div class="photograph-grade" aria-hidden="true"></div></div>${entryImage?'<div class="summit-departure" aria-hidden="true"></div>':''}<div class="summit-grounded" aria-hidden="true">站稳了</div><div class="summit-shade" aria-hidden="true"></div><button class="summit-skip" data-summit-action="skip">跳过演出 <span aria-hidden="true">↗</span></button><div class="summit-arrival" aria-live="polite"><p class="summit-mode">${practice?'山脊练习 · 抵达峰顶':'EVEREST · 已抵达'}</p><h1 id="summit-altitude">8,848.86 <span>m</span></h1><p class="summit-time">抵达于 ${esc(arrival.dayLabel??'当日')} ${esc(arrival.time??'—')} · ${grade.lightLabel}</p></div><div class="summit-footer"><p class="summit-frozen">你到了。</p><button class="summit-return" data-summit-action="return" disabled><span>开始返回营地</span><span aria-hidden="true">↘</span></button><p class="summit-scope">${practice?'山脊练习已通过，接下来返回。':''}</p></div><a class="summit-source" href="${new URL('./assets/photography/sources.html',import.meta.url).href}" target="_blank" rel="noopener">2013峰顶历史照片 · ${grade.light==='day'?'摄影运镜':grade.lightLabel+'摄影演绎'}</a></section>`;
 const root=host.querySelector('.summit-experience'),backdrop=root.querySelector('.summit-photograph'),departure=root.querySelector('.summit-departure'),skip=root.querySelector('[data-summit-action="skip"]'),back=root.querySelector('[data-summit-action="return"]'),source=root.querySelector('.summit-source');
 root.dataset.light=grade.light;root.dataset.entryGraded=String(options.entryGraded??entryImage.startsWith('data:image/'));root.style.setProperty('--photo-night',String(grade.shade));root.style.setProperty('--photo-warm',String(grade.warm));
 if(departure&&entryImage)departure.style.backgroundImage=`url("${entryImage}")`;
 const renderer=options.renderer??createPhotographRenderer(backdrop);
 let lastBeat=null;const emitBeat=beat=>{if(lastBeat===beat)return;lastBeat=beat;options.onBeat?.(beat);};
 let destroyed=false,elapsed=Math.max(0,Number(options.initialElapsed)||0),last=null,raf=null,paused=false,returned=false;
 const autoPlay=options.autoPlay!==false;
 const now=()=>view.performance.now();
 const present=({silent=false}={})=>{const moment=getSummitMoment(elapsed,{reducedMotion});root.style.setProperty('--summit-altitude',String(moment.altitude));root.style.setProperty('--summit-arrival',String(moment.arrival));root.style.setProperty('--summit-controls',String(moment.controls));root.style.setProperty('--summit-transition',String(moment.transition));root.style.setProperty('--summit-view',String(moment.view));root.style.setProperty('--summit-grounded',String(moment.grounded));root.dataset.phase=moment.ready?'ready':moment.altitude>0?'arrival':'opening';renderer.seek?.(moment.progress);back.disabled=!moment.ready;source.tabIndex=moment.ready?0:-1;skip.hidden=moment.ready;if(moment.ready&&doc.activeElement===skip)back.focus({preventScroll:true});if(!silent)emitBeat(moment.ready?'settled':moment.view>0?'reveal':'arrival');options.onFrame?.(moment);return moment;};
 const frame=time=>{raf=null;if(destroyed||paused)return;if(last!==null)elapsed+=Math.max(0,Math.min(100,time-last));last=time;const moment=present();if(moment.progress<1)raf=view.requestAnimationFrame(frame);};
 const start=()=>{if(!autoPlay||destroyed||paused||raf!==null||getSummitMoment(elapsed,{reducedMotion}).progress>=1)return;last=now();raf=view.requestAnimationFrame(frame);};
 const skipMotion=()=>{if(destroyed)return;options.onMotionStop?.('skip');elapsed=SUMMIT_DURATION_MS;renderer.resume?.();present({silent:true});if(raf!==null)view.cancelAnimationFrame(raf);raf=null;back.focus({preventScroll:true});};
 const click=event=>{const button=event.target.closest('[data-summit-action]');if(!button)return;if(button.dataset.summitAction==='skip')skipMotion();else if(button.dataset.summitAction==='return'&&!back.disabled&&!returned){returned=true;emitBeat('return');options.onReturn?.();}};
 const key=event=>{if(event.code==='Escape'){event.preventDefault();skipMotion();return;}if(event.code==='Tab'){const items=[skip,back,source].filter(item=>!item.hidden&&!item.disabled&&item.tabIndex!==-1);if(!items.length)return;event.preventDefault();const i=items.indexOf(doc.activeElement),next=(i+(event.shiftKey?-1:1)+items.length)%items.length;items[next].focus();}};
 const pause=()=>{if(destroyed)return;options.onMotionStop?.('background');paused=true;last=null;if(raf!==null)view.cancelAnimationFrame(raf);raf=null;renderer.pause?.();};
 const resume=()=>{if(destroyed)return;paused=false;renderer.resume?.();start();};
 const visibility=()=>doc.hidden?pause():resume();
 root.addEventListener('click',click);root.addEventListener('keydown',key);doc.addEventListener('visibilitychange',visibility);
 renderer.prepare?.({maxWaitMs:0});renderer.play?.({duration:SUMMIT_DURATION_MS,reducedMotion});present();root.focus({preventScroll:true});start();
 return {skip:skipMotion,pause,resume,seek(ms){elapsed=Math.max(0,Number(ms)||0);return present();},getState(){return {...getSummitMoment(elapsed,{reducedMotion}),kind:renderer.kind??'photograph',paused};},destroy(){if(destroyed)return;destroyed=true;options.onMotionStop?.('destroy');if(raf!==null)view.cancelAnimationFrame(raf);root.removeEventListener('click',click);root.removeEventListener('keydown',key);doc.removeEventListener('visibilitychange',visibility);renderer.destroy?.();root.remove();}};
}
const stageLabels={approach:'冰瀑入口',bridge:'梯桥',basin:'西冰斗',wall:'冰壁',camp:'南坳',snow:'雪坡',ridge:'山脊'};
export function buildJourneyTrace(run,{startedAt=0,practice=null}={}){
 const events=(run.events??[]).filter(e=>Number(e.time)>=startedAt-1e-6),visited=[];
 for(const entry of run.stageEntries??[]){if(Number(entry.time)<startedAt-1e-6||practice&&entry.stage!==practice)continue;if(!visited.some(x=>x.stage===entry.stage))visited.push({stage:entry.stage,label:stageLabels[entry.stage]??entry.stage,time:entry.time});}
 if(!visited.length&&stageLabels[practice??run.stage])visited.push({stage:practice??run.stage,label:stageLabels[practice??run.stage],time:startedAt});
 if(events.some(e=>e.type==='summit'))visited.push({stage:'summit',label:'峰顶',time:events.find(e=>e.type==='summit').time});
 if(run.finished){const assisted=['assisted','summit_assisted'].includes(run.outcome);visited.push({stage:'return',label:assisted?'队伍接应':'返回',time:run.time});}
 return visited;
}
export function getAftermath(run,{practice=null,passed=false}={}){
 if(practice)return {kind:'practice',eyebrow:'本关练习 · 已结算返回',title:passed?'本关练习通过':'本关练习结束'};
 if(run.outcome==='complete')return {kind:'complete',eyebrow:'珠峰 · 已登顶',title:'已独立返回营地'};
 if(run.outcome==='summit_assisted')return {kind:'assisted',eyebrow:'珠峰 · 登顶记录保留',title:'已由队伍协助返回'};
 if(run.outcome==='retreated')return {kind:'retreated',eyebrow:'这次尚未登顶',title:'已独立下撤返回'};
 return {kind:'assisted',eyebrow:'这次尚未登顶',title:'队伍已接应你'};
}
const clock=seconds=>`${Math.floor(Math.max(0,seconds)/60)}:${String(Math.floor(Math.max(0,seconds)%60)).padStart(2,'0')}`;
export function renderJourneyAftermath({run,practice=null,practiceResult=null,seconds=run.time,protectionCount=run.protections,facts=[],reason='',keyEvents=[],startedAt=0,returnSkipped=false,endTime={},startTime={},equipmentNote='',backgroundImage=null}={}){
 const outcome=getAftermath(run,{practice,passed:!!practiceResult?.passed}),trace=buildJourneyTrace(run,{startedAt,practice}),title=practice?practiceResult?.title??outcome.title:outcome.title;
 const backdrop=getAftermathBackdrop(run,{practice}),photograph=backgroundImage??backdrop.src,grade=getPhotographGrade(endTime);
 const returnLabel=practice?'训练结束于':['assisted','summit_assisted'].includes(run.outcome)?'接应于':'返回于';
 const description=practice?practiceResult?.description??'本次仅记录单关练习。':run.outcome==='complete'?'从冰隙、冰壁到峰顶，这一趟已经带回营地。':run.outcome==='summit_assisted'?'峰顶的抵达已记录；返回时，队伍接应了你。':run.outcome==='retreated'?'这次尚未登顶。你结束向上，独立回到了营地。':'身体已不支持继续，队伍完成了接应。';
 const eventLabel=e=>e.type==='protection'?`安全绳救回 · ${e.reason??''}`:e.type==='wallGroupPassed'?'通过一段冰壁':e.type==='bridgePassed'?'走完冰瀑梯桥':e.type==='summit'?'站上峰顶':e.type==='restStarted'?'在安全点开始休息':e.type==='campBenefit'?'营地完成一次补给':`开始返回 · ${e.mode==='independent'?'独立返回':'协助撤离'}`;
 return `<section class="screen scroll expedition-result journey-aftermath" data-outcome="${outcome.kind}" data-backdrop="${backdrop.context}" data-light="${grade.light}" style="--photo-night:${grade.shade};--photo-warm:${grade.warm};--aftermath-photo-position:${backdrop.objectPosition}"><div class="aftermath-landscape" aria-hidden="true"><img src="${esc(photograph)}" alt=""><div class="photograph-grade"></div></div><div class="aftermath-content"><header class="aftermath-heading"><span class="eyebrow">${outcome.eyebrow}</span><h1>${esc(title)}</h1>${endTime.time?`<p class="aftermath-arrival-time">${returnLabel} ${esc(endTime.dayLabel??'')} ${esc(endTime.time)} · ${grade.lightLabel}</p>`:''}<p>${esc(description)}</p>${reason&&run.outcome!=='complete'&&!practiceResult?.passed?`<p class="aftermath-reason">${esc(reason)}</p>`:''}</header><ol class="journey-trace" aria-label="${practice?'本关实际经历':'本次实际抵达的路线'}">${trace.map(point=>`<li data-trace-stage="${point.stage}">${esc(point.label)}</li>`).join('')}</ol><details class="aftermath-details"><summary>回看这趟的选择与消耗</summary><div class="aftermath-details-body"><div class="aftermath-stats"><span>${clock(seconds)} ${practice?'本关用时':'活跃用时'}</span><span>${protectionCount}次救回</span><span>体力${Number(run.r.stamina).toFixed(1)}</span><span>受冷${Number(run.r.coldLoad).toFixed(1)}/80</span></div><h2>选择留下的影响</h2>${facts.map(fact=>`<p>${esc(fact)}</p>`).join('')||'<p>本次没有额外险情，身体变化来自实际行动与环境消耗。</p>'}${reason?`<p>${esc(reason)}</p>`:''}${returnSkipped?'<p>本关结束后已按实际身体余量结算返回，练习无需等待返程。</p>':''}<h2>${practice?'本关山中时刻':'这一趟的山中时刻'}</h2><p>${esc(startTime.time??run.departure?.time??'—')} ${practice?'训练起点（估算时刻）':'出发'} → ${esc(endTime.dayLabel??'')} ${esc(endTime.time??'—')} 结束。行程经过压缩，暂停不计时。</p><h2>${practice?'本关经历':'这一路发生了什么'}</h2>${keyEvents.slice(-8).map(event=>`<p><small>${clock(event.time-startedAt)}</small>　${esc(eventLabel(event))}</p>`).join('')||'<p>旅程在接近段结束。</p>'}${equipmentNote?`<p>${esc(equipmentNote)}</p>`:''}<p class="aftermath-photo-note">${practice?'训练返回营地':backdrop.context==='high-camp'?'南坳营地':'南坡大本营'}历史照片，按本局${grade.lightLabel}作摄影演绎。<a href="${new URL('./assets/photography/sources.html',import.meta.url).href}" target="_blank" rel="noopener">摄影来源 ↗</a></p></div></details><div class="aftermath-actions"><button class="aftermath-world" data-action="world">回到世界 <span aria-hidden="true">↗</span></button></div><details class="aftermath-details aftermath-options"><summary>再出发时</summary><div class="aftermath-details-body"><div class="aftermath-secondary"><button data-action="retry">同条件再来一次</button><button data-action="prepare">调整身体与装备</button>${practice?'<button data-action="practice">选择其他练习</button>':''}<button data-action="journeys">旅程记录</button></div>${!practice&&run.variant==='summer'&&run.outcome==='complete'?'<p>夏季登顶并独立返回的经历已保留。切换熟练技能档案后，可以查看冬季路线。</p><button data-action="winter-route">查看冬季路线 ↗</button>':''}</div></details></div></section>`;
}
