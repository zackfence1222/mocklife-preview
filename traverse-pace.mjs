// Simulated sustainable travel, local obstruction, and recovery. Stable traits travel with the departure snapshot.
// Scores are game inputs, not a diagnosis, measured speed, or proxy VO2/SpO2.
const cap=(x,a,b)=>Math.max(a,Math.min(b,x));
const finite=(n,lo,hi)=>typeof n==='number'&&Number.isFinite(n)&&n>=lo&&n<=hi;
export function paceProfile(body){const {endurance,strength,balance,carryCapacityKg}=body||{};return [endurance,strength,balance].every(x=>finite(x,0,100))&&finite(carryCapacityKg,1,80)?Object.freeze({version:1,endurance,strength,balance,carryCapacityKg}):null;}
export function walkingEnvelope(profile,b,{grade=0,surface='snow',altitude=5250,packKg=10,grip=0}={}){
 const e=profile.endurance/100,l=profile.strength/100,bal=profile.balance/100,r=cap(b.stamina/100,0,1),legs=cap((b.legs||0)/100,0,1);
 const high=cap((altitude-5350)/3500,0,1),load=cap(packKg/profile.carryCapacityKg,0,2.4),up=cap(grade,0,1.8),down=cap(-grade,0,1.8);
 const reserve=.34+.66*cap(r/.37,0,1),burden=1/(1+.23*Math.max(0,load-.55));
 const summitRidgePush=altitude>=8650&&b.onOxygen;
 const upEff=summitRidgePush?up*0.42:up;
 const aerobic=(.59+1.19*e)*reserve*(1-.14*high*(b.onOxygen?.45:1))*burden/(1+upEff*(.54+.36*(1-e)));
 const leg=(1.15+.84*l)*(1-.44*legs)*(.74+.26*Math.min(1,r/.22))*burden/(1+upEff*(1.02+.57*(1-l))+.25*down);
 const stability=surface==='ice'?1.07+.30*bal+.006*cap(grip,0,25):surface==='scree'?1.35+.32*bal:1.58+.20*bal;
 const footing=stability/(1+down*(.69+.58*(1-bal)))*(1-.21*cap((b.cold-48)/40,0,1));
 if(up>=.24&&r<.04&&legs>.74&&!summitRidgePush)return {mps:0,reason:'leg-stop'};
 const floorMps=summitRidgePush?1.22:.17;
 const mps=Math.max(floorMps,Math.min(1.86,aerobic,leg,footing)),reason=mps===footing?'footing':leg<aerobic?'legs':'endurance';
 return {mps,reason};
}
// Running is a voluntary burst measured against this person's current walking speed.
// Grade is rise/run in the travel direction. The transverse sample also catches sidehills.
export function runningEnvelope(walkMps,profile,body,{grade,crossGrade,surface,altitude,packKg,atRope}){
 if(atRope||surface==='metal')return {mps:walkMps,reason:'rope'};
 if(altitude>=7400)return {mps:walkMps,reason:'altitude'};
 if(body.stamina<=22||(body.legs??0)>=72||body.cold>=65)return {mps:walkMps,reason:'condition'};
 if(surface==='ice'||!Number.isFinite(grade+crossGrade)||Math.hypot(grade,crossGrade)>.48)
  return {mps:walkMps,reason:'steep'};
 const strength=(profile?.strength??55)/100,load=packKg/(profile?.carryCapacityKg??15);
 const factor=cap(2.23+.30*strength-.18*Math.max(0,load-.6),2,2.5);
 return {mps:walkMps*factor,reason:null};
}
// Only distance actually covered at a running gait costs extra. The trip clock and
// ordinary walking expenditure still advance exactly once in the normal state update.
export function spendRunningEffort(profile,body,meters,rise,packKg){
 const load=cap(packKg/(profile?.carryCapacityKg??15),0,2.4);
 const effort=(meters+.85*Math.max(0,rise))*(1+.24*load);
 body.stamina=Math.max(0,body.stamina-effort*(.17-.00055*(profile?.endurance??55)));
 if(profile)body.legs=cap((body.legs??0)+effort*(.054-.0002*profile.strength),0,100);
}
export function ropeEnvelope(profile,b,kind,low){
 const e=profile.endurance/100,l=profile.strength/100,bal=profile.balance/100,r=cap(b.stamina/30,0,1);
 if(kind==='rope')return cap(.44*(.73+.48*l+.10*e)*(1-.33*cap((b.arms-48)/43,0,1))*(.77+.23*r),.17,.52);
 if(kind==='bridge')return cap(.54*(.79+.27*bal)*(.88+.12*r),.30,.56);
 return (low?1.15:1.65)*(.84+.22*bal)*(.85+.15*r);
}
// The attached traveller advances along the rope while the controller stores horizontal station.
export function ropeHorizontalMps(surfaceMps,heightChange){
 return surfaceMps/Math.hypot(1,Math.min(2,Math.abs(heightChange)));
}
export function advanceLegs(profile,b,dt,meters,rise,resting,packKg,kind){
 const fatigue=b.legs||0,load=cap(packKg/profile.carryCapacityKg,0,2.4),up=Math.max(0,rise);
 b.legs=cap(fatigue+(meters*.0010+up*.0036)*(1+.23*load)*(1.4-.006*profile.strength)*(kind==='rope'?.63:1)-(resting?.06*dt:0),0,100);
 if(resting&&b.stamina<8)b.stamina=cap(b.stamina+.155*dt,0,8);
}

