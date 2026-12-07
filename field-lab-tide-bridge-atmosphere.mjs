// Two local fabric telltales and windblown grains on the existing bridge.
// No collision surface, player pose, independent clock, RAF or texture is added.
export function createTideBridgeAtmosphere(T,scene,site,ground,{lowPower=false}={}){
 const group=new T.Group(),markers=[];scene.add(group);
 const f=new T.Vector3(...site.localFrame.forward),r=new T.Vector3(...site.localFrame.right);
 const world=(u,y,v)=>new T.Vector3(...site.localFrame.origin).addScaledVector(r,u).addScaledVector(f,v).setY(y);
 const metal=new T.MeshStandardMaterial({color:0x666e6b,roughness:.85}),fabric=new T.MeshStandardMaterial({color:0xbba268,side:T.DoubleSide,roughness:1});
 for(const v of [-.20,site.lengthM+.20]){
  const p=world(-.68,0,v),h=ground(p.x,p.z)??(v<0?site.entryHeightM:site.exitHeightM);p.y=h;
  const pole=new T.Mesh(new T.CylinderGeometry(.018,.023,1.32,6),metal);pole.position.copy(p);pole.position.y+=.66;group.add(pole);
  const pivot=new T.Group();pivot.position.copy(p);pivot.position.y+=1.17;group.add(pivot);
  const geometry=new T.PlaneGeometry(.62,.19,8,2);geometry.translate(.31,0,0);
  const rest=geometry.attributes.position.array.slice(),mesh=new T.Mesh(geometry,fabric);pivot.add(mesh);markers.push({pivot,geometry,rest});
 }
 const count=lowPower?64:96,data=new Float32Array(count*6),seed=Array.from({length:count},(_,i)=>[(i*.61803398875)%1,(i*.38196601125+.31)%1,(i*.7548776662+.17)%1]);
 const grainsGeometry=new T.BufferGeometry();grainsGeometry.setAttribute('position',new T.BufferAttribute(data,3));
 const grainsMaterial=new T.LineBasicMaterial({color:0xe0e5dc,transparent:true,opacity:0,depthWrite:false});
 const grains=new T.LineSegments(grainsGeometry,grainsMaterial);grains.frustumCulled=false;group.add(grains);
 let report={active:false};
 const wrap=(v,n)=>((v%n)+n)%n;
 return {group,update(signal,flow,clock,visible){
  const wind=signal?.windMps??0,strength=Math.min(1,Math.abs(wind)/24);group.visible=visible&&!!signal;if(!group.visible){report={active:false};return;}
  const angle=Math.atan2(-flow.world.z,flow.world.x);
  for(const marker of markers){
   marker.pivot.rotation.y=angle;const a=marker.geometry.attributes.position;
   for(let i=0;i<a.count;i++){
    const u=marker.rest[i*3]/.62;
    a.setXYZ(i,marker.rest[i*3]*(.38+.62*strength),marker.rest[i*3+1]-(1-strength)*u*.30,Math.sin(u*8-clock*(2+strength*8))*u*(.10-strength*.065));
   }
   a.needsUpdate=true;marker.geometry.computeVertexNormals();
  }
  grainsMaterial.opacity=.04+strength*.30;grains.visible=strength>.18;
  for(let i=0;i<count;i++){
   const [a,b,c]=seed[i],u=wrap(a*3.8+clock*wind*.12,3.8)-1.9,v=b*(site.lengthM+2)-1;
   const p=world(u,0,v),deck=site.entryHeightM+(site.exitHeightM-site.entryHeightM)*Math.max(0,Math.min(1,v/site.lengthM));
   p.y=(v>0&&v<site.lengthM&&Math.abs(u)<.38?deck:(ground(p.x,p.z)??deck))+.06+c*.16;
   const tail=r.clone().multiplyScalar(Math.sign(wind)*(.06+strength*.13));p.toArray(data,i*6);p.clone().sub(tail).toArray(data,i*6+3);
  }
  grainsGeometry.attributes.position.needsUpdate=true;
  report={active:true,kind:'same-clock-fabric-and-ground-grains',phase:signal.phase,windMps:wind,markers:markers.length,maxGrains:count,maxHeightAboveSupportM:.22,precipitation:false};
 },stats:()=>({...report}),dispose(){group.removeFromParent();for(const m of markers)m.geometry.dispose();grainsGeometry.dispose();grainsMaterial.dispose();metal.dispose();fabric.dispose();}};
}
