// A fixed photographic viewpoint using the Three library already shipped for
// MockLife scenes. No reconstructed geometry, GPS bearing or free translation.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function panoramaPose({yaw=0,pitch=0,fov=70}={}){return {yaw:Number.isFinite(yaw)?((yaw%360)+360)%360:0,pitch:clamp(Number.isFinite(pitch)?pitch:0,-80,80),fov:clamp(Number.isFinite(fov)?fov:70,40,90)};}

export async function mountPanoramaView(host,{image,signal,onError,label='固定拍摄点360全景',loadThree=()=>import('./assets/map3d/vendor/three.module.js')}={}){
 if(!host||!image||image.naturalWidth!==image.naturalHeight*2)throw new TypeError('环视影像需要核准的2:1完整全景');
 if(signal?.aborted)return null;
 const T=await loadThree();if(signal?.aborted)return null;
 const doc=host.ownerDocument||document,listeners=[],pointers=new Map();let renderer=null,geometry=null,material=null,texture=null,resize=null,frame=0,destroyed=false,paused=false,contextLost=false,pinch=null,pose=panoramaPose();
 const listen=(node,name,fn,options)=>{node.addEventListener(name,fn,options);listeners.push(()=>node.removeEventListener(name,fn,options));};
 const release=()=>{for(const id of pointers.keys()){try{renderer?.domElement.releasePointerCapture(id);}catch{}}pointers.clear();pinch=null;};
 const active=()=>!destroyed&&!paused&&!contextLost&&!signal?.aborted&&doc.visibilityState!=='hidden';
 const draw=()=>{frame=0;if(!active())return;try{const yaw=pose.yaw*Math.PI/180,pitch=pose.pitch*Math.PI/180;camera.fov=pose.fov;camera.updateProjectionMatrix();camera.lookAt(Math.cos(pitch)*Math.sin(yaw),Math.sin(pitch),-Math.cos(pitch)*Math.cos(yaw));renderer.render(scene,camera);}catch(error){onError?.('360影像暂时无法绘制，可返回地理观察。');}};
 const schedule=()=>{if(active()&&!frame)frame=requestAnimationFrame(draw);};
 function dispose(){if(destroyed)return;destroyed=true;if(frame)cancelAnimationFrame(frame);frame=0;release();resize?.disconnect();listeners.splice(0).forEach(off=>off());geometry?.dispose();material?.dispose();texture?.dispose();renderer?.dispose();renderer?.forceContextLoss();renderer?.domElement.remove();}
 let scene,camera;
 try{
  renderer=new T.WebGLRenderer({alpha:false,antialias:false,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio||1,1.5));renderer.outputColorSpace=T.SRGBColorSpace;
  scene=new T.Scene();camera=new T.PerspectiveCamera(pose.fov,1,.01,10);
  // Clamp texture size to device capacity without stretching or changing 2:1.
  let source=image;const max=Math.min(4096,renderer.capabilities.maxTextureSize);
  if(image.naturalWidth>max){source=doc.createElement('canvas');source.width=max;source.height=max/2;source.getContext('2d').drawImage(image,0,0,source.width,source.height);}
  texture=new T.Texture(source);texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;texture.needsUpdate=true;
  geometry=new T.SphereGeometry(1,48,32);geometry.scale(-1,1,1);material=new T.MeshBasicMaterial({map:texture,depthWrite:false});scene.add(new T.Mesh(geometry,material));
  const canvas=renderer.domElement;canvas.tabIndex=0;canvas.setAttribute('aria-label',`${label}；方向键或拖动环视，不提供步行位移`);host.append(canvas);
  const resizeView=()=>{if(destroyed)return;const box=host.getBoundingClientRect();if(!box.width||!box.height)return;renderer.setSize(box.width,box.height,false);camera.aspect=box.width/box.height;schedule();};
  const setPose=value=>{pose=panoramaPose({...pose,...value});schedule();};
  listen(canvas,'pointerdown',event=>{if(!active())return;canvas.focus({preventScroll:true});pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});canvas.setPointerCapture(event.pointerId);if(pointers.size===2){const [a,b]=[...pointers.values()];pinch={distance:Math.hypot(a.x-b.x,a.y-b.y),fov:pose.fov};}});
  listen(canvas,'pointermove',event=>{const old=pointers.get(event.pointerId);if(!old||!active())return;pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});if(pointers.size===1)setPose({yaw:pose.yaw-(event.clientX-old.x)*.15,pitch:pose.pitch+(event.clientY-old.y)*.15});else if(pinch&&pointers.size===2){const [a,b]=[...pointers.values()];setPose({fov:pinch.fov*pinch.distance/Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))});}});
  const up=event=>{pointers.delete(event.pointerId);pinch=null;try{canvas.releasePointerCapture(event.pointerId);}catch{}};
  listen(canvas,'pointerup',up);listen(canvas,'pointercancel',up);
  listen(canvas,'wheel',event=>{if(!active())return;event.preventDefault();setPose({fov:pose.fov*Math.exp(event.deltaY*.001)});},{passive:false});
  listen(canvas,'keydown',event=>{if(!active()||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','Home'].includes(event.key))return;event.preventDefault();setPose(event.key==='Home'?{yaw:0,pitch:0,fov:70}:{yaw:pose.yaw+({'ArrowLeft':-6,'ArrowRight':6}[event.key]||0),pitch:pose.pitch+({'ArrowUp':5,'ArrowDown':-5}[event.key]||0),fov:pose.fov+({'+':-5,'-':5}[event.key]||0)});});
  listen(canvas,'webglcontextlost',event=>{event.preventDefault();contextLost=true;if(frame)cancelAnimationFrame(frame);frame=0;onError?.('360影像的绘制已中断，可返回地理观察。');});
  listen(canvas,'webglcontextrestored',()=>{contextLost=false;schedule();});listen(doc,'visibilitychange',()=>{release();if(doc.visibilityState==='hidden'){if(frame)cancelAnimationFrame(frame);frame=0;}else schedule();});
  if(signal)listen(signal,'abort',dispose,{once:true});
  resize=typeof ResizeObserver==='function'?new ResizeObserver(resizeView):null;resize?.observe(host);resizeView();
  if(signal?.aborted){dispose();return null;}
  return {getPose:()=>({...pose}),focus:()=>canvas.focus({preventScroll:true}),resize:resizeView,reset:()=>setPose({yaw:0,pitch:0,fov:70}),pause(){if(destroyed)return;paused=true;release();if(frame)cancelAnimationFrame(frame);frame=0;},resume(){if(destroyed||signal?.aborted)return;paused=false;resizeView();schedule();},destroy:dispose};
 }catch(error){dispose();throw error;}
}
