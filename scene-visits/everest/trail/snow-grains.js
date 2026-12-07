import * as T from 'three';
// Art-directed ice crust, in real metre units. These are visual grains, not
// additional surveyed features or thousands of separate rigid bodies.
export function addSnowGrains(scene,height,mask){
 let seed=4217;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const items=[];
 for(let z=-24.4;z<24.4;z+=.15)for(let x=-24.4;x<24.4;x+=.15){
  const px=x+(rand()-.5)*.14,pz=z+(rand()-.5)*.14,ix=Math.round((px+25)*4),iy=Math.round((-pz+25)*4);if(!mask[iy*201+ix])continue;
  const y=height(px,pz);if(y===null)continue;const s=.004+rand()*.009;items.push({x:px,y,z:pz,s,spin:rand()*Math.PI*2,tint:rand()});
 }
 const geometry=new T.OctahedronGeometry(1,0),material=new T.MeshStandardMaterial({color:0xe7f3f6,roughness:.78,metalness:0,envMapIntensity:.45});
 material.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvec3 grainWorld=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;float grainFade=1.-smoothstep(10.,23.,distance(cameraPosition,grainWorld));transformed*=grainFade;');};
 const mesh=new T.InstancedMesh(geometry,material,items.length),object=new T.Object3D(),color=new T.Color();
 items.forEach((p,i)=>{object.position.set(p.x,p.y+p.s*.22,p.z);object.rotation.set(.1*Math.sin(p.spin),p.spin,.15*Math.cos(p.spin));object.scale.set(p.s*(.8+p.tint*.7),p.s*(.35+p.tint*.65),p.s*(.8+p.tint*.5));object.updateMatrix();mesh.setMatrixAt(i,object.matrix);color.setRGB(.73+p.tint*.20,.83+p.tint*.13,.88+p.tint*.10);mesh.setColorAt(i,color);});
 mesh.receiveShadow=true;mesh.castShadow=false;mesh.computeBoundingSphere();scene.add(mesh);return {mesh,count:items.length,maxDiameterM:.026};
}
