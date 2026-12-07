import {summitRouteSamples} from './summit-registration-data.mjs';
import {treadColumns,treadStepX} from './summit-registration-surface.mjs';

// On the Act 5 southeast ridge & final summit cone, each deliberate crampon step uses
// the actual snow triangle. A sliding capsule alone sheds metres sideways on 40-55 deg crossfall.
const firstStationM=Math.min(summitRouteSamples[0][3],14300);
const stampedHalfWidth=Math.max(2.6,(treadColumns-1)*treadStepX/2);
const bankAngles=[20,38,55,72].map(deg=>[Math.cos(deg*Math.PI/180),Math.sin(deg*Math.PI/180)]);

// On a steep return to the tread a boot can step obliquely across the bank.
// Both candidate feet must still go in the player's direction and towards the track.
function footholdAcrossBank(ux,uz,reach,gradeAt,backX,backZ,maxGrade) {
  for(const [cos,sin] of bankAngles){
    let best=null;
    for(const side of [-sin,sin]){
      const x=ux*cos-uz*side,z=ux*side+uz*cos;
      const toward=x*backX+z*backZ,grade=gradeAt(x,z,reach);
      if(toward>0&&Number.isFinite(grade)&&Math.abs(grade)<=maxGrade&&(!best||toward>best.toward))best={x,z,grade,toward};
    }
    if(best)return best;
  }
  return null;
}
export function stepOnSummitTrack(c,p,stick,u,v,pace,dt,contact,at,allowStep) {
  if(c.stationM<firstStationM||c.acrossM>24||!contact.attachedStep||!contact.support)return null;
  const centre=at(c.stationM);
  const ahead=at(Math.min(c.stationM+6,c.stationM+10));
  const backX=centre.x-p[0],backZ=centre.z-p[2];
  const backDist=Math.hypot(backX,backZ);
  // If far off-spine (>9m) and intentionally walking further away downhill, let free terrain handle it.
  if(c.acrossM>9&&u*backX+v*backZ<=0)return null;
  const mag=Math.hypot(u,v);
  if(mag<.001)return contact.attachedStep(p[0],p[2],contact.support,dt);
  let ux=u/mag,uz=v/mag;
  const yaw=Number.isFinite(centre.yaw)?centre.yaw:Math.atan2(ahead.x-centre.x,ahead.z-centre.z);
  const sin=Math.sin(yaw),cos=Math.cos(yaw);
  const along=ux*sin+uz*cos;
  // In the kicked snow boot-channel along the knife-edge ridge, forward strides naturally
  // follow the curving spine and gently re-center so holding W never slips off into the abyss.
  // Explicit lateral input (A/D or sideways stick) retains full freedom to inspect ridge Wonders.
  if(c.acrossM<4.2&&Math.abs(stick?.x??0)<.16&&Math.abs(along)>.45){
    const w=Math.min(1,(4.2-c.acrossM)/2.6),dir=Math.sign(along);
    const pull=backDist>0.35&&dir>0?Math.min(0.42,(backDist-0.35)*0.22):0;
    const tx=dir*sin+(backDist>0.01?(backX/backDist)*pull:0);
    const tz=dir*cos+(backDist>0.01?(backZ/backDist)*pull:0);
    const tn=Math.hypot(tx,tz)||1;
    ux+=(tx/tn-ux)*(0.72*w);uz+=(tz/tn-uz)*(0.72*w);
    const n=Math.hypot(ux,uz)||1;ux/=n;uz/=n;
  }
  const reach=pace*mag*dt;
  if(!reach)return contact.attachedStep(p[0],p[2],contact.support,dt);
  const current=contact.support(p[0],p[2]);
  const gradeAt=(x,z,length)=>(contact.support(p[0]+length*x,p[2]+length*z)-current)/Math.max(0.02,length);
  let grade=gradeAt(ux,uz,reach);
  // Crampons bite firmly across steep snow steps & Hillary Step rock pitches (up to ~72 deg).
  const maxGrade=c.acrossM>stampedHalfWidth?2.6:3.4;
  if(!Number.isFinite(grade))return null;
  if(Math.abs(grade)>maxGrade){
    const step=footholdAcrossBank(ux,uz,reach,gradeAt,backX,backZ,maxGrade);
    if(step){ux=step.x;uz=step.z;grade=step.grade;}
    else grade=Math.sign(grade)*maxGrade;
  }
  const horizontal=reach/Math.hypot(1,grade*0.52);
  let x=p[0]+horizontal*ux,z=p[2]+horizontal*uz;
  if(!allowStep(p[0],p[2],x,z)){
    // Gentle tangential slip around ridge props (AWS tripod / cairns) instead of hard-snagging
    for(const ang of [0.75,-0.75,1.15,-1.15]){
      const ca=Math.cos(ang),sa=Math.sin(ang);
      const sx=ux*ca-uz*sa,sz=ux*sa+uz*ca;
      const nx=p[0]+horizontal*0.85*sx,nz=p[2]+horizontal*0.85*sz;
      if(allowStep(p[0],p[2],nx,nz)){x=nx;z=nz;return contact.attachedStep(x,z,contact.support,dt);}
    }
    return contact.attachedStep(p[0],p[2],contact.support,dt);
  }
  return contact.attachedStep(x,z,contact.support,dt);
}
