// The photo summit is another physical location in the existing traverse scene.
// The high-detail crown, panorama and rope solver load only on approach.
export function createSummitArrival({T,scene,registration,ground,signal,mask,invalidate,onTension}) {
 const origin=registration.placement, ray=new T.Raycaster(), pointer=new T.Vector2(), hand=new T.Vector3(), player=new T.Vector3();
 let appearance=null,rope=null,pending=null,disposed=false,paused=false,retryAt=0,issue=null;
 function prepare(position) {
  const distance=Math.hypot(position[0]-origin.x,position[2]-origin.z);
  if(registration.available===false||disposed||signal.aborted||distance>550||rope||performance.now()<retryAt)return;
  if(!pending)pending=(async()=>{
   if(!appearance){
    const {loadSummitAppearance}=await import('./summit-appearance.mjs');
    if(disposed||signal.aborted)return;
    const field=await loadSummitAppearance({T,registration,ground,signal});
    if(disposed||signal.aborted){field.dispose();return;}
    scene.add(field.group);appearance=field;mask(material=>field.maskGround(material));issue=null;invalidate();
   }
   const {createSummitRopeContact}=await import('./summit-rope-contact.mjs');
   if(disposed||signal.aborted)return;
   const contact=await createSummitRopeContact({THREE:T,model:appearance.model,signal,onTension});
   if(disposed||signal.aborted){contact.dispose();return;}
   rope=contact;issue=null;if(paused)rope.pause();invalidate();
  })().catch(e=>{if(!disposed&&!signal.aborted){issue=String(e?.message??e);retryAt=performance.now()+10000;console.warn('峰顶场景资源未能完全载入',e);}}).finally(()=>{pending=null;});
  return pending;
 }
 return {
  prepare,maskGround(material){appearance?.maskGround(material);},
  heightAt(x,z,base){return appearance?.heightAt?.(x,z,base)??base;},
  update(frame){if(!frame.suppress)prepare(frame.position);appearance?.update(frame);},advance(dt){if(!paused)rope?.update(dt);},
  pull(clientX,clientY,rect,camera,position,zoom){
   if(!rope||paused||zoom>12||!rect.width||!rect.height)return false;
   pointer.set(2*(clientX-rect.left)/rect.width-1,1-2*(clientY-rect.top)/rect.height);
   ray.setFromCamera(pointer,camera);return rope.pull(ray,player.fromArray(position),rect.height);
  },
  release(){rope?.release();},
  get hand(){return rope?.handTarget(hand)??null;},
  get weight(){return appearance?.weight??0;},
  stats(){return {ready:!!appearance,loading:!!pending,weight:appearance?.weight??0,issue,appearance:appearance?.stats?.(),rope:rope?.stats()};},
  pause(){paused=true;rope?.pause();},resume(){paused=false;rope?.resume();},
  dispose(){disposed=true;rope?.dispose();if(appearance){scene.remove(appearance.group);appearance.dispose();}}
 };
}
