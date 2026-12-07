import {summitEdgeM} from './summit-registration-surface.mjs';

// A road-width source triangle can span several of the old walking window's
// 62.5 cm cells, while bootprints and grooves can be smaller than one cell.
// Read the actual rendered triangles for soles and camera clearance. The
// capsule, session odometer and horizontal locomotion still use the physics world.
const halfBins=32+24+(summitEdgeM-32)/2,side=2*halfBins;
function bin(x) {
  const r=Math.abs(x);
  const offset=r<8?4*r:r<32?32+r-8:56+(r-32)/2;
  return Math.max(0,Math.min(side-1,Math.floor(halfBins+Math.sign(x)*offset)));
}

// mesh is the local Summit_Crown AFTER joinWalkingSurface updates its vertices.
// Released by dropping the returned function when its scene is disposed.
export function createSummitDrawnSurface(mesh,placement) {
  const {position}=mesh.geometry.attributes,indices=mesh.geometry.index.array;
  const vertices=position.isInterleavedBufferAttribute?null:position.array;
  const x=i=>vertices?vertices[3*i]:position.getX(i);
  const y=i=>vertices?vertices[3*i+1]:position.getY(i);
  const z=i=>vertices?vertices[3*i+2]:position.getZ(i);
  const bins=side*side,starts=new Uint32Array(bins+1);
  function assign(store){
    for(let face=0;face<indices.length;face+=3){
      const a=indices[face],b=indices[face+1],c=indices[face+2];
      const l=Math.min(x(a),x(b),x(c)),r=Math.max(x(a),x(b),x(c));
      const n=Math.min(z(a),z(b),z(c)),s=Math.max(z(a),z(b),z(c));
      if(r< -summitEdgeM||l>summitEdgeM||s< -summitEdgeM||n>summitEdgeM)continue;
      const x0=bin(l),x1=bin(r),z0=bin(n),z1=bin(s);
      for(let row=z0;row<=z1;row++)for(let col=x0;col<=x1;col++)store(row*side+col,face);
    }
  }
  assign(i=>starts[i+1]++);
  for(let i=0;i<bins;i++)starts[i+1]+=starts[i];
  const faces=new Uint32Array(starts[bins]),write=starts.slice(0,-1);
  assign((i,face)=>{faces[write[i]++]=face;});
  let recent=-1;
  function intersect(face,px,pz) {
    const a=indices[face],b=indices[face+1],c=indices[face+2];
    const ax=x(a),az=z(a),bx=x(b)-ax,bz=z(b)-az,cx=x(c)-ax,cz=z(c)-az;
    const det=bx*cz-bz*cx;
    if(Math.abs(det)<1e-12)return NaN;
    const dx=px-ax,dz=pz-az,u=(dx*cz-dz*cx)/det,v=(bx*dz-bz*dx)/det;
    if(u< -1e-7||v< -1e-7||u+v>1.0000001)return NaN;
    const h=y(a);
    return placement.y+h+u*(y(b)-h)+v*(y(c)-h);
  }
  return function drawnHeight(worldX,worldZ,fallbackWorldY){
    const px=worldX-placement.x,pz=worldZ-placement.z;
    if(px*px+pz*pz>summitEdgeM*summitEdgeM)return fallbackWorldY;
    if(recent>=0){
      const previous=intersect(recent,px,pz);
      if(Number.isFinite(previous))return previous;
    }
    const cell=bin(px)+side*bin(pz);
    for(let i=starts[cell];i<starts[cell+1];i++){
      const face=faces[i],h=intersect(face,px,pz);
      if(Number.isFinite(h)){recent=face;return h;}
    }
    return fallbackWorldY;
  };
}
