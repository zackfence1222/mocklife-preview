// One local metre per world unit. X is east, Z is south and Y is absolute elevation.
export {makeTraverseSurface} from './traverse-surface.mjs?build=khumbu-camera-33';

const dataBase=new URL('./assets/traverse-ground/',import.meta.url);
const smooth=value=>{const t=Math.max(0,Math.min(1,value));return t*t*(3-2*t);};
const key=(x,z)=>x+512*z;
async function read(name,signal,type) {
  const response=await fetch(new URL(name,dataBase),{signal,cache:'force-cache'});
  if(!response.ok)throw Error('南坡测绘尚未载入');
  return response[type]();
}

export function decodeGroundTiles(spec,bytes) {
  const count=spec.count;
  const tiles=new Map();
  for(const [x,z,start,length] of spec.tiles) {
    const heights=new Uint32Array(count*count);
    let index=start;
    for(let j=0;j<count;j++)for(let i=0;i<count;i++) {
      const p=j*count+i;
      let predictor=0;
      if(i&&j) {
        const left=heights[p-1],up=heights[p-count],corner=heights[p-count-1];
        predictor=Math.min(Math.max(up+left-corner,Math.min(up,left)),Math.max(up,left));
      } else if(i)predictor=heights[p-1];else if(j)predictor=heights[p-count];
      let n=0,shift=0,v;
      do {
        if(index>=start+length||index>=bytes.length||shift>23)throw Error('南坡高程字节不完整');
        v=bytes[index++];n|=(v&127)<<shift;shift+=7;
      }while(v&128);
      heights[p]=predictor+((n>>>1)^-(n&1));
    }
    if(index!==start+length)throw Error('南坡高程块长度有误');
    tiles.set(key(x,z),heights);
  }
  return tiles;
}

export async function loadTraverseGround({survey,signal,registerRoute}) {
  const [spec,route,raw]=await Promise.all([
    read('tiles.json',signal,'json'),read('south-col-route.json',signal,'json'),
    read('khumbu-4m.blocks',signal,'arrayBuffer')
  ]);
  const registered=registerRoute?await registerRoute(route):route;
  return createTraverseGround({survey,spec,route:registered,tiles:decodeGroundTiles(spec,new Uint8Array(raw))});
}

export function createTraverseGround({survey,spec,route,tiles}) {
  const previous=survey.levels[0],count=spec.count,tileSize=spec.tileSizeM,points=route.points;
  function insideCwm(x,z) {
    return Math.min(x-previous.minX,z-previous.minZ,previous.maxX-x,previous.maxZ-z);
  }
  function monotone(a,b,c,d,t){
    const p=b-a,q=c-b,r=d-c;
    const m=p*q>0?2*p*q/(p+q):0,n=q*r>0?2*q*r/(q+r):0;
    return b+t*(m+t*(3*q-2*m-n+t*(m+n-2*q)));
  }
  function smoothSubcell(tile,col,row,i,j,fx,fz){
    function posting(ix,iz){
      let tx=col,tz=row,sz=count-1;
      if(ix<0){ix+=sz;tx--;}else if(ix>sz){ix-=sz;tx++;}
      if(iz<0){iz+=sz;tz--;}else if(iz>sz){iz-=sz;tz++;}
      const adjacent=tx===col&&tz===row?tile:tiles.get(key(tx,tz));
      if(adjacent)return adjacent[iz*count+ix];
      return tile[Math.max(0,Math.min(sz,j))*count+Math.max(0,Math.min(sz,i))];
    }
    function line(k){return monotone(posting(i-1,k),posting(i,k),posting(i+1,k),posting(i+2,k),fx);}
    return monotone(line(j-1),line(j),line(j+1),line(j+2),fz)*spec.heightUnitM;
  }
  function sample(x,z){
    const base=survey.sample(x,z),inside=insideCwm(x,z);
    // Above the South Col the sharp SE ridge crosses the old Cwm tile's north seam.
    // Restore the measured 4m posts already available across both sides of that seam.
    const crest=smooth((base-8140)/300);
    if(inside>=0&&crest===0)return base;
    const col=Math.floor(x/tileSize),row=Math.floor(z/tileSize);
    const tile=tiles.get(key(col,row));
    if(!tile)return base;
    const ex=x-col*tileSize,ez=z-row*tileSize,u=ex/spec.stepM,v=ez/spec.stepM;
    const i=Math.min(count-2,Math.floor(u)),j=Math.min(count-2,Math.floor(v));
    const t=u-i,w=v-j,k=j*count+i;
    const a=tile[k],b=tile[k+1],c=tile[k+count],d=tile[k+count+1];
    const triangles=(t+w<=1?a+(b-a)*t+(c-a)*w:d+(c-d)*(1-t)+(b-d)*(1-w))*spec.heightUnitM;
    let fine=triangles;
    if(crest>0)fine+=(smoothSubcell(tile,col,row,i,j,t,w)-triangles)*crest;
    let edge=64;
    // Feather only an exposed edge. Adjacent tiles contain the identical border samples.
    if(ex<64&&!tiles.has(key(col-1,row)))edge=Math.min(edge,ex);
    if(ez<64&&!tiles.has(key(col,row-1)))edge=Math.min(edge,ez);
    if(tileSize-ex<64&&!tiles.has(key(col+1,row)))edge=Math.min(edge,tileSize-ex);
    if(tileSize-ez<64&&!tiles.has(key(col,row+1)))edge=Math.min(edge,tileSize-ez);
    const join=inside<0?Math.max(crest,smooth(-inside/64)):crest;
    return base+(fine-base)*smooth(edge/64)*join;
  }
  function at(stationM){
    const s=Math.max(0,Math.min(route.lengthM,stationM));
    let lo=0,hi=points.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(points[mid].stationM>s)hi=mid;else lo=mid;}
    const a=points[lo],b=points[hi],t=(s-a.stationM)/Math.max(.0001,b.stationM-a.stationM);
    return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,
      stationM:s,yaw:Math.atan2(b.x-a.x,b.z-a.z)};
  }
  // Route re-acquisition uses nearby actual segments. Direction is independent of this spatial index.
  const bucketSize=48,segments=new Map();
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    for(let x=Math.floor(Math.min(a.x,b.x)/bucketSize); x<=Math.floor(Math.max(a.x,b.x)/bucketSize); x++)
      for(let z=Math.floor(Math.min(a.z,b.z)/bucketSize); z<=Math.floor(Math.max(a.z,b.z)/bucketSize); z++){
        const id=key(x,z);let group=segments.get(id);if(!group)segments.set(id,group=[]);group.push(i);
      }
  }
  function nearest(x,z){
    let best=Infinity,stationM=0;
    function consider(i){
      const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
      const d=(x-a.x-dx*t)**2+(z-a.z-dz*t)**2;
      if(d<best){best=d;stationM=a.stationM+t*(b.stationM-a.stationM);}
    }
    const ix=Math.floor(x/bucketSize),iz=Math.floor(z/bucketSize);
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const group=segments.get(key(ix+i,iz+j));if(group)for(const idx of group)consider(idx);}
    if(best>=bucketSize**2){for(let i=1;i<points.length;i++)consider(i);}
    return {stationM,acrossM:Math.sqrt(best)};
  }
  return {points,stations:route.stations,gates:route.gates,supports:route.supports||[],lengthM:route.lengthM,sample,at,nearest,insideCwm};
}
