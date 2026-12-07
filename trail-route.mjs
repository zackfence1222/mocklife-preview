// Distances in the route file are horizontal metres; feet and heights are metres in east/up/south.
export function routePoint(rows, station) {
  const s=Math.max(0,Math.min(station,rows.at(-1)[3]));
  let lo=0, hi=rows.length-1;
  while(hi-lo>1){const mid=(hi+lo)>>1;if(rows[mid][3]>s)hi=mid;else lo=mid;}
  const a=rows[lo],b=rows[hi],t=(s-a[3])/(b[3]-a[3]||1);
  return [0,1,2].map(i=>a[i]+(b[i]-a[i])*t).concat(s);
}
export function lastSection(rows,limitM) {
  const first=Math.max(0,rows.at(-1)[3]-limitM);
  return [routePoint(rows,first),...rows.filter(row=>row[3]>first+.001)].map(row=>[row[0],row[1],row[2],row[3]-first]);
}
export function nearestTrail(rows,x,z) {
  let distance=Infinity,station=0,alongX=0,alongZ=0,height=0,side=0;
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i],dx=b[0]-a[0],dz=b[2]-a[2],d2=dx*dx+dz*dz;
    if(!d2)continue;
    const ratio=Math.min(1,Math.max(0,((x-a[0])*dx+(z-a[2])*dz)/d2));
    const sx=x-a[0]-dx*ratio,sz=z-a[2]-dz*ratio,dd=sx*sx+sz*sz;
    if(dd<distance){
      distance=dd;station=a[3]+(b[3]-a[3])*ratio;height=a[1]+(b[1]-a[1])*ratio;
      const length=Math.sqrt(d2);alongX=dx/length;alongZ=dz/length;side=sx*alongZ-sz*alongX;
    }
  }
  return {distance:Math.sqrt(distance),station,height,side,alongX,alongZ};
}
export function routeFrame(rows,station,offset=0) {
  const p=routePoint(rows,station),a=routePoint(rows,station-.6),b=routePoint(rows,station+.6);
  const length=Math.hypot(b[0]-a[0],b[2]-a[2])||1,dx=(b[0]-a[0])/length,dz=(b[2]-a[2])/length;
  return {x:p[0]+dz*offset,z:p[2]-dx*offset,y:p[1],yaw:Math.atan2(dx,dz),dx,dz};
}

// Look along the tread around switchbacks. A bearing to a distant station
// can otherwise cut straight across the inside of a turn.
export function nextTrailPoint(rows,x,z,near,direction) {
  if(near.distance>3.5)return routePoint(rows,near.station+direction*2);
  const tolerance=Math.max(.75,near.distance+.06);
  for(const ahead of [9,6,4,2]){
    const target=routePoint(rows,near.station+direction*ahead);
    let follows=true;
    for(const t of [.25,.50,.75]){
      if(nearestTrail(rows,x+(target[0]-x)*t,z+(target[2]-z)*t).distance>tolerance){follows=false;break;}
    }
    if(follows)return target;
  }
  return routePoint(rows,near.station+direction);
}

// Aim through the bend on narrow paths. Looking nine metres ahead can point across
// a railing. If the player is already off-centre, first lead the foot back onto the tread.
export function onTreadPoint(rows,x,z,near,direction) {
  if(near.distance>.42)return routePoint(rows,near.station+direction*Math.max(.25,Math.min(1.25,1.25/near.distance)));
  for(const reach of [6,4,2.5,1.25,.55]){
    const p=routePoint(rows,near.station+direction*reach);
    const tx=p[0]-x,tz=p[2]-z;
    if([.25,.5,.75].every(t=>nearestTrail(rows,x+tx*t,z+tz*t).distance<=Math.max(.24,near.distance+.015)))return p;
  }
  return routePoint(rows,near.station+direction*.35);
}

// Resolve a walkable sightline back to the measured tread. This runs only
// when asked or when the next bend is reached, never as part of movement.
export function findReturnWaypoint(rows,x,z,canStand,direction=1,preferredStation=null) {
  const start=nearestTrail(rows,x,z);
  function clear(ax,az,bx,bz){
    const count=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/.20));
    for(let i=1;i<=count;i++){
      const t=i/count;
      if(!canStand(ax+(bx-ax)*t,az+(bz-az)*t))return false;
    }
    return true;
  }
  const targets=[6,3,0,10,-3,-6,-10,15,-15,21,-21].map(d=>routePoint(rows,start.station+direction*d));
  if(Number.isFinite(preferredStation))targets.unshift(routePoint(rows,preferredStation));
  for(const [tx,,tz] of targets){
    if(clear(x,z,tx,tz))return [tx,tz];
  }
  // At an irregular bluff or behind a boulder, the shortest line may cross
  // a drop. Search the same contact mask that the walking controller uses.
  const cell=.75,limit=32,open=[{i:0,j:0,x,z,cost:0,parent:null,score:start.distance}];
  const costs=new Map([['0,0',0]]);
  for(let visited=0;open.length&&visited<1200;visited++){
    open.sort((a,b)=>b.score-a.score);
    const cur=open.pop();
    if(cur.cost!==costs.get(cur.i+','+cur.j))continue;
    if(nearestTrail(rows,cur.x,cur.z).distance<1.05){
      for(let next=cur;next.parent;next=next.parent){
        if(clear(x,z,next.x,next.z))return [next.x,next.z];
      }
    }
    for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
      const i=cur.i+di,j=cur.j+dj;
      if(Math.abs(i)>limit||Math.abs(j)>limit)continue;
      const tx=x+i*cell,tz=z+j*cell,cost=cur.cost+cell*Math.hypot(di,dj),key=i+','+j;
      if(cost>=(costs.get(key)??Infinity)||!clear(cur.x,cur.z,tx,tz))continue;
      costs.set(key,cost);open.push({i,j,x:tx,z:tz,cost,parent:cur,score:cost+nearestTrail(rows,tx,tz).distance});
    }
  }
  return null;
}
export function mapGeometry(rows) {
  const xs=rows.map(p=>p[0]),zs=rows.map(p=>p[2]),minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
  const scale=148/Math.max(maxX-minX,maxZ-minZ,1),cx=(maxX+minX)/2,cz=(maxZ+minZ)/2;
  const project=(x,z)=>[100+(x-cx)*scale,100+(z-cz)*scale];
  return {project,scale,path:rows.map((r,i)=>(i?'L':'M')+project(r[0],r[2]).map(n=>n.toFixed(2)).join(' ')).join(' ')};
}
