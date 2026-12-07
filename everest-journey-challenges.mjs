// Deliberately simulated, small physical features registered in the DEM world.
// Historical line identity is retained separately from these game anchors.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const lerp=(a,b,t)=>a+(b-a)*t;
function pathLengths(points){const ds=[0];for(let i=1;i<points.length;i++)ds.push(ds.at(-1)+Math.hypot(...points[i].map((v,k)=>v-points[i-1][k])));return ds;}
export function challengePoseAt(challenge,t){
 const distances=challenge.pathDistancesM,d=clamp(t,0,1)*distances.at(-1);let i=1;while(i<distances.length-1&&distances[i]<d)i++;const f=(d-distances[i-1])/(distances[i]-distances[i-1]||1);
 return {position:challenge.pathPoints[i-1].map((v,k)=>lerp(v,challenge.pathPoints[i][k],f)),facing:challenge.facing,pathDistanceM:d,progress:clamp(t,0,1),movementMode:challenge.pathModes[i-1]};
}
export function challengeLocal(challenge,x,z){const f=challenge.localFrame,o=f.origin;return {u:(x-o[0])*f.right[0]+(z-o[2])*f.right[2],v:(x-o[0])*f.forward[0]+(z-o[2])*f.forward[2]};}
export function challengeWorld(challenge,u,y,v){const f=challenge.localFrame;return [f.origin[0]+u*f.right[0]+v*f.forward[0],y,f.origin[2]+u*f.right[2]+v*f.forward[2]];}
export function nearestChallengePath(challenge,position){
 let best={distanceM:Infinity,progress:0,pathDistanceM:0,position:challenge.pathPoints[0]};
 for(let i=1;i<challenge.pathPoints.length;i++){const a=challenge.pathPoints[i-1],b=challenge.pathPoints[i],d=b.map((v,k)=>v-a[k]),l2=d.reduce((s,v)=>s+v*v,0),t=clamp(d.reduce((s,v,k)=>s+v*(position[k]-a[k]),0)/(l2||1),0,1),p=a.map((v,k)=>lerp(v,b[k],t)),distanceM=Math.hypot(...p.map((v,k)=>v-position[k]));if(distanceM<best.distanceM){const along=lerp(challenge.pathDistancesM[i-1],challenge.pathDistancesM[i],t);best={distanceM,progress:along/challenge.pathLengthM,pathDistanceM:along,position:p,segment:i-1,movementMode:challenge.pathModes[i-1]};}}
 return best;
}
export function planJourneyChallenges({landmarks,route,nearest,routeAt,scale,sourceOrigin}){
 const types={'route-bridge':'bridge','route-wall':'wall','route-ridge':'ridge'};
 return (landmarks||[]).filter(p=>types[p.id]).map(p=>{
  const near=nearest(route,(p.x-sourceOrigin.x)*scale,(p.z-sourceOrigin.z)*scale),half=types[p.id]==='ridge'?2.5:2,range=[near.gameStationM-half,near.gameStationM+half],a=routeAt(route,range[0]),b=routeAt(route,range[1]);
  const dx=b.position[0]-a.position[0],dz=b.position[2]-a.position[2],length=Math.hypot(dx,dz),forward=[dx/length,0,dz/length],right=[forward[2],0,-forward[0]],facing=Math.atan2(forward[0],forward[2]);
  const c={id:p.id,kind:types[p.id],name:p.name,sourceLocationStatus:'illustrative-section',geometryStatus:'simulated-contact-geometry',sourceStationM:near.sourceStationM,gameStationM:near.gameStationM,gameRangeM:range,localFrame:{origin:a.position,forward,right,up:[0,1,0]},lengthM:length,facing,entryHeightM:a.position[1],exitHeightM:b.position[1],position:near.position,physicalReady:true,physicalChallengeReady:true,walkableBypass:true};
  if(c.kind==='wall'){
   c.wallFaceV=length*.45;c.widthM=3.2;c.exitHeightM=Math.max(c.entryHeightM+1.8,c.exitHeightM);
   c.pathPoints=[a.position,challengeWorld(c,0,c.entryHeightM,c.wallFaceV-.45),challengeWorld(c,0,c.exitHeightM+.025,c.wallFaceV-.45),challengeWorld(c,0,c.exitHeightM+.025,c.wallFaceV+.6),b.position];c.pathModes=['walk','climb','climb','walk'];c.allowedMovementModes=['walk','climb'];
  }else{
   c.widthM=c.kind==='bridge'?.65:1.05;c.depthM=c.kind==='bridge'?2.4:2;c.pathPoints=[a.position,b.position];c.pathModes=['walk'];c.allowedMovementModes=['walk'];
  }
  c.pathDistancesM=pathLengths(c.pathPoints);c.pathLengthM=c.pathDistancesM.at(-1);c.position=challengePoseAt(c,.5).position;c.entryPose={...a,position:c.pathPoints[0],facing};c.exitPose={...b,position:c.pathPoints.at(-1),facing};c.safeRetreatPoses={outbound:c.entryPose,returning:c.exitPose};c.supportWidthM=c.widthM;c.capsuleRadiusM=.22;c.centerLateralHalfWidthM=Math.max(0,c.widthM/2-.22);
  return c;
 });
}
export function challengeTerrainHeight(challenge,x,z,currentY){
 const {u,v}=challengeLocal(challenge,x,z),L=challenge.lengthM;if(v<-.8||v>L+.8||Math.abs(u)>4.5)return currentY;
 const lengthWeight=smooth((v+.4)/.8)*smooth((L+.4-v)/.8);
 if(challenge.kind==='wall'){
  const w=(1-smooth((Math.abs(u)-1.8)/1.7))*lengthWeight;return lerp(currentY,Math.min(currentY,challenge.entryHeightM-.4),w);
 }
 const deck=lerp(challenge.entryHeightM,challenge.exitHeightM,clamp(v/L,0,1));
 const w=(1-smooth((Math.abs(u)-2.7)/1.5))*lengthWeight;return lerp(currentY,Math.min(currentY,deck-challenge.depthM),w);
}
// Snow ramps turn toward the wall. Join each ramp to its landing with one
// continuous top, so the capsule cannot catch on a box end or a triangular gap.
const wallLandings = new WeakMap();
function wallLandingStrips(site) {
 let strips = wallLandings.get(site);
 if (strips) return strips;
 const row = (frame, v, height, radius, middleV=v) => [
  challengeWorld(frame,-radius,height,v), challengeWorld(frame,radius,height,v),
  challengeWorld(frame,0,height,middleV),
 ];
 strips = (site.ramps || []).map((ramp, index) => {
  const lower = index === 0, width = ramp.widthM / 2, deckWidth = 1.05;
  const outerV = lower ? 0 : ramp.lengthM;
  const joinV = lower ? 0 : site.lengthM;
  const deckY = lower ? site.entryHeightM : site.exitHeightM;
  const outerY = lower ? ramp.y0 : ramp.y1;
  // The upper landing has room to plant a foot at either side, including
  // poses saved on the old snow shelf. Its centre starts climbing earlier:
  // a flat band across the whole width leaves too steep a pitch beyond it.
  const shoulderLength = Math.min(lower ? .52 : .62, ramp.lengthM / 2);
  const levelV = lower ? ramp.lengthM - shoulderLength : shoulderLength;
  const centreV = lower ? levelV : Math.min(.16, ramp.lengthM / 3);
  const innerV = lower ? site.wallFaceV - .4 : site.wallFaceV + .3;
  const rows = [row(ramp, outerV, outerY, width), row(ramp, levelV, deckY, deckWidth, centreV),
   row(site, joinV, deckY, deckWidth), row(site, innerV, deckY, .8)];
  return lower ? rows : rows.reverse();
 });
 if (!strips.length) strips = [
  [row(site, 0, site.entryHeightM, .8), row(site, site.wallFaceV - .4, site.entryHeightM, .8)],
  [row(site, site.wallFaceV + .3, site.exitHeightM, .8), row(site, site.lengthM, site.exitHeightM, .8)],
 ];
 // The snow shelf tapers down into the lower hillside. Its base is buried
 // below both approaches, while the walkable top keeps its measured profile.
 const baseY=Math.min(site.entryHeightM,...(site.ramps||[]).flatMap(r=>[r.y0,r.y1]))-.65;
 for(const rows of strips)for(const row of rows){
  const [left,right]=row, width=Math.hypot(right[0]-left[0],right[2]-left[2]);
  const dx=(right[0]-left[0])/width, dz=(right[2]-left[2])/width;
  const apron=Math.min(1,Math.max(.3,(left[1]-baseY)*.32));
  row.push([left[0]-dx*apron,baseY,left[2]-dz*apron],[right[0]+dx*apron,baseY,right[2]+dz*apron]);
 }
 wallLandings.set(site, strips);
 return strips;
}

function triangleHeight(a, b, c, x, z) {
 const bx=b[0]-a[0], bz=b[2]-a[2], cx=c[0]-a[0], cz=c[2]-a[2];
 const dx=x-a[0], dz=z-a[2], determinant=bx*cz-bz*cx;
 const u=(dx*cz-dz*cx)/determinant, v=(bx*dz-bz*dx)/determinant;
 return u>=-1e-6 && v>=-1e-6 && u+v<=1.000001 ? a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]) : null;
}

// Build a narrow collar from each existing contact surface down into the
// baked DEM. Only the two banks are joined; the central gap stays open.
const bridgeBanksBySurface = new WeakMap();
function bridgeBanks(site, terrainHeight) {
 if (!terrainHeight) return [];
 let sites = bridgeBanksBySurface.get(terrainHeight);
 if (!sites) { sites = new WeakMap(); bridgeBanksBySurface.set(terrainHeight, sites); }
 if (sites.has(site)) return sites.get(site);

 const banks = (site.ramps || []).map(ramp => {
  const half = ramp.widthM / 2, length = ramp.lengthM, vertices = [], indices = [];
  const topY = v => lerp(ramp.y0, ramp.y1, v / length);
  vertices.push(challengeWorld(ramp, 0, topY(length / 2), length / 2));
  // Sample all four edges, including each corner exactly once. The original
  // full width, grade and longitudinal endpoints remain the walkable top.
  const corners = [[-half,0],[-half,length],[half,length],[half,0]];
  const edge = [];
  for (let i = 0; i < corners.length; i++) {
   const [u0,v0] = corners[i], [u1,v1] = corners[(i + 1) % corners.length];
   const steps = Math.ceil(Math.hypot(u1 - u0, v1 - v0) / .22);
   for (let n = 0; n < steps; n++) edge.push([lerp(u0,u1,n/steps),lerp(v0,v1,n/steps)]);
  }
  for (const [u,v] of edge) {
   const top = challengeWorld(ramp, u, topY(v), v);
   const drop = clamp(top[1] - terrainHeight(top[0],top[2]), 0, 1.5);
   // Blend sideways by up to 44 cm. The lip toward the gap extends at
   // most 19 cm, beneath the rung end, and never spans the crevasse.
   const du = u / half * (.10 + drop * .225);
   const dv = (v / length * 2 - 1) * (.05 + drop * .09);
   const foot = challengeWorld(ramp,u+du,0,v+dv);
   foot[1] = Math.min(top[1]-.18, terrainHeight(foot[0],foot[2])-.18);
   const shoulder = challengeWorld(ramp,u+du*.48,lerp(top[1],foot[1],.30),v+dv*.48);
   vertices.push(top,shoulder,foot);
  }
  for (let i=0; i<edge.length; i++) {
   const a=1+i*3, b=1+(i+1)%edge.length*3;
   indices.push(0,a,b, a,a+1,b+1,a,b+1,b, a+1,a+2,b+2,a+1,b+2,b+1);
  }
  const xs=vertices.map(p=>p[0]), zs=vertices.map(p=>p[2]);
  return {vertices,indices,minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)};
 });
 sites.set(site,banks);
 return banks;
}

export function challengeSupportHeight(challenge,x,z,terrainHeight){
 const {u,v}=challengeLocal(challenge,x,z);
 if(challenge.kind==='wall'){
  if(Math.abs(u)<=challenge.widthM/2&&v>=challenge.wallFaceV-.15&&v<=challenge.wallFaceV+.45)return challenge.exitHeightM;
  for(const rows of wallLandingStrips(challenge))for(let i=1;i<rows.length;i++){
   const [a,b,m,left0,right0]=rows[i-1],[c,d,n,left1,right1]=rows[i];
   const y=triangleHeight(a,c,n,x,z)??triangleHeight(a,n,m,x,z)??
    triangleHeight(m,n,d,x,z)??triangleHeight(m,d,b,x,z);
   if(y!==null)return y;
   const flank=triangleHeight(a,left0,left1,x,z)??triangleHeight(a,left1,c,x,z)??
    triangleHeight(b,d,right1,x,z)??triangleHeight(b,right1,right0,x,z);
   if(flank!==null)return flank;
  }
  return null;
 }
 for(const ramp of challenge.ramps||[]){const local=challengeLocal(ramp,x,z);if(Math.abs(local.u)<=ramp.widthM/2&&local.v>=0&&local.v<=ramp.lengthM)return lerp(ramp.y0,ramp.y1,local.v/ramp.lengthM);}
 const deck=Math.abs(u)<=challenge.widthM/2&&v>=-.08&&v<=challenge.lengthM+.08?lerp(challenge.entryHeightM,challenge.exitHeightM,clamp(v/challenge.lengthM,0,1)):null;
 if (challenge.kind==='bridge' && terrainHeight) {
  for (const bank of bridgeBanks(challenge,terrainHeight)) {
   if (x<bank.minX || x>bank.maxX || z<bank.minZ || z>bank.maxZ) continue;
   const {vertices,indices}=bank;
   for (let i=0;i<indices.length;i+=3) {
    const h=triangleHeight(vertices[indices[i]],vertices[indices[i+1]],vertices[indices[i+2]],x,z);
    if(h!==null)return deck===null?h:Math.max(h,deck);
   }
  }
 }
 return deck;
}
export function createChallengeGeometry(challenges,terrainHeight){
 const iceP=[],iceI=[],metalP=[],metalI=[],bankP=[],bankI=[],ropes=[],holds=[],bridgeHandlines=new Map();
 const inward=[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7],faces=[];
 for(let i=0;i<inward.length;i+=3)faces.push(inward[i],inward[i+2],inward[i+1]);
 function box(c,u0,u1,v0,v1,y0,y1,metal=false){
  const p=metal?metalP:iceP,i=metal?metalI:iceI,offset=p.length/3;
  const low=v=>typeof y0==='function'?y0(v):y0,high=v=>typeof y1==='function'?y1(v):y1;
  for(const [u,v,y]of [[u0,v0,low(v0)],[u1,v0,low(v0)],[u1,v1,low(v1)],[u0,v1,low(v1)],[u0,v0,high(v0)],[u1,v0,high(v0)],[u1,v1,high(v1)],[u0,v1,high(v1)]])p.push(...challengeWorld(c,u,y,v));i.push(...faces.map(k=>k+offset));
 }
 for(const c of challenges){
  if(c.kind==='bridge' && terrainHeight) {
   for (const bank of bridgeBanks(c,terrainHeight)) {
    const start = bankP.length/3;
    for (const p of bank.vertices) bankP.push(...p);
    for (const i of bank.indices) bankI.push(start+i);
   }
  } else if(c.kind!=='wall')for(const ramp of c.ramps||[]){const top=v=>lerp(ramp.y0,ramp.y1,v/ramp.lengthM);box(ramp,-ramp.widthM/2,ramp.widthM/2,0,ramp.lengthM,v=>top(v)-.4,top);}
  if(c.kind==='bridge'){
   const deck=v=>lerp(c.entryHeightM,c.exitHeightM,clamp(v/c.lengthM,0,1));
   for(const side of [-1,1])box(c,side*.29-.035,side*.29+.035,-.12,c.lengthM+.12,v=>deck(v)-.065,deck,true);
   for(let v=0;v<=c.lengthM;v+=.22)box(c,-.29,.29,v-.03,v+.03,w=>deck(w)-.055,deck,true);
   const handline=[challengeWorld(c,-.5,c.entryHeightM+.9,0),challengeWorld(c,-.5,c.exitHeightM+.9,c.lengthM)];
   ropes.push(handline);bridgeHandlines.set(handline,c);
  }else if(c.kind==='wall'){
   for(const rows of wallLandingStrips(c)){
    const start=iceP.length/3;
    for(const row of rows){
     for(const vertex of row)iceP.push(...vertex);
    }
    for(let r=1;r<rows.length;r++){
     const a=start+(r-1)*5,b=a+5;
     iceI.push(a,b,b+2, a,b+2,a+2, a+2,b+2,b+1, a+2,b+1,a+1,
      a,a+3,b+3, a,b+3,b, a+1,b+1,b+4, a+1,b+4,a+4);
    }
   }
   box(c,-c.widthM/2,c.widthM/2,c.wallFaceV-.15,c.wallFaceV+.45,c.entryHeightM-.2,c.exitHeightM);
   ropes.push([challengeWorld(c,.23,c.entryHeightM+.15,c.wallFaceV-.22),challengeWorld(c,.23,c.exitHeightM+1,c.wallFaceV-.22)]);
   for(let y=c.entryHeightM+.25;y<c.exitHeightM+.3;y+=.32)for(const side of [-1,1])holds.push(challengeWorld(c,side*.22,y,c.wallFaceV-.18));
  }else{
   const deck=v=>lerp(c.entryHeightM,c.exitHeightM,clamp(v/c.lengthM,0,1));box(c,-c.widthM/2,c.widthM/2,-.12,c.lengthM+.12,v=>deck(v)-c.depthM-.2,deck);
  }
 }
 const mesh=(positions,indices)=>({vertices:new Float32Array(positions),indices:new Uint32Array(indices)});
 const ice=mesh(iceP,iceI),metal=mesh(metalP,metalI),banks=mesh(bankP,bankI);
 return {ice,metal,banks,collider:combineColliders(ice,metal,banks),ropes,holds,bridgeHandlines};
}
export function combineColliders(...meshes){
 let count=0,icount=0;for(const mesh of meshes){count+=mesh.vertices.length;icount+=mesh.indices.length;}const vertices=new Float32Array(count),indices=new Uint32Array(icount);let p=0,i=0;for(const mesh of meshes){vertices.set(mesh.vertices,p);indices.set(Array.from(mesh.indices,k=>k+p/3),i);p+=mesh.vertices.length;i+=mesh.indices.length;}return {vertices,indices};
}
