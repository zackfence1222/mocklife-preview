// A small A* search in the player's local walking plane, used when either end
// is off the signed aisle or a passing climber changes the available passage.
const neighbours=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
function push(heap,value){
 let i=heap.length;heap.push(value);
 while(i>0){const parent=(i-1)>>1;if(heap[parent].score<=value.score)break;heap[i]=heap[parent];i=parent;}
 heap[i]=value;
}
function pop(heap){
 const result=heap[0],last=heap.pop();if(!heap.length)return result;
 let i=0;
 while(2*i+1<heap.length){
  let child=i*2+1;if(child+1<heap.length&&heap[child+1].score<heap[child].score)child++;
  if(last.score<=heap[child].score)break;heap[i]=heap[child];i=child;
 }
 heap[i]=last;return result;
}
function simplify(chain,clear){
 const stops=[chain[0]];
 for(let i=1;i<chain.length;){
  const from=stops.at(-1);let chosen=i;
  for(let j=i+1;j<chain.length&&dist(from,chain[j])<25;j++)if(clear(...from,...chain[j]))chosen=j;
  stops.push(chain[chosen]);i=chosen+1;
 }
 return stops;
}
export function findCampDetour(start,goal,clear,{step=1,padding=12,maxNodes=3500}={}){
 if(dist(start,goal)<.12||clear(...start,...goal))return {stops:[start,goal],complete:true};
 const minX=Math.floor((Math.min(start[0],goal[0])-padding)/step),maxX=Math.ceil((Math.max(start[0],goal[0])+padding)/step);
 const minZ=Math.floor((Math.min(start[1],goal[1])-padding)/step),maxZ=Math.ceil((Math.max(start[1],goal[1])+padding)/step);
 const width=maxX-minX+1,total=width*(maxZ-minZ+1),costs=new Float64Array(total).fill(Infinity);
 const key=(x,z)=>(z-minZ)*width+x-minX;
 const queue=[],origin={p:start,cost:0,prev:null,score:dist(start,goal),key:-1};
 push(queue,origin);let best=origin,visited=0;
 while(queue.length&&visited<maxNodes){
  const cur=pop(queue);
  if(cur.key>=0&&cur.cost>costs[cur.key]+.00001)continue;
  visited++;
  const remaining=dist(cur.p,goal);
  if(remaining<dist(best.p,goal))best=cur;
  if(remaining<10&&(remaining<.12||clear(...cur.p,...goal))){
   const chain=[goal];for(let n=cur;n;n=n.prev)chain.push(n.p);
   return {stops:simplify(chain.reverse(),clear),complete:true};
  }
  const ix=Math.round(cur.p[0]/step),iz=Math.round(cur.p[1]/step);
  for(const [dx,dz] of neighbours){
   const x=ix+dx,z=iz+dz;
   if(x<minX||x>maxX||z<minZ||z>maxZ)continue;
   const k=key(x,z),p=[x*step,z*step],cost=cur.cost+dist(cur.p,p);
   if(cost>=costs[k]-.00001||!clear(...cur.p,...p))continue;
   costs[k]=cost;
   push(queue,{p,cost,prev:cur,key:k,score:cost+dist(p,goal)*1.12});
  }
 }
 if(best!==origin&&dist(start,best.p)>2){
  const chain=[];for(let n=best;n;n=n.prev)chain.push(n.p);
  return {stops:simplify(chain.reverse(),clear),complete:false};
 }
 return null;
}
