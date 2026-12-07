// A coarse XY index of actual trunk/log capsules. The camera reads nearby cells,
// never scans the forest meshes or narrows the player's allowed viewing angle.
export function forestCameraIndex(){
  const grid=new Map(),bin=9,cell=(i,j)=>i*32768+j;
  return {
    add(a,b,r){
      const d=b.map((n,i)=>n-a[i]),length2=d.reduce((x,y)=>x+y*y,0)||1,obj={a,d,length2,r};
      for(let i=Math.floor((Math.min(a[0],b[0])-r)/bin);i<=Math.floor((Math.max(a[0],b[0])+r)/bin);i++)
      for(let j=Math.floor((Math.min(a[2],b[2])-r)/bin);j<=Math.floor((Math.max(a[2],b[2])+r)/bin);j++){
        const k=cell(i,j);let bucket=grid.get(k);if(!bucket)grid.set(k,bucket=[]);bucket.push(obj);}
    },
    clear(){grid.clear();},
    clearance(foot,eye,reach){
      if(!grid.size || reach<.22 || reach>32)return 1;
      const start=[foot[0],foot[1]+1.54,foot[2]],delta=[eye.x-start[0],eye.y-start[1],eye.z-start[2]];
      const len=Math.hypot(...delta);if(len<.24)return 1;
      const margin=Math.min(1.20,.55+reach*.085);
      const near=new Set();
      for(let i=Math.floor((Math.min(start[0],eye.x)-margin)/bin);i<=Math.floor((Math.max(start[0],eye.x)+margin)/bin);i++)
      for(let j=Math.floor((Math.min(start[2],eye.z)-margin)/bin);j<=Math.floor((Math.max(start[2],eye.z)+margin)/bin);j++){
        const objs=grid.get(cell(i,j));if(objs)for(const obj of objs)near.add(obj);}
      if(!near.size)return 1;
      const samples=Math.ceil(len/.23),step=1/samples;
      for(let n=1;n<=samples;n++){
        const f=n*step,x=start[0]+delta[0]*f,y=start[1]+delta[1]*f,z=start[2]+delta[2]*f;
        for(const o of near){
          const px=x-o.a[0],py=y-o.a[1],pz=z-o.a[2];
          const t=Math.max(0,Math.min(1,(px*o.d[0]+py*o.d[1]+pz*o.d[2])/o.length2));
          // The padded eye volume also protects the near clipping plane when viewed at a tangent.
          if((px-t*o.d[0])**2+(py-t*o.d[1])**2+(pz-t*o.d[2])**2<(o.r+margin)**2)return Math.max(.10,(n-1)*step-.17/len);
        }
      }
      return 1;
    }
  };
}
