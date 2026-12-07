// Independent local practice. Existing body/weather rules are unchanged;
// the original Rapier GlacierWalker owns every world-space displacement.
import {makeRun,environment,resourceStep,getCapabilities} from './model.mjs?build=khumbu-field-30';
import {clamp} from './rules.mjs?build=v21.2-20261105-route-stories';
export const SNOW_TRIAL_RULES=Object.freeze({radius:.22,walkSpeed:1.15,cameraBearing:4.6,arrivalRadius:1.05,maxFrameSeconds:.1});
export function nearestTrail(route,x,z){
 let best={distance:Infinity,along:0,progress:0};
 for(let i=1;i<route.points.length;i++){
  const a=route.points[i-1],b=route.points[i],dx=b[0]-a[0],dz=b[2]-a[2],l2=dx*dx+dz*dz;if(l2<1e-9)continue;
  const t=clamp(((x-a[0])*dx+(z-a[2])*dz)/l2,0,1),px=a[0]+dx*t,pz=a[2]+dz*t,d=Math.hypot(x-px,z-pz);
  if(d<best.distance)best={distance:d,along:route.distances[i-1]+t*(route.distances[i]-route.distances[i-1]),point:[px,pz]};
 }
 best.progress=clamp(best.along/route.lengthM,0,1);return best;
}
export function makeSnowTrial(route,ground,options={}){
 if(typeof ground?.move!=='function'||typeof ground?.reset!=='function')throw Error('局部练习需要原冰川运动控制器');
 const run=makeRun({...options,resources:{stamina:95,fatigue:10,coldLoad:0}}),resetSerial=options.resetSerial??0,body=ground.reset(route.points[0],resetSerial);
 if(!body?.position?.every(Number.isFinite))throw Error('冰川起点尚未获得物理支撑');
 return {run,route,position:[...body.position],facing:0,speed:0,grade:0,progress:0,routeProgress:0,distance:0,
  phase:'outbound',targetReached:false,targetReachedAt:null,returnedAt:null,grounded:body.grounded,contacts:body.contacts??0,
  paused:false,status:'playing',block:null,idleSeconds:0,recovering:false,lookYaw:0,lookPitch:0,cameraDistance:13.8,cameraMode:'follow',resetSerial};
}
export function turnSnowTrialBack(state){if(state.status!=='playing'||state.phase!=='outbound')return false;state.phase='returning';state.speed=0;state.progress=.5+(1-state.routeProgress)*.5;return true;}
export function stepSnowTrial(state,input,seconds,ground){
 if(state.paused||state.status!=='playing')return state;
 const elapsed=Number(seconds);if(!Number.isFinite(elapsed)||elapsed<=0||elapsed>SNOW_TRIAL_RULES.maxFrameSeconds){
  if(elapsed>SNOW_TRIAL_RULES.maxFrameSeconds)ground.move(state.position,0,0,elapsed,state.resetSerial);
  return state;
 }
 let left=elapsed;while(left>1e-8){const dt=Math.min(left,1/30);left-=dt;advance(state,input,dt,ground);if(state.status!=='playing')break;}return state;
}
function advance(s,input,dt,ground){
 const r=s.run,env=environment(r),caps=getCapabilities(r.body,r.gear,r.r);
 if(r.r.coldLoad>=80){s.status='cold';s.speed=0;return;}
 let x=clamp(Number(input.x)||0,-1,1),y=clamp(Number(input.y)||0,-1,1),m=Math.hypot(x,y);if(m>1){x/=m;y/=m;m=1;}if(m<.12){x=y=m=0;}
 if(s.recovering&&r.r.stamina>=15)s.recovering=false;if(r.r.stamina<=3)s.recovering=true;
 const requested=m>0&&!s.recovering&&s.cameraMode!=='overview';
 const speed=SNOW_TRIAL_RULES.walkSpeed*caps.speedMultiplier*(1-.35*clamp(Math.max(0,s.grade),0,.7))*clamp(1-Math.abs(env.wind)*.008,.72,1);
 const angle=SNOW_TRIAL_RULES.cameraBearing+Math.PI+s.lookYaw,forward=[Math.sin(angle),Math.cos(angle)],right=[-forward[1],forward[0]];
 const dx=requested?(right[0]*x+forward[0]*y)*speed*dt:0,dz=requested?(right[1]*x+forward[1]*y)*speed*dt:0,before=[...s.position];
 const body=ground.move(before,dx,dz,dt,s.resetSerial);
 if(!body?.position?.every(Number.isFinite))throw Error('冰川运动控制器未返回有效位置');
 // Never project motor Y back onto a heightfield. Steps, gravity and ice-top
 // support must keep the original motor's complete XYZ result.
 s.position=[...body.position];s.grounded=body.grounded;s.contacts=body.contacts??0;
 if(body.reset||body.droppedTime){s.speed=0;s.block=null;return;}
 const moved=Math.hypot(s.position[0]-before[0],s.position[2]-before[2]),climbed=s.position[1]-before[1];
 s.speed=moved/dt;s.grade=moved>.0005?climbed/moved:0;s.block=body.blocked?'obstacle':null;
 if(body.blocked&&Math.max(Math.abs(s.position[0]),Math.abs(s.position[2]))>24.5)s.block='boundary';
 if(moved>.0005)s.facing=Math.atan2(s.position[0]-before[0],s.position[2]-before[2]);
 s.distance+=moved;s.routeProgress=nearestTrail(s.route,s.position[0],s.position[2]).progress;
 s.progress=s.phase==='returning'?.5+(1-s.routeProgress)*.5:s.routeProgress*.5;
 s.idleSeconds=!requested?s.idleSeconds+dt:0;const resting=s.idleSeconds>=1||s.recovering;
 const slope=Math.atan(Math.max(0,s.grade))*180/Math.PI,effort=clamp((s.speed/.8)**1.35,.25,1.7);
 r.r=resourceStep(r,r.r,resting?'rest':moved>.0005?'walk':'hang',{...env,slope},dt,{effort});r.time+=dt;
 // Existing foley consumes positive cumulative travel, including sidesteps and
 // the return leg; geographic route progress may decrease and is never audio.
 r.p=s.distance;
 if(r.r.coldLoad>=80){s.status='cold';s.speed=0;return;}
 const near=p=>Math.hypot(s.position[0]-p[0],s.position[2]-p[2])<SNOW_TRIAL_RULES.arrivalRadius&&Math.abs(s.position[1]-p[1])<.85;
 if(!s.targetReached&&near(s.route.points.at(-1))){s.targetReached=true;s.targetReachedAt=r.time;s.phase='returning';s.progress=.5;return;}
 if(s.phase==='returning'&&near(s.route.points[0])){s.status=s.targetReached?'complete':'returned';s.phase='complete';s.returnedAt=r.time;s.progress=s.targetReached?1:s.progress;s.speed=0;}
}
