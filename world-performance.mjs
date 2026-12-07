// A continuous globe keeps its surface while camera motion uses coarser tiles.
// Refinement resumes after movement settles; no scene or camera is replaced.
export function worldQualityFor({motionAge=Infinity,lowPower=false,range=Infinity}={}){
 const moving=motionAge<220,settling=motionAge<900;
 const near=Math.max(0,Math.min(1,(Math.log(Math.max(1,range))-Math.log(20000))/Math.log(10)));
 const motionError=(lowPower?4.5:3.2)+near*(lowPower?5.5:3.8),detailError=lowPower?3:2;
 const t=Math.max(0,Math.min(1,(motionAge-220)/680)),blend=t*t*(3-2*t);
 return {phase:moving?'moving':settling?'settling':'detail',screenSpaceError:motionError+(detailError-motionError)*blend,sourceConcurrency:moving?2:4,geometryConcurrency:moving?4:8};
}

// One Cesium drawing buffer. Only sustained slow display updates during an
// actual navigation gesture lower its pixel count. Restoring the buffer once
// the camera settles leaves place labels, UI text and stationary detail sharp.
export function createMotionResolutionPolicy(){
 let scale=1,lastMotion=-Infinity,lastSample=-Infinity;
 const gaps=[];
 return function sample(now,frameGap,moving) {
  if(moving){
   lastMotion=now;
   if(frameGap>0&&frameGap<600)gaps.push(frameGap);
   if(gaps.length>16)gaps.shift();
   if(gaps.length===16&&now-lastSample>=550){
    lastSample=now;const p75=[...gaps].sort((a,b)=>a-b)[12];
    if(p75>26&&scale>.68){scale=scale===1?.82:.68;gaps.length=0;}
   }
  }else if(now-lastMotion>800){scale=1;gaps.length=0;}
  return scale;
 };
}
