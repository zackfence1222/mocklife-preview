// Follow the marked aisle through the tents. Only the compass uses this local sight line;
// normal movement, collision, looking around and returning to a previous footprint stay independent.
export function campExitBearing(at,blocked){
 let cached=null;
 return (p,station,across)=>{
   if(station>=47||across>48)return null;
   if(cached&&Math.hypot(p[0]-cached.x,p[2]-cached.z)<.64)return cached.result;
   const wand=station<30?34:69,goal=at(wand);
   const open=(u,v,h)=>{for(let l=.42;l<=h;l+=.58){let x=p[0]+u*l,z=p[2]+v*l;
     if(blocked(x,z)||blocked(x+v*.21,z-u*.21)||blocked(x-v*.21,z+u*.21))return l-.42;}return h;};
   let best=null,score=-Infinity;
   for(const checkpoint of [69,54,42,34,25,17,station+8]){
    if(checkpoint<station+3)continue;const t=at(checkpoint),len=Math.max(.1,Math.hypot(t.x-p[0],t.z-p[2])),angle=Math.atan2(t.x-p[0],t.z-p[2]);
    for(const off of [0,.15,-.15,.39,-.39,.75,-.75,1.1,-1.1,1.62,-1.62]){
     const a=angle+off,u=Math.sin(a),v=Math.cos(a),check=Math.min(59,Math.max(18,len+3)),clear=open(u,v,check);
     const dist=Math.min(clear,len),endX=p[0]+u*dist,endZ=p[2]+v*dist;
     const reach=dist-Math.hypot(endX-t.x,endZ-t.z)*.85 + Math.min(clear,26)*.55 - Math.abs(off)*7;
     if(reach>score){score=reach;best=a;}
     if(!off&&clear>=check&&checkpoint===69)break;
    }
    if(checkpoint===69&&score>59)break;
   }
   const result={bearing:best??Math.atan2(goal.x-p[0],goal.z-p[2]),goalStation:wand};
   cached={x:p[0],z:p[2],result};return result;
 };
}
