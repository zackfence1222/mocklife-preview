const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
function direction(point,s){
  const dx=point[0]-(s.camXM??s.xM),dy=point[1]-(s.camYM??s.yM+1.55),dz=point[2]-(s.camZM??s.zM);
  return {yawRad:Math.atan2(dx,dz),pitchRad:Math.atan2(dy,Math.hypot(dx,dz))};
}
// Project a bearing into the real camera's vertical lens and viewport aspect.
// A landmark at the edge of a portrait photo remains a valid composition.
export function photoProjection(aim,s){
  const d=Math.atan2(Math.sin(aim.yawRad-s.yawRad),Math.cos(aim.yawRad-s.yawRad));
  const ca=Math.cos(aim.pitchRad),sa=Math.sin(aim.pitchRad),cp=Math.cos(s.pitchRad),sp=Math.sin(s.pitchRad);
  const front=ca*Math.cos(d)*cp+sa*sp,right=-ca*Math.sin(d),up=sa*cp-ca*Math.cos(d)*sp;
  const tangent=Math.tan((s.fovDeg||66)*Math.PI/360),aspect=s.aspect||1;
  const nx=right/(Math.max(.03,front)*tangent*aspect),ny=up/(Math.max(.03,front)*tangent);
  const inside=front>0&&Math.abs(nx)<=.97&&Math.abs(ny)<=.97;
  if(inside)return {x:nx,y:-ny,inside};
  // Prefer a horizontal turn for subjects behind the player's shoulder.
  const x=front<0?(d>=0?-1:1):nx,y=front<0?0:-ny,extent=Math.max(1,Math.abs(x),Math.abs(y));
  return {x:clamp(x/extent,-1,1),y:clamp(y/extent,-1,1),inside};
}
export function frameSubject(step,s,aim,aligned){
  const points=step.subjectPoints||(step.aim.point?[step.aim.point]:[]);
  let firstInFrame=null;
  for(const p of points){
    const projection=photoProjection(direction(p,s),s);
    if(!projection.inside)continue;
    firstInFrame??=projection;
    if(!s.canSee||s.canSee(p,step.subjectMesh))return {projection,visible:true,clear:true};
  }
  const projection=firstInFrame||photoProjection(aim,s);
  if(!points.length)return {projection,visible:projection.inside&&aligned,clear:true};
  return {projection,visible:false,clear:!firstInFrame};
}

export function framingCue(subject,still,support){
  if(support&&!support.ready&&support.cue)return support.cue;
  if(!still)return '停稳后拍下';
  if(subject.visible)return '';
  if(!subject.clear)return '前景遮挡，向旁边挪一步';
  const {x,y,inside}=subject.projection;
  if(inside)return '把景物移近画面中央';
  if(Math.abs(x)>=Math.abs(y))return x>0?'向右转动镜头':'向左转动镜头';
  return y<0?'抬高镜头':'压低镜头';
}
