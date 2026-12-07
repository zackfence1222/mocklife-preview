const safe=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const strokes={
  passage:'M4 14h16V7l-2-2H6L4 7zm2-6h5v3H6zm7 0h5v3h-5zM6 18h12m-11-2-3 5m13-5 3 5',
  swell:'M2 15c3 1 5 0 7-3 2-4 4-6 9-5-3 1-4 3-3 5s4 3 7 1M2 18c3 2 6 2 10 0 3-1 6 1 10 0',
  watch:'M2 12c3.2-4.9 6.4-6.9 10-6.9s6.8 2 10 6.9c-3.2 4.9-6.4 6.9-10 6.9s-6.8-2-10-6.9zm13.1 0a3.1 3.1 0 1 1-6.2 0 3.1 3.1 0 0 1 6.2 0z',
  frame:'M3 8h4l1.8-3h6.4L17 8h4v11H3zm12.5 5.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z',
  listen:'M8.6 17.6c.6 2.1 1.7 3.1 3.3 3.1 2.3 0 3.5-1.7 3.9-3.4.4-1.8 1.4-2.8 2.5-4.2a7 7 0 1 0-12.5-4.8m3.3 1.2a3.6 3.6 0 1 1 6.9 1.7m-5.8.3c2.1-.9 3.2.1 2.9 1.4-.2.9-1.5 1.2-1.9 2.3',
  pace:'M7 13c-2 0-3-2-2.4-5.1.5-2.8 1.6-4.3 3.1-4.1 2 .2 2.8 2.8 2.3 5.4-.4 2.5-1.3 3.9-3 3.8ZM5 15l4 .5-.5 3.1c-.5 1.4-3.8 1.1-3.9-.4Zm11-1.8c-1.5.2-2.4-1.2-2.8-3.5-.4-2.6.2-4.6 1.9-4.9 1.9-.4 3.1 2 3.3 4.2.1 2.3-.8 4-2.4 4.2Zm-1.8 2 3.7-.5.4 2.5c.1 1.7-3 2.3-3.6.9Z',
  track:'M7 13c-2.3 0-3.1-2.1-2.9-4.1.2-3.2 1.6-5.1 3.3-4.9 1.8.2 2.4 3.4 1.9 6.3C9 12 8.2 13 7 13Zm-.9 2c2.2-.4 3.1.9 2.6 2.3-.6 1.8-3.1 2.1-3.4.3-.3-1.2 0-2.1.8-2.6ZM16.5 17c-1.9.1-2.8-1.9-3-4.7-.2-2.7.6-5 2.1-5.1 2.1-.2 3.5 2.4 3.4 5.3 0 2.2-.8 4.4-2.5 4.5Zm-.8 2c1.8-.5 3 .3 3 1.6 0 1.2-1.2 2.1-2.5 1.8-1.1-.3-1.6-2.3-.5-3.4z',
  journal:'M4 4h13a3 3 0 0 1 3 3v14H6a2 2 0 0 1-2-2zm3 0v13m-3 2a2 2 0 0 1 2-2h14M10 8h6m-6 4h4'
};
const glyph=kind=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+strokes[kind]+'"/></svg>';
const buttonLabel={frame:'拍照',listen:'近听',pace:'收短步',watch:'观鸟'};
const failure={aim:'停稳后转动视角，看看眼前的景物。',muted:'在暂停里打开声音即可近听。','no-image':'这张没能拍下，原照片仍在。','out-of-range':'已离开这处站位。'};
const frameOf=r=>r.kind==='frame'&&typeof r.image==='string'&&/^data:image\/(?:jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(r.image);
export const trailActionMarkup='<div class="nt-situation" hidden><p class="nt-situ-cue" id="nt-action-cue"></p><button type="button" class="nt-site-action" data-nt="trail-act"><span class="nt-site-icon"></span><span class="nt-site-verb"></span></button></div><span class="nt-frame-guide" aria-hidden="true" hidden><svg viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path class="nt-point-toward" d="m8 6 8 7-8 7"/><path class="nt-focus-corners" d="M3 10V5a2 2 0 0 1 2-2h5m6 20h5a2 2 0 0 0 2-2v-5"/></svg></span>';
export function makeTrailAction(root,{activate,endListen,signal,discoveryHints=true}){
  const area=root.querySelector('.nt-situation'),cue=area.querySelector('.nt-situ-cue'),btn=area.querySelector('button');
  const mark=root.querySelector('.nt-frame-guide');
  const symbol=btn.querySelector('.nt-site-icon'),label=btn.querySelector('.nt-site-verb');
  let current=null,pressed=null,consumeClick=false,lastKind='',situation='',seenAt=0,response=null;
  const bind=(key,fn)=>btn.addEventListener(key,fn,{signal});
  async function invoke(id){
    const result=await activate(id);
    if(signal.aborted||!result)return;
    const aimFeedback=discoveryHints?(current?.guide?.reason||current?.cue):'当前镜头未对准。';
    const msg=result.ok?(result.photo?'已收进本次手记':''):(result.reason==='aim'?aimFeedback:failure[result.reason]||'');
    if(msg&&id===current?.id){response={id,until:performance.now()+2400,text:msg};cue.textContent=msg;cue.hidden=false;}
  }
  bind('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||!['listen','watch'].includes(current?.kind))return;
    consumeClick=true;pressed={id:current.id,pointer:e.pointerId,wasActive:current.active,start:performance.now()};
    btn.setPointerCapture(e.pointerId);invoke(current.id);
  });
  function release(e){
    if(!pressed||e.pointerId!==pressed.pointer)return;
    if(!pressed.wasActive&&(e.type!=='pointerup'||performance.now()-pressed.start>=350))endListen(pressed.id);
    pressed=null;
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])bind(type,release);
  bind('click',e=>{
    if(e.detail>0&&consumeClick){consumeClick=false;return;}
    consumeClick=false;if(current)invoke(current.id);
  });
  function reset(){current=pressed=response=null;consumeClick=false;area.hidden=true;mark.hidden=true;area.removeAttribute('data-active');}
  function sync(s,available){
    const n=s.play?.near;
    if(!available||!n){reset();situation='';return false;}
    // Let a passerby notice and stop for the subject before offering a tool.
    // Passive encounters still run and record in the scene with this HUD hidden.
    if(!discoveryHints&&!n.active&&!s.optic){
      if(n.input==='look'||n.kind==='track'||!n.aligned||!n.ready||s.speedMps>=.55){reset();situation='';return false;}
    }
    if(situation!==n.id){situation=n.id;seenAt=s.seconds;response=null;}
    current=n;area.hidden=false;
    const track=n.kind==='track',frame=n.kind==='frame',on=Boolean(n.active),message=response?.id===n.id&&performance.now()<response.until?response.text:'';
    const observeOnly=track||n.input==='look';
    const guide=discoveryHints&&frame&&s.optic==='frame'&&n.guide;
    mark.hidden=!guide||guide.occluded;
    if(!mark.hidden){
      mark.dataset.inside=guide.inside?'yes':'no';
      mark.style.setProperty('--frame-x',((1+guide.x)*50).toFixed(2)+'%');
      mark.style.setProperty('--frame-y',((1+guide.y)*50).toFixed(2)+'%');
      mark.style.setProperty('--frame-angle',(Math.atan2(guide.y,guide.x)*180/Math.PI).toFixed(1)+'deg');
    }
    btn.hidden=observeOnly;
    if(!observeOnly){
      if(lastKind!==n.kind){symbol.innerHTML=glyph(n.kind);lastKind=n.kind;}
      const photographed=frame&&n.completed,canUse=frame?(s.optic!=='frame'||s.framing&&n.ready):n.ready;
      label.textContent=frame?(s.optic==='frame'?(photographed?'重拍':'拍下'):'举起相机'):on&&n.kind==='watch'?'观鸟中':on&&n.kind==='listen'?'近听中':on&&n.kind==='pace'?'恢复步幅':buttonLabel[n.kind]||n.action;
      const iconOnly=!discoveryHints&&n.kind!=='pace';
      label.hidden=iconOnly;
      btn.toggleAttribute('data-tool-only',iconOnly);
      btn.setAttribute('aria-label',discoveryHints?label.textContent+' · '+n.title:label.textContent);
      if(['listen','pace','watch'].includes(n.kind))btn.setAttribute('aria-pressed',String(on));else btn.removeAttribute('aria-pressed');
      btn.dataset.ready=canUse?'yes':'no';
      if(n.kind==='watch'&&on){btn.style.setProperty('--watch-progress',(Math.max(0,Math.min(1,n.progress??0))*100).toFixed(1)+'%');}
      else btn.style.removeProperty('--watch-progress');
      btn.setAttribute('aria-disabled',String(!canUse&&!on));
      if(guide&&!canUse)btn.setAttribute('aria-describedby',cue.id);else btn.removeAttribute('aria-describedby');
    }
    area.dataset.kind=n.kind;area.dataset.active=String(on);area.dataset.ready=String(n.ready);
    // A quick glance or a change of bearing should be enough. Leave the
    // bottom corner to the scene once the nearby clue has had time to be read.
    const muted=n.kind==='listen'&&!s.audioReady;
    let clue=message;
    if(!clue&&discoveryHints){
      if(guide)clue=guide.reason;
      else if(muted)clue=s.soundEnabled?'环境声正在准备':'声音已关闭';
      else if(s.seconds-seenAt<6)clue=n.cue;
    }
    if(cue.textContent!==(clue||''))cue.textContent=clue||'';cue.hidden=!clue;
    if(observeOnly&&(n.completed||!clue)){area.hidden=true;return false;}
    return true;
  }
  return {sync,reset};
}

export function journalButton(view){
  if(!view?.records.length&&!view?.prints.length)return '';
  return '<button type="button" data-nt="journal" class="nt-journal-link">'+glyph('journal')+'<span>本次手记</span><span aria-hidden="true">›</span></button>';
}
function metric(value,digits=0){return Number.isFinite(value)?value.toFixed(digits):'';}
export function journalMarkup(view){
  const records=view?.records||[],pictures=records.filter(frameOf),other=records.filter(r=>r.kind!=='frame');
  const paired=new Map();
  for(const r of pictures){
    const group=r.pair||r.id;if(!paired.has(group))paired.set(group,[]);paired.get(group).push(r);
  }
  const photos=[...paired.values()].map(group=>'<div class="nt-photo-pair">'+group.map(r=>
    '<button type="button" data-nt="open-shot" data-record="'+safe(r.id)+'" aria-label="放大 · '+safe(r.title)+'"><img alt="'+safe(r.title)+'，本次步行拍摄" src="'+safe(r.image)+'"><span>'+safe(r.title)+'</span></button>').join('')+'</div>').join('');
  const notes=other.map(r=>{
    const suffix=r.kind==='pace'&&Number.isFinite(r.meters)?' · 短步 '+metric(r.meters)+' 米'+(r.riseM>0?' / 上升 '+metric(r.riseM,1)+' 米':''):'';
    return '<li>'+glyph(r.kind)+'<span>'+safe(r.title)+safe(suffix)+'</span></li>';
  });
  if(view?.prints.length)notes.push('<li>'+glyph('track')+'<span>沙面上保留着你的 '+metric(view.prints.length)+' 个脚印</span></li>');
  return photos+(notes.length?'<ul class="nt-play-notes">'+notes.join('')+'</ul>':'');
}
export function fullShotMarkup(records,id){
  const r=records.find(r=>r.id===id&&frameOf(r));if(!r)return '';
  const other=r.pair&&records.find(o=>o.id!==r.id&&o.pair===r.pair&&frameOf(o));
  return '<figure class="nt-full-shot"><img src="'+safe(r.image)+'" alt="'+safe(r.title)+'"><figcaption>'+safe(r.title)+'</figcaption></figure>'+
    (other?'<button class="nt-journal-link" type="button" data-nt="open-shot" data-record="'+safe(other.id)+'">对照：'+safe(other.title)+' <span aria-hidden="true">⇄</span></button>':'');
}
