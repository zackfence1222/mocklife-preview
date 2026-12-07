// A controlled route through the original measured Khumbu scene. No invented
// waypoints, navigation mesh smoothing, or independent player integration.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function journeyFrame(next={},previous={}){
 const number=(key,fallback=0)=>Number.isFinite(Number(next[key]))?Number(next[key]):Number.isFinite(previous[key])?previous[key]:fallback;
 return {progress:clamp(number('progress'),0,1),activeSeconds:Math.max(0,number('activeSeconds')),paused:!!(next.paused??previous.paused),daylight:clamp(number('daylight',1),0,1),moving:!!(next.moving??previous.moving??true)};
}
export function createJourneyPath(route){
 if(!Array.isArray(route)||route.length<2)throw Error('昆布原始导航路径缺失');
 const points=route.map((p,index)=>{if(!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite)||Math.abs(p[0])>25||Math.abs(p[2])>25)throw Error(`昆布导航路径第${index+1}点无效`);return [...p];});
 const distances=[0];for(let i=1;i<points.length;i++)distances.push(distances[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][2]-points[i-1][2]));
 const length=distances.at(-1);if(!(length>0))throw Error('昆布导航路径没有有效长度');
 function atDistance(value){const distance=clamp(value,0,length);let i=0;while(i<points.length-2&&distances[i+1]<=distance)i++;while(i<points.length-2&&distances[i+1]===distances[i])i++;
  const a=points[i],b=points[i+1],span=distances[i+1]-distances[i],t=span>0?(distance-distances[i])/span:0;
  return {position:a.map((v,k)=>v+(b[k]-v)*t),facing:Math.atan2(b[0]-a[0],b[2]-a[2]),distance,length,segment:i};
 }
 return {length,points,at:progress=>atDistance(clamp(progress,0,1)*length),atDistance};
}
