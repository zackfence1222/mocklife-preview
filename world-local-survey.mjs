import {surveyBuffer} from './survey-buffer.mjs';
// Bare earth in NGF-IGN69. IGN height samples also cover both riverbanks.
// Heights are used for world navigation only; walking owns bridges and stairs.
const paris = {west:2.271562533707032, south:48.844905980799226, east:2.2956174662929674, north:48.86073401920078, side:321};
const smooth = t => t*t*(3-2*t);
const latitude = y => Math.atan(Math.sinh(Math.PI*(1-2*y)))*180/Math.PI;
export function createWorldLocalSurvey(root,signal) {
  let job, heights;
  function intersects(x,y,level) {
    if(level<10)return false;
    const n=2**level;
    return (x+1)/n*360-180>paris.west && x/n*360-180<paris.east &&
      latitude((y+1)/n)<paris.north && latitude(y/n)>paris.south;
  }
  async function ready(x,y,level) {
    if(!intersects(x,y,level))return;
    if(!job)job=fetch(new URL('world/elevation/paris-ign.dm16.gz',root),{signal}).then(async response=>{
      if(!response.ok)throw Error('Paris survey HTTP '+response.status);
      const raw=await surveyBuffer(response,true);
      if(raw.byteLength!==paris.side**2*2)throw Error('Invalid Paris survey length');
      const data=new DataView(raw); heights=new Int16Array(paris.side**2);
      for(let i=0;i<heights.length;i++)heights[i]=data.getInt16(2*i,true);
    }).catch(error=>{job=null; throw error});
    return job;
  }
  function blend(base,lon,lat) {
    if(!heights || lon<=paris.west || lon>=paris.east || lat<=paris.south || lat>=paris.north)return base;
    const u=(lon-paris.west)/(paris.east-paris.west),v=(paris.north-lat)/(paris.north-paris.south);
    const side=paris.side, xx=Math.max(0,Math.min(side-1,u*side-.5)), yy=Math.max(0,Math.min(side-1,v*side-.5));
    const i=Math.min(side-2,Math.floor(xx)), j=Math.min(side-2,Math.floor(yy)), x=xx-i,y=yy-j,k=j*side+i;
    const h=((heights[k]*(1-x)+heights[k+1]*x)*(1-y)+(heights[k+side]*(1-x)+heights[k+side+1]*x)*y)*.1;
    const w=smooth(Math.min(1,Math.min(u,v,1-u,1-v)*1760/105));
    return base+(h-base)*w;
  }
  return {ready,blend};
}
