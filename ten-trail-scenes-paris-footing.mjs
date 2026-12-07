// The bridge, quays and approach streets submit the triangles they actually draw.
// An unconnected river, façade or railing must never inherit a nearby route height.
const CELL=5,MARGIN=1;
const key=(i,j)=>i*65536+j;
function put(index,x0,z0,x1,z1,entry){
  for(let j=Math.floor(z0/CELL);j<=Math.floor(z1/CELL);j++)for(let i=Math.floor(x0/CELL);i<=Math.floor(x1/CELL);i++){
    const id=key(i,j),list=index.get(id);if(list)list.push(entry);else index.set(id,[entry]);
  }
}
function segmentDistance(x,z,a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1],u=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x-a[0]-dx*u,z-a[1]-dz*u);
}
export function parisPavement(){
  const faces=new Map(),solids=new Map();
  function triangle(a,b,c){
    const bx=b[0]-a[0],bz=b[2]-a[2],cx=c[0]-a[0],cz=c[2]-a[2],det=bx*cz-bz*cx;if(Math.abs(det)<.00001)return;
    const ab=Math.hypot(bx,bz),ac=Math.hypot(cx,cz),bc=Math.hypot(bx-cx,bz-cz),area=Math.abs(det);
    const tri={ax:a[0],az:a[2],y:a[1],bx:bx/det,bz:bz/det,cx:cx/det,cz:cz/det,dy1:b[1]-a[1],dy2:c[1]-a[1],edge0:ac/area,edge1:ab/area,edge2:bc/area,
      low:Math.min(a[1],b[1],c[1])-.17,high:Math.max(a[1],b[1],c[1])+.17};
    put(faces,Math.min(a[0],b[0],c[0])-MARGIN,Math.min(a[2],b[2],c[2])-MARGIN,Math.max(a[0],b[0],c[0])+MARGIN,Math.max(a[2],b[2],c[2])+MARGIN,tri);
  }
  function quad(a,b,c,d){triangle(a,b,d);triangle(b,c,d);}
  function barrier(a,b,width){const line=[[a[0],a[2]],[b[0],b[2]]];const r=width+MARGIN;
    put(solids,Math.min(a[0],b[0])-r,Math.min(a[2],b[2])-r,Math.max(a[0],b[0])+r,Math.max(a[2],b[2])+r,{line,width});}
  function building(ring){const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
    put(solids,Math.min(...xs)-MARGIN,Math.min(...zs)-MARGIN,Math.max(...xs)+MARGIN,Math.max(...zs)+MARGIN,{ring});}
  function floorAt(x,z,margin=0){
    const local=faces.get(key(Math.floor(x/CELL),Math.floor(z/CELL)));if(!local)return -Infinity;
    let h=-Infinity;for(const t of local){
      const dx=x-t.ax,dz=z-t.az,u=dx*t.cz-dz*t.cx,v=dz*t.bx-dx*t.bz;
      if(u < -margin*t.edge0-.00002||v < -margin*t.edge1-.00002||1-u-v < -margin*t.edge2-.00002)continue;
      h=Math.max(h,Math.min(t.high,Math.max(t.low,t.y+t.dy1*u+t.dy2*v)));
    }return h;
  }
  function blocked(x,z,padding){
    const local=solids.get(key(Math.floor(x/CELL),Math.floor(z/CELL)));if(!local)return false;
    for(const obstacle of local){
      if(obstacle.line){if(segmentDistance(x,z,...obstacle.line)<obstacle.width+padding)return true;continue;}
      const ring=obstacle.ring;let inside=false;
      for(let i=0;i<ring.length;i++){
        const a=ring[i],b=ring[(i+1)%ring.length];if(segmentDistance(x,z,a,b)<padding)return true;
        if((a[1]>z)!==(b[1]>z)&&x<a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]))inside=!inside;
      }if(inside)return true;
    }return false;
  }
  function finish(underlay){
    const surface=(x,z)=>{const h=floorAt(x,z);if(Number.isFinite(h))return h;
      // The physics patch has 0.625 m vertices. Continue its edge under the
      // rail by one cell so its interpolation does not lower a grounded boot.
      const rim=floorAt(x,z,.88);return Number.isFinite(rim)?rim:underlay(x,z);};
    function allows(x,z,padding=.28){
      if(!Number.isFinite(floorAt(x,z))||blocked(x,z,padding))return false;
      return !padding||Number.isFinite(floorAt(x+padding,z))&&Number.isFinite(floorAt(x-padding,z))&&Number.isFinite(floorAt(x,z+padding))&&Number.isFinite(floorAt(x,z-padding));
    }
    return {elevated:true,allows,support:surface,cameraGround(x,z){const h=floorAt(x,z);return Number.isFinite(h)?h:underlay(x,z);}};
  }
  return {quad,barrier,building,finish};
}
