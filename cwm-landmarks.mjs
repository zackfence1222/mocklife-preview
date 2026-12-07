import {routeAt} from './cwm-walk-state.mjs';
import {makeKhumbuShelter} from './khumbu-camp.mjs';
export function dressCwm(T,scene,route,height){
 const group=new T.Group();scene.add(group);
 const tents=[];const start=route[0],dest=route.at(-1),direction=Math.atan2(dest.x-start.x,dest.z-start.z);
 // Human-scale rendered expeditions fixtures are set dressing, not a claim about present-day rope/tent coordinates.
 for(const [ox,oz,b] of [[-5,-4,.35],[-12,-1,.82],[-9,7,1.37]]){
  const cx=start.x+ox,cz=start.z+oz,cy=height(cx,cz);
  const ax=Math.cos(b)*1.1,az=Math.sin(b)*1.1,fx=-Math.sin(b)*1.45,fz=Math.cos(b)*1.45;
  for(const [along,across,up] of [[-1,-1,0],[-1,1,0],[-1,0,1.26],[1,-1,0],[1,1,0],[1,0,1.26]]){
   const x=cx+along*fx+across*ax,z=cz+along*fz+across*az;tents.push(x,up?cy+up:height(x,z),z);
  }
 }
 const shelter=makeKhumbuShelter(T,scene,{vertices:tents},height);
 const shaftG=new T.CylinderGeometry(.013,.020,1.27,5),shaftM=new T.MeshStandardMaterial({color:0x938470,roughness:.91});
 const fabricG=new T.BufferGeometry();fabricG.setAttribute('position',new T.Float32BufferAttribute([0,0,0,.15,-.011,.029,.235,-.069,.014,.12,-.089,.045,0,-.092,0],3));fabricG.setIndex([0,4,1,1,4,3,1,3,2]);fabricG.computeVertexNormals();const flagM=new T.MeshStandardMaterial({color:0xbc752a,roughness:.9,side:T.DoubleSide});
 const stations=[6,31,73];for(let s=148;s<dest.stationM;s+=78)stations.push(s);stations.push(dest.stationM);
 const poles=new T.InstancedMesh(shaftG,shaftM,stations.length),flags=new T.InstancedMesh(fabricG,flagM,stations.length);
 const dummy=new T.Object3D();for(let k=0;k<stations.length;k++){
  const s=stations[k],p=routeAt(route,s),q=routeAt(route,s===dest.stationM?s-1:s+1);
  const a=Math.atan2(q.x-p.x,q.z-p.z);const x=p.x+Math.cos(a)*1.85,z=p.z-Math.sin(a)*1.85,h=height(x,z);dummy.position.set(x,h+.635,z);dummy.rotation.set(0,direction,.018*Math.sin(k));dummy.updateMatrix();poles.setMatrixAt(k,dummy.matrix);
  dummy.position.y=h+1.22;dummy.rotation.y=a+.9;dummy.updateMatrix();flags.setMatrixAt(k,dummy.matrix);
 }
 poles.castShadow=true;flags.castShadow=true;group.add(poles,flags);
 return {dispose(){scene.remove(group,shelter);group.clear();shaftG.dispose();shaftM.dispose();fabricG.dispose();flagM.dispose();poles.dispose();flags.dispose();shelter.traverse(o=>{o.geometry?.dispose();for(const m of o.material?[o.material].flat():[]){m.map?.dispose();m.dispose();}});}};
}

