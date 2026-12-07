// Short dynamic lanyard, from the avatar's actual tie-in to the fixed line in this world.
export function makeTraverseTether(T,scene){
 const mat=new T.MeshStandardMaterial({color:0xb48553,roughness:.93}),g=new T.CylinderGeometry(.007,.007,1,5);
 const mesh=new T.InstancedMesh(g,mat,5),up=new T.Vector3(0,1,0),m=new T.Object3D(),a=new T.Vector3(),b=new T.Vector3(),v=new T.Vector3(),prev=new T.Vector3(),p=new T.Vector3();mesh.visible=false;mesh.frustumCulled=false;mesh.name='系在安全带主锁的个人保护绳';scene.add(mesh);
 return {update(climber,line,rule,ground,surface,zoom,workingClip){
  mesh.visible=!!(line&&rule&&zoom<120);if(!mesh.visible)return;
  const origin=climber.getAttachmentAnchors?.()?.harness?.position;if(!origin){mesh.visible=false;return;}a.fromArray(origin);
  const q=rule.at(line.at),shape=rule.gates.find(g=>g.id===line.id),bridge=shape.kind==='bridge';
  const offset=bridge?.53:shape.aux?.37:shape.kind==='ridge'?.58:.04,px=q.x+Math.cos(q.yaw)*offset,pz=q.z-Math.sin(q.yaw)*offset;
  b.set(px,bridge?(surface.bridgeSupport(q.x,q.z)??ground(q.x,q.z))+.94:ground(px,pz)+.12,pz);
  if(workingClip)b.fromArray(workingClip);
  if(a.distanceTo(b)>2.15){mesh.visible=false;return;}prev.copy(a);
  for(let i=0;i<5;i++){const t=(i+1)/5;p.lerpVectors(a,b,t);p.y-=.13*4*t*(1-t);v.subVectors(p,prev);const len=v.length();m.position.addVectors(prev,p).multiplyScalar(.5);m.quaternion.setFromUnitVectors(up,v.normalize());m.scale.set(1,len,1);m.updateMatrix();mesh.setMatrixAt(i,m.matrix);prev.copy(p);}
  mesh.instanceMatrix.needsUpdate=true;
 },dispose(){scene.remove(mesh);mesh.dispose();mat.dispose();g.dispose();}};
}
