import {advanceLegs, walkingEnvelope, ropeEnvelope, ropeHorizontalMps} from './traverse-pace.mjs?build=khumbu-stride-31';
import {cap, conditions, followBody, ascentLimit, OXYGEN_FLOW} from './traverse-rules.mjs?build=khumbu-field-30';

// The packing room bakes this small centreline profile. The field samples its loaded route
// with the same function. Distances are horizontal station and registered walking surface, both in m.
export function sampleUpperRoute(g,surface,gates,distances){
  const col=g.stations.find(s=>s.id==='south-col'||s.id==='c4');
  if(!col)return null;
  const lines=gates.filter(k=>k.endM>col.stationM),ridge=lines.find(k=>k.kind==='ridge');
  const stops=new Set([col.stationM,g.lengthM]);
  for(let m=col.stationM+12;m<g.lengthM;m+=12)stops.add(m);
  for(const k of lines){stops.add(Math.max(col.stationM,k.startM));stops.add(Math.min(g.lengthM,k.endM));}
  const stations=[...stops].sort((a,b)=>a-b),nodes=[];
  let surfaceM=0;
  for(const [i,m] of stations.entries()){
    const p=g.at(m),prev=nodes.at(-1),next=stations[i+1]??m;
    if(distances)surfaceM=distances(m,true).remainingSurfaceM;
    else if(prev)surfaceM+=Math.hypot(m-prev[0],p.y-prev[1]);
    const mid=(m+next)/2,q=g.at(mid),kind=lines.find(k=>mid>=k.startM&&mid<k.endM)?.kind||'';
    nodes.push([m,+p.y.toFixed(3),+surfaceM.toFixed(3),surface.materialAt(q.x,q.z,q.y,0).id,kind]);
  }
  return {baseY:g.stations[0].y??g.at(0).y,colM:col.stationM,topM:g.lengthM,ridgeM:ridge?.startM??null,nodes};
}

// Full forward walking, low on an exposed ridge. The moving regulator and body evolution are the
// field's. Exact obstacle detours, individual foot contacts and delays are player decisions.
function travel(session,envGround,span,rise,surfaceM,station,altitude,terrain,kind){
  const {snapshot,body}=session,profile=snapshot.paceProfile?.version===1?snapshot.paceProfile:null,packKg=snapshot.packKg??10;
  const grade=rise/span,grip=snapshot.loadout?.totals?.iceGripBonus||0;
  let pace;
  if(kind)pace=profile?ropeEnvelope(profile,body,kind,kind==='ridge'):
    kind==='bridge'?.54:kind==='rope'?.44*(body.arms<70?1:.65):.54;
  else pace=profile?walkingEnvelope(profile,body,{grade,surface:terrain,altitude,packKg,grip}).mps:
    (.74+.26*cap(body.stamina/40,0,1))*cap((snapshot.paceMps||1.30)*(1-cap(grade,0,1)*.54),.65,1.48);
  if(pace<=0)return 'legs';
  // The rope mover probes 0.8 horizontal metres; its cap is 2 m of rise per probe.
  const seconds=kind?span/ropeHorizontalMps(pace,.8*grade):surfaceM/pace;
  // On an actual-bottle descent, spend only the supplied fraction at assisted pace.
  const supplyS=body.oxygenL*60/OXYGEN_FLOW.walking;
  if(body.onOxygen&&supplyS>0&&supplyS+.001<seconds){
    const f=supplyS/seconds;
    const first=travel(session,envGround,span*f,rise*f,surfaceM*f,station,altitude,terrain,kind);
    if(first)return first;
    return travel(session,envGround,span*(1-f),rise*(1-f),surfaceM*(1-f),station,altitude,terrain,kind);
  }
  session.seconds+=seconds;
  const env=conditions(session,altitude,station,envGround),actualRise=cap(rise,-2*span,2*span);
  if(profile)advanceLegs(profile,body,seconds,span,actualRise,false,packKg,kind);
  followBody(session,env,seconds,span,actualRise,kind,Boolean(kind));
  return body.cold>=100?'exposure':null;
}

function along(route,s,ground,start,end){
  const up=end>start,lo=Math.min(start,end),hi=Math.max(start,end),nodes=route.nodes;
  for(let j=0;j<nodes.length-1;j++){
    const i=up?j:nodes.length-2-j,a=nodes[i],b=nodes[i+1];
    const left=Math.max(lo,a[0]),right=Math.min(hi,b[0]);
    if(right<=left)continue;
    if(up&&ascentLimit(s,{aboveCol:true})==='cold')return 'cold';
    const span=right-left,grade=(b[1]-a[1])/(b[0]-a[0]),mid=(left+right)/2;
    const reason=travel(s,ground,span,grade*span*(up?1:-1),span*(b[2]-a[2])/(b[0]-a[0]),mid,a[1]+grade*(mid-a[0]),a[3],a[4]);
    if(reason)return reason;
  }
  return null;
}

export const optionalStopMinutes=30;
export const optionalStopLitres=optionalStopMinutes*OXYGEN_FLOW.resting;

export function upperItinerary(route,session,from,{viaSummit=false,acrossM=0,altitude,currentBottle=false}={}){
  const start=cap(from,route.colM,route.topM),seconds=session.seconds??0;
  // Compare the gas the route would need under continuous oxygen with the actual bottle separately.
  // A downhill return without gas uses the unassisted walking envelope and remains possible.
  const oxygenL=currentBottle?session.body.oxygenL:Infinity;
  const s={seconds,snapshot:session.snapshot,body:{...session.body,onOxygen:oxygenL>0,oxygenL}};
  const ground={stations:[{id:'base',y:route.baseY}]};
  let reason=null;
  if(acrossM>.2){
    const i=Math.max(1,route.nodes.findIndex(n=>n[0]>=start)),a=route.nodes[i-1],b=route.nodes[i];
    const y=a[1]+(b[1]-a[1])*(start-a[0])/(b[0]-a[0]),rise=altitude===undefined?0:y-altitude;
    reason=travel(s,ground,acrossM,rise,Math.hypot(acrossM,rise),start,y,a[3],'');
  }
  if(!reason&&viaSummit)reason=along(route,s,ground,start,route.topM);
  if(!reason)reason=along(route,s,ground,viaSummit?route.topM:start,route.colM);
  if(reason)return {reason};
  const movingSeconds=s.seconds-seconds;
  return {seconds:movingSeconds,minutes:Math.ceil(movingSeconds/60),litres:movingSeconds*OXYGEN_FLOW.walking/60,
    endCold:s.body.cold,endStamina:s.body.stamina};
}

export function compareOxygen(path,remainingL){
  if(!path||path.reason)return path;
  const marginL=remainingL-path.litres;
  return {...path,marginL,short:marginL<0,tight:marginL<optionalStopLitres};
}
