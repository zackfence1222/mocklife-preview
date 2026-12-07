import {sampleUpperRoute,upperItinerary,compareOxygen} from './traverse-upper-plan.mjs';

export function createReturnWindow(g,surface,gates,distances){
  const col=g.stations.find(s=>s.id==='south-col'||s.id==='c4');
  let route,last,bottle;
  return function remaining(session,c){
    if(!col||session.leg==='done'||c.atCamp?.id===col.id)return null;
    const at=c.stationM;
    if(!Number.isFinite(at)||at<=col.stationM+18)return null;
    route??=sampleUpperRoute(g,surface,gates,distances);
    const body=session.body,out=session.leg==='out';
    // Sampling at walking speed must not rebuild both journeys every rendered frame.
    // Read actual oxygen for every comparison, including while standing still or in a sheet.
    const key=[session.id,session.leg,Math.floor((at-col.stationM)/3),Math.floor((c.acrossM||0)/2),
      Math.floor((session.seconds||0)/30),Math.floor(body.stamina),Math.floor(body.cold),Math.floor(body.arms),Math.floor(body.legs||0),body.oxygenL>0];
    if(!last||last.snapshot!==session.snapshot||key.some((v,i)=>v!==last.key[i])){
      const options={acrossM:c.acrossM||0,altitude:c.env?.altitude};
      const now=upperItinerary(route,session,at,options);
      const viaPeak=out?upperItinerary(route,session,at,{...options,viaSummit:true}):null;
      last={key,snapshot:session.snapshot,now,viaPeak,options};bottle=null;
    }
    const availableL=Math.max(0,body.oxygenL);
    let now=compareOxygen(last.now,availableL);
    if(now.short){
      const bucket=Math.floor(availableL);
      if(!bottle||bottle.bucket!==bucket)bottle={bucket,trip:upperItinerary(route,session,at,{...last.options,currentBottle:true})};
      // Gas figures describe the amount needed for uninterrupted oxygen. Time to camp
      // also reflects the slower final stretch once the current bottle is empty.
      now={...now,...(bottle.trip.reason?{reason:bottle.trip.reason}:{minutes:bottle.trip.minutes})};
    }
    return {now,viaPeak:compareOxygen(last.viaPeak,availableL),availableL,refillAvailable:!session.rests?.[col.id+'/back'],
      decisionPoint:out&&route.ridgeM!==null&&at>=route.ridgeM-65&&at<route.ridgeM};
  };
}
