// Only one bounded frame survives a full document navigation, in this tab.
// The live map owns all gestures and labels; this image only bridges a cold GPU.
const slot='mocklife.world.last-frame.63';
export function saveReturnFrame(origin) {
 if(!origin?.canvas||!origin.quality)return null;
 try{
  const {canvas,quality}=origin;
  const rect=canvas.getBoundingClientRect();
  if(rect.width<2||rect.height<2)return null;
  const scale=Math.min(1,Math.sqrt(1400000/(canvas.width*canvas.height)));
  const copy=document.createElement('canvas');
  copy.width=Math.round(canvas.width*scale);copy.height=Math.round(canvas.height*scale);
  copy.getContext('2d',{alpha:false}).drawImage(canvas,0,0,copy.width,copy.height);
  const key=crypto.randomUUID();
  const image=copy.toDataURL('image/jpeg',.94);
  if(image.length>1400000)return null;
  sessionStorage.setItem(slot,JSON.stringify({key,image}));
  return {key,width:rect.width,height:rect.height,quality};
 }catch{return null;}
}
export function mountReturnFrame(reference,bookmark,host){
 const data=bookmark?.returnFrame;
 if(!host||!reference||!data)return;
 const rect=document.documentElement;
 if(Math.abs(rect.clientWidth-data.width)>2||Math.abs(innerHeight-data.height)>2)return;
 try{
  const saved=JSON.parse(sessionStorage.getItem(slot));
  if(saved?.key!==data.key||!saved.image?.startsWith('data:image/jpeg;base64,'))return;
  const img=new Image();
  img.alt='';img.src=saved.image;img.style.cssText='width:100%;height:100%;object-fit:fill;display:block';
  reference.replaceChildren(img);reference.dataset.returnFrame='true';
  reference.setAttribute('aria-label','返回刚才的地表视角');
  reference.style.cssText='position:absolute;inset:0;z-index:4;margin:0;padding:0;display:block;pointer-events:none';
  host.append(reference);
  // Never hand off a restored picture because of the renderer's boot pose.
  // Only a real attempt to navigate can override the saved view.
  const manual=()=>{reference.dataset.manual='true';};
  const events=new AbortController();
  const opt={capture:true,passive:true,signal:events.signal};
  host.addEventListener('pointerdown',manual,opt);
  host.addEventListener('wheel',manual,opt);
  host.addEventListener('keydown',manual,opt);
  const cleanup=new MutationObserver(()=>{
   if(!reference.isConnected||reference.hidden){
    events.abort();cleanup.disconnect();
   }
  });
  cleanup.observe(host,{childList:true,attributes:true,attributeFilter:['hidden'],subtree:true});
 }catch{}
}
