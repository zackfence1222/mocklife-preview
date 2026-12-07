import {surveyBuffer} from './survey-buffer.mjs';
import {routeAt} from './cwm-walk-state.mjs';
import {locateTrail} from './traverse-rules.mjs?build=khumbu-field-30';
import {surfaceMetresAt} from './traverse-route-distance.mjs?build=khumbu-camera-33b';
import {summitPlacement,summitWeight,readSummitSurface,insetSurface} from './summit-registration-surface.mjs';
import {summitRouteJoinM,summitRouteSamples,summitSurfaceProfile,summitReliefInset,summitProfileChange} from './summit-registration-data.mjs';

export const registeredSummitDistance=Object.freeze(summitSurfaceProfile.at(-1).slice());
const profileStart=summitSurfaceProfile[0][0], end=summitRouteSamples.at(-1);
const version='everest-summit-crown-6e3b42e5-1';
const toWorld=(x,z)=>({x:x+summitPlacement.x,z:z+summitPlacement.z});
const toLocal=(x,z)=>({x:x-summitPlacement.x,z:z-summitPlacement.z});

function surfaceAt(stationM) {
  if(stationM<=profileStart)return surfaceMetresAt(stationM);
  if(stationM>=registeredSummitDistance[0])return registeredSummitDistance[1];
  let lo=0,hi=summitSurfaceProfile.length-1;
  while(hi-lo>1){
    const mid=(lo+hi)>>1;
    if(summitSurfaceProfile[mid][0]<=stationM)lo=mid;else hi=mid;
  }
  const [x0,y0]=summitSurfaceProfile[lo],[x1,y1]=summitSurfaceProfile[hi];
  return y0+(stationM-x0)*(y1-y0)/(x1-x0);
}

export async function loadSummitRegistration(signal) {
  try {
    const response=await fetch(new URL('./assets/summit-contact/surface.bin.gz',import.meta.url),{signal,cache:'force-cache'});
    if(!response.ok)throw Error('峰顶雪面的接触数据暂未载入');
    return createSummitRegistration(await surveyBuffer(response,true));
  } catch(error) {
    if(signal?.aborted||error.name==='AbortError')throw error;
    return createSummitRegistration(null);
  }
}

export function createSummitRegistration(bytes) {
  const tail=summitRouteSamples.map(([x,y,z,stationM])=>({x,y,z,stationM}));
  const surface=bytes?readSummitSurface(bytes):insetSurface(summitReliefInset,tail);
  const newNearest=locateTrail(tail);
  let oldNearest,oldLengthM,directM;

  // Apply before the production route builds its station and nearest-segment indices.
  // Only the last approach after the ridge safety gate changes alignment.
  function route(raw) {
    const join=raw.points.find(p=>p.stationM===summitRouteJoinM);
    const finish=raw.stations.at(-1);
    if(join?.x!==3466 || join.z!==1435 || finish?.id!=='summit' || raw.lengthM!==14677.487)
      throw Error('现有南坡路线与峰顶接点不匹配');
    oldLengthM=raw.lengthM;
    oldNearest=locateTrail(raw.points.filter(p=>p.stationM>=summitRouteJoinM));
    const start=raw.points[0];
    directM=Math.hypot(end[0]-start.x,end[2]-start.z);
    const stations=[...raw.stations.slice(0,-1),{...finish,x:end[0],y:end[1],z:end[2],stationM:end[3]}];
    const points=[...raw.points.filter(p=>p.stationM<tail[0].stationM),...tail];
    return {...raw,points,stations,lengthM:end[3],surfaceLengthM:registeredSummitDistance[1],
      profileGainM:raw.profileGainM+summitProfileChange[0],profileLossM:raw.profileLossM+summitProfileChange[1],
      surfaceNote:raw.surfaceNote+' Summit tread and snow crown are reconstructions registered to the mapped approach.',
      summitRegistration:version};
  }

  function distances(stationM,returning) {
    if(!oldNearest)throw Error('峰顶路线尚未注册');
    const [horizontalPathM,fullSurfaceM]=registeredSummitDistance;
    const fromBaseM=surfaceAt(stationM);
    return {fullSurfaceM,horizontalPathM,horizontalDirectM:directM,
      remainingSurfaceM:returning?fromBaseM:fullSurfaceM-fromBaseM};
  }

  // Preserve the explored distance and expenditure. Only old on-trail positions
  // separated from the new crest need a horizontal migration. Free exploration
  // keeps its X/Z. The ground is rebuilt before restoring the original camera.
  function restore(parsed,ground) {
    if(parsed.status!=='ok'||parsed.session.summitRegistration===version)return parsed;
    if(!oldNearest)throw Error('峰顶恢复缺少已配准的路线');
    const previous=parsed.session,session={...previous,summitRegistration:version};
    const [x,y,z]=parsed.position;
    const convert=station=>station<=summitRouteJoinM?station:
      summitRouteJoinM+(end[3]-summitRouteJoinM)*Math.min(1,(station-summitRouteJoinM)/(oldLengthM-summitRouteJoinM));
    session.highestStationM=convert(session.highestStationM);
    if(Number.isFinite(session.turnM))session.turnM=convert(session.turnM);
    let position=parsed.position,summitPositionAdjusted=false;
    if(summitWeight(x,z)>0){
      let next={x,z};
      const old=oldNearest(x,z),latest=newNearest(x,z);
      if(previous.leg==='summit')next=summitPlacement;
      else if(old.stationM>summitRouteJoinM && old.acrossM<=3.5 && latest.acrossM>1.6)
        next=routeAt(tail,convert(old.stationM));
      summitPositionAdjusted=Math.hypot(next.x-x,next.z-z)>.1;
      const h=ground(next.x,next.z);
      if(!Number.isFinite(h))throw Error('旧旅程的峰顶落脚面尚未就绪');
      position=[next.x,h,next.z];
      if(summitPositionAdjusted||Math.abs(h-y)>.05)session.lastMeasured=null;
      if(previous.leg==='summit')session.highestStationM=end[3];
    }
    return {...parsed,session,position,summitPositionAdjusted};
  }
  return {version,available:!!bytes,placement:summitPlacement,toWorld,toLocal,weight:summitWeight,...surface,route,distances,restore};
}
