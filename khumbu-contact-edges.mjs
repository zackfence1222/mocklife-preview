// The historical walking mesh has refined 5 × 5 islands in a coarser grid.
// Neighbours duplicate vertices. Share their normals and close only the zero-width
// vertical gaps at a transition; no foot, route, or collider vertex is moved.
export function closeContactEdges(T, description, geometry, material){
 const {size:n,bounds:b,refinement}=description;if(!refinement?.starts)return null;
 const {divisions:d,starts}=refinement,D=d+1,fineWidth=(n-1)*d+1;
 const pos=geometry.attributes.position.array,norm=geometry.attributes.normal.array;
 const groups=new Map(),outer=[],set=new Set(Object.keys(starts).map(Number));
 for(const k of set){
  const j=Math.floor(k/n),i=k-j*n,start=starts[k];
  for(let r=0;r<=d;r++) for(let c=0;c<=d;c++){
   if(r&&r<d&&c&&c<d)continue;
   const key=(j*d+r)*fineWidth+i*d+c;let members=groups.get(key);
   if(!members){members=[];groups.set(key,members);
    if((r===0||r===d)&&(c===0||c===d))members.push(k+(r===d?n:0)+(c===d?1:0));
   }
   members.push(start+r*D+c);
  }
  if(!set.has(k-n))outer.push([k,k+1,start,1]);
  if(!set.has(k+n))outer.push([k+n,k+n+1,start+D*d,1]);
  if(!set.has(k-1))outer.push([k,k+n,start,D]);
  if(!set.has(k+1))outer.push([k+1,k+n+1,start+d,D]);
 }
 for(const members of groups.values()){
  if(members.length<2)continue;let nx=0,ny=0,nz=0;
  for(const v of members){nx+=norm[v*3];ny+=norm[v*3+1];nz+=norm[v*3+2];}
  const length=Math.hypot(nx,ny,nz);if(length<1.e-5)continue;
  for(const v of members){norm[v*3]=nx/length;norm[v*3+1]=ny/length;norm[v*3+2]=nz/length;}
 }
 geometry.attributes.normal.needsUpdate=true;
 const p=[],ns=[],uv=[],ix=[];
 for(const [a,c,first,stride] of outer){
  const discrepancy=t=>pos[3*(first+t*stride)+1]-(pos[a*3+1]*(1-t/d)+pos[c*3+1]*(t/d));
  let maximum=0;for(let t=0;t<=d;t++)maximum=Math.max(maximum,Math.abs(discrepancy(t)));
  if(maximum<.004)continue;
  const start=p.length/3;
  for(let t=0;t<=d;t++){
   const v=3*(first+t*stride),f=t/d,x=pos[v],z=pos[v+2];
   p.push(x,pos[v+1],z,x,pos[a*3+1]*(1-f)+pos[c*3+1]*f,z);
   ns.push(norm[v],norm[v+1],norm[v+2],
     norm[a*3]*(1-f)+norm[c*3]*f,norm[a*3+1]*(1-f)+norm[c*3+1]*f,norm[a*3+2]*(1-f)+norm[c*3+2]*f);
   const u=(x-b.minX)/(b.maxX-b.minX),w=1-(z-b.minZ)/(b.maxZ-b.minZ);uv.push(u,w,u,w);
   if(t){const q=start+t*2;ix.push(q-2,q-1,q,q,q-1,q+1);}
  }
 }
 if(!ix.length)return null;
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(ns,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeBoundingSphere();
 const m=new T.Mesh(g,material);m.name='Joined contact edges';m.receiveShadow=true;return m;
}
