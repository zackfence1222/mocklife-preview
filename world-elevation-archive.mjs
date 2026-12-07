// On-site samples for geographic navigation. Metres in the original Terrarium
// vertical datum. Fine surface simulation and the original Everest DEM remain
// separate. Keys refer to XYZ tile coordinates in Web Mercator.
import { elevationCoverage } from './world-elevation-coverage.mjs?build=field-trail-atlas-1';
import { surveyBuffer } from './survey-buffer.mjs';

const sourceLevels = [12, 8, 2];
const gridWidth = {2:257, 8:65, 12:129};
const coverage = new Map(sourceLevels.map(z => [z, new Set(elevationCoverage[z])]));

// The stored H16D rows predict a sample from its western neighbour. Each
// addition wraps at 16 bits, exactly reversing the build-time subtraction.
export async function decodeElevationGrid(response, width) {
  const buffer = await surveyBuffer(response, true);
  const count = width * width;
  const pixels = new Int16Array(count);
  if (buffer.byteLength === count * 2) {
    const raw = new DataView(buffer);
    for (let i = 0; i < count; i++) pixels[i] = raw.getInt16(i * 2, true);
    return pixels;
  }
  const bytes = new Uint8Array(buffer);
  if (bytes.length !== 4 + count * 2 || new DataView(buffer).getUint32(0) !== 0x48313644) {
    throw Error('Invalid navigation elevation grid');
  }
  for (let row = 0; row < count; row += width) {
    let height = 0;
    for (let i = row; i < row + width; i++) {
      height = (height + bytes[4 + i] + (bytes[4 + count + i] << 8)) & 65535;
      pixels[i] = height;
    }
  }
  return pixels;
}

function parent(x, y, level, candidate) {
  if (level < candidate) return null;
  const n = 2 ** candidate, divisor = 2 ** (level - candidate);
  const px = Math.floor(x / divisor), py = Math.floor(y / divisor);
  return coverage.get(candidate).has(px*n+py) ? {x:px,y:py,level:candidate} : null;
}
export function archiveForTile(x, y, level) {
  for (const source of sourceLevels) {
    const tile = parent(x, y, level, source);
    if (tile) return tile;
  }
  return null;
}
function heightAt(grid, u, v) {
  const {width, pixels} = grid, east = width - 1;
  const px = Math.max(0,Math.min(east,u*east)), py = Math.max(0,Math.min(east,v*east));
  const ix=Math.min(east-1,Math.floor(px)), iy=Math.min(east-1,Math.floor(py));
  const fx=px-ix, fy=py-iy, i=iy*width+ix;
  return (pixels[i]*(1-fx)+pixels[i+1]*fx)*(1-fy)+(pixels[i+width]*(1-fx)+pixels[i+width+1]*fx)*fy;
}
export function createElevationArchive(root, signal) {
  const grids = new Map();
  async function load(tile) {
    const key = [tile.level,tile.x,tile.y].join('/');
    if (grids.has(key)) {
      const entry=grids.get(key);
      grids.delete(key); grids.set(key,entry);
      return entry.promise;
    }
    const width = gridWidth[tile.level];
    const entry = {grid:null,promise:null};
    const url = new URL('world/elevation/'+key+'.i16',root);
    // An older worker ignores unfamiliar query keys. An updated worker can
    // still supply the original Int16 body to an older open document.
    url.searchParams.set('grid','h16d');
    const job = fetch(url,{signal}).then(async response=>{
      if(!response.ok)throw Error('Navigation terrain HTTP '+response.status);
      const pixels=await decodeElevationGrid(response,width);
      entry.grid={width,pixels};
      return entry.grid;
    }).catch(error=>{if(grids.get(key)===entry)grids.delete(key);throw error;});
    entry.promise=job;grids.set(key,entry);
    if(grids.size>48)grids.delete(grids.keys().next().value);
    return job;
  }
  function cameraSample(lon, lat, minimumLevel, cachedOnly) {
    if(!Number.isFinite(lon)||!Number.isFinite(lat)||Math.abs(lat)>85.0511)return undefined;
    const longitude=(((lon+180)%360+360)%360)/360;
    const mercator=Math.min(1-Number.EPSILON,Math.max(0,(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2));
    const layers=[];
    for(const level of [...sourceLevels].reverse()) {
      const n=2**level,gx=longitude*n,gy=mercator*n,x=Math.floor(gx),y=Math.floor(gy);
      if(!coverage.get(level).has(x*n+y))continue;
      const src={level,x,y},grid=cachedOnly?grids.get([level,x,y].join('/'))?.grid:load(src);
      if(grid)layers.push({grid,u:gx-x,v:gy-y,src});
    }
    if(!layers.some(layer=>layer.src.level>=minimumLevel))return undefined;
    const combine=entries=>{
      let height=0;
      for(const {grid,u,v,src} of entries){
        const w=edgeWeight(exposedSides(src),u,v,grid.width);
        height+=(heightAt(grid,u,v)-height)*w;
      }
      return height;
    };
    if(cachedOnly)return combine(layers);
    return Promise.all(layers.map(async entry=>({...entry,grid:await entry.grid}))).then(combine);
  }
  // Only exposed edges return to the parent. Shared tiles of the same survey
  // preserve the original samples right through their common border. A missing
  // diagonal neighbour also matters at a four-tile corner.
  function exposedSides(source) {
    if(source.level===2)return [];
    const n=2**source.level, records=coverage.get(source.level), edges=[];
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      if(!dx&&!dy)continue;
      const x=(source.x+dx+n)%n,y=source.y+dy;
      if(y>=0&&y<n&&!records.has(x*n+y))edges.push([dx,dy]);
    }
    return edges;
  }
  function edgeWeight(edges,u,v,width) {
    let distance=1;
    for(const [dx,dy] of edges){
      const x=dx<0?u:dx>0?1-u:0, y=dy<0?v:dy>0?1-v:0;
      distance=Math.min(distance,Math.max(x,y));
    }
    const t=Math.max(0,Math.min(1,distance*(width-1)/3));
    return t*t*(3-2*t);
  }
  function patchSampler(grid,source) {
    const edges=exposedSides(source);
    return (sx,sy,base)=>{
      const amount=edges.length?edgeWeight(edges,sx,sy,grid.width):1;
      return base+(heightAt(grid,sx,sy)-base)*amount;
    };
  }
  async function samplerForTile(x,y,level,z) {
    if(level>=z){
      const src=parent(x,y,level,z);
      if(!src)return null;
      const sample=patchSampler(await load(src),src),factor=2**(level-z);
      const ox=x%factor,oy=y%factor;
      return (u,v,base)=>sample((ox+u)/factor,(oy+v)/factor,base);
    }
    // A coarser rendered quad can meet smaller quads along an edge.
    // Its existing vertices must still sample the finer data at that coordinate.
    if(level<(z===12?8:6))return null;
    const count=2**(z-level),n=2**z,patches=new Map(),jobs=[];
    for(let j=0;j<count;j++)for(let i=0;i<count;i++){
      const tx=x*count+i,ty=y*count+j;
      if(!coverage.get(z).has(tx*n+ty))continue;
      const src={level:z,x:tx,y:ty};
      jobs.push(load(src).then(g=>patches.set(j*count+i,patchSampler(g,src))));
    }
    if(!jobs.length)return null;
    await Promise.all(jobs);
    return (u,v,base)=>{
      const xx=u*count,yy=v*count,i=Math.min(count-1,Math.floor(xx)),j=Math.min(count-1,Math.floor(yy));
      const sample=patches.get(j*count+i);
      return sample?sample(xx-i,yy-j,base):base;
    };
  }
  async function geometry(x,y,level,width,blendLocal) {
    const layers=await Promise.all([...sourceLevels].reverse().map(z=>samplerForTile(x,y,level,z)));
    const active=layers.filter(Boolean),n=2**level,span=width-1;
    if(!active.length)return undefined;
    const out=new Float32Array(width*width);
    for(let row=0;row<width;row++){
      const v=row/span,lat=Math.atan(Math.sinh(Math.PI*(1-2*(y+v)/n)))*180/Math.PI;
      for(let col=0;col<width;col++){
        const u=col/span;let height=0;
        for(const sample of active)height=sample(u,v,height);
        out[row*width+col]=blendLocal(height,(x+u)/n*360-180,lat);
      }
    }
    return out;
  }
  return {cameraHeight:(lon,lat,minimumLevel=8)=>cameraSample(lon,lat,minimumLevel,false),
    cachedCameraHeight:(lon,lat)=>cameraSample(lon,lat,8,true),geometry,dispose(){grids.clear();}};
}
