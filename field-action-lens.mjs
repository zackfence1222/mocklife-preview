// One thumb instrument for a contextual action. Its full name stays available to assistive technology.
const glyphs={
 pack:'M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M7 7h10c2 0 3 2 3 4v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8c0-2 1-4 3-4z M5 14h14M9 13v3m6-3v3',
 ear:'M9 15c1.9-1.4 2.3-3.1 2.6-5.1a3.2 3.2 0 0 1 6.2 1.1c0 2.3-1.6 3.5-3 4.7-1.3 1.2-1.2 3.9-3.7 3.9-1.6 0-2.5-1-2.6-2.3 M8 12.2a5.8 5.8 0 1 1 11.4-.5',
 eye:'M2.5 12s3.8-6.2 9.5-6.2 9.5 6.2 9.5 6.2-3.8 6.2-9.5 6.2-9.5-6.2-9.5-6.2z M14.6 12a2.6 2.6 0 1 1-5.2 0 2.6 2.6 0 0 1 5.2 0z',
 clip:'M14.4 3.5c2.1-1.5 5.6.2 5.5 2.8-.1 1.6-1.1 3.7-2.5 6l-4.2 6.9c-1.7 2.8-5.5 2.7-7.3.3-1.6-2.1-.8-4.8.9-6.7l4-4.8 M8.6 14.5l6.7-7.9 M11 9.3l2.5 2',
 mask:'M5.6 10.2 10 7.3c1.1-.8 2.9-.8 4 0l4.4 2.9-.9 5.1c-.3 1.8-3.4 4-5.5 4s-5.2-2.2-5.5-4z M5.8 11 2 8.7m16.1 2.3L22 8.7 M9.8 14.7h4.4',
 camp:'M2.7 18.3 12 5l9.3 13.3H2.7z M7.4 18.3l4.6-7.4 4.6 7.4',
 down:'M17.5 5.2v6.3c0 2-1.5 3.6-3.5 3.6H5.3m4.6-4.6-4.6 4.6 4.6 4.6',
 stance:'M15.6 5.7a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z M8.5 10.4l4-2.3 3.9 4.3 3.4.9 M12.4 8.5l-1.9 5.2 4.7 2.2-1.2 4.5 M10.8 13.8l-4.3 3.1-3.3.5',
 pencil:'M5 16.8 15.9 5.9l2.3 2.3L7.3 19.1 4.5 20z M14.4 7.4l2.3 2.3',
 book:'M3 5.3c3.5-.5 6.7.3 9 1.4v13c-3.1-1.8-6.3-2-9-1.8zm18 0c-3.5-.5-6.7.3-9 1.4v13c3.1-1.8 6.3-2 9-1.8z',
 close:'M6.5 6.5l11 11m0-11-11 11', peak:'M2.5 18.5l6-9.6 3.2 3.3 4.6-8 5.2 14.3z'};
const verbs={secure:'扣绳',oxygen:'戴面罩',rest:'回暖休整','descent-plan':'下撤选择',back:'开始返程','turn-safely':'沿路下撤',finish:'行程回顾'};
const keys={'camp-kit':'pack',secure:'clip',oxygen:'mask',rest:'camp','descent-plan':'down',back:'down','turn-safely':'down',finish:'book',low:'stance'};
export function paintAction(button,key,actual,short,kind='action'){
 const k=keys[key]||key,name=String(actual??''),label=short||verbs[key]||name;
 if(button.dataset.glyph===k&&button.getAttribute('aria-label')===name&&button.dataset.short===label)return;
 button.dataset.glyph=k;button.dataset.short=label;button.classList.add('sc-field-action');button.dataset.rank=kind;button.setAttribute('aria-label',name);
 button.innerHTML='<span class="sc-action-lens" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="'+(glyphs[k]||glyphs.eye)+'"/></svg></span><span class="sc-action-verb" aria-hidden="true"></span>';
 button.lastElementChild.textContent=label;
}
export function paintObservation(b,v){
 if(v.mode!=='offer'&&v.mode!=='sketch')return paintAction(b,'close',v.action,'结束观察','optional');
 const key=v.mode==='sketch'?'pencil':v.id==='ladder-yard'||v.id==='col-wind'?'ear':'eye';
 const label=v.mode==='sketch'?(v.aligned?'描山形':'收起手绘图'):({ 'ladder-yard':'听梯响','col-wind':'听风','cwm-sketch':'对山形','icefall-banks':'看接头','wall-party':'望绳队','summit-ridge':'望来路',
  'moraine-cut':'看冰面','gravel-runnel':'循融槽','lower-ice-layers':'看冰纹','overlapping-ice':'望冰隙',
  'buried-bootline':'循脚印','cwm-wind-track':'循脚印','yellow-rock-bed':'对岩层' }[v.id]||v.action);
 paintAction(b,key,v.action,label,'optional');
}
