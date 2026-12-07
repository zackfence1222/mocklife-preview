import {paceProfile,walkingEnvelope} from './traverse-pace.mjs?build=khumbu-stride-31';
import {departingBody,OXYGEN_FLOW} from './traverse-rules.mjs?build=khumbu-field-30';
import {upperRoute} from './traverse-upper-profile.mjs';
import {upperItinerary,compareOxygen,optionalStopLitres} from './traverse-upper-plan.mjs';

// Used at the two doors into the same trip and on its packing-room comparison. Clock, weather,
// body, and the selected equipment are taken from the same departure, including direct entries.
export function trailSnapshot(person,loadout,plan,full=true){
  const [h,m]=plan.departure.time.split(':').map(Number);
  return {date:plan.departure.date,variant:plan.variant,hour:h+m/60,departure:plan.departure,
    temperatureOffset:plan.temperatureOffset,forecast:plan.forecast,cloudCover:plan.forecast==='cold'?.14:.08,
    windMps:Math.max(0,Math.abs(plan.outlook?.ridgeGustMps??7)*.42),body:person.bodyId,technique:person.techniqueId,
    ...(full?{paceProfile:paceProfile(person.body)}:{}),paceMps:person.bodyId==='agile'?1.34:1.30,packKg:loadout.totals.weightKg,loadout};
}

export function departureMeasures(snapshot){
  const body=departingBody(snapshot.loadout),profile=snapshot.paceProfile?.version===1?snapshot.paceProfile:null;
  const flat=profile?walkingEnvelope(profile,body,{grade:0,surface:'moraine',altitude:upperRoute.baseY,
    packKg:snapshot.packKg,grip:snapshot.loadout.totals.iceGripBonus}).mps:(snapshot.paceMps??1.30);
  const path=upperItinerary(upperRoute,{seconds:0,body,snapshot},upperRoute.colM,{viaSummit:true});
  const roundTrip=compareOxygen(path,body.oxygenL);
  return {flatMps:flat,roundTrip,budgetL:body.capacityL,
    surfaceM:2*(upperRoute.nodes.at(-1)[2]-upperRoute.nodes[0][2]),flowLpm:OXYGEN_FLOW.walking,restFlowLpm:OXYGEN_FLOW.resting,
    optionalStopL:optionalStopLitres,tight:!!roundTrip.tight};
}
