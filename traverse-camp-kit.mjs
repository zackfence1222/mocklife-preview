import {gasLoadout,totalGasL} from './alpine-body-interaction.mjs?build=everest-interaction-20261109-f4';

// The depot is accessible only before leaving EBC on the outward leg.
export function canFitAtCamp(session,position,entry){
 return session.leg==='out'&&!session.line&&session.highestStationM<74&&!session.passed.out.length&&
  Math.hypot(position[0]-entry.x,position[2]-entry.z)<9;
}

// Commit one complete envelope. Retrying an outdated screen cannot rewind the expedition.
export function finishCampFitting(storage,key,draft,loadout){
 try{
  const latest=storage.getItem(key);
  if(latest!==draft.original)return 'changed';
  const envelope=JSON.parse(latest);
  if(loadout){
   const session=envelope.session,body=session.body;
   const capacity=totalGasL(gasLoadout(loadout));
   const used=Math.max(0,body.capacityL-body.oxygenL,session.oxygenUsedL||0);
   body.capacityL=capacity;body.oxygenL=Math.max(0,capacity-used);
   if(!body.oxygenL)body.onOxygen=false;
   session.snapshot={...session.snapshot,loadout,packKg:loadout.totals.weightKg};
  }
  envelope.view.paused=false;
  storage.setItem(key,JSON.stringify(envelope));
  return 'ok';
 }catch{return 'unavailable';}
}
