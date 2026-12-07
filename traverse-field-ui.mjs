import {paintObservation} from './field-action-lens.mjs?build=khumbu-field-30';
import {drawPencilProfiles} from './traverse-field-props.mjs?build=everest-ascent-116';

const esc=value=>String(value??'').replace(/[&<>"']/g,letter=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[letter]));

export function attachFieldTools({root,cmd,changePanel,sceneRef,play,pause,paused,now}){
  if(!document.querySelector('link[data-field-notes-style]')){
    const css=document.createElement('link');css.rel='stylesheet';css.dataset.fieldNotesStyle='';
    css.href=new URL('./traverse-field.css?build=everest-ascent-116',import.meta.url).href;document.head.append(css);
  }
  const aside=document.createElement('div'),caption=document.createElement('span'),pencil=document.createElement('canvas'),button=document.createElement('button');
  aside.className='sc-field-tools';aside.hidden=true;caption.className='sc-field-caption';caption.setAttribute('role','status');
  pencil.width=290;pencil.height=154;pencil.setAttribute('aria-label','这处西冰斗的两个方向，各有一条山脊轮廓');
  button.type='button';button.className='sc-context-action';button.dataset.cmd='field-observe';
  aside.append(pencil,caption,button);root.append(aside);
  let inReading=false,readingFrom='',lastSketch='';
  function refresh(s){
    const v=s.fieldOffer;aside.hidden=now()!=='walking'||!v;
    if(aside.hidden)return;
    aside.dataset.mode=v.mode;paintObservation(button,v);caption.hidden=!v.title;
    const text=(v.title||'')+(v.echo?'　'+v.echo:'');
    if(caption.textContent!==text)caption.textContent=text;
    pencil.hidden=!v.profiles;
    if(v.profiles){
      const key=v.id+'/'+String(v.aligned)+'/'+v.echo;
      if(key!==lastSketch){drawPencilProfiles(pencil,v.profiles);
        if(v.aligned){const c=pencil.getContext('2d'),h=pencil.height,w=pencil.width,y=v.aligned==='mouth'?.37*h:.79*h;
          c.strokeStyle='#655339';c.lineWidth=2;c.beginPath();c.moveTo(.015*w,y);c.lineTo(.032*w,y-.05*h);c.stroke();}
        lastSketch=key;}
    }else lastSketch='';
  }
  function show(story,origin){
    if(!story)return;
    pause();inReading=true;readingFrom=origin;aside.hidden=true;
    changePanel('<article class="cwm-menu sc-field-page"><span>'+esc(story.place)+'</span><h2>'+esc(story.title)+'</h2><p>'+esc(story.account)+'</p><a href="'+esc(story.source[1])+'" target="_blank" rel="noopener noreferrer">'+esc(story.source[0])+' ↗</a>'+cmd(origin==='walking'?'回到现场':'回到暂停','field-close','cwm-main')+'</article>');
    root.querySelector('[data-cmd="field-close"]')?.focus({preventScroll:true});
  }
  function back(){if(!inReading)return false;inReading=false;paused();root.querySelector('[data-cmd="resume"]')?.focus({preventScroll:true});return true;}
  function command(key){
    if(key==='field-close'&&inReading&&readingFrom==='walking'){inReading=false;play();return true;}
    if(key==='field-close')return back();
    if(key==='field-read'&&['walking','pause'].includes(now())){show(sceneRef().fieldReading(),now());return true;}
    if(key!=='field-observe')return false;
    if(now()!=='walking')return true;
    const outcome=sceneRef().fieldAction();
    if(outcome?.read)show(outcome.read,'walking');else refresh(sceneRef().status());
    return true;
  }
  return {refresh,command,back,cancel:()=>sceneRef().fieldCancel(),readingLink:()=>sceneRef().fieldReading()?cmd('这一带的手记','field-read','sc-aux'):'',dispose(){aside.remove();}};
}
