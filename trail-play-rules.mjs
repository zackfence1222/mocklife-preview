import {isFieldEncounter,observeEncounter} from './field-observation.mjs';
import {frameSubject,framingCue} from './trail-photo-framing.mjs';
const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
const finite=(n,fallback=0)=>Number.isFinite(n)?n:fallback;
const shotLimit=87384,printLimit=240;
const photo=url=>typeof url==='string'&&url.length<=shotLimit&&/^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(url);
const point=p=>p&&[p.xM,p.yM,p.zM,p.yawRad].every(Number.isFinite);
const angularDistance=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const normBody=(value,defaultValue)=>clamp(finite(value,defaultValue)/100,0,1);
function actualAim(step,s){
  const aim=step.aim;
  if(step.kind==='listen'&&(step.soundLine||step.soundPoint)&&Number.isFinite(s.soundBearingRad))return {...aim,yawRad:s.soundBearingRad};
  if(!aim.point)return aim;
  const [x,y,z]=aim.point,dx=x-finite(s.camXM,s.xM),dz=z-finite(s.camZM,s.zM);
  return {yawRad:Math.atan2(dx,dz),pitchRad:Math.atan2(y-finite(s.camYM,s.yM+1.55),Math.hypot(dx,dz))};
}
function inBand(step,s){return s&&s.stationM>=step.fromM&&s.stationM<=step.toM&&Math.abs(s.offPathM??0)<=(step.corridorM??9);}
function facing(step,s,aim){
  return angularDistance(s.yawRad,aim.yawRad)<=step.yawToleranceRad&&Math.abs(s.pitchRad-aim.pitchRad)<=step.pitchToleranceRad;
}
const label={frame:'取景',listen:'侧耳听',pace:'换短步',track:'看足迹',watch:'看海鸟'};
export function createTrailPlay(pack,saved){
  const steps=Array.isArray(pack?.steps)&&pack.version===1?pack.steps:[];
  const byId=new Map(steps.map(s=>[s.id,s]));
  const records=new Map(),prints=[];
  const matches=saved?.version===1&&saved.siteId===pack?.siteId;
  const encounters=steps.filter(isFieldEncounter), glimpses=new Map();
  const byWidth=steps.filter(s=>!isFieldEncounter(s)).sort((a,b)=>(a.toM-a.fromM)-(b.toM-b.fromM));
  function keep(step,r){
    const base={id:step.id,kind:step.kind,title:step.title,stationM:clamp(finite(r.stationM,step.fromM),step.fromM,step.toM)};
    if(step.pair)base.pair=step.pair;
    if(step.kind==='frame'){if(!photo(r.image))return;base.image=r.image;}
    for(const k of ['meters','riseM','seconds','staminaChange','legChange','printsSeen','flightM'])if(Number.isFinite(r[k]))base[k]=r[k];
    records.set(step.id,base);
  }
  if(matches){
    for(const r of Array.isArray(saved.records)?saved.records:[]){const step=byId.get(r?.id);if(step&&step.kind===r.kind)keep(step,r);}
    if(steps.some(s=>s.kind==='track'))for(const p of (Array.isArray(saved.prints)?saved.prints:[]).slice(-printLimit))if(point(p))prints.push({xM:p.xM,yM:p.yM,zM:p.zM,yawRad:p.yawRad,left:p.left===true});
  }
  let sample=null,near=null,active=null,held=0,walked=0,rise=0,listenAmount=0,startBody=null,seenThisFrame=null;
  const acceptsPrints=steps.some(step=>step.kind==='track');
  let watching=null;
  function stop(){active=null;held=0;walked=0;rise=0;listenAmount=0;startBody=null;watching=null;}
  function choose(s){
    if(!s||s.grounded===false||s.leg==='done'||!Number.isFinite(s.zoomM)||s.zoomM>17)return null;
    const choices=byWidth.filter(a=>(!a.leg||a.leg===s.leg)&&inBand(a,s));
    const passing=encounters.find(a=>!records.has(a.id)&&(!a.leg||a.leg===s.leg)&&inBand(a,s)&&
      s.encounters?.some(e=>e.id===a.id&&e.point&&(a.kind!=='passage'||s.canSee?.(e.point))));
    return choices.find(a=>a.id===active)||choices.find(a=>!records.has(a.id))||passing||choices[0]||null;
  }
  function record(step,extra={}){
    keep(step,{stationM:sample.stationM,...extra});
  }
  function trackView(s){
    if(seenThisFrame!==null)return seenThisFrame;
    if(prints.length<5||s.pitchRad>.18||s.zoomM>13)return 0;
    let count=0;
    for(let i=prints.length-1;i>=0;i--){
      const p=prints[i];
      const dx=p.xM-s.xM,dz=p.zM-s.zM,range=Math.hypot(dx,dz);
      if(range<2||range>15||angularDistance(s.yawRad,Math.atan2(dx,dz))>.52)continue;
      if(s.canSee&&!s.canSee([p.xM,p.yM+.06,p.zM]))continue;
      if(++count===3)break;
    }
    seenThisFrame=count;return count;
  }
  const listenSeconds=()=>1.8;
  // Follow the very same instance that the player can see. A written species name cannot supply a target.
  function birdInView(step,s,lockedId){
    let best=null,bestCost=Infinity;
    for(const bird of s.watchTargets||[]){
      if(lockedId&&bird.id!==lockedId)continue;
      if(!bird.point||bird.point.length!==3||!bird.point.every(Number.isFinite))continue;
      const [x,y,z]=bird.point,range=Math.hypot(x-s.xM,y-s.yM,z-s.zM);
      if(range<1||range>(step.subjectRangeM??110))continue;
      const aim=actualAim({aim:{point:bird.point}},s),dy=angularDistance(s.yawRad,aim.yawRad),dp=Math.abs(s.pitchRad-aim.pitchRad);
      const cost=dy+dp*.7+range*.0018;
      if(cost<bestCost){best={bird,aim,aligned:dy<=(step.yawToleranceRad??.19)&&dp<=(step.pitchToleranceRad??.16)};bestCost=cost;}
    }
    if(best?.aligned&&s.canSee&&!s.canSee(best.bird.point))best.aligned=false;
    return best;
  }
  function opportunity(){
    if(!near||!sample)return null;
    if(isFieldEncounter(near)){
      const hiddenByLip=near.kind==='swell'&&sample.encounters?.some(e=>e.id===near.id&&e.visibleFromTread===false);
      return {id:near.id,kind:near.kind,title:near.title,cue:hiddenByLip?(near.approachCue||near.cue):near.cue,input:'look',completed:records.has(near.id)};
    }
    const step=near,s=sample,bird=step.kind==='watch'?birdInView(step,s,watching?.id):null,a=bird?.aim??actualAim(step,s),aligned=bird?.aligned??facing(step,s,a);
    const activeHere=active===step.id,still=s.speedMps<.55;
    let ready=true,progress=0,action=label[step.kind],cue=step.cue,guide=null;
    if(step.kind==='frame'){
      const support=s.frameSupport?.id===step.id?s.frameSupport:null;
      const subject=frameSubject(step,s,a,aligned);
      ready=subject.visible&&still&&(!support||support.ready);
      guide={...subject.projection,visible:subject.visible,reason:framingCue(subject,still,support),occluded:!subject.clear};
      if(ready)action=records.has(step.id)?'重拍':'拍下';
      else if(support&&!support.ready&&support.cue)cue=support.cue;
      else if(!still)cue='停下脚步，让画面稳下来。';
    }else if(step.kind==='listen'){
      ready=!!s.audioReady;
      progress=activeHere?clamp(held/listenSeconds(s),0,1):0;
      if(activeHere)action='结束聆听';else if(!ready)cue='开启步道声音，就能听到这里。';
    }else if(step.kind==='pace'){
      if(activeHere)action='恢复步幅';
      progress=activeHere?clamp(Math.min(walked/6,rise/.35),0,1):0;
    }else if(step.kind==='watch'){
      ready=!!bird;
      if(activeHere)action='结束观察';
      if(!bird)cue='沿岸走几步，留意掠过崖边的身影。';
      progress=activeHere?clamp(Math.min(held/2.1,(watching?.distance??0)/2,(watching?.turn??0)/.035),0,1):0;
    }else{
      const seen=trackView(s);ready=seen>=3;progress=clamp(seen/3,0,1);
    }
    return {id:step.id,kind:step.kind,title:step.title,cue,action,ready,active:activeHere,progress,guide,aimYawRad:a.yawRad,aimPitchRad:a.pitchRad,aimPoint:step.aim.point??null,aligned,completed:records.has(step.id)};
  }
  function update(s){
    sample=s;seenThisFrame=null;near=choose(s);
    if(active&&near?.id!==active)stop();
    if(!s)return;
    if(acceptsPrints&&s.grounded!==false){
      for(const p of s.footContacts||[]){
        if(p.material!=='sand'||!point(p))continue;
        const prev=prints.at(-1);
        if(prev&&Math.hypot(prev.xM-p.xM,prev.zM-p.zM)<.12)continue;
        prints.push({xM:p.xM,yM:p.yM,zM:p.zM,yawRad:p.yawRad,left:p.left===true});
      }
      if(prints.length>printLimit)prints.splice(0,prints.length-printLimit);
    }
    const dt=clamp(finite(s.dtS),0,.12);

    for(const step of encounters){
      if(records.has(step.id))continue;
      const event=s.encounters?.find(e=>e.id===step.id);
      if(!inBand(step,s)||step.leg&&s.leg!==step.leg||!event){glimpses.delete(step.id);continue;}
      const observed=observeEncounter(step,event,glimpses.get(step.id),s,dt);
      if(!observed){glimpses.delete(step.id);continue;}
      if(observed.last>=.30){record(step,{seconds:observed.first+observed.last});glimpses.delete(step.id);}
      else glimpses.set(step.id,observed);
    }
    if(!near)return;
    const tracking=acceptsPrints&&steps.find(step=>step.kind==='track'&&!records.has(step.id)&&inBand(step,s));
    if(tracking&&s.speedMps<.55){
      const seen=trackView(s);
      if(seen>=3)record(tracking,{printsSeen:seen});
    }
    if(active!==near.id)return;
    if(near.kind==='listen'){
      if(!s.audioReady){stop();return;}
      const a=actualAim(near,s),centered=angularDistance(s.yawRad,a.yawRad)<=near.yawToleranceRad;
      const quiet=s.speedMps<.45;
      listenAmount=quiet?1:.25;
      held=clamp(held+(centered&&quiet?dt:-2*dt),0,listenSeconds(s));
      if(held>=listenSeconds(s)&&!records.has(near.id))record(near,{seconds:held});
    }else if(near.kind==='watch'){
      const bird=birdInView(near,s,watching?.id);
      if(!bird?.aligned||s.speedMps>.8){
        if(watching){watching.missed+=dt;if(watching.missed>.65){watching=null;held=0;}}
        return;
      }
      const spot=bird.bird.point;
      if(!watching)watching={id:bird.bird.id,first:[...spot],yaw:s.yawRad,pitch:s.pitchRad,distance:0,turn:0,missed:0};
      watching.missed=0;held+=dt;
      watching.distance=Math.max(watching.distance,Math.hypot(...spot.map((x,i)=>x-watching.first[i])));
      watching.turn=Math.max(watching.turn,Math.hypot(angularDistance(s.yawRad,watching.yaw),s.pitchRad-watching.pitch));
      if(held>=2.1&&watching.distance>=2&&watching.turn>=.035&&!records.has(near.id))record(near,{seconds:held,flightM:watching.distance});
    }else if(near.kind==='pace'){
      const moved=clamp(finite(s.movedM),0,.9);
      if(moved>.001){
        startBody.contactM+=moved;held+=dt;
        const direction=near.leg==='back'?-1:1;
        walked=Math.min(startBody.contactM,Math.max(0,(s.stationM-startBody.stationM)*direction));
        rise=Math.max(0,s.yM-startBody.yM);
        if(walked>=6&&rise>=.35&&!records.has(near.id))record(near,{meters:walked,riseM:rise,seconds:held,staminaChange:finite(s.stamina)-startBody.stamina,legChange:finite(s.legs)-startBody.legs});
      }
    }
  }
  function act(id,options={}){
    if(!near||near.id!==id||!sample)return {ok:false,reason:'out-of-range'};
    if(isFieldEncounter(near))return {ok:false,reason:'observation-only'};
    const state=opportunity(),step=near;
    if(step.kind==='frame'){
      if(!state.ready||!photo(options.image))return {ok:false,reason:state.ready?'no-image':'aim'};
      record(step,{image:options.image});return {ok:true};
    }
    if(step.kind==='track'){
      if(!state.ready)return {ok:false,reason:'look-back'};
      record(step,{printsSeen:trackView(sample)});return {ok:true};
    }
    if(active===step.id){stop();return {ok:true};}
    if(!state.ready)return {ok:false,reason:step.kind==='listen'?'muted':'no-subject'};
    stop();active=step.id;startBody={stamina:finite(sample.stamina),legs:finite(sample.legs),stationM:sample.stationM,yM:sample.yM,contactM:0};
    return {ok:true};
  }
  // The walking controller owns all stamina and leg fatigue. These factors apply per actual metre gained uphill.
  function motion({stationM,grade,approachGrade,grounded=true}={}){
    const s=byId.get(active);
    const uphill=grade>=-.015?Math.max(grade,finite(approachGrade,grade)):grade;
    if(s?.kind!=='pace'||!grounded||!Number.isFinite(uphill)||uphill<.035||!inBand(s,{stationM}))return {speedScale:1,workScale:1};
    const g=clamp(uphill,0,.8),burden=normBody(sample?.legs,0)*.45+(1-normBody(sample?.endurance,65))*.55;
    return {speedScale:clamp(.90-.16*g-.08*burden,.72,.90),workScale:clamp(.88-.23*g-.09*burden,.66,.88)};
  }
  function save(){return {version:1,siteId:pack?.siteId,records:[...records.values()],prints:[...prints]};}
  return {update,act,motion,save,view:()=>({near:opportunity(),records:[...records.values()],prints,listening:listenAmount}),suspend(){stop();glimpses.clear();near=null;sample=null;}};
}

