import * as T from 'three';

// Index the front triangles in the traversed strip once. The top shelf can overlap
// a cell, so the first +Z hit from the climber's side wins.
export function frontWallDepth(scene) {
  const wall = scene.children.filter(mesh => mesh.userData.photoProjection?.projection === 'wall')
    .sort((a,b) => b.geometry.attributes.position.count - a.geometry.attributes.position.count)[0];
  if (!wall) throw Error('Missing climbable ice face');
  const positions = wall.geometry.attributes.position, indices = wall.geometry.index;
  const cells = new Map(), size = .20;
  const key = (x,y) => x + 64*y;
  const cell = value => Math.floor(value / size);
  const points = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
  wall.updateWorldMatrix(true, false);
  for (let i = 0; i < indices.count; i+=3) {
    for (let k=0; k<3; k++) points[k].fromBufferAttribute(positions, indices.getX(i+k)).applyMatrix4(wall.matrixWorld);
    const [a,b,c] = points;
    const x0=Math.min(a.x,b.x,c.x), x1=Math.max(a.x,b.x,c.x);
    if (x0>1.25 || x1< -1.25) continue;
    const y0=Math.min(a.y,b.y,c.y), y1=Math.max(a.y,b.y,c.y);
    const ux=b.x-a.x, uy=b.y-a.y, vx=c.x-a.x, vy=c.y-a.y;
    const det=ux*vy-uy*vx;
    if (Math.abs(det)<1e-8) continue;
    const tri=[a.x,a.y,a.z,vy/det,-vx/det,-uy/det,ux/det,b.z-a.z,c.z-a.z];
    for(let ix=cell(x0);ix<=cell(x1);ix++) for(let iy=cell(y0);iy<=cell(y1);iy++){
      const id=key(ix,iy);
      if (!cells.has(id)) cells.set(id,[]);
      cells.get(id).push(tri);
    }
  }
  return (x,y) => {
    let z=Infinity;
    for(const [ox,oy,oz,ax,ay,bx,by,zu,zv] of cells.get(key(cell(x),cell(y))) || []) {
      const dx=x-ox, dy=y-oy, u=ax*dx+ay*dy, v=bx*dx+by*dy;
      if(u>=-1e-6 && v>=-1e-6 && u+v<=1.000001) z=Math.min(z,oz+u*zu+v*zv);
    }
    return z;
  };
}

// Rotate the hinged knee around the hip–ankle line. Both bone lengths and
// the planted ankle stay intact. A clothing envelope samples both leg segments.
export function clearKnee({hip, ankle, centre, radius, axis, sign, faceZ, strength}) {
  const pole = new T.Vector3(sign*.35, 0, .9);
  pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  const natural = centre.clone().addScaledVector(pole, radius);
  if (!strength || radius<.001) return natural;
  const outward = new T.Vector3(sign,0,-.62);
  outward.addScaledVector(axis,-outward.dot(axis)).normalize();
  const offset = new T.Vector3(), point = new T.Vector3(), knee = new T.Vector3();
  function place(t){
    offset.lerpVectors(pole,outward,t).normalize();
    return knee.copy(centre).addScaledVector(offset,radius);
  }
  const stations = [
    [hip,.40,.119],[hip,.72,.116],[hip,1,.106],
    [ankle,.67,.087],[ankle,.36,.072],
  ];
  const clears=t=>{
    place(t);
    for(const [joint,part,padding] of stations){
      point.lerpVectors(joint,knee,part);
      const margin = .020*T.MathUtils.smoothstep(point.y,3.80,4.12);
      if(faceZ(point.x,point.y)-point.z<padding+margin) return false;
      if(faceZ(point.x,point.y-.065)-point.z<Math.sqrt(Math.max(0,padding*padding-.065**2))+margin) return false;
    }
    return true;
  };
  if(clears(0)) return natural;
  let lo=0, hi=1;
  if(clears(1)){
    for(let search=0;search<8;search++){
      const mid=(hi+lo)/2;
      if(clears(mid)) hi=mid;
      else lo=mid;
    }
  }
  return place(hi*strength);
}
