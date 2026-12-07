// Preserve a user's bearing and pitch when a high overlook puts the cliff lip
// between the trailing camera and a real subject visible from the person's eyes.
function blocked(eye,target,ground){
  const [x,y,z]=target;
  for(let i=1;i<=40;i++){
    // Sample the first few metres more densely: at a cliff the lip closest to
    // the observer, rather than the far terrain, usually decides visibility.
    const t=(i/41)**1.35,h=ground(eye.x+(x-eye.x)*t,eye.z+(z-eye.z)*t);
    if(Number.isFinite(h)&&h>eye.y+(y-eye.y)*t+.12)return true;
  }
  return false;
}
export function makeOverlookCamera(steps){
  const sites=steps.filter(step=>step.kind==='swell'&&step.aim?.point);
  if(!sites.length)return null;
  let blend=0,last=null;
  function distance(lens,station,foot,camera,ground,dt){
    const site=sites.find(s=>station>=s.fromM&&station<=s.toM);
    let lean=0;
    if(site&&lens.zoom<16){
      const [x,y,z]=site.aim.point,dx=x-foot[0],dz=z-foot[2];
      const yaw=Math.atan2(dx,dz),target=[x,y+.6,z],pitch=Math.atan2(target[1]-foot[1]-1.65,Math.hypot(dx,dz));
      if(!last||site.id!==last.id||ground!==last.ground||Math.hypot(foot[0]-last.x,foot[1]-last.y,foot[2]-last.z)>.07){
        last={id:site.id,x:foot[0],y:foot[1],z:foot[2],ground,clear:!blocked({x:foot[0],y:foot[1]+1.67,z:foot[2]},target,ground)};
      }
      const facing=Math.abs(Math.atan2(Math.sin(lens.yaw-yaw),Math.cos(lens.yaw-yaw)));
      if(last.clear&&lens.zoom>.8&&lens.zoom<8&&lens.pitch<-.25&&facing<.72&&Math.abs(lens.pitch-pitch)<.43&&blocked(camera.position,target,ground)){
        lean=Math.min(1,(8-lens.zoom)/1.8,(-lens.pitch-.25)/.27);
      }
    }else last=null;
    if(lens.zoom>=8||lens.zoom<=.8){blend=0;return lens.zoom;}
    blend=dt>0?lean+(blend-lean)*Math.exp(-9*dt):lean;
    return lens.zoom+(.38-lens.zoom)*blend;
  }
  return {distance,visibleFromTread:id=>last?.id===id?last.clear:true};
}
