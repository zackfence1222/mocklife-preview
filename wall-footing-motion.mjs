import {TECHNIQUE_PROFILES} from './participant.mjs?build=khumbu-field-30';
import {WALL_ROW_OFFSETS} from './wall-footing-surface.mjs';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const footOffset=hold=>hold.foot==='Left'?.108:-.108;
const within=(v,a,b)=>v>=a&&v<=b;
export function nearbySteps(field,at){
  return !!field?.ready&&within(at,field.startM-1.4,field.endM+1.4);
}
function fit(row,side){
  // Estimate where the loaded sole will land from the actual lateral position.
  // The wider deep tread has room for a boot placed off its centre.
  const canUse=hold=>Math.abs(side+footOffset(hold)-hold.side)<hold.rx*.98;
  if(canUse(row.deep))return row.deep;
  return canUse(row.high)?row.high:null;
}
function skill(snapshot){
  return TECHNIQUE_PROFILES[snapshot.technique]?.skills.fixedRope??1;
}
function highStep(s,row,direction){
  const kit=s.snapshot.loadout?.totals,pack=s.snapshot.packKg??kit?.weightKg??10;
  const ability=s.snapshot.paceProfile,grip=kit?.iceGripBonus??0;
  const arms=s.body.arms*.27,legs=(s.body.legs??0)*.21;
  // Game calibration for transferring weight onto a shallow hard-ice edge.
  // A planted stance, an actual shoe and today's limb loads determine this attempt.
  const load=Math.max(0,pack-9)*3.2;
  const reserve=66+.13*((ability?.strength??60)-60)+.58*grip+8*(skill(s.snapshot)-1)
    -load-arms-legs-.10*(100-s.body.stamina);
  const demand=row.demand-(direction<0?6:0);
  if(reserve>=demand)return null;
  if(pack>10.05&&reserve+load-3.2>=demand)return 'load';
  if(arms>=7&&arms>=legs)return 'arms';
  if(legs>=7)return 'legs';
  return load>6?'load':'grip';
}
export function validWallAttachment(l){
  if(!l||l.wallFootingVersion===undefined)return true;
  if(l.wallFootingVersion!==1||![l.at,l.side,l.safe,l.arrest].every(Number.isFinite)||l.arrest<0)return false;
  const p=l.foothold;
  if(p===undefined)return true;
  if(!p||!Number.isInteger(p.row)||p.row<0||p.row>=WALL_ROW_OFFSETS.length||![1,-1].includes(p.direction))return false;
  if(p.phase==='caught')return ['arms','legs','grip','load','edge'].includes(p.reason);
  return ['deep','high'].includes(p.phase)&&[p.at,p.side,p.settleS].every(Number.isFinite)&&within(p.settleS,0,1);
}
function stanceWeight(field,line){
  const stance=line.foothold;
  const mark=field.rows[stance?.row]?.[stance?.phase];
  if(!mark||stance.phase==='caught')return 0;
  const distance=Math.hypot(line.at-stance.at,line.side-stance.side);
  return 1-clamp((distance-.065)/.24,0,1);
}
export function wallFootPose(field,line){
  if(!field?.ready||!line?.foothold||line.id!==field.gateId)return null;
  const stance=line.foothold;
  if(stance.phase==='caught')return {phase:'caught',weight:line.arrest>0?1:.36};
  const weight=stanceWeight(field,line);
  if(weight<=0)return null;
  const mark=field.rows[stance.row]?.[stance.phase];
  const y=field.sample(mark.x,mark.z);
  return y===null?null:{phase:mark.kind,world:[mark.x,y,mark.z],foot:mark.foot,weight};
}
export function wallFootingView(field,s,station){
  if(!nearbySteps(field,station)||s.line?.id!==field.gateId||s.line.wallFootingVersion!==1)return null;
  const plant=s.line.foothold,deepSide=s.leg==='back'?'right':'left';
  if(plant?.phase==='caught')return {phase:'caught',deepSide,reason:plant.reason,row:plant.row};
  if(plant&&stanceWeight(field,s.line)>.12)return {phase:plant.phase,deepSide,reason:null,row:plant.row};
  return {phase:'approach',deepSide,reason:null,row:null};
}
export function stepOnWall({field,s,along,lateral,baseMps,dt,resting,restricted,contact,ground}){
  const l=s.line,at=l.at,direction=Math.sign(along),canAdvance=Math.abs(along)>.10&&!(restricted&&along>0);
  const effort={arms:0,legs:0,stamina:0};
  const row=field.rows.find(r=>Math.abs(at-r.at)<=.56);
  const extent=clamp(Math.min(at-(field.startM-1.4),field.endM+1.4-at),0,1);
  let side=clamp(l.side+lateral*.56*dt,-.19-.035*extent,.19+.27*extent);
  let next=at,plant=null,message=null;
  let previous=l.foothold;
  // Turning the rope over to descend preserves the previous support and uses the
  // same holes from the opposite direction. No unreleased forward gesture is saved.
  if(previous&&previous.direction!==direction&&canAdvance&&l.arrest<=0){
    previous=null;delete l.foothold;
  }
  if(l.arrest>0&&previous?.phase==='caught'){
    l.arrest=Math.max(0,l.arrest-dt);
    next=at+clamp(l.safe-at,-.56*dt,.56*dt);
    if(l.arrest===0&&Math.abs(next-l.safe)>.002)l.arrest=dt;
  }else if(previous?.phase==='caught'&&direction===previous.direction&&canAdvance){
    const failed=field.rows[previous.row],hold=fit(failed,side);
    // A held stick cannot repeatedly spend strength against the same edge.
    if(hold&&(hold.kind==='deep'||!highStep(s,failed,direction))){
      delete l.foothold;previous=null;
    }
  }
  const held=previous?.phase==='caught'&&(l.arrest>0||direction===previous.direction);
  if(!held&&canAdvance){
    const hold=row&&fit(row,side);
    const settled=previous&&previous.row===row?.index&&previous.direction===direction;
    if(settled&&previous.settleS>0&&stanceWeight(field,l)>.12){
      previous.settleS=Math.max(0,previous.settleS-dt);
    }else{
      const kind=settled?previous.phase:hold?.kind;
      const speedScale=row?(kind==='high'?1.46:kind==='deep'?.89:1):1;
      const p=field.world(at,side),q=field.world(at+.4*direction,side);
      const grade=(ground(q.x,q.z)-ground(p.x,p.z))/.4;
      next=at+along*baseMps*speedScale*dt/Math.hypot(1,grade);
      if(row&&!settled){
        const trial=hold??row.high;
        // The leading boot lands slightly ahead of the body's centre. During
        // a descent the body faces uphill and lowers that boot below the hips.
        const stanceAt=trial.at-direction*.10;
        const lastSeat=direction>0?Math.max(row.deep.at,row.high.at):Math.min(row.deep.at,row.high.at);
        const alreadyBeyondBoth=(at+direction*.10-lastSeat)*direction>.035;
        if(!alreadyBeyondBoth&&(next-stanceAt)*direction>=-1e-7){
          next=direction>0?Math.max(at,stanceAt):Math.min(at,stanceAt);
          plant={row,hold,trial,stanceAt};
        }
      }
    }
  }
  const q=field.world(next,side),after=contact.attachedStep(q.x,q.z,contact.support,dt);
  const actual=field.local(after[0],after[2]);
  if(!Number.isFinite(actual.at)||!Number.isFinite(actual.side))return {after,kind:'rope',msg:null};
  l.at=actual.at;l.side=actual.side;
  if(plant&&Math.hypot(actual.at-next,actual.side-side)<.025&&contact.stats.grounded){
    const {row,trial,hold}=plant,fore=field.world(actual.at+direction*.10,actual.side+footOffset(trial));
    let reason=null;
    const expected=field.sample(fore.x,fore.z),hit=contact.wallSupport(fore.x,fore.z);
    const landed=hold&&expected!==null&&hit!==null&&Math.abs(hit-expected)<.008&&field.inSeat(hold,fore.x,fore.z);
    if(!landed)reason='edge';
    else if(hold.kind==='high')reason=highStep(s,row,direction);
    if(reason){
      l.safe=row.at-direction*.47;l.arrest=1.10;s.protections++;
      effort.arms=2.1;effort.stamina=-.46;
      l.foothold={phase:'caught',direction,row:row.index,reason};message='footing-slip';
    }else{
      const deep=hold.kind==='deep';
      effort.arms=deep?.16:1.65;effort.legs=deep?.48:1.16;
      l.safe=actual.at;
      l.foothold={phase:hold.kind,direction,row:row.index,at:actual.at,side:actual.side,
        settleS:deep?.72:clamp(.48-.14*skill(s.snapshot),.14,.48)};
      message=deep?'footing-deep':'footing-high';
    }
  }
  if(resting&&l.foothold?.phase==='deep')effort.arms-=dt*1.12*stanceWeight(field,l);
  if(!row&&!l.arrest&&l.foothold?.phase!=='caught')delete l.foothold;
  if(!l.foothold)l.safe=l.at;
  return {after,kind:'rope',msg:message,effort};
}
