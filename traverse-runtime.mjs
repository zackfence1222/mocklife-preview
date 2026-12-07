import {loadTraverseGround,makeTraverseSurface} from './traverse-ground.mjs?build=khumbu-camera-33';
import {createTrailSurface,loadTrailGroundObservations,dressTraverse} from './traverse-landscape.mjs?build=everest-ascent-116';
import {makeTraverseMotion} from './traverse-motion.mjs?build=everest-ascent-116';
import {beginTrail,unpackTrail,ROUTE_VERSION,SOUTH_KEY,cap,trailRecord,ascentLimit,conditions} from './traverse-rules.mjs?build=khumbu-field-30';
import {createReturnWindow} from './traverse-return-window.mjs?build=khumbu-stride-31';
import {createFieldExplorer,rememberBridge} from './traverse-field-explorer.mjs?build=everest-ascent-116';
import {loadSummitRegistration} from './summit-registration.mjs';
export async function openTraverse(survey,nearInput,signal,loadCamp,gateForStage=null){
 const registration=loadSummitRegistration(signal);
 const [summit,g,obs,near]=await Promise.all([registration,loadTraverseGround({survey,signal,registerRoute:async raw=>(await registration).route(raw)}),loadTrailGroundObservations(signal),nearInput]);
 const surface=createTrailSurface(g,{observations:obs}),rules=makeTraverseMotion(g,surface,{summitWalk:true,gateForStage});
 function baseGround(x,z){const h=g.sample(x,z);if(!Number.isFinite(h))return NaN;return surface.terrainHeight(x,z,near.sampleAbsoluteHeight(x,z,h));}
 let camp=loadCamp?await loadCamp(g,baseGround):null;
 function ground(x,z){const base=baseGround(x,z);const sampled=camp?camp.sample(x,z,base):base;return summit.height(x,z,sampled+(surface.microRelief?.postCampHeight(x,z)||0));}
 const bounds=s=>Number.isFinite(s);
 const remainingToCol=createReturnWindow(g,surface,rules.gates,summit.distances);
 const routeDistances=summit.distances;
 function view(s,p){
  const c=rules.context(s,p),camp=c.atCamp,gate=c.line||c.gate;
  const bands={base:'昆布冰川','bridge-start':'昆布冰瀑','bridge-end':'昆布冰瀑',c1:'西冰斗下段',c2:'西冰斗','face-foot':'洛子壁','wall-gate-end':'洛子壁',c3:'洛子壁上部','south-col':'东南山脊','south-summit':'东南顶脊','ridge-start':'顶脊风口','ridge-end':'珠峰顶脊',summit:'珠峰顶峰'};const stop=c.nearStation?.id==='summit'&&s.leg!=='summit'?'峰顶南侧雪脊':c.nearStation?.label||bands[c.previous?.id]||'昆布冰川';
  const limit=s.leg==='out'?ascentLimit(s,c):null;
  let primary=null;
  if(s.leg==='summit')primary={key:'back',label:'开始返程'};
  else if(s.leg==='done')primary={key:'finish',label:'查看这趟经历'};
  else if(limit==='mask')primary={key:'oxygen',label:'戴上氧气面罩'};
  else if(limit==='cold'&&camp&&!s.line&&!s.rests[camp.id+'/'+s.leg])primary={key:'rest',label:'进帐回暖'};
  else if(limit)primary={key:'turn-safely',label:'沿原路下撤'};
  else if(s.line&&c.line?.kind==='ridge')primary={key:'low',label:s.low?'恢复直立':'压低重心'};
  else if(c.canClip)primary={key:'secure',label:({rope:'扣上升降器',bridge:'扣上保护绳',ridge:'扣上脊线绳'})[gate?.kind]||'扣上保护绳'};
  else if(((camp?.id==='c4'||camp?.id==='south-col')||(c.aboveCol&&!s.body.onOxygen))&&!s.body.onOxygen&&s.body.oxygenL>0)primary={key:'oxygen',label:'戴上氧气面罩'};
  else if(camp&&camp.stationM>0&&(s.body.stamina<78||s.body.cold>28||s.body.oxygenL<s.body.capacityL*.65)&&!s.rests[camp.id+'/'+s.leg])primary={key:'rest',label:'进帐休整'};
  let cue=null;const returnPlan=remainingToCol(s,c);
  if(returnPlan&&s.leg==='summit'&&!returnPlan.now.reason)cue='沿来路回南坳约 '+returnPlan.now.minutes+' 分钟';
  // An arrest recovers on its own, including after a pause. No further release gesture is required.
  if(s.line&&s.line.arrest>0)cue='安全绳已受力 · 等待站稳';
  else if(s.line)cue=({bridge:'推杆迈步 · 侧移稳住重心',rope:s.leg==='back'?'沿绳下放 · 松杆就地站稳':s.body.arms>68?'手臂发酸 · 松杆挂绳歇一口气':'向上推杆攀移 · 松杆挂绳停住',ridge:s.low?'低姿前行 · 松杆避风':'风起时压低重心'})[c.line?.kind];
  if(c.footing){
   const step=c.footing,side=step.deepSide==='left'?'左':'右';
   if(step.phase==='caught'){
    const cause={arms:'手臂发酸',legs:'腿已疲乏',load:'背包偏重',grip:'靴底打滑',edge:'脚下踏空'}[step.reason]||'脚下打滑';
    cue=s.line.arrest>0?'绳子兜住了你 · 正在站稳':cause+' · 向'+side+'侧深脚窝移一步';
   }else if(step.phase==='deep')cue='脚窝托住了靴底 · 可以松杆歇手';
   else if(step.phase==='high')cue=s.leg==='back'?'靴尖踩稳冰沿 · 沿绳下放':'靴尖踩稳冰沿 · 向上挪步';
   else cue=side+'侧脚窝较深 · 横推选落脚处';
  }
  if(limit==='mask')cue='未供氧 · 戴好面罩才能继续上行';
  else if(limit==='empty')cue='气瓶已空 · 只能下撤或呼叫接应';
  else if(limit==='cold')cue=primary.key==='rest'?'受冷过重 · 在营地回暖再上行':'受冷过重 · 停止上行，沿来路下撤';
  // A present danger takes the summit forecast's slot; never ask someone to watch a bottle that is empty.
  if(s.leg==='summit'||s.leg==='back'){
   if(s.body.cold>=88&&!s.line&&!c.canClip)cue=s.leg==='summit'?'受冷严重 · 立即返程，继续受冷会由队伍接应':camp?'受冷严重 · 进帐回暖':'受冷严重 · 尽快回营，或呼叫接应';
   else if(s.leg==='summit'&&s.body.oxygenL===0)cue='气瓶已空 · 尽快返抵南坳补给';
   else if(s.body.cold>=65&&s.leg==='summit')cue='停留会继续受冷 · 建议现在返程';
  }
  // Keep immediate manoeuvres and hard ascent limits in the single action slot.
  // The two alternatives are always available in supplies above the col, including while attached.
  if(returnPlan&&!s.line&&!c.canClip&&!limit){
   const {now,viaPeak,availableL,decisionPoint}=returnPlan;
   if(s.leg==='out'&&!primary&&(decisionPoint||now.short||viaPeak?.short||viaPeak?.reason)){
    if(now.reason)cue='当前体况难以走回南坳 · 可呼叫接应';
    else if(viaPeak.reason)cue='再上行需要恢复 · 现在回南坳约 '+Math.ceil(now.litres)+' L';
    else cue='余气 '+Math.floor(availableL)+' L · 现在回约 '+Math.ceil(now.litres)+' L，登顶再回约 '+Math.ceil(viaPeak.litres)+' L';
    primary={key:'descent-plan',label:'比较现在折返和登顶再回',short:'看返程预算'};
   }else if(s.leg==='summit'||s.leg==='back'){
    if(now.reason){cue='按当前体况难以回到南坳 · 可呼叫接应';}
    else if(now.short){cue=(s.body.cold>=65?'受冷严重 · ':'')+(availableL>0?'余气 '+Math.floor(availableL)+' L':'气瓶已空')+' · 回南坳约 '+now.minutes+' 分';}
    if((now.short||now.reason)&&(s.leg==='summit'||!primary))primary={key:'descent-plan',label:'查看下撤与接应选择'};
   }
  }
  if(!cue&&s.gaitLimited)cue='腿已无力上坡 · 松杆喘口气，或向坡下走';
  if(!cue&&gate&&gate.kind!=='ridge'&&!s.line&&c.start!=null&&((c.stationM-c.start)*c.d)>6)cue='保护绳在身后 · 跟方向针回到绳头';
  if(!cue&&c.canClip)cue=gate.kind==='bridge'?'冰隙断开了脚线':gate.kind==='rope'?'坡面陡起 · 绳锚在脚边':'风口窄脊 · 可选扣上脊线绳';
  return {goal:c.next.label,targetStationM:c.next.stationM,name:s.leg==='summit'?'珠峰顶峰':s.leg==='done'?(s.outcome==='assisted'?(c.stationM>g.lengthM-8?'珠峰顶峰':stop):g.stations[0].label):stop,primary,cue,returnPlan,
   footing:c.footing,camp:camp?.id,gate:gate?.kind,attached:!!s.line,body:{...s.body},env:c.env,phase:s.leg,outcome:s.outcome,summit:s.summit,reason:s.reason||null,passed:s.passed,protections:s.protections,
   routeId:ROUTE_VERSION,lengthM:g.lengthM,routeDistances:routeDistances(c.stationM,s.leg==='back'||s.leg==='summit'),
   summitWalk:true,passedCamps:s.visits.slice(),bearing:c.bearing,campPath:c.campPath,leftM:c.leftM,stationM:c.stationM,acrossM:c.acrossM,low:s.low,turnM:s.turnM,
   kind:c.line?.kind,arrest:s.line?.arrest??0};
 }
 const looks=[...g.gates.map(q=>({name:({bridge:'昆布梯桥',rope:'洛子壁',ridge:'东南脊'})[q.kind]||'绳头',s:Math.max(0,q.startM-1.35),gate:q})),...g.stations.filter(a=>a.id==='c2'||a.id==='south-col').map(a=>({name:a.label,s:a.stationM,id:a.id})),{name:'珠峰顶峰',s:g.lengthM}].sort((a,b)=>a.s-b.s);
 return {g,get camp(){return camp;},setCamp(next){camp=next;},baseGround,summit,surface,rules,ground,view,summitWeather:s=>conditions(s,survey.meta.landmarks.find(p=>p.id==='everest').listedHeightM,g.lengthM,g),begin:snapshot=>({...beginTrail(snapshot),summitRegistration:summit.version}),parse:(raw,valid)=>summit.restore(unpackTrail(raw,valid),ground),key:SOUTH_KEY,version:ROUTE_VERSION,record:trailRecord,
  valid:(x,z)=>bounds(g.sample(x,z))&&Math.abs(x)<21000&&Math.abs(z)<21000,attachSurface:async a=>{
   return makeTraverseSurface({...a,survey:g,ground,near,surface,signal,camp});
},

  makeField:args=>createFieldExplorer({...args,g,surface,ground,signal}),rememberBridge,
  dress:a=>dressTraverse({...a,ground:g,surface,sampleGround:ground,signal,camp,campRef:()=>camp,deferBaseCamp:!loadCamp,registeredSummit:true}),dispose(){camp?.dispose();obs?.dispose?.();},
  beginTest(s,i){
   const stop=looks[i%looks.length];let p=rules.at(stop.s),next=rules.at(stop.s+1.5),previous=rules.at(stop.s-1.5);
   if(stop.gate?.kind==='bridge'){const a=rules.at(stop.gate.startM),b=rules.at(stop.gate.endM),len=Math.hypot(b.x-a.x,b.z-a.z);p={x:a.x-2.65*(b.x-a.x)/len,z:a.z-2.65*(b.z-a.z)/len};next={x:b.x-.36*(b.z-a.z)/len,z:b.z+.36*(b.x-a.x)/len};previous=p;}
   s.line=null;s.lastMeasured=null;s.low=false;s.leg=stop.s>=g.lengthM?'summit':'out';s.summit=s.leg==='summit';s.outcome=null;
   s.body.stamina=84;s.body.arms=4;s.body.cold=13;s.body.onOxygen=stop.s>(g.stations.find(k=>k.id==='south-col')?.stationM??Infinity);
   s.passed={out:rules.gates.filter(k=>k.endM<stop.s).map(k=>k.key),back:[]};
   return {p,name:stop.name,yaw:stop.id==='c2'?Math.atan2(g.at(stop.s+18).x-p.x,g.at(stop.s+18).z-p.z):stop.id==='south-col'?-2.9604:s.summit?Math.atan2(previous.x-p.x,previous.z-p.z):Math.atan2(next.x-previous.x,next.z-previous.z),pitch:stop.id==='south-col'?.12:s.summit?-.13:stop.gate?.kind==='rope'?.2:stop.gate?.kind==='bridge'?-.18:.055};},
  support(x,z){return surface.bridgeSupport?.(x,z)??ground(x,z);},
 };
}
