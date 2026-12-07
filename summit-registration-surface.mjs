// scene_asset uses east/up/south metres from the OSM Everest / GPX endpoint.
// The traverse survey stores the same axes with an absolute, aligned elevation.
export const summitPlacement = Object.freeze({x:3456.898,y:8848.86,z:1327.514,rotationY:0});
export const summitCoreM = 70;
export const summitEdgeM = 140;
export const treadRows=221,treadStepZ=.5,treadColumns=25,treadStepX=.25;
const treadHalf=(treadColumns-1)*treadStepX/2;

// Quarter-metre samples at the summit, thinning to two metres at the surveyed join.
export function summitAxis() {
  const half = [0];
  for (const [end,step] of [[8,.25],[24,.5],[72,1],[summitEdgeM,2]]) {
    for (let x=half.at(-1)+step;x<=end;x+=step) half.push(x);
  }
  return [...half.slice(1).reverse().map(x=>-x), ...half];
}

function gridCoordinate(x) {
  const r=Math.abs(x);
  const i=r<=8?r*4:r<=24?32+(r-8)*2:r<=72?64+r-24:112+(r-72)/2;
  return 146+Math.sign(x)*i;
}

// The few-kilobyte inset travels with the registered route. It keeps a real
// snowcap under a restored player if the optional fine-contact file is offline.
export const reliefAxis=Object.freeze([-140,-123,-106,-89,-72,-64,-56,-48,-40,-32,-24,-20,-16,-12,-8,-6,-4,-2,0,2,4,6,8,12,16,20,24,32,40,48,56,64,72,89,106,123,140]);
export function insetSurface(base64,route) {
  const raw=atob(base64);
  const grid=new DataView(Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer);
  const side=reliefAxis.length;
  if(grid.byteLength!==side*side*2)throw Error('峰顶基础接触面不完整');
  const value=(row,col)=>grid.getInt16(2*(row*side+col),true)*.01;
  function locate(value) {
    let a=0,b=side-1;
    while(b-a>1){const m=(a+b)>>1;if(reliefAxis[m]<=value)a=m;else b=m;}
    return a;
  }
  function localHeight(x,z) {
    if(Math.abs(x)>summitEdgeM||Math.abs(z)>summitEdgeM)return NaN;
    const i=locate(x),j=locate(z),fx=(x-reliefAxis[i])/(reliefAxis[i+1]-reliefAxis[i]),fz=(z-reliefAxis[j])/(reliefAxis[j+1]-reliefAxis[j]);
    const a=value(j,i),b=value(j,i+1),c=value(j+1,i),d=value(j+1,i+1);
    return fx+fz<=1?a+(b-a)*fx+(c-a)*fz:d+(c-d)*(1-fx)+(b-d)*(1-fz);
  }
  function height(x,z,baseY) {
    const weight=summitWeight(x,z);
    if(weight===0)return baseY;
    const observed=summitPlacement.y+localHeight(x-summitPlacement.x,z-summitPlacement.z);
    const reduced=weight===1?observed:baseY+(observed-baseY)*weight;
    // All tail samples run north. Interpolate the registered boot profile in a
    // narrow corridor so a missing fine grid cannot strand the capsule on a coarse face.
    if(z<end.z||z>route[0].z)return reduced;
    let a=0,b=route.length-1;
    while(b-a>1){const m=(a+b)>>1;if(route[m].z>=z)a=m;else b=m;}
    const t=(route[a].z-z)/(route[a].z-route[b].z);
    const dx=Math.abs(x-(route[a].x+t*(route[b].x-route[a].x)));
    if(dx>=4)return reduced;
    const h=route[a].y+t*(route[b].y-route[a].y)-.045*dx*dx;
    const f=Math.min(1,(4-dx)/2.6),fade=f*f*(3-2*f)*weight;
    return reduced+(h-reduced)*fade;
  }
  const end=route.at(-1);
  return {localHeight,height,treadOffset:()=>0};
}

export function summitWeight(x,z) {
  const dx=x-summitPlacement.x,dz=z-summitPlacement.z;
  if (Math.abs(dx)>=summitEdgeM || Math.abs(dz)>=summitEdgeM) return 0;
  const d=Math.hypot(dx,dz);
  if (d<=summitCoreM) return 1;
  const t=Math.max(0,(summitEdgeM-d)/(summitEdgeM-summitCoreM));
  return t*t*(3-2*t);
}

// Source triangles sampled in fixed local coordinates. The gzip payload stores
// signed centimetres as deltas across each row, with a four-byte format tag.
export function readSummitSurface(bytes,allowBare=false) {
  const view=new DataView(bytes);
  const side=summitAxis().length;
  const gridBytes=4+2*side*side,treadBytes=2*treadRows*(treadColumns+1);
  const hasTread=view.byteLength===gridBytes+treadBytes;
  if ((!hasTread&&(!allowBare||view.byteLength!==gridBytes)) || view.getUint32(0)!==0x45565331)
    throw Error('峰顶接触面数据不完整');
  const grid=new Int16Array(side*side);
  for (let row=0;row<side;row++) {
    let height=0;
    for (let col=0;col<side;col++) {
      const i=row*side+col;
      height+=view.getInt16(4+2*i,true);
      grid[i]=height;
    }
  }
  const strip=new Int16Array(treadRows*(treadColumns+1));
  if(hasTread)for(let i=0;i<strip.length;i++)strip[i]=view.getInt16(gridBytes+2*i,true);
  function treadOffset(x,z){
    const south=z-summitPlacement.z;
    if(!hasTread||south<0||south>=treadStepZ*(treadRows-1)||Math.abs(x-summitPlacement.x)>25)return 0;
    const v=south/treadStepZ,row=Math.floor(v),east=x-summitPlacement.x;
    function rowHeight(row){
      const i=row*(treadColumns+1),u=(east-strip[i]*.01+treadHalf)/treadStepX;
      if(u<=0||u>=treadColumns-1)return 0;
      const col=Math.floor(u),t=u-col;
      return .01*((1-t)*strip[i+col+1]+t*strip[i+col+2]);
    }
    const t=v-row;
    return rowHeight(row)*(1-t)+rowHeight(row+1)*t;
  }
  function localHeight(x,z) {
    if (Math.abs(x)>summitEdgeM || Math.abs(z)>summitEdgeM) return NaN;
    const u=gridCoordinate(x),v=gridCoordinate(z);
    const col=Math.min(side-2,Math.floor(u)),row=Math.min(side-2,Math.floor(v));
    const a=row*side+col,b=a+1,c=a+side,d=c+1,fx=u-col,fz=v-row;
    return .01*(fx+fz<=1
      ?grid[a]+(grid[b]-grid[a])*fx+(grid[c]-grid[a])*fz
      :grid[d]+(grid[c]-grid[d])*(1-fx)+(grid[b]-grid[d])*(1-fz));
  }
  function height(x,z,baseY) {
    const w=summitWeight(x,z);
    if (w===0) return baseY;
    const source=summitPlacement.y+localHeight(x-summitPlacement.x,z-summitPlacement.z);
    return (w===1?source:baseY+(source-baseY)*w)+treadOffset(x,z);
  }
  return {localHeight,height,treadOffset};
}
