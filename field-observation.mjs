const phases={passage:['arrival','departure'],swell:['break','ebb']};
export function isFieldEncounter(step){return !!step&&Object.hasOwn(phases,step.kind);}

// Recognition belongs to one physically rendered occurrence. Pausing, leaving, losing
// sight for a sustained interval, or waiting through the next train/wave resets it.
export function observeEncounter(step,event,previous,s,dt){
  if(!event||event.id!==step.id||!Number.isInteger(event.cycle)||!event.point||event.visibleFromTread===false||s.leg==='done'||s.grounded===false||s.zoomM>15||s.speedMps>1.05)return null;
  const state=previous?.cycle===event.cycle?previous:{cycle:event.cycle,first:0,last:0,miss:0};
  const [x,y,z]=event.point,dx=x-s.camXM,dz=z-s.camZM;
  const yaw=Math.atan2(dx,dz),pitch=Math.atan2(y-s.camYM,Math.hypot(dx,dz));
  const err=Math.abs(Math.atan2(Math.sin(yaw-s.yawRad),Math.cos(yaw-s.yawRad)));
  if(err>(step.yawToleranceRad??.41)||Math.abs(pitch-s.pitchRad)>(step.pitchToleranceRad??.32)||!s.canSee?.(event.point)){
    state.miss+=dt;return state.miss>.85?null:state;
  }
  state.miss=0;
  const [first,last]=phases[step.kind];
  if(event.phase===first)state.first+=dt;
  if(event.phase===last&&state.first>=.28)state.last+=dt;
  return state;
}
