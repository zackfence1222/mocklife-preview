// Sites below are staging in the game's local metre frame. Accounts describe the wider area.
const sources = {
  spcc: ['SPCC · 昆布冰瀑开路队', 'https://www.spcc.org.np/project-view/khumbu-icefall-route-construction'],
  ice: ['NASA · 昆布冰瀑的两条走向', 'https://science.nasa.gov/earth/earth-observatory/return-to-everest-85710/'],
  cwm: ['诺曼·迪伦富特 · 1952 年远征记录', 'https://publications.americanalpineclub.org/articles/12195339700'],
  hunt: ['《喜马拉雅杂志》· 1953 年队员自述', 'https://www.himalayanclub.org/hj/18/1/everest-1953-1/'],
  summit: ['埃德蒙·希拉里 · 1953 年最后一段', 'https://www.alpinejournal.org.uk/Contents/Contents_1954_files/AJ59%201954%20235-238%20Hillary%20Everest%20%284%29.pdf']
};
const cliffs = ['沃森等 · 昆布冰川冰崖实测', 'https://www.cambridge.org/core/journals/journal-of-glaciology/article/quantifying-ice-cliff-evolution-with-multitemporal-point-clouds-on-the-debriscovered-khumbu-glacier-nepal/F461D5B450421FD17719C7DF1E4177B3'];
const channels = ['古利等 · 昆布冰川地表水道实察', 'https://www.cambridge.org/core/journals/journal-of-glaciology/article/cutandclosure-origin-for-englacial-conduits-in-uncrevassed-regions-of-polythermal-glaciers/1DE02797AC47B3A01FC80CA4423C5449'];
const iceBands = ['迈尔斯等 · 昆布冰川冰内碎屑影像', 'https://doi.org/10.1038/s43247-020-00070-x'];
const windSnow = ['美国国家冰雪数据中心 · 风成雪脊', 'https://nsidc.org/learn/cryosphere-glossary/sastrugi'];
const limestone = ['瑟尔 · 珠峰与洛子山体的地质调查', 'https://ora.ox.ac.uk/objects/uuid%3A81f53e85-2137-49c5-8b05-5e317b9f069f'];

export const FIELD_SITES = [
  {id:'ladder-yard', stop:'base', along:17, side:3.1, range:10, mode:'listen', action:'听听梯响',
    title:'梯子还没有上山', place:'大本营 · 模拟的当季作业',
    account:'自 1997 年起，尼泊尔的萨加玛塔污染控制委员会受托维护昆布冰瀑的通路。开路队先把器材送进冰瀑，架好后还要一趟趟回来。冰一直在动。',
    source:sources.spcc},
  {id:'icefall-banks', stop:'bridge-start', along:-11, side:0, range:16, mode:'banks', action:'近看梯桥接头',
    title:'短路也有代价', place:'昆布冰瀑 · 2014–2015 年的区域记录',
    account:'2014 年，沿北缘运送装备的队伍暴露在西肩下方。2015 年提出把线路移向中央，离西肩远一些，却要在更多冰塔和裂隙之间穿行。眼前的两岸与梯桥是这一局的布置。',
    source:sources.ice},
  {id:'cwm-sketch', stop:'c2', along:48, side:2.3, range:13, mode:'sketch', action:'对一对谷口的山形',
    title:'绳桥后面，山谷才打开', place:'西冰斗 · 1952 年春',
    account:'1952 年的瑞士队在冰瀑上方被一道横贯冰川的裂隙挡住。让·阿斯佩尔等人架起绳桥，队伍才得以穿过西冰斗。夹板上画的是你现在站着的这条谷。',
    source:sources.cwm},
  {id:'wall-party', stop:'face-foot', along:-14, side:0, range:21, mode:'party', action:'近看绳上的人',
    title:'从帐门口，往下凿', place:'洛子壁 · 1953 年 5 月',
    account:'5 月 12 日，安·尼玛和乔治·洛向上凿阶、固定绳。次日队伍从帐门口往下凿，让后来的人也能上来。当天有队友从下方赶到，还给洛捎来了邮件。',
    source:sources.hunt},
  {id:'col-wind', stop:'south-col', along:-28, side:2.5, range:15, mode:'wind', action:'听一阵风',
    title:'山脊上有两个小点', place:'南坳附近 · 1953 年 5 月 26 日',
    account:'希拉里记得，快到南坳时，云层露出一个缺口。他和丹增看见两点人影在南峰上移动。下午，两名队友埃文斯和布尔迪永从云里走下来，把氧气装置出了什么问题告诉了他们。',
    source:sources.hunt},
  {id:'summit-ridge', stop:'ridge-end', along:25, side:0, range:22, mode:'ridge', action:'回看走过的雪肩',
    title:'他回头看了看同伴', place:'南峰以上 · 1953 年 5 月 29 日',
    account:'希拉里向前凿阶，丹增却渐渐落后。等同伴赶上，他发现丹增呼吸很费劲，氧气装置的出气管被冰堵住了。清掉冰后，两人才继续上行。',
    source:sources.summit},
  {id:'moraine-cut', station:52, side:3.9, range:14, span:3.3, mode:'cut', action:'近看碎石下面的冰',
    title:'碎石下露出了冰', place:'昆布冰川舌 · 地貌模拟',
    account:'下部冰川有些地方盖满石屑，却在陡坎露出整片冰。调查队曾在不同时节重测若干冰崖。沿这道砾肩绕半圈，同一层覆石的背坡和下面的冰面会依次进入视野。本局的小断面是按这种关系制作的。',source:cliffs},
  {id:'gravel-runnel', station:96, side:-4.1, range:14, span:3.7, mode:'channel', action:'沿槽找碎石下的出口',
    title:'水走过的弯道', place:'冰瀑下部 · 旧融槽模拟',
    account:'昆布冰川在冰瀑下方有地表融水刻出的水道。走到这个干槽弯曲的内侧，可看见两侧冰岸之间的浅底和堆在出口的砾石。这里记录的是形状，槽里没有流动的水。',source:channels},
  {id:'lower-ice-layers', station:1880, side:-5.2, range:14, span:3.6, mode:'cut', action:'找冰层中的暗带',
    title:'夹在冰里的碎屑', place:'昆布下部冰川 · 冰内条带模拟',
    account:'钻孔摄像在昆布冰川拍到了浓度不一的冰内碎屑。从这处断面的侧边可看到一条暗带进入冰体。眼前的走向与厚度属于本局制作。',source:iceBands},
  {id:'overlapping-ice', station:4577, side:-4.1, range:16, span:3.4, mode:'fins', action:'沿冰隙边缘看向槽底',
    title:'雪坡里面还有一道蓝冰', place:'一号营地下方 · 裂隙地貌模拟',
    account:'昆布冰瀑里，冰块彼此断开，边缘会露出冰壁。从路中看，这处低口只是一道短弯；站到端部或隔岸，可看见被近岸挡住的槽底和另一面的蓝冰。这个浅裂隙和两端的雪坡是本局模拟。',source:sources.ice},
  {id:'buried-bootline', station:4612, side:-2.5, range:11, span:3.5, mode:'drift', action:'看旧脚印在哪里被浮雪盖住',
    title:'脚印在这里断了', place:'一号营地雪坡 · 模拟的旧脚线',
    account:'风搬走迎风侧的雪，也把松雪堆到背风侧。本局的旧鞋印在浅雪脊两端露出。踩过尚有浅凹的那几步，靴边会带走一小块浮雪。返程时可以沿原位再看。',source:windSnow},
  {id:'cwm-wind-track',stop:'c2',along:-145,side:2.6,range:11,span:3.5,mode:'drift',action:'看浅雪下的旧靴痕',
    title:'雪脊从鞋印前横过去',place:'西冰斗营地外 · 模拟的旧脚线',
    account:'同一串鞋印在风积雪两侧还能看清，中间几步已被盖住。在这处本局营地雪地里，走近踢开的浮雪会沿风向散去。',source:windSnow},
  {id:'yellow-rock-bed',stop:'c3',along:1080,side:-5.4,range:15,span:3.8,mode:'beds',action:'从侧面追一条岩层',
    title:'金褐色的带子折到了侧壁',place:'洛子壁上部向南坳 · 层状露头模拟',
    account:'上山途中会经过颜色、层理不同的岩石。这个露头的窄带从迎路的一面延续到断端，换一个站位才能看出它在岩体中的倾斜。具体露头、颜色和站位是模拟制作。',source:limestone}
];

export function atOffset(g,stationM,side=0){
  const p=g.at(stationM);
  return {x:p.x+Math.cos(p.yaw)*side,z:p.z-Math.sin(p.yaw)*side,yaw:p.yaw,stationM};
}

// A short opening off the outside of the bend below C1. The ends rise to the
// original surface. Signed u points away from the walking line; v follows strike.
export function makeFieldIceRift(g){
  const def=FIELD_SITES.find(p=>p.mode==='fins');
  if(!def||g.lengthM<def.station+8)return null;
  const dir=Math.sign(def.side),length=8.2,shoulder=3.45;
  let anchor;
  for(const distance of [5.5,6.1,6.75,7.4]){
    const p=atOffset(g,def.station,distance*dir),c=Math.cos(p.yaw),s=Math.sin(p.yaw);
    let clearance=Infinity;
    for(let v=-length;v<=length;v+=.8){
      const u=-2.28;
      clearance=Math.min(clearance,g.nearest(p.x+c*dir*u+s*v,p.z-s*dir*u+c*v).acrossM);
    }
    if(clearance>2.45){anchor={...p,clearance};break;}
  }
  if(!anchor)return null;
  const c=Math.cos(anchor.yaw),s=Math.sin(anchor.yaw);
  function world(u,v){return {x:anchor.x+c*dir*u+s*v,z:anchor.z-s*dir*u+c*v};}
  function local(x,z){const dx=x-anchor.x,dz=z-anchor.z;return {u:dir*(c*dx-s*dz),v:s*dx+c*dz};}
  function smooth(a,b,x){const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);}
  const floorAxis=v=>.30*Math.sin(v*.62)+.095*v;
  function section(u,v){
    const end=1-smooth(1.65,length,Math.abs(v));
    if(end<=0||Math.abs(u)>shoulder)return {height:0,face:0,depth:0};
    const d=u-floorAxis(v);
    const near=1.08+.12*Math.cos(v*.77),far=1.28+.11*Math.sin(v*.81+.3);
    // The continuous floor must accommodate both a boot capsule and the 0.625 m support grid.
    const core=d<0?1-smooth(.73,near+.72,-d):1-smooth(.73,far+.53,d);
    const floor=(1.82+.14*Math.cos(v*.62-.5))*end;
    const cut=core*floor;
    // A small uplift on the outer bank reveals the opening above the near shoulder.
    const lip=.47*Math.exp(-(((d-far-.12)/.68)**2))*end;
    return {height:lip-cut,face:smooth(.04,.57,cut)*(.82+.13*smooth(.02,.6,d)),depth:cut};
  }
  return {anchor,local,world,section,length,floorAt:v=>world(floorAxis(v),v),exposed(x,z){
    if(Math.abs(x-anchor.x)>12||Math.abs(z-anchor.z)>12)return false;
    const {u,v}=local(x,z);return section(u,v).depth>.24;
  },relief(x,z){
    if(Math.abs(x-anchor.x)>12||Math.abs(z-anchor.z)>12)return 0;
    const {u,v}=local(x,z);return section(u,v).height;
  }};
}

export function bearingBetween(p,q) {return Math.atan2(q.x-p.x,q.z-p.z);}
export function angleGap(a,b) {return Math.atan2(Math.sin(a-b),Math.cos(a-b));}
export function mountainTime(session) {
  const h=(session.snapshot.hour+session.seconds/3600+24)%24;
  const minutes=Math.floor(h*60);
  return [Math.floor(minutes/60),minutes%60].map(t=>String(t).padStart(2,'0')).join(':');
}

// Test the actual terrain, route and tent solids before setting down a field object.
export function locateFieldSites(g,sample,solidAt=()=>false,rift=null) {
  const list=[];
  for(const def of FIELD_SITES){
    if(def.mode==='fins'){
      if(rift){const p=rift.anchor;list.push({...def,...p,y:sample(p.x,p.z)});}
      continue;
    }
    const anchor=g.stations.find(s=>s.id===def.stop);
    const station=def.station??(anchor?.stationM+def.along);
    if(!Number.isFinite(station)||station<0||station>g.lengthM)continue;
    const sign=Math.sign(def.side);
    const candidates=def.span?[[0,0],[-1,0],[1,0],[0,.8*sign],[-2,1.5*sign],[2,1.5*sign]]:
      def.side?[[0,0],[-2,0],[2,0],[0,.7],[-3,1],[4,1],[0,-2*def.side]]:[[0,0]];
    let best=null;
    for(const [along,offset] of candidates){
      const q=atOffset(g,station+along,def.side+offset);
      const r=def.span?1.1:def.mode==='listen'?1.35:def.mode==='sketch'?.7:.30;
      const offsets=[[0,0],[r,0],[-r,0],[0,r],[0,-r],[r*.7,r*.7],[-r*.7,-r*.7]];
      if(def.span){
        const cs=Math.cos(q.yaw),sn=Math.sin(q.yaw);
        const axis=[-def.span,-def.span*.5,0,def.span*.5,def.span];
        const innerEdge=def.mode==='drift'?0:1.45;
        if(axis.some(v=>{
          const x=q.x+sn*v-cs*innerEdge*sign,z=q.z+cs*v+sn*innerEdge*sign;
          return g.nearest(x,z).acrossM<1.25||solidAt(x,z);
        }))continue;
      }
      if(def.side&&offsets.some(([dx,dz])=>solidAt(q.x+dx,q.z+dz)))continue;
      const samples=offsets.map(([dx,dz])=>sample(q.x+dx,q.z+dz));
      if(!samples.every(Number.isFinite))continue;
      const relief=Math.max(...samples)-Math.min(...samples);
      const score=relief+Math.abs(offset)*.025+Math.abs(along)*.024;
      if(!best||score<best.score)best={...q,y:samples[0],score};
    }
    if(best)list.push({...def,...best});
  }
  return list;
}

// The compass compares the two surveyed valley directions. Profiles are drawn from this station's DEM.
export function sampleSkyline(p,yaw,sample) {
  const profile=[];
  for(let i=0;i<=54;i++){
    const a=yaw+(i/54-.5)*1.42;
    let angle=-.15;
    for(let d=40;d<=15000;d=d*1.12+12){
      const h=sample(p.x+Math.sin(a)*d,p.z+Math.cos(a)*d);
      if(Number.isFinite(h))angle=Math.max(angle,Math.atan2(h-p.y-1.55,d));
    }
    profile.push(angle);
  }
  return profile;
}

export function sketchDirections(site,g) {
  const front=g.stations.find(s=>s.id==='face-foot'),back=g.stations.find(s=>s.id==='c1');
  return [
    {key:'mouth',label:'谷口 · 冰瀑一侧',yaw:bearingBetween(site,back)},
    {key:'face',label:'谷底尽头 · 洛子壁一侧',yaw:bearingBetween(site,front)}
  ];
}

export function recordBridgeCrossing(session) {
  if(session.leg!=='out')return;
  const notes=session.fieldNotes&&typeof session.fieldNotes==='object'?session.fieldNotes:(session.fieldNotes={});
  if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(notes.bridgeTime))notes.bridgeTime=mountainTime(session);
}

export function validSketch(mark) {
  return !!mark&&['mouth','face'].includes(mark.key)&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(mark.time);
}

export function safeToObserve(j,zoom) {
  if(!j||j.attached||j.arrest>0||j.cue||zoom>22||!['out','back'].includes(j.phase))return false;
  return !j.primary;
}

export function visibleLine(eye,point,sample) {
  const span=Math.hypot(point.x-eye.x,point.z-eye.z);
  const n=Math.min(40,Math.max(3,Math.ceil(span/1.7)));
  for(let i=1;i<n;i++){
    const t=i/n;
    const h=sample(eye.x+(point.x-eye.x)*t,eye.z+(point.z-eye.z)*t);
    if(Number.isFinite(h)&&h>eye.y+(point.y-eye.y)*t+.14)return false;
  }
  return true;
}
