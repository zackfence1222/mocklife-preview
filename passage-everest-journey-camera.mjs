import {journeyRouteAt} from './passage-everest-journey-geometry.mjs?build=everest-required-passages-v1';

export const JOURNEY_CAMERA_FRAME_VERSION='journey-camera-route-flag-v1';
export const JOURNEY_CAMERA_LEGACY_FRAME_VERSION='journey-camera-route-start-v0';
export const JOURNEY_ROUTE_FLAG_INTERVAL_M=9;
export const JOURNEY_CAMERA_DEFAULTS=Object.freeze({frameVersion:JOURNEY_CAMERA_FRAME_VERSION,lookYaw:0,lookPitch:0,cameraDistance:8.2,cameraMode:'follow',routeVisible:true});
export const JOURNEY_CAMERA_FRAME=Object.freeze({fovDegrees:70,basePitchRadians:0,minPitchRadians:-35*Math.PI/180,maxPitchRadians:65*Math.PI/180,targetHeightM:1.35,minArmM:3,clearanceM:.32});

// Looking up raises the observation focus, not the person or world. At pitch
// zero this is exactly the saved/default frame; negative pitch keeps the eye
// above the feet instead of asking an orbit camera to burrow into the DEM.
export function journeyOrbitFrame(position,yaw,pitch,distance){
 const lift=Math.max(0,-Math.sin(pitch)*distance),target=[position[0],position[1]+JOURNEY_CAMERA_FRAME.targetHeightM+lift,position[2]];
 return {target,wanted:[target[0]+Math.sin(yaw)*Math.cos(pitch)*distance,target[1]+Math.sin(pitch)*distance,target[2]+Math.cos(yaw)*Math.cos(pitch)*distance]};
}

// Cartesian interpolation cuts through the person on a fast half-turn. Blend
// angles/arm length instead; collision remains an independent final constraint.
export function journeyOrbitBlend(previous,next,weight){
 const radius=p=>Math.hypot(...p),a=radius(previous),b=radius(next);if(a<.001||b<.001)return next.slice();
 const yawA=Math.atan2(previous[0],previous[2]),yawB=Math.atan2(next[0],next[2]),yaw=yawA+Math.atan2(Math.sin(yawB-yawA),Math.cos(yawB-yawA))*weight;
 const pitch=Math.asin(Math.max(-1,Math.min(1,previous[1]/a)))+(Math.asin(Math.max(-1,Math.min(1,next[1]/b)))-Math.asin(Math.max(-1,Math.min(1,previous[1]/a))))*weight,r=a+(b-a)*weight;
 return [Math.sin(yaw)*Math.cos(pitch)*r,Math.sin(pitch)*r,Math.cos(yaw)*Math.cos(pitch)*r];
}

export function createJourneyCameraCollision(T,obstacles,ground){
 const ray=new T.Raycaster(),direction=new T.Vector3();ray.firstHitOnly=true;
 const envelope=[[0,0,0],[.22,0,0],[-.22,0,0],[0,.22,0],[0,-.22,0],[0,0,.22],[0,0,-.22]],offset=new T.Vector3(),origin=new T.Vector3();
 function clear(target,wanted){
  direction.copy(wanted).sub(target);const length=direction.length();if(length<.0001)return wanted.clone();direction.normalize();let allowed=length;
  for(const e of envelope){origin.copy(target).add(offset.fromArray(e));ray.set(origin,direction);ray.far=length+.25;for(const mesh of obstacles){const hit=ray.intersectObject(mesh,false)[0];if(hit)allowed=Math.min(allowed,Math.max(.02,hit.distance-JOURNEY_CAMERA_FRAME.clearanceM));}}
  return target.clone().addScaledVector(direction,allowed);
 }
 function solveAt(target,yaw,pitch,distance){
  const wanted=angle=>target.clone().add(new T.Vector3(Math.sin(yaw)*Math.cos(angle),Math.sin(angle),Math.cos(yaw)*Math.cos(angle)).multiplyScalar(distance));
  let position=clear(target,wanted(pitch)),resolvedPitch=pitch;
  // Keep the requested yaw. Cliffs may raise the camera, never turn the view
  // back to the route or collapse it to a few centimetres from the head.
  if(position.distanceTo(target)<JOURNEY_CAMERA_FRAME.minArmM){
   const start=Math.max(pitch+10*Math.PI/180,10*Math.PI/180),angles=[start,...[25,40,55,70,85].map(d=>d*Math.PI/180).filter(a=>a>start+.001)];
   for(const angle of angles){
    const candidate=clear(target,wanted(angle));if(candidate.distanceTo(target)>position.distanceTo(target)){position=candidate;resolvedPitch=angle;}
    if(position.distanceTo(target)>=JOURNEY_CAMERA_FRAME.minArmM)break;
   }
  }
  const floor=ground(position.x,position.z);
  if(floor!==null&&position.y<floor+.24){const raised=position.clone();raised.y=floor+.24;const candidate=clear(target,raised);if(candidate.y>position.y)position=candidate;}
  return {position,target:target.clone(),resolvedPitch,armM:position.distanceTo(target),limited:Math.abs(resolvedPitch-pitch)>.001,targetLiftM:0};
 }
 function solve(target,yaw,pitch,distance){
  let solution=solveAt(target,yaw,pitch,distance);
  // If the shoulder envelope starts inside a roof/ice edge, every ray from
  // that focus can return its tiny exit distance. Raise only the observation
  // focus until it is outside; never clamp a colliding camera to a fake 3m arm.
  if(solution.armM<JOURNEY_CAMERA_FRAME.minArmM)for(const lift of [1,2,4,8]){
   const focus=target.clone();focus.y+=lift;const next=solveAt(focus,yaw,pitch,distance);
   if(next.armM>solution.armM)solution={...next,limited:true,targetLiftM:lift};
   if(solution.armM>=JOURNEY_CAMERA_FRAME.minArmM)break;
  }
  return solution;
 }
 return {clear,solve};
}

// Orbit yaw points from the player towards the camera; movement/view forward
// is the opposite direction. Both use X east / Z south, atan2(X,Z).
export function journeyCameraBasis(manifest,frameVersion=JOURNEY_CAMERA_FRAME_VERSION){
 const route=manifest?.route,first=route?.points?.[0],second=route?.points?.[1];
 if(!first||!second)return {frameVersion,orbitYaw:4.6,forwardHeading:4.6+Math.PI,landmark:null};
 const legacy=frameVersion===JOURNEY_CAMERA_LEGACY_FRAME_VERSION;
 if(!legacy&&frameVersion!==JOURNEY_CAMERA_FRAME_VERSION)throw Error('未知旅程镜头坐标版本');
 const landmark=legacy?second:journeyRouteAt(route,Math.min(JOURNEY_ROUTE_FLAG_INTERVAL_M,route.lengthM)).position;
 // Keep the existing route flag beside the head/backpack silhouette, inside
 // the central view. This changes framing only, never route or flag geometry.
 const forwardHeading=Math.atan2(landmark[0]-first[0],landmark[2]-first[2])-(legacy?0:.14);
 return {frameVersion,orbitYaw:forwardHeading+Math.PI,forwardHeading,landmark:landmark.slice(),landmarkStationM:legacy?route.distances[1]:Math.min(JOURNEY_ROUTE_FLAG_INTERVAL_M,route.lengthM)};
}

export function journeyRecommendedCamera(){return {...JOURNEY_CAMERA_DEFAULTS};}

export function journeyProjectionStatus(point,occluded=false){
 const inDepth=point.z>-1&&point.z<1,inFrustum=inDepth&&Math.abs(point.x)<=1&&Math.abs(point.y)<=1;
 return {x:point.x,y:point.y,inFrustum,occluded,visible:inFrustum&&!occluded};
}
export function journeyRelativeBearing(position,target,forward){
 const dx=target[0]-position[0],dz=target[2]-position[2],length=Math.hypot(forward[0],forward[2]);if(length<1e-8)return 0;const fx=forward[0]/length,fz=forward[2]/length;
 return Math.atan2(dx*(-fz)+dz*fx,dx*fx+dz*fz);
}
