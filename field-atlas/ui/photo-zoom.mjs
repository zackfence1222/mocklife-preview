const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const gap=(a,b)=>Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));

// Keep the source image, image-based marks and gesture together. The dialog
// itself stays still so source information and the close button stay usable.
export function bindPhotoZoom(view,content,signal){
  if(!content)return;
  const points=new Map();
  let scale=1, x=0, y=0, moved=false;
  view.classList.add('photo-zoom-view');
  view.tabIndex=0;
  view.setAttribute('aria-label','照片，双指捏合缩放，拖动查看细节。键盘加减键缩放。');
  content.draggable=false;
  const listen=(type,fn,options={})=>view.addEventListener(type,fn,{...options,signal});

  function render(){
    const limitX=Math.max(0,(content.offsetWidth*scale-view.clientWidth)/2);
    const limitY=Math.max(0,(content.offsetHeight*scale-view.clientHeight)/2);
    x=clamp(x,-limitX,limitX);
    y=clamp(y,-limitY,limitY);
    content.style.transform=scale===1?'':'translate('+x+'px,'+y+'px) scale('+scale+')';
    view.toggleAttribute('data-zoomed',scale>1);
  }

  function zoom(factor,fromX,fromY,toX=fromX,toY=fromY){
    const next=clamp(scale*factor,1,4);
    const ratio=next/scale;
    x=toX-(fromX-x)*ratio;
    y=toY-(fromY-y)*ratio;
    scale=next;
    render();
  }

  listen('pointerdown',event=>{
    if(event.button!==0||points.size===2)return;
    if(!points.size)moved=false;
    points.set(event.pointerId,{x:event.clientX,y:event.clientY});
    event.target.setPointerCapture(event.pointerId);
    if(points.size===2)moved=true;
  });
  listen('pointermove',event=>{
    const before=points.get(event.pointerId);
    if(!before)return;
    const after={x:event.clientX,y:event.clientY};
    points.set(event.pointerId,after);
    if(points.size===1){
      if(scale>1){
        const dx=after.x-before.x,dy=after.y-before.y;
        moved ||= Math.abs(dx)+Math.abs(dy)>2;
        x+=dx;
        y+=dy;
        render();
      }
      return;
    }
    const other=Array.from(points.entries()).find(([id])=>id!==event.pointerId)[1];
    const bounds=view.getBoundingClientRect();
    const centerX=bounds.left+bounds.width/2,centerY=bounds.top+bounds.height/2;
    zoom(gap(after,other)/gap(before,other),
      (before.x+other.x)/2-centerX,(before.y+other.y)/2-centerY,
      (after.x+other.x)/2-centerX,(after.y+other.y)/2-centerY);
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    listen(type,event=>points.delete(event.pointerId));
  }
  listen('dragstart',event=>event.preventDefault());
  listen('click',event=>{
    if(moved&&event.detail){
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  },{capture:true});
  listen('keydown',event=>{
    const key=event.key;
    if(key==='+'||key==='=')zoom(1.35,0,0);
    else if(key==='-')zoom(1/1.35,0,0);
    else if(key==='0')zoom(1/scale,0,0);
    else return;
    event.preventDefault();
  });
  return ()=>{points.clear();moved=false;scale=1;x=0;y=0;render();};
}
