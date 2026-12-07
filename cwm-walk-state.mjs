// Survey route in metres: east X, absolute height Y, south Z. The traverse has no summit achievement.
export const VERSION='cwm-c2-face-metric-1';
export const SAVE_KEY='mocklife-cwm-c2-wall-metric-v1';
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function routeAt(points,stationM){
 const s=clamp(stationM,0,points.at(-1).stationM);let lo=0,hi=points.length-1;
 while(hi-lo>1){const mid=(lo+hi)>>1;if(points[mid].stationM>s)hi=mid;else lo=mid;}
 const a=points[lo],b=points[hi],f=(s-a.stationM)/Math.max(.0001,b.stationM-a.stationM);
 return {x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,y:a.y+(b.y-a.y)*f,stationM:s};
}
export function nearestStation(points,x,z){
 let best=Infinity,station=0;
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
  const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/Math.max(.0001,dx*dx+dz*dz),0,1),d=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2;
  if(d<best){best=d;station=a.stationM+t*(b.stationM-a.stationM);}
 }
 return {stationM:station,acrossM:Math.sqrt(best)};
}
export function targetFor(points,s,p){
 const n=nearestStation(points,p[0],p[2]),length=points.at(-1).stationM,returning=s.leg!=='out';
 const ahead=n.acrossM>9?0:Math.max(1.1,3.0-n.acrossM*.48);
 const q=routeAt(points,n.stationM+(returning?-ahead:ahead));
 return {...n,point:q,bearing:Math.atan2(q.x-p[0],q.z-p[2]),leftM:n.acrossM+(returning?n.stationM:length-n.stationM)};
}
export function createTraverse(snapshot){return {version:VERSION,leg:'out',seconds:0,distanceM:0,ascentM:0,descentM:0,highestStationM:0,snapshot};}
export function advanceTraverse(s,points,from,to,dt){
 if(!Number.isFinite(dt)||dt<=0||dt>.101)return null;
 s.seconds+=dt;const dx=to[0]-from[0],dy=to[1]-from[1],dz=to[2]-from[2],len=Math.hypot(dx,dz);
 if(len<.0003)return null;
 // Count the net displacement of a foot placement rather than capsule solver jitter on a slope.
 const m=s.lastMeasured||from,dm=Math.hypot(to[0]-m[0],to[2]-m[2]);if(!s.lastMeasured)s.lastMeasured=from.slice();
 if(dm>=.24){const dh=to[1]-m[1];s.distanceM+=Math.hypot(dm,dh);s.ascentM+=Math.max(0,dh);s.descentM+=Math.max(0,-dh);s.lastMeasured=to.slice();}
 const n=nearestStation(points,to[0],to[2]),end=points.at(-1),start=points[0];s.highestStationM=Math.max(s.highestStationM,n.stationM);
 if(s.leg==='out'&&Math.hypot(to[0]-end.x,to[2]-end.z)<=2.2){s.leg='back';return 'wall';}
 if(s.leg==='back'&&Math.hypot(to[0]-start.x,to[2]-start.z)<=3){s.leg='done';return 'home';}
 return null;
}
export function parseSave(raw,allowed){
 if(raw==null)return {status:'empty'};try{const v=JSON.parse(raw),s=v.session,p=v.position,c=v.view;
 if(v.version!==VERSION||s?.version!==VERSION||!['out','back','done'].includes(s.leg)||
 !['seconds','distanceM','ascentM','descentM','highestStationM'].every(n=>Number.isFinite(s[n])&&s[n]>=0)||
 !s.snapshot||typeof s.snapshot.date!=='string'||!Number.isFinite(s.snapshot.hour)||
 !Array.isArray(p)||p.length!==3||!p.every(Number.isFinite)||!allowed(p[0],p[2])||
 !c||![c.yaw,c.pitch,c.zoom].every(Number.isFinite))return {status:'invalid'};
 return {status:'ok',session:s,position:p,view:c};}catch{return {status:'invalid'};}
}
export function readGrid(layer,data,x,z){
 const u=(x-layer.minX)/layer.stepM,v=(z-layer.minZ)/layer.stepM;
 if(u<0||v<0||u>layer.cols-1||v>layer.rows-1)return null;
 const c=Math.min(layer.cols-2,Math.floor(u)),r=Math.min(layer.rows-2,Math.floor(v)),fx=u-c,fz=v-r,k=r*layer.cols+c;
 const a=data[k],b=data[k+1],cc=data[k+layer.cols],dd=data[k+layer.cols+1];
 const h=fx+fz<=1?a+(b-a)*fx+(cc-a)*fz:dd+(cc-dd)*(1-fx)+(b-dd)*(1-fz);
 return (layer.heightOffsetM||0)+(layer.heightUnitM??1)*h;
}
export function localHour(s){return (s.snapshot.hour+s.seconds/3600)%24;}
export function hhmm(hour){const t=Math.floor(60*hour);return String(Math.floor(t/60)%24).padStart(2,'0')+':'+String(t%60).padStart(2,'0');}

