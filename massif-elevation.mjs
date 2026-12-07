const radians=Math.PI/180,metresPerLat=6371008.8*radians,metresPerLon=metresPerLat*Math.cos(28*radians);

export function createMassifElevation(root,signal){
 let levels=null,loading=null;
 function near(x,y,level){
  // The outer registered window is roughly 172 km square at 28°N, 86.89°E.
  const n=2**level,west=x/n*360-180,east=(x+1)/n*360-180;
  if(east<86.01||west>87.77)return false;
  const lat=row=>Math.atan(Math.sinh(Math.PI*(1-2*row/n)))/radians;
  return lat(y)>=27.215&&lat(y+1)<=28.785;
 }
 async function readRegional(file,width,stepM,minX,minZ){
  if(typeof DecompressionStream==='undefined')return null;
  try{
   const reply=await fetch(new URL('massif-preview/'+file,root),{signal});if(!reply.ok)return null;
   const stream=reply.body.pipeThrough(new DecompressionStream('gzip'));
   const raw=await new Response(stream).arrayBuffer();
   if(raw.byteLength!==width*width*2)return null;
   const data=new Uint16Array(raw);
   for(let start=0;start<data.length;start+=width){for(let i=start+1;i<start+width;i++)data[i]+=data[i-1];}
   return {id:file,rows:width,cols:width,stepM,minX,minZ,data};
  }catch{return null;}
 }
 function load(){
  if(loading)return loading;
  async function get(name){const reply=await fetch(new URL('massif/'+name+'?v=k6',root),{signal});if(!reply.ok)throw Error('Massif elevation unavailable');return reply;}
  loading=(async()=>{
   const extra=readRegional('regional-height.bin',1025,48,-24576,-24576);
   const distant=readRegional('distant-height.bin',385,448,-86016,-86016);
   const meta=await (await get('massif.json')).json();
   const grids=await Promise.all(meta.levels.map(async layer=>{
    const raw=await (await get(layer.heights)).arrayBuffer();
    if(raw.byteLength!==layer.rows*layer.cols*2||layer.stepM<=0)throw Error('Invalid massif grid');
    return {...layer,data:new Uint16Array(raw)};
   }));
   const regional=await extra;
   if(regional){const idx=grids.findIndex(g=>g.stepM>regional.stepM);grids.splice(idx<0?grids.length:idx,0,regional);}
   const horizon=await distant;if(horizon)grids.push(horizon);
   if(!signal.aborted)levels=grids;
  })().catch(()=>{});
  return loading;
 }
 function sample(lon,lat){
  if(!levels)return undefined;
  const x=(lon-86.89)*metresPerLon,z=(28-lat)*metresPerLat;
  for(const l of levels){
   const u=(x-l.minX)/l.stepM,v=(z-l.minZ)/l.stepM;
   if(u<0||v<0||u>l.cols-1||v>l.rows-1)continue;
   const c=Math.min(l.cols-2,Math.floor(u)),r=Math.min(l.rows-2,Math.floor(v)),fx=u-c,fz=v-r,i=r*l.cols+c;
   let h=(l.data[i]*(1-fx)+l.data[i+1]*fx)*(1-fz)+(l.data[i+l.cols]*(1-fx)+l.data[i+l.cols+1]*fx)*fz;
   // The nested meshes have shared edges. Feather the outermost mesh only
   // where it meets the global archive, which has a different source datum.
   const edge=Math.min(u,v,l.cols-1-u,l.rows-1-v)*l.stepM;
   // Real-time preview has a 48m archive between the western strip and the middle grid.
   // Both are surveyed but do not share vertices: feather only inside the outer west border.
   if(l.id==='west'&&edge<192){
    const next=levels.find(g=>g.id==='regional-height.bin');
    if(next){
     const nu=(x-next.minX)/next.stepM,nv=(z-next.minZ)/next.stepM;
     const ci=Math.floor(nu),rj=Math.floor(nv);
     if(ci>=0&&rj>=0&&ci+1<next.cols&&rj+1<next.rows){
      const fi=nu-ci,fj=nv-rj,k=ci+rj*next.cols,dd=next.data;
      const base=(1-fj)*(dd[k]*(1-fi)+dd[k+1]*fi)+fj*(dd[k+next.cols]*(1-fi)+dd[k+next.cols+1]*fi);
      const a=Math.max(0,Math.min(1,edge/192));h=base+(h-base)*a*a*(3-2*a);
     }
    }
   }
   const t=l===levels[levels.length-1]?Math.max(0,Math.min(1,edge/1600)):1;
   return {height:h,weight:t*t*(3-2*t)};
  }
  return undefined;
 }
 return {near,load,sample};
}
