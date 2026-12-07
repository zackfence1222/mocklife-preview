import {locateFieldSites,bearingBetween,angleGap,mountainTime,safeToObserve,visibleLine,validSketch} from './traverse-field-notes.mjs?build=khumbu-field-30';
import {createFieldProps} from './traverse-field-props.mjs?build=everest-ascent-116';
import {discoveryModes} from './traverse-discovery-landforms.mjs?build=khumbu-field-30';

const distance=(site,position)=>Math.hypot(site.x-position[0],site.z-position[2]);
const clock=t=>typeof t==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t);

export {recordBridgeCrossing as rememberBridge} from './traverse-field-notes.mjs?build=khumbu-field-30';

export function createFieldExplorer({T,scene,camera,g,surface,ground,dressing,signal,onSound,footSurface}){
  const sites=locateFieldSites(g,ground,(x,z)=>dressing.solidAt(x,z),surface.fieldRift);
  const props=createFieldProps({T,scene,g,surface,sample:ground,signal,footSurface});
  const projected=new T.Vector3();
  const normalLens=camera.zoom;
  let site=null,detail=null,active=null,visited=null,discovered=false,lastBeat=null,tripId='',leg='';
  let lens=normalLens;
  function releaseAim(){if(active&&active.mode!=='sketch')stop();}
  function cancel(){if(!active)return false;stop();return true;}
  function stop(){
    active=null;lastBeat=null;
    if(lens!==normalLens){camera.zoom=normalLens;camera.updateProjectionMatrix();lens=normalLens;}
  }
  function reset(){stop();visited=null;discovered=false;lastBeat=null;}
  function switchTo(next){
    if(site===next){detail=props.prepare(site);return;}
    reset();site=next;detail=props.prepare(site);
  }
  function target(id=site?.mode){
    if(!site)return null;
    if(detail?.focus)return detail.focus;
    if(id==='banks'){
      const b=surface.bridge;
      const midPt=b.world(0,0);
      const center={x:midPt.x,y:b.height(0)+0.16,z:midPt.z};
      if(visible(center))return center;
      const ends=leg==='back'?[[-b.half-.6,.45,.68],[b.half+.65,.45,.68]]:[[b.half+.65,.45,.68],[-b.half-.6,.45,.68]];
      for(const [along,across,h] of ends)for(const side of [-1,1]){
        const p=b.world(side*across,along),point={x:p.x,y:b.height(along)+h,z:p.z};
        if(visible(point))return point;
      }
      return center;
    }
    if(id==='party'){
      const team=dressing.stats().ropeTeam;
      const who=team?.peopleReady&&team.places?.[0];
      return who?{x:who.foot[0],y:who.foot[1]+1.38,z:who.foot[2]}:null;
    }
    if(id==='ridge'){
      const p=g.stations.find(s=>s.id==='south-summit');
      if(!p)return null;
      const eye=camera.position,dx=p.x-eye.x,dz=p.z-eye.z,span=Math.hypot(dx,dz);
      let highest=-Infinity,rim=null;
      // From this higher side the South Summit itself may disappear. Inspect the visible shoulder in its direction.
      for(let d=6;d<=span;d+=2.4){
        const x=eye.x+dx*d/span,z=eye.z+dz*d/span,y=ground(x,z);
        const tangent=(y-eye.y)/d;
        if(tangent>highest){highest=tangent;rim={x,y:y+.28,z};}
      }
      return rim;
    }
    return null;
  }
  function visible(point){
    if(!point)return false;
    projected.set(point.x,point.y,point.z).project(camera);
    if(Math.abs(projected.x)>.93||Math.abs(projected.y)>.88||projected.z< -1||projected.z>1)return false;
    return visibleLine(camera.position,point,ground);
  }
  function selectedSketch(yaw){
    const d=detail?.profiles?.find(p=>Math.abs(angleGap(yaw,p.yaw))<.26);
    return d||null;
  }
  function view(s,position,yaw,zoom,j){
    if(!site||!safeToObserve(j,zoom)||distance(site,position)>site.range)return null;
    if(active?.id===site.id){
      if(active.mode==='sketch'){
        const selected=selectedSketch(yaw),mark=validSketch(s.fieldNotes?.sketch)?s.fieldNotes.sketch:null;
        return {id:site.id,mode:'sketch',action:selected?(s.leg==='out'?'把这一眼描在图角':'收起手绘图'):'收起手绘图',
          title:selected?.label||'转身对照谷口和壁脚',profiles:detail.profiles.map(p=>({key:p.key,profile:p.profile})),aligned:selected?.key,
          echo:mark?'去程 '+mark.time+' · '+(mark.key==='mouth'?'面向谷口':'面向壁脚'):'',sourceAvailable:false};
      }
      return {id:site.id,mode:site.mode,action:active.mode==='listen'||active.mode==='wind'?'结束聆听':'收起观察',title:active.title,sourceAvailable:false};
    }
    const point=target();
    if(site.mode==='listen'&&!detail?.stats().worker)return null;
    if(!visible(point))return null;
    const eye=camera.position,dx=point.x-eye.x,dz=point.z-eye.z,length=dx*dx+dz*dz;
    const t=length?((position[0]-eye.x)*dx+(position[2]-eye.z)*dz)/length:-1;
    // A metre-wide kit can be hidden by the backpack. The ridge is a whole skyline on both sides of it.
    if(site.mode!=='ridge'&&zoom>1.03&&t>0&&t<1){
      const atBody=eye.y+t*(point.y-eye.y)-position[1];
      if(atBody>.25&&atBody<1.78&&Math.hypot(eye.x+t*dx-position[0],eye.z+t*dz-position[2])<.32)return null;
    }
    discovered=true;
    if(s.leg==='back'&&site.mode!=='banks'&&site.mode!=='sketch'&&!discoveryModes.has(site.mode))return null;
    if(visited===site.id)return null;
    return {id:site.id,mode:'offer',action:site.action,sourceAvailable:false};
  }
  function read(s){
    if(!site||!discovered||s.leg!=='out')return null;
    return {id:site.id,place:site.place,title:site.title,account:site.account,source:site.source};
  }
  function act(s,position,yaw,zoom,j){
    const v=view(s,position,yaw,zoom,j);if(!v)return null;
    if(active){
      if(active.mode==='sketch'&&s.leg==='out'){
        const d=selectedSketch(yaw);
        if(d){
          if(!s.fieldNotes||typeof s.fieldNotes!=='object')s.fieldNotes={};
          s.fieldNotes.sketch={key:d.key,time:mountainTime(s)};
        }
      }
      stop();visited=null;return {state:'closed'};
    }
    let title='';
    if(site.mode==='banks'&&s.leg==='back'&&clock(s.fieldNotes?.bridgeTime))title='你在 '+s.fieldNotes.bridgeTime+' 从另一岸过了这架梯子。';
    const point=target();if(point)projected.set(point.x,point.y,point.z).project(camera);
    // Always frame & magnify the bridge/party/ridge target when user explicitly taps the observation button
    const centered=!!point;
    active={id:site.id,mode:site.mode,at:s.seconds,title,centered,origin:[position[0],position[2]]};visited=site.id;
    lastBeat=null;
    return {state:'open',mode:site.mode,focus:point};
  }
  function update(s,position,zoom,wind,paused=false){
    if(s.id!==tripId||s.leg!==leg){reset();tripId=s.id;leg=s.leg;}
    props.sync(sites,position,zoom);
    let next=null,nearest=88;
    if(zoom<=220)for(const p of sites){
      const gap=distance(p,position);
      if(gap<nearest){next=p;nearest=gap;}
    }
    switchTo(next);props.traces.update(position);
    props.step(s,position,paused,wind());
    if(!site)return;
    if(visited&&distance(site,position)>site.range*1.65)visited=null;
    if(active&&(paused||zoom>22||Math.hypot(position[0]-active.origin[0],position[2]-active.origin[1])>3.5||distance(site,position)>site.range))stop();
    const elapsed=active?s.seconds-active.at:-1,mark=validSketch(s.fieldNotes?.sketch)?s.fieldNotes.sketch:null;
    const worked=detail?.update?.(s.seconds,elapsed,mark,site.mode==='wind'?wind():0,position);
    if(site.mode==='listen'&&worked&&!paused&&distance(site,position)<14){
      const t=active?.mode==='listen'?elapsed:s.seconds;
      const beat=active?.mode==='listen'?t:t%7.2;
      const cycle=active?.mode==='listen'?'act-'+active.at:Math.floor(t/7.2);
      const phase=beat>=1.30?2:beat>=.60?1:0;
      const cue=String(cycle)+'/'+phase;
      if(lastBeat&&lastBeat!==cue&&phase>0&&(beat-(phase===1?.60:1.30))<.18)onSound?.('fieldLadder');
      lastBeat=cue;
    }
    if(active&&active.mode!=='sketch'&&elapsed>6.0){stop();return;}
    if(active&&(['banks','party','ridge'].includes(active.mode)||discoveryModes.has(active.mode))){
      if(active.centered&&!paused){
        const magnification=active.mode==='party'?1.95:1.48;
        if(lens!==magnification){camera.zoom=magnification;camera.updateProjectionMatrix();lens=magnification;}
      }
    }
  }
  return {update,view,act,read,stop,reset,releaseAim,cancel,isActive:()=>Boolean(active),solidAt:props.solidAt,siteData:sites,
    diagnostics:()=>({near:site?.id||null,active:active?.mode||null,target:target(),working:detail?.stats?.(),traces:props.traces.loaded()}),
    traceData:props.traces.locations,dispose(){stop();props.dispose();}};
}
