// Geodetic latitude and longitude use degrees, range uses metres above WGS84.
export const R = 6378137;
const eccentricity = .00669437999014;
const radians = Math.PI / 180;
const degrees = 1 / radians;
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export const wrap = lon => ((lon + 180) % 360 + 360) % 360 - 180;
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

export function frameAt(lon, lat) {
 const l=lon*radians,p=lat*radians,c=Math.cos(p),s=Math.sin(p),a=Math.cos(l),b=Math.sin(l);
 const up=[c*a,c*b,s],east=[-b,a,0],north=[-s*a,-s*b,c],k=1/Math.sqrt(1-eccentricity*s*s);
 return {up,east,north,point:[k*up[0],k*up[1],k*(1-eccentricity)*s]};
}

export function orbitFrame(pose,width,height,shift=null) {
 const f=frameAt(pose.lon,pose.lat),d=pose.range/R;
 const eye=[f.point[0]+f.up[0]*d,f.point[1]+f.up[1]*d,f.point[2]+f.up[2]*d];
 const axes=pose.axes;
 const basis=v=>[
  f.east[0]*v[0]+f.north[0]*v[1]+f.up[0]*v[2],
  f.east[1]*v[0]+f.north[1]*v[1]+f.up[1]*v[2],
  f.east[2]*v[0]+f.north[2]*v[1]+f.up[2]*v[2],
 ];
 const ox=shift&&Number.isFinite(shift.x)?shift.x:0;
 const oy=shift&&Number.isFinite(shift.y)?shift.y:0;
 return {...f,...(axes?{east:basis(axes.right),north:basis(axes.top),up:basis(axes.back)}:{}),
  eye,focal:Math.max(width,height)*.5/Math.tan((pose.fov??60)*radians/2),width,height,ox,oy};
}

export function project(point,normal,frame) {
 const dx=point[0]-frame.eye[0],dy=point[1]-frame.eye[1],dz=point[2]-frame.eye[2];
 const depth=-(dx*frame.up[0]+dy*frame.up[1]+dz*frame.up[2]);
 const ex=dx*frame.east[0]+dy*frame.east[1]+dz*frame.east[2];
 const ny=dx*frame.north[0]+dy*frame.north[1]+dz*frame.north[2];
 const nd=dx*normal[0]+dy*normal[1]+dz*normal[2];
 return {x:frame.width*.5+(frame.ox||0)+frame.focal*ex/depth,y:frame.height*.5+(frame.oy||0)-frame.focal*ny/depth,
   visible:depth>0&&nd<0};
}

// Allocation-free fast projection for inner drag/marker loops.
export function projectFast(point,normal,frame,out) {
 const dx=point[0]-frame.eye[0],dy=point[1]-frame.eye[1],dz=point[2]-frame.eye[2];
 const depth=-(dx*frame.up[0]+dy*frame.up[1]+dz*frame.up[2]);
 const ex=dx*frame.east[0]+dy*frame.east[1]+dz*frame.east[2];
 const ny=dx*frame.north[0]+dy*frame.north[1]+dz*frame.north[2];
 const nd=dx*normal[0]+dy*normal[1]+dz*normal[2];
 out.x=frame.width*.5+(frame.ox||0)+frame.focal*ex/depth;
 out.y=frame.height*.5+(frame.oy||0)-frame.focal*ny/depth;
 out.visible=depth>0&&nd<0;
 return out;
}

function projectAtNadir(point,lon,lat,rangeOverR,focal,halfW,halfH,out) {
 const l=lon*radians,p=lat*radians,c=Math.cos(p),s=Math.sin(p),a=Math.cos(l),b=Math.sin(l);
 const ux=c*a,uy=c*b,uz=s;
 const k=1/Math.sqrt(1-eccentricity*s*s);
 const ex0=k*ux+ux*rangeOverR,ey0=k*uy+uy*rangeOverR,ez0=k*(1-eccentricity)*s+uz*rangeOverR;
 const dx=point[0]-ex0,dy=point[1]-ey0,dz=point[2]-ez0;
 const depth=-(dx*ux+dy*uy+dz*uz);
 const rx=dx*(-b)+dy*a;
 const ry=dx*(-s*a)+dy*(-s*b)+dz*c;
 out.x=halfW+focal*rx/depth;
 out.y=halfH-focal*ry/depth;
}

export function pick(pixel,frame) {
 const x=(pixel.x-(frame.width*.5+(frame.ox||0)))/frame.focal,y=((frame.height*.5+(frame.oy||0))-pixel.y)/frame.focal;
 const rx=-frame.up[0]+x*frame.east[0]+y*frame.north[0];
 const ry=-frame.up[1]+x*frame.east[1]+y*frame.north[1];
 const rz=-frame.up[2]+x*frame.east[2]+y*frame.north[2];
 const qz=1/(1-eccentricity),{eye}=frame;
 const a=rx*rx+ry*ry+rz*rz*qz;
 const b=eye[0]*rx+eye[1]*ry+eye[2]*rz*qz;
 const c=eye[0]*eye[0]+eye[1]*eye[1]+eye[2]*eye[2]*qz-1;
 const discriminant=b*b-a*c;
 if(discriminant<=0)return null;
 const t=(-b-Math.sqrt(discriminant))/a;
 if(t<=0)return null;
 const px=eye[0]+t*rx,py=eye[1]+t*ry,pz=eye[2]+t*rz;
 const nx=px,ny=py,nz=pz*qz,length=Math.hypot(nx,ny,nz);
 return {point:[px,py,pz],normal:[nx/length,ny/length,nz/length]};
}

const _base={x:0,y:0},_stepLon={x:0,y:0},_stepLat={x:0,y:0};
// Keep the picked surface point beneath the finger. Zero heap allocations on fast path.
export function anchorAt(pose,anchor,pixel,width,height,shift=null) {
 if(!anchor)return;
 const ox=shift&&Number.isFinite(shift.x)?shift.x:0;
 const oy=shift&&Number.isFinite(shift.y)?shift.y:0;
 if(pose.axes){
  for(let i=0;i<5;i++){
   const at=(lon,lat)=>project(anchor.point,anchor.normal,orbitFrame({...pose,lon,lat},width,height,shift));
   const base=at(pose.lon,pose.lat),dx=pixel.x-base.x,dy=pixel.y-base.y;
   if(Math.abs(dx)+Math.abs(dy)<.12)break;
   const h=.01,l=at(pose.lon+h,pose.lat),p=at(pose.lon,pose.lat+h);
   const xx=l.x-base.x,xy=p.x-base.x,yx=l.y-base.y,yy=p.y-base.y,det=xx*yy-xy*yx;
   if(Math.abs(det)<1e-8)break;
   pose.lon=wrap(pose.lon+clamp(h*(dx*yy-xy*dy)/det,-12,12));
   pose.lat=clamp(pose.lat+clamp(h*(xx*dy-yx*dx)/det,-12,12),-89.8,89.8);
  }
  return;
 }
 const rangeOverR=pose.range/R;
 const focal=Math.max(width,height)*.5/Math.tan((pose.fov??60)*radians/2);
 const halfW=width*.5+ox,halfH=height*.5+oy;
 for(let i=0;i<5;i++){
  projectAtNadir(anchor.point,pose.lon,pose.lat,rangeOverR,focal,halfW,halfH,_base);
  const dx=pixel.x-_base.x,dy=pixel.y-_base.y;
  if(Math.abs(dx)+Math.abs(dy)<.12)break;
  const h=.01;
  projectAtNadir(anchor.point,pose.lon+h,pose.lat,rangeOverR,focal,halfW,halfH,_stepLon);
  projectAtNadir(anchor.point,pose.lon,pose.lat+h,rangeOverR,focal,halfW,halfH,_stepLat);
  const xx=_stepLon.x-_base.x,xy=_stepLat.x-_base.x,yx=_stepLon.y-_base.y,yy=_stepLat.y-_base.y,det=xx*yy-xy*yx;
  if(Math.abs(det)<1e-8)break;
  pose.lon=wrap(pose.lon+clamp(h*(dx*yy-xy*dy)/det,-12,12));
  pose.lat=clamp(pose.lat+clamp(h*(xx*dy-yx*dx)/det,-12,12),-89.8,89.8);
 }
}
