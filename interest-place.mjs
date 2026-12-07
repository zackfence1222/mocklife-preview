import {node,button,picture,credit,saveButton,sceneDock,placeInfo,storyAuthor,authorSignature,samePlacePerspective} from './story-home.mjs';
import {bindPhotoZoom} from './field-atlas/ui/photo-zoom.mjs';
// Author identity is shared with the cover and the reading shelf.

function sourceLine(frame) {
  const line=node('div','ip-credit');
  line.append(node('span','',frame.imageCredit));
  for (const item of [frame.imageSource,frame.imageLicense]) {
    const link=credit(item);
    if(link)line.append(link);
  }
  return line;
}

function scorecard(model,initialRound,onRound) {
  const card=node('section','ip-score');
  card.setAttribute('aria-label','逐局复盘');
  const header=node('div','ip-score-header');
  header.append(node('span','',model.teams[0]),node('span','',model.teams[1]));
  const score=node('strong','ip-score-value'), note=node('p','ip-score-note');
  const live=node('div','ip-score-live');live.setAttribute('aria-live','polite');
  live.append(score,note);
  const steps=node('div','ip-rounds');
  steps.setAttribute('role','radiogroup');steps.setAttribute('aria-label','选择比赛局次');
  const controls=model.rounds.map((r,i)=>button('第'+(i+1)+'局','ip-round',()=>{set(i);onRound(i);}));
  controls.forEach((control,i)=>{
    control.setAttribute('role','radio');
    control.onkeydown=event=>{
      const targets={ArrowLeft:(i+controls.length-1)%controls.length,ArrowRight:(i+1)%controls.length,Home:0,End:controls.length-1};
      if(!Object.hasOwn(targets,event.key))return;
      event.preventDefault();const next=targets[event.key];controls[next].click();controls[next].focus();
    };
  });
  function set(i){
    score.textContent=model.rounds[i].score;
    note.textContent=model.rounds[i].text;
    controls.forEach((control,j)=>{control.setAttribute('aria-checked',String(i===j));control.tabIndex=i===j?0:-1;});
  }
  steps.append(...controls);card.append(header,live,steps);set(model.rounds[initialRound]?initialRound:0);
  return card;
}

export function mountInterestPlace(host,{story,available,scroll=0,round=0,depthOpen=false,onDepth,returnTo,onRead,onExit,onRound,onOpenPlace,canEnterScene,onEnterScene,onAuthor}){
  const root=node('section','story-home interest-place');
  const page=node('div','ip-scroll'),article=node('article','ip-article');
  const title=node('h1','ip-title',story.title);title.tabIndex=-1;
  const bar=node('header','ip-bar'),who=storyAuthor(story);
  bar.append(button('返回'+(returnTo||'地球'),'ip-back',onExit,'back',true),placeInfo(story.placeName,()=>onOpenPlace(page.scrollTop)),saveButton(story));
  const dialog=node('dialog','ip-dialog');
  let imageFit=null,photoControls=null;
  function inspect(frame){
    const close=button('关闭大图','ip-dismiss',()=>dialog.close(),'close',true);
    const stage=node('div','ip-frame-stage'),canvas=node('div','ip-original');
    const image=node('img','ip-full');image.alt=frame.imageAlt;canvas.append(image);stage.append(canvas);
    const info=node('div','ip-bottom');
    const find=story.artifact?.kind==='find' && frame===story.pictureFrames[story.artifact.frame] ? story.artifact:null;
    if(find){
      const message=node('p','ip-find-line',find.prompt);message.setAttribute('aria-live','polite');
      const marker=node('span','ip-find-marker');marker.hidden=true;marker.style.left=find.x*100+'%';marker.style.top=find.y*100+'%';canvas.append(marker);
      function reveal(){marker.hidden=false;message.textContent=find.answer;hint.hidden=true;}
      const hint=button('看位置','ip-hint',reveal);
      canvas.addEventListener('click',e=>{
        const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
        if(Math.abs(x-find.x)<=find.rx && Math.abs(y-find.y)<=find.ry)reveal();
        else if(marker.hidden)message.textContent=find.hint;
      });
      info.append(message,hint);
    }else info.append(node('p','',frame.caption));
    info.append(sourceLine(frame));
    function fit(){if(image.naturalWidth)canvas.style.width=Math.min(stage.clientWidth,stage.clientHeight*image.naturalWidth/image.naturalHeight)+'px';}
    image.addEventListener('load',fit,{once:true});
    imageFit?.disconnect();imageFit=new ResizeObserver(fit);imageFit.observe(stage);
    photoControls?.abort();
    photoControls=new AbortController();
    bindPhotoZoom(stage,canvas,photoControls.signal);
    dialog.replaceChildren(close,stage,info);image.src=frame.image;
    dialog.showModal();
  }
  dialog.addEventListener('close',()=>{imageFit?.disconnect();imageFit=null;photoControls?.abort();photoControls=null;});
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  function figure(frame,first=false){
    const el=node('figure','ip-figure');
    const media=node('div','ip-photo');
    const open=button('放大照片 · '+frame.imageAlt,'ip-photo-hit',()=>inspect(frame),null,true);
    picture(media,frame.image,frame.imageAlt,{lazy:!first,priority:first?'high':'auto',position:frame.position});
    const expand=node('span','ip-magnify');expand.setAttribute('aria-hidden','true');
    open.append(expand);media.append(open);
    const caption=node('figcaption','',frame.caption);
    const photographer=String(frame.imageCredit||'').split(' · ')[0];
    if(photographer)caption.append(node('small','ip-photographer','影像来源 · '+photographer));
    if(story.artifact?.kind==='find' && frame===story.pictureFrames[story.artifact.frame]){
      caption.append(button(story.artifact.action,'ip-find-action',()=>inspect(frame),'expand'));
    }
    el.append(media,caption);
    return el;
  }
  function list(rows){
    const list=node('div','ip-related');
    for(const work of rows){
      const next=button(work.title,'ip-work',()=>onRead(work,page.scrollTop));
      const photo=node('img');photo.loading='lazy';photo.src=work.thumbnail;photo.alt='';
      const label=node('span','ip-work-label');
      label.append(node('small','',work.placeName+' · @'+storyAuthor(work).name),node('strong','',work.title));
      next.replaceChildren(photo,label);list.append(next);
    }
    return list;
  }
  const body=node('div','ip-body');
  const byline=authorSignature(story,author=>onAuthor(author,page.scrollTop));
  body.append(title,byline,node('p','ip-lead',story.lead));
  article.append(body);
  const frames=story.pictureFrames;
  const findAt=story.artifact?.kind==='find'?story.artifact.frame:0;
  const firstFrame=frames[findAt] || frames[0];
  if(story.artifact?.kind==='score')body.append(scorecard(story.artifact,round,onRound));
  if(firstFrame)body.append(figure(firstFrame,true));
  const depth=node('details','sh-story-depth');
  depth.append(node('summary','','展开故事细节'));
  depth.open=depthOpen;
  depth.addEventListener('toggle',()=>onDepth?.(depth.open));
  if(story.authorNote && story.authorNote!==story.lead)depth.append(node('p','ip-paragraph',story.authorNote));
  for(const [i,beat] of story.detail.entries()){
    if(frames[i] && frames[i]!==firstFrame)depth.append(figure(frames[i]));
    if(beat.title)depth.append(node('h2','ip-subhead',beat.title));
    if(beat.text)depth.append(node('p','ip-paragraph',beat.text));
  }
  for(const frame of frames.slice(story.detail.length))if(frame!==firstFrame)depth.append(figure(frame));
  if(depth.childElementCount>1)body.append(depth);
  const other=samePlacePerspective(story,available);
  const same=other?[other]:available.filter(s=>s.editionKind==='interest' && s.placeId===story.placeId && s.id!==story.id);
  if(same.length)body.append(node('h2','ip-subhead','同一地点的另一个视角'),list(same));
  const series=available.filter(s=>s.editionKind==='interest' && s.creator===story.creator && s.placeId!==story.placeId);
  if(!same.length && series.length)body.append(node('h2','ip-subhead','同一作者的下一篇'),list(series.slice(0,1)));
  const notes=node('details','ip-notes');
  notes.append(node('summary','','关于这篇作品与图源'));
  notes.append(node('p','','@'+who.name+' 为寰行的演示创作者署名。照片作者与档案来源见下。'));
  const origin=credit(story.source);if(origin)notes.append(origin);
  for(const frame of story.pictureFrames)notes.append(sourceLine(frame));
  body.append(notes);
  root.append(bar,page,sceneDock(canEnterScene,()=>onEnterScene(page.scrollTop),()=>onOpenPlace(page.scrollTop)),dialog);page.append(article);host.replaceChildren(root);
  title.focus({preventScroll:true});
  const frame=requestAnimationFrame(()=>{page.scrollTop=scroll;});
  return {destroy(){cancelAnimationFrame(frame);if(dialog.open)dialog.close();root.remove();}};
}
