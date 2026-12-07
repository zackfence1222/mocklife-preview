// One mountain surface owns a pinch, even if an instrument lies under a fingertip.
// A stationary thumb on the walking stick plus a moving look finger is still walk + look.
export function bindFieldCameraTouch({root,view,stick,listen,enabled,beginLook,look,zoom,stopStick,tap}){
 const points=new Map(),blockedTaps=new Set();
 let pair=null;
 const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const isTouch=e=>e.pointerType==='touch';
 function down(e){
  if(!enabled()||!isTouch(e))return;
  if(points.size===0)blockedTaps.clear();
  if(points.size>=2)return;
  const target=e.target,button=target.closest?.('button,[data-cmd]'),kind=stick.contains(target)?'stick':button?'control':'view';
  const p={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,kind,button,quiet:false,tappable:kind==='view'};
  points.set(e.pointerId,p);
  if(kind==='view'){e.preventDefault();beginLook();if(view.contains(target))view.setPointerCapture(e.pointerId);}
  if(points.size===2){
   const [a,b]=points.values();a.tappable=b.tappable=false;a.sx=a.x;a.sy=a.y;b.sx=b.x;b.sy=b.y;
   pair={start:Math.max(1,gap(a,b)),last:0,pinching:false,stick:a.kind==='stick'||b.kind==='stick'};
  }
 }
 function move(e){
  const p=points.get(e.pointerId);if(!p||!enabled())return;
  const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
  if(p.tappable&&Math.hypot(p.x-p.sx,p.y-p.sy)>7)p.tappable=false;
  if(!pair){if(!p.quiet&&p.kind==='view')look(dx,dy);return;}
  const [a,b]=points.values(),d=gap(a,b);if(d<6)return;
  if(!pair.pinching){
   const ux=(b.sx-a.sx)/pair.start,uy=(b.sy-a.sy)/pair.start;
   const am=(a.x-a.sx)*ux+(a.y-a.sy)*uy,bm=(b.x-b.sx)*ux+(b.y-b.sy)*uy;
   if(Math.abs(d-pair.start)<Math.max(4,pair.start*.025)||(pair.stick&&!(am*bm<0&&Math.min(Math.abs(am),Math.abs(bm))>=3.5))){
    if(pair.stick&&p.kind==='view')look(dx,dy);
    return;
   }
   pair.pinching=true;pair.last=pair.start;
   for(const t of [a,b])if(t.button)blockedTaps.add(t.button);
   if(pair.stick)stopStick();
   beginLook();
  }
  e.preventDefault();e.stopPropagation();
  zoom(Math.pow(pair.last/d,1.8));pair.last=d;
 }
 function end(e){
  const ended=points.get(e.pointerId);if(!ended)return;
  if(e.type==='pointerup'&&ended.tappable&&!pair&&enabled()&&Math.hypot(ended.sx-e.clientX,ended.sy-e.clientY)<=7)tap?.(e.clientX,e.clientY);
  const used=pair?.pinching;
  points.delete(e.pointerId);pair=null;
  if(used){for(const p of points.values())p.quiet=true;}
 }
 listen(root,'pointerdown',down,{capture:true});listen(root,'pointermove',move,{capture:true,passive:false});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(root,type,end,{capture:true});
 listen(root,'click',e=>{
  if(e.detail!==0&&blockedTaps.has(e.target.closest?.('button,[data-cmd]'))){
   e.preventDefault();e.stopImmediatePropagation();
  }
 },{capture:true});
 return {reset(){const ids=[...points.keys()];points.clear();pair=null;blockedTaps.clear();
  for(const id of ids){if(view.hasPointerCapture(id))view.releasePointerCapture(id);}
 }};
}
