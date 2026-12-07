// Move the original PR7 capsule on the very same triangles shown under the boots.
// Coordinates stay in absolute East/height/South metres. Sliding the contact window never moves the player.
import {GlacierWalker,loadPhysics} from './snow-field-physics.mjs?build=khumbu-stride-31';
const STEP=.625,COUNT=97,HALF=(COUNT-1)*STEP*.5,STRIDE=10;
function contactPatch(sample,substrate,x,z,vertices){
 const minX=Math.round(x/STRIDE)*STRIDE-HALF,minZ=Math.round(z/STRIDE)*STRIDE-HALF;
 const a=vertices||new Float32Array(COUNT*COUNT*3);const ind=vertices?null:new Uint32Array((COUNT-1)**2*6);
 for(let j=0;j<COUNT;j++)for(let i=0;i<COUNT;i++){const k=(j*COUNT+i)*3,px=minX+i*STEP,pz=minZ+j*STEP;
  const edge=Math.min(i,j,COUNT-1-i,COUNT-1-j)*STEP,t=Math.min(1,edge/10),w=t*t*(3-2*t),local=sample(px,pz);
  a[k]=px;a[k+1]=w>=1?local:substrate(px,pz)*(1-w)+local*w;a[k+2]=pz;
  if(ind&&i+1<COUNT&&j+1<COUNT){const t=(j*(COUNT-1)+i)*6,b=j*COUNT+i;ind.set([b,b+COUNT,b+1,b+1,b+COUNT,b+COUNT+1],t);}
 }
 return {a,ind,minX,minZ,maxX:minX+2*HALF,maxZ:minZ+2*HALF};
}
export async function makeCwmContact(T,scene,material,sample,substrate,spawn,prepareRegion){
 prepareRegion?.(spawn[0],spawn[2]);
 const R=await loadPhysics();let patch=contactPatch(sample,substrate,spawn[0],spawn[2]),paused=false,steps=0,recenters=0,destroyed=false;
 const motor=new GlacierWalker(patch.a,patch.ind,spawn);let terrainCollider=null;
 const walls=[];motor.world.forEachCollider(c=>{if(c.parent()!==null)return;if(c.shape.type===R.ShapeType.Cuboid)walls.push(c);else terrainCollider=c;});
 if(walls.length!==4||!terrainCollider){motor.free();throw Error('无法载入原雪地接触面');}
 walls.forEach(c=>motor.world.removeCollider(c,true));
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(patch.a,3).setUsage(T.DynamicDrawUsage));geo.setIndex(new T.BufferAttribute(patch.ind,1));geo.computeVertexNormals();geo.computeBoundingSphere();
 // The regular boot patch can cross a crease in a larger mapped triangle between its boundary samples.
 // A narrow downward seam closes that subpixel opening on oblique views; it is not a second walkable surface.
 const edge=[];for(let i=0;i<COUNT-1;i++)edge.push(i);
 for(let j=0;j<COUNT-1;j++)edge.push(j*COUNT+COUNT-1);
 for(let i=COUNT-1;i>0;i--)edge.push((COUNT-1)*COUNT+i);
 for(let j=COUNT-1;j>0;j--)edge.push(j*COUNT);
 const skirtGeometry=new T.BufferGeometry(),N=edge.length,sp=new Float32Array(N*6),sn=new Float32Array(N*6),si=[];
 for(let i=0;i<N;i++){let a=i*2,b=((i+1)%N)*2;si.push(a,a+1,b,b,a+1,b+1,b,a+1,a,b+1,a+1,b);}
 skirtGeometry.setIndex(si);skirtGeometry.setAttribute('position',new T.BufferAttribute(sp,3));skirtGeometry.setAttribute('normal',new T.BufferAttribute(sn,3));
 const seal=new T.Mesh(skirtGeometry,material);seal.name='Matched boundary of walking surface';seal.receiveShadow=true;
 function syncSeam(){const normals=geo.attributes.normal.array;
 for(let i=0;i<N;i++){const from=edge[i]*3,to=i*6;for(let k=0;k<3;k++){sp[to+k]=patch.a[from+k];sp[to+3+k]=sp[to+k]-(k===1?6.5:0);sn[to+k]=sn[to+3+k]=normals[from+k];}}
 skirtGeometry.attributes.position.needsUpdate=skirtGeometry.attributes.normal.needsUpdate=true;skirtGeometry.computeBoundingSphere();}
 syncSeam();scene.add(seal);
 const mesh=new T.Mesh(geo,material);mesh.name='Cwm measured boot surface';mesh.receiveShadow=true;scene.add(mesh);
 let position=spawn.slice(),grounded=false,contacts=0,simulatedSeconds=0,wallPatch=null,wallRegistration=null,groundAppearance=null;
 function installWallFooting(field,enabled){
  if(!field||wallPatch||wallRegistration)return;
  wallRegistration={field,enabled};prepareWall(position[0],position[2]);
 }
 function prepareWall(x,z){
  if(!wallRegistration)return;
  const {field,enabled}=wallRegistration,{minX,maxX,minZ,maxZ}=field.bounds;
  if(x<minX-35||x>maxX+35||z<minZ-35||z>maxZ+35)return;
  wallRegistration=null;
  // The boot window slides by multiples of 10 m, exactly 16 grid cells. Even
  // before visiting the wall its local substrate can be reconstructed exactly.
  const posts=new Map();
  function post(i,j){const key=i+'/'+j;if(!posts.has(key))posts.set(key,Math.fround(sample(i*STEP,j*STEP)));return posts.get(key);}
  const data=field.build((x,z)=>{
   const u=x/STEP,v=z/STEP,i=Math.floor(u),j=Math.floor(v),dx=u-i,dz=v-j;
   const b=post(i+1,j),c=post(i,j+1);
   if(dx+dz<=1){const a=post(i,j);return a+(b-a)*dx+(c-a)*dz;}
   const d=post(i+1,j+1);return d+(c-d)*(1-dx)+(b-d)*(1-dz);
  });
  if(!data)return;
  const ice=new T.BufferGeometry(),tint=new T.BufferGeometry();
  ice.setAttribute('position',new T.BufferAttribute(data.positions,3));ice.setIndex(new T.BufferAttribute(data.indices,1));
  ice.computeVertexNormals();ice.computeBoundingSphere();
  tint.setAttribute('position',ice.getAttribute('position'));tint.setAttribute('normal',ice.getAttribute('normal'));
  tint.setAttribute('color',new T.BufferAttribute(data.colors,4));tint.setIndex(new T.BufferAttribute(data.tintIndices,1));tint.computeBoundingSphere();
  const iceMat=new T.MeshStandardMaterial({vertexColors:true,transparent:true,alphaTest:.01,depthWrite:false,roughness:.81,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const snow=new T.Mesh(ice,groundAppearance?.(field.bounds)??material),wear=new T.Mesh(tint,iceMat),patchGroup=new T.Group();
  snow.receiveShadow=wear.receiveShadow=true;patchGroup.name='洛子壁 · 前人踢出的深脚窝和高冰沿';patchGroup.add(snow,wear);scene.add(patchGroup);
  const collider=motor.world.createCollider(R.ColliderDesc.trimesh(data.positions,data.indices,R.TriMeshFlags.FIX_INTERNAL_EDGES));
  wallPatch={field,enabled,mesh:patchGroup,snow,ice,tint,iceMat,collider};syncWall();
  const h=wallPatch.active?field.sample(position[0],position[2]):null;
  if(h!==null){
   position=[position[0],h+.013,position[2]];
   motor.body.setTranslation({x:position[0],y:position[1]+motor.footOffset,z:position[2]},true);
   motor.vy=0;motor.accumulator=0;grounded=true;
  }
 }
 function syncWall(){
  if(!wallPatch)return;
  const active=wallPatch.enabled();
  if(wallPatch.active===active)return;
  wallPatch.active=active;wallPatch.mesh.visible=active;wallPatch.collider.setEnabled(active);
  updateTerrainShape();
 }
 function wallSupport(x,z){
  if(!wallPatch?.active)return null;
  const h=wallPatch.field.sample(x,z);if(h===null)return null;
  const ray=new R.Ray({x,y:h+.40,z},{x:0,y:-1,z:0});
  const hit=wallPatch.collider.castRay(ray,.65,true);
  return Number.isFinite(hit)&&hit>=0?h+.40-hit:null;
 }
 function updateTerrainShape(){
  let indices=patch.ind;
  const area=wallPatch?.active&&wallPatch.field.bounds;
  // Replace whole boot-grid cells. The high-detail tile meets their four edges
  // exactly. There is no old floor filling the sockets under the climber.
  if(area&&area.maxX>patch.minX&&area.minX<patch.maxX&&area.maxZ>patch.minZ&&area.minZ<patch.maxZ){
   const outside=[];
   for(let j=0;j<COUNT-1;j++)for(let i=0;i<COUNT-1;i++){
    const x=patch.minX+(i+.5)*STEP,z=patch.minZ+(j+.5)*STEP;
    if(x>area.minX&&x<area.maxX&&z>area.minZ&&z<area.maxZ)continue;
    const n=6*(j*(COUNT-1)+i);outside.push(indices[n],indices[n+1],indices[n+2],indices[n+3],indices[n+4],indices[n+5]);
   }
   indices=Uint32Array.from(outside);
  }
  if(geo.index.array!==indices)geo.setIndex(new T.BufferAttribute(indices,1));
  terrainCollider.setShape(new R.TriMesh(patch.a,indices,R.TriMeshFlags.FIX_INTERNAL_EDGES));
 }
 function recenter(x,z){
  prepareWall(x,z);
  syncWall();
  if(Math.abs(x-(patch.minX+HALF))<15&&Math.abs(z-(patch.minZ+HALF))<15)return false;
  prepareRegion?.(x,z);
  const next=contactPatch(sample,substrate,x,z,patch.a);
  Object.assign(patch,{minX:next.minX,minZ:next.minZ,maxX:next.maxX,maxZ:next.maxZ});
  updateTerrainShape();
  geo.attributes.position.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();syncSeam();recenters++;return true;
 }
 function support(x,z){
  if(wallPatch?.active){const foot=wallPatch.field.sample(x,z);if(foot!==null)return foot;}
  const u=(x-patch.minX)/STEP,v=(z-patch.minZ)/STEP;
  if(u<0||v<0||u>=COUNT-1||v>=COUNT-1)return sample(x,z);
  const i=Math.floor(u),j=Math.floor(v),fx=u-i,fz=v-j,idx=(i+j*COUNT)*3+1;
  const a=patch.a[idx],b=patch.a[idx+3],c=patch.a[idx+COUNT*3],d=patch.a[idx+(COUNT+1)*3];
  return fx+fz<=1?a+(b-a)*fx+(c-a)*fz:d+(c-d)*(1-fx)+(b-d)*(1-fz);
 }
 function move(dx,dz,dt,allowStep){if(paused||destroyed||dt<=0||dt>.10001)return position.slice();
  recenter(position[0],position[2]);const r=motor.step(dx,dz,dt,allowStep);simulatedSeconds=r.simulatedSeconds;
  position=[r.x,r.y,r.z];grounded=r.grounded;contacts=r.contacts;steps+=r.simulated?1:0;return position.slice();}
 for(let i=0;i<30;i++)move(0,0,1/60);
 function standAt(px,pz){if(destroyed)throw Error('已离开现场');recenter(px,pz);motor.reset([px,support(px,pz),pz],.06);const was=paused;paused=false;position=[px,support(px,pz),pz];for(let k=0;k<30;k++)move(0,0,1/60);paused=was;return position.slice();}
 // Movement along a witnessed fixed support. Input supplies a short metric step, never a station teleport.
 function attachedStep(x,z,height,dt){if(paused||destroyed||dt<=0||dt>.1001)return position.slice();
  const d=Math.hypot(x-position[0],z-position[2]);if(d>Math.max(.065,dt*3.5)){const t=Math.max(.065,dt*3.5)/d;x=position[0]+(x-position[0])*t;z=position[2]+(z-position[2])*t;}
  recenter(x,z);const h=height(x,z);if(!Number.isFinite(h))return position.slice();
  const py=h+motor.footOffset+.013;motor.body.setNextKinematicTranslation({x,y:py,z});motor.world.step();motor.vy=0;motor.accumulator=0;position=[x,py-motor.footOffset,z];grounded=true;contacts=1;steps++;simulatedSeconds=dt;return position.slice();}
 return {move,support,mesh,seal,patch,installWallFooting,wallSupport,setGroundAppearance(resolve){groundAppearance=resolve;if(wallPatch)wallPatch.snow.material=resolve(wallPatch.field.bounds);},setMaterial(next){if(next&&mesh.material!==next){mesh.material=seal.material=next;if(wallPatch&&!groundAppearance)wallPatch.snow.material=next;}},standAt,setTestPosition:standAt,attachedStep,get position(){return position.slice();},get stats(){return {steps,recenters,grounded,contacts,simulated:simulatedSeconds>0,simulatedSeconds};},
  pause(){paused=true;motor.accumulator=0;},resume(){paused=false;motor.accumulator=0;},dispose(){if(destroyed)return;destroyed=true;motor.free();scene.remove(mesh,seal);geo.dispose();skirtGeometry.dispose();
   if(wallPatch){scene.remove(wallPatch.mesh);wallPatch.ice.dispose();wallPatch.tint.dispose();wallPatch.iceMat.dispose();wallPatch.field.release();wallPatch=null;}}};
}

