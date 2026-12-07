// Keep public rights-cleared images local. Official films load only after a play gesture.
export function mountSceneComparison(host,comparison,{url,photo,icon}){
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const real=comparison.real||{},work=comparison.work||{},token=new AbortController();
 const timeouts=[];
 const image=(src,alt)=>src?'<img loading="eager" decoding="async" referrerpolicy="no-referrer" src="'+esc(url(src))+'" alt="'+esc(alt||'')+'">':'';
 const type=work.type,realSrc=real.src||real.url,workSrc=work.src;
 const legitimate=url(work.url||work.source||workSrc),workName=work.label||'作品画面',realName=real.label||'现场实拍';
 const official=legitimate?'<a target="_blank" rel="noopener noreferrer" href="'+esc(legitimate)+'">'+esc(work.linkLabel||(type==='image'?'看官方对照图':'看官方原片'))+' '+icon('up',16)+'</a>':'';
 host.innerHTML='<h2 class="pa-section-title">'+esc(comparison.title||'作品与现场')+'</h2><div class="pa-comparison-media"></div>'+(comparison.caption?'<p class="pa-compare-caption">'+esc(comparison.caption)+'</p>':'')+'<div class="pa-comparison-actions"></div>';
 const media=host.querySelector('.pa-comparison-media'),actions=host.querySelector('.pa-comparison-actions');
 const realPicture=image(realSrc,real.caption||realName);
 if(type==='image'&&workSrc){
   media.classList.add('pa-compare-pair');
   for(const [src,title,caption,credit,source] of [[realSrc,realName,real.caption,real.credit,real.source],[workSrc,workName,work.caption,work.credit,work.source||work.url]]){
      if(!src)continue;const b=document.createElement('button');b.className='pa-compare-image';b.type='button';b.setAttribute('aria-label','放大'+title);
      if(!/^https?:/i.test(src)){b.dataset.zoomSrc=src;b.dataset.zoomCaption=caption||title;}
      b.innerHTML=image(src,caption||title)+'<span>'+esc(title)+' '+icon('frame',15)+'</span>';
      b.onclick=e=>{e.stopPropagation();photo({url:src,alt:title,caption:caption||title,credit,sourceUrl:source});};media.append(b);
   }
   actions.innerHTML=official;
 }else if(type==='embed'&&workSrc){
   const play=document.createElement('button');play.className='pa-film-poster';play.type='button';
   play.innerHTML=(work.poster?image(work.poster,work.caption||workName):realPicture)+'<span class="pa-movie-label">'+esc(work.poster?workName:realName)+'</span><span class="pa-play-icon">'+icon('play',23)+'</span>';
   play.setAttribute('aria-label','播放'+workName);media.append(play);
   play.addEventListener('click',()=>{
     const f=document.createElement('iframe');f.src=url(workSrc);f.title=workName;f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';media.replaceChildren(f);
   },{signal:token.signal});
   actions.innerHTML=(work.cue?'<span>'+esc(work.cue)+'</span>':'')+official;
 }else{
   if(realPicture){
    const b=document.createElement('button');b.className='pa-compare-image';b.type='button';
    if(realSrc&&!/^https?:/i.test(realSrc)){b.dataset.zoomSrc=realSrc;b.dataset.zoomCaption=real.caption||realName;}
    b.innerHTML=realPicture+'<span>'+esc(realName)+' '+icon('frame',15)+'</span>';b.setAttribute('aria-label','放大'+realName);
    b.onclick=e=>{e.stopPropagation();photo({url:realSrc,alt:realName,caption:real.caption||realName,credit:real.credit,sourceUrl:real.source});};media.append(b);
   }
   if(!media.childElementCount)media.hidden=true;
   actions.innerHTML=(work.cue?'<span>'+esc(work.cue)+'</span>':'')+official;
 }
 if(comparison.license && comparison.originName){
   const attribution=document.createElement('details');
   attribution.className='pa-frame-credit';
   const summary=document.createElement('summary');summary.textContent='画面来源';attribution.append(summary);
   const line=document.createElement('p');line.append('机位记录　'+comparison.originName+' · ');
   for(const [caption,link] of [['原记录',comparison.originUrl],['数据许可 CC BY-NC-SA 4.0',comparison.license]]){
     const href=url(link);if(!href)continue;
     const a=document.createElement('a');a.textContent=caption;a.href=href;a.target='_blank';a.rel='noopener noreferrer';line.append(a,' ');
   }
   attribution.append(line);actions.append(attribution);
 }
 for(const img of media.querySelectorAll('img')){
   const tile=img.closest('button');if(!tile)continue;
   const marker=document.createElement('small');marker.className='pa-media-state';marker.setAttribute('role','status');
   marker.innerHTML='<i aria-hidden="true"></i>载入影像';
   tile.append(marker);
   const nearbySource=tile===media.lastElementChild&&type==='image'?url(work.source||work.url):url(real.source);
   const isExternalHttp=/^https?:/i.test(img.getAttribute('src')||'')&&!img.src.startsWith(location.origin);
   function showUnavailable(){
     if(img.naturalWidth)return;
     img.style.opacity='0';
     marker.innerHTML=nearbySource?'查看原片出处 '+icon('up',15):'影像暂未载入';
     if(nearbySource) {
       tile.removeAttribute('data-zoom-src');
       tile.setAttribute('aria-label','打开'+(img.alt||'影像')+'的来源（新窗口）');
       tile.onclick=e=>{e.stopPropagation();window.open(nearbySource,'_blank','noopener,noreferrer');};
     } else {
       tile.disabled=true;
       tile.setAttribute('aria-label',(img.alt||'影像')+'暂未载入');
     }
   }
   img.addEventListener('load',()=>{img.style.opacity='1';marker.remove();},{signal:token.signal});
   img.addEventListener('error',showUnavailable,{signal:token.signal});
   if(img.complete){if(img.naturalWidth)marker.remove();else showUnavailable();}
   else if(isExternalHttp) timeouts.push(setTimeout(()=>{if(!img.naturalWidth)showUnavailable();},2400));
   else timeouts.push(setTimeout(()=>{if(!img.complete)marker.textContent='影像载入中…';},5200));
 }
 return {destroy(){token.abort();timeouts.forEach(clearTimeout);host.replaceChildren();}};
}
