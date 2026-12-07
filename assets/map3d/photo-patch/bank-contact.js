import * as T from '../vendor/three.module.js';
// Small inferred snow bearing surfaces at the ladder ends, mapped from the same source photo.
export function addBankContacts(scene,bridge,meta,texture,floor,shadowMaterial){
 const rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(...meta.groundNormal),new T.Vector3(0,1,0)).invert(),origin=new T.Vector3(...meta.origin),patches=[];
 bridge.updateMatrixWorld(true);
 for(const sign of [-1,1]){
  const pos=[],uv=[],indices=[],N=20;
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
   const x=(i/N-.5)*1.0,z=sign*1.5+(j/N-.5)*.36,world=bridge.localToWorld(new T.Vector3(x,0,z)),h=floor(world.x,world.z);const railY=bridge.localToWorld(new T.Vector3(x,.05+meta.bridge.slope*z+(meta.bridge.crossSlope||0)*x,z)).y-.002,base=h??world.y,weight=Math.max(Math.exp(-Math.pow((x-.32)/.14,2)),Math.exp(-Math.pow((x+.32)/.14,2)))*Math.exp(-Math.pow((z-sign*1.5)/.10,2));world.y=Math.min(railY,base+.001+Math.min(.05,Math.max(0,railY-base))*weight);pos.push(...world.toArray());
   const q=world.clone().applyQuaternion(rotation).add(origin);uv.push(meta.intrinsics[0][0]*q.x/-q.z+.5,meta.intrinsics[1][1]*q.y/-q.z+.5);
  }
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=j*(N+1)+i;indices.push(a,a+N+1,a+1,a+1,a+N+1,a+N+2);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
  const patch=new T.Mesh(g,new T.MeshBasicMaterial({map:texture,toneMapped:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));patch.renderOrder=1;scene.add(patch);const shadow=new T.Mesh(g,shadowMaterial());shadow.receiveShadow=true;shadow.renderOrder=3;scene.add(shadow);patches.push(patch,shadow);
 }
 return {setVisible(v){for(const p of patches)p.visible=v;}};
}