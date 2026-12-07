import {makeMoraine} from './traverse-moraine.mjs?build=everest-ascent-116';
import {makeFieldIceRift} from './traverse-field-notes.mjs?build=khumbu-field-30';
import {createMicroRelief} from './everest-micro-relief.mjs';
/** All sample coordinates are metres, east/absolute elevation/south in the v28 Khumbu frame. */
const clamp = (x,min=0,max=1) => Math.max(min,Math.min(max,x));
function ramp(x,low,high){
  const t=clamp((x-low)/(high-low));
  return t*t*(3-2*t);
}
async function read(url,signal) {
  const response=await fetch(url,{signal});
  if(!response.ok) throw Error('高程观察资料暂不可用');
  return response;
}
async function pixels(url,signal) {
  const blob=await (await read(url,signal)).blob();
  let image,objectUrl;
  try{
    if(typeof createImageBitmap==='function') {
      try {image=await createImageBitmap(blob,{colorSpaceConversion:'none',premultiplyAlpha:'none'});}catch(e){if(signal?.aborted)throw e;}
    }
    if(!image){
      objectUrl=URL.createObjectURL(blob);image=new Image();
      await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=objectUrl;});
    }
    if(signal?.aborted)throw new DOMException('离开现场','AbortError');
    const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
    const rgba=ctx.getImageData(0,0,canvas.width,canvas.height);
    canvas.width=1;canvas.height=1;return rgba;
  }finally{image?.close?.();if(objectUrl)URL.revokeObjectURL(objectUrl);}
}
export function lowerScanSampler(meta,atlas) {
  const size=meta.tileM,cols=meta.atlasCols;
  const o=meta.origins;
  if(size!==64||meta.stepM!==1||atlas.width!==size*cols||atlas.height!==size*Math.ceil(o.length/cols))throw Error('下部冰川激光图校验失败');
  const origins=o.map(([x,z])=>[x/size,z/size]),minTileX=Math.min(...origins.map(p=>p[0])),minTileZ=Math.min(...origins.map(p=>p[1]));
  const nx=1+Math.max(...origins.map(p=>p[0]))-minTileX,nz=1+Math.max(...origins.map(p=>p[1]))-minTileZ;
  const indices=new Int16Array(nx*nz);indices.fill(-1);
  for(let k=0;k<o.length;k++)indices[(origins[k][1]-minTileZ)*nx+origins[k][0]-minTileX]=k;
  const samples=new Int8Array(atlas.width*atlas.height);
  for(let i=0;i<samples.length;i++)samples[i]=atlas.data[4*i]-128;
  function at(x,z){
    const tx=Math.floor(x/size),tz=Math.floor(z/size);
    const i=tx-minTileX,j=tz-minTileZ;
    if(i<0||i>=nx||j<0||j>=nz)return 0;
    const k=indices[j*nx+i];if(k<0)return 0;
    return .01*samples[((k/cols|0)*size+z-tz*size)*atlas.width+(k%cols)*size+x-tx*size];
  }
  return (x,z)=>{
    const ix=Math.floor(x),iz=Math.floor(z),u=x-ix,v=z-iz;
    return (1-v)*((1-u)*at(ix,iz)+u*at(ix+1,iz))+v*((1-u)*at(ix,iz+1)+u*at(ix+1,iz+1));
  };
}
export async function loadTrailGroundObservations(signal,base=new URL('./',import.meta.url)) {
  const [meta,image,facies]=await Promise.all([
    read(new URL('lower-glacier.json',base),signal).then(r=>r.json()),
    pixels(new URL('lower-glacier.png',base),signal),
    pixels(new URL('traverse-facies.png',base),signal)
  ]);
  return {relief:lowerScanSampler(meta,image),facies};
}
/** These dimensions describe an illustrative tied aluminium crossing, including a 15 cm snow bearing on either side. */
export function createBridgeCrossing(start,end,sample) {
  const dx=end.x-start.x,dz=end.z-start.z,length=Math.hypot(dx,dz);
  if(!(length>=3&&length<=12))throw Error('冰瀑两肩间距异常');
  const tx=dx/length,tz=dz/length,rx=tz,rz=-tx;
  const centerX=(start.x+end.x)/2,centerZ=(start.z+end.z)/2;
  const y0=sample(start.x,start.z)+.097,y1=sample(end.x,end.z)+.097;
  const half=length/2,deckHalfWidth=.309;
  function local(x,z){const a=x-centerX,b=z-centerZ;return {across:a*rx+b*rz,along:a*tx+b*tz};}
  function world(across,along){return {x:centerX+rx*across+tx*along,z:centerZ+rz*across+tz*along};}
  const height=along=>y0+(y1-y0)*clamp((along+half)/length);
  // A tapering, non-straight crevasse propagates across the glacier. Both snowbanks blend into the measured surface.
  function relief(x,z) {
    const px=x-centerX,pz=z-centerZ;if(Math.abs(px)>109||Math.abs(pz)>109)return 0;
    const across=px*rx+pz*rz,along=px*tx+pz*tz;
    const span=Math.abs(across);if(span>=108)return 0;
    const envelope=1-ramp(span,68,108);
    const curl=1.65*Math.sin(across/12)+.030*across+.52*Math.sin(across/6);
    const width=(half-.42)*(.92+.08*Math.cos(across/7))*envelope;
    const d=Math.abs(along-curl);
    if(d>width+.28||width<.1)return 0;
    const lip=1-ramp(d,width*.63,width+.28);
    const bottom=.72+.28*(1-clamp(d/Math.max(width,.3)));
    return -envelope*(9.5+1.65*Math.sin(across/10))*lip*bottom;
  }
  function support(x,z){
    const q=local(x,z);
    if(Math.abs(q.across)>deckHalfWidth||Math.abs(q.along)>half+.11)return null;
    return height(q.along);
  }
  function rung(x,z){
    const q=local(x,z);if(Math.abs(q.across)>deckHalfWidth)return null;
    const pitch=length/(Math.round(length/.28));
    const idx=Math.round((q.along+half-.5*pitch)/pitch);
    if(idx<0||idx>=Math.round(length/.28))return null;
    const along=(idx+.5)*pitch-half;
    return Math.abs(along-q.along)<.031?{id:idx,height:height(along),along}:null;
  }
  return {start,end,length,half,width:deckHalfWidth*2,centerX,centerZ,y0,y1,tx,tz,rx,rz,yaw:Math.atan2(tx,tz),local,world,height,support,rung,relief};
}
export const FACIES={minX:-4992,minZ:-704,widthM:10368,depthM:5632};
export const TERRAIN_KINDS={
 moraine:{id:'moraine',name:'冰碛碎石',friction:.64},
 snow:{id:'snow',name:'压实积雪',friction:.56},
 ice:{id:'ice',name:'冰川硬冰',friction:.31},
 schist:{id:'schist',name:'裸露岩层',friction:.57},
 limestone:{id:'limestone',name:'岩脊碎石',friction:.60},
 scree:{id:'scree',name:'风蚀砾石',friction:.54},
 metal:{id:'metal',name:'梯档',friction:.43}
};
function readFacies(image,x,z) {
  if(!image)return null;
  const u=(x-FACIES.minX)/FACIES.widthM,v=(z-FACIES.minZ)/FACIES.depthM;
  if(u<0||u>=1||v<0||v>=1)return null;
  const i=((v*470|0)*image.width+(u*image.width|0))*4;
  const a=image.data;
  return {rock:a[i]/255,glacier:a[i+1]/255,ice:a[i+2]/255};
}

// 1984 airborne survey, high-pass 2m relief agreed by the 2017 4m posts.
// Gutter in the existing facies atlas, byte zero at 128; the cartographic swatches occupy x < 640.
function saddleFineRelief(field,x,z){
  if(!field||field.width!==864||field.height!==1342)return 0;
  const u=(x-3600)/2,v=(z-2588)/2;
  if(u<0||v<0||u>=352||v>=352)return 0;
  const col=Math.floor(u),row=Math.floor(v),fx=u-col,fz=v-row;
  function post(k){
    const cell=Math.floor(k/3),a=field.data[4*((702+Math.floor(cell/200))*field.width+656+cell%200)+k%3];
    return (a-128)/164;
  }
  const a=row*353+col;
  return (1-fz)*((1-fx)*post(a)+fx*post(a+1))+fz*((1-fx)*post(a+353)+fx*post(a+354));
}

export function createTrailSurface(ground,{observations}={}) {
  const bridgeGate=ground.gates.find(g=>g.kind==='bridge'||g.id==='icefall');
  if(!bridgeGate)throw Error('缺少冰瀑两端位置');
  const start=ground.at(bridgeGate.startM),end=ground.at(bridgeGate.endM);
  const c2=ground.stations.find(s=>s.id==='c2'),entry=c2?ground.at(c2.stationM):null;
  const next=c2?ground.at(c2.stationM+3):null,blendYaw=entry&&next?Math.atan2(next.x-entry.x,next.z-entry.z):0;
  function lowerWeight(x,z){if(!entry)return 1;
    // The v28 C2 close scan owns the upper Cwm. Both adjacent scans are sampled in place for 32 m just below camp.
    const along=(x-entry.x)*Math.sin(blendYaw)+(z-entry.z)*Math.cos(blendYaw);
    const dist=Math.hypot(x-entry.x,z-entry.z);
    if(dist>140){return x<entry.x?1:0;}
    return 1-ramp(along,-32,0);
  }
  function measuredHeight(x,z,base=ground.sample(x,z)){
    const a=lowerWeight(x,z);
    const bottom=a>0?observations?.relief?.(x,z)??0:0;
    return base+bottom*a+saddleFineRelief(observations?.facies,x,z);
  }
  const bridge=createBridgeCrossing(start,end,measuredHeight);
  const moraine=makeMoraine(ground,observations?.facies),fieldRift=makeFieldIceRift(ground),microRelief=createMicroRelief(ground);
  function terrainHeight(x,z,base=ground.sample(x,z)){
    return measuredHeight(x,z,base)+bridge.relief(x,z)+moraine.height(x,z)+(fieldRift?.relief(x,z)||0)+microRelief.height(x,z);
  }
  function materialAt(x,z,elevation,grade=0) {
    if(bridge.support(x,z)!==null)return TERRAIN_KINDS.metal;
    if(fieldRift?.exposed(x,z))return TERRAIN_KINDS.ice;
    if(bridge.relief(x,z)<-.2)return TERRAIN_KINDS.ice;
    const mrKind=microRelief.materialOverride(x,z);
    if(mrKind&&TERRAIN_KINDS[mrKind])return TERRAIN_KINDS[mrKind];
    const f=readFacies(observations?.facies,x,z);
    if(f&&f.rock>.48){
      if(elevation<5620)return TERRAIN_KINDS.moraine;
      if(elevation>8530)return TERRAIN_KINDS.limestone;
      if(elevation>=7750&&elevation<8300)return TERRAIN_KINDS.scree;
      return TERRAIN_KINDS.schist;
    }
    if(f&&(f.ice>.45||(f.glacier>.6&&grade>.65)))return TERRAIN_KINDS.ice;
    return TERRAIN_KINDS.snow;
  }
  return {bridge,moraine,fieldRift,microRelief,bridgeSupport:bridge.support,terrainHeight,measuredHeight,lowerWeight,materialAt,facies:observations?.facies??null};
}
