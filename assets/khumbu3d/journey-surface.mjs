// Reused from MockLife Map3D/khumbu-walk-50m/dist/surface.js.
// 1m bins accelerate triangle lookup; they do not change the actual geometry.
export class MeasuredSurface{
 constructor(positions,triangles,offsets,buckets){Object.assign(this,{positions,triangles,offsets,buckets});}
 height(x,z){
  if(x< -25||x>25||z< -25||z>25)return null;
  const cell=Math.min(49,Math.floor(z+25))*50+Math.min(49,Math.floor(x+25));
  const {positions:p,triangles:f,offsets:o,buckets:b}=this;
  for(let j=o[cell];j<o[cell+1];j++){
   const k=b[j]*3,a=f[k]*3,c=f[k+1]*3,d=f[k+2]*3;
   const ax=p[a],az=p[a+2],ux=p[c]-ax,uz=p[c+2]-az,vx=p[d]-ax,vz=p[d+2]-az,px=x-ax,pz=z-az;
   const determinant=ux*vz-vx*uz;if(Math.abs(determinant)<1e-12)continue;
   const u=(px*vz-vx*pz)/determinant,v=(ux*pz-px*uz)/determinant;
   if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001)return p[a+1]+u*(p[c+1]-p[a+1])+v*(p[d+1]-p[a+1]);
  }
  return null;
 }
}
