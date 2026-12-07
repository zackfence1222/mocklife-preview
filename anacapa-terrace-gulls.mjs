import {restingGull} from './anacapa-west-point.mjs';
import {routeFrame} from './trail-route.mjs';
import {trailSun} from './trail-sky.mjs';

// Adult western gulls loaf on the island's open terraces. These particular
// individuals, positions and behaviours are reconstructed, including in silence.
export function terraceGulls(T, root, route, sample) {
  const flock=new T.Group(), template=restingGull(T,true);
  root.add(flock);
  const birds=[];
  const sun=trailSun(T,'anacapa-crossing');
  const points=[], colors=[], triangles=[];
  const spots=[[738,-2.2,.32,0],[741.5,-3.7,-1.27,14],[753,2.1,2.34,27],[754.4,3.6,.8,7]];
  for (const [station,side,bearing,offset] of spots) {
    const p=routeFrame(route,station,side);
    const bird=template.clone();
    bird.position.set(p.x,sample(p.x,p.z)+.006,p.z);
    bird.rotation.y=p.yaw+bearing;
    flock.add(bird);
    birds.push({bird,offset,yaw:bird.rotation.y});
    // Transparent feathered contact follows the DEM and the same sun as the visitor.
    const x=p.x-.23*sun.x/sun.y, z=p.z-.23*sun.z/sun.y, first=points.length/3;
    points.push(x,sample(x,z)+.017,z); colors.push(.09,.075,.05,.38);
    for(let i=0;i<=16;i++){
      const angle=i*Math.PI/8;
      const sx=x+.17*Math.cos(angle)*Math.cos(bird.rotation.y)+.35*Math.sin(angle)*Math.sin(bird.rotation.y);
      const sz=z-.17*Math.cos(angle)*Math.sin(bird.rotation.y)+.35*Math.sin(angle)*Math.cos(bird.rotation.y);
      points.push(sx,sample(sx,sz)+.017,sz);colors.push(.09,.075,.05,0);
      if(i)triangles.push(first,first+i,first+i+1);
    }
  }
  const shade=new T.BufferGeometry();
  shade.setAttribute('position',new T.Float32BufferAttribute(points,3));
  shade.setAttribute('color',new T.Float32BufferAttribute(colors,4));shade.setIndex(triangles);
  const ink=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide});
  flock.add(new T.Mesh(shade,ink));
  const origin=birds[0].bird.position;
  return {
    update({elapsed,foot,zoom}){
      flock.visible=zoom<100&&Math.hypot(foot[0]-origin.x,foot[2]-origin.z)<90;
      if(!flock.visible)return;
      for(const {bird,yaw,offset} of birds){
        const t=elapsed+offset, cycle=t%23, grooming=T.MathUtils.smoothstep(cycle,3,5)*(1-T.MathUtils.smoothstep(cycle,10,12));
        bird.morphTargetInfluences[0]=grooming*(.88+.12*Math.sin(t*3.8));
        bird.rotation.y=yaw+.12*Math.sin(t*.38)+.06*Math.sin(t*.93+offset);
      }
    },
    dispose(){flock.removeFromParent();template.geometry.dispose();template.material.dispose();shade.dispose();ink.dispose();}
  };
}
