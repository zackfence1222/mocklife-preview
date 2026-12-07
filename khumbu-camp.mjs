// Fabric over the existing six anchor points. The unchanged A-frame collider remains
// within seven centimetres of the taut fly; pegged guy-lines are decorative, not route gates.
export function makeKhumbuShelter(T,scene,data,ground){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=384;
 const ctx=canvas.getContext('2d'),px=ctx.createImageData(512,384);
 for(let y=0;y<384;y++)for(let x=0;x<512;x++){
  const u=x/511,v=1-y/383,k=(y*512+x)*4;
  const band=v<.11,edge=Math.min(u,1-u),patch=Math.max(0,1-Math.min(Math.hypot(u/.19,v/.22),Math.hypot((1-u)/.19,v/.22)));
  const fold=Math.sin(u*34+v*7)*3+Math.sin(v*56+u*9)*1.5+Math.sin(55*(v+u*.7))*Math.max(0,.34-edge)*14;
  const weave=((x%3===0)-(y%3===0))*2, fall=1.-.18*patch-.05*(1-v);
  const c=band?[57,61,58]:[207,118,49];
  for(let j=0;j<3;j++)px.data[k+j]=(c[j]+fold+weave)*fall;px.data[k+3]=255;
 }
 ctx.putImageData(px,0,0);
 function seam(a,b){ctx.lineWidth=4;ctx.strokeStyle='rgba(80,49,32,.52)';ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();ctx.strokeStyle='rgba(250,198,126,.75)';ctx.lineWidth=1;ctx.setLineDash([4,3]);ctx.stroke();ctx.setLineDash([]);}
 seam([256,0],[256,380]);seam([0,352],[256,83]);seam([511,352],[256,83]);seam([0,342],[511,342]);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;
 const fabric=new T.MeshStandardMaterial({map,roughness:.96,metalness:0,side:T.DoubleSide,envMapIntensity:.75});
 const dark=new T.MeshStandardMaterial({color:0x384246,roughness:.95,side:T.DoubleSide});
 const cordMat=new T.LineBasicMaterial({color:0xd0bf92,transparent:true,opacity:.76});
 const zipMat=new T.LineBasicMaterial({color:0x878575});
 const areas=new T.Group();let group=areas;areas.name='Expedition canvas shelters';scene.add(group);
 const V=(a)=>new T.Vector3(...a);
 function sheet(n,m,pos,material){
  const xyz=[],uv=[],idx=[];for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   xyz.push(...pos(i/n,j/m).toArray());uv.push(i/n,j/m);
   if(i<n&&j<m){const k=i+j*(n+1);idx.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1);}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  const mesh=new T.Mesh(g,material);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
 }

 for(let k=0;k<data.vertices.length;k+=18){
  const p=Array.from({length:6},(_,i)=>V(data.vertices.slice(k+3*i,k+3*i+3)));
  group=new T.Group();areas.add(group);const cords=[],zips=[];
  const origin=p[0].clone().add(p[1]).add(p[3]).add(p[4]).multiplyScalar(.25);
  group.userData.centre=origin;group.position.copy(origin);for(const v of p)v.sub(origin);
  const forward=p[5].clone().sub(p[2]);forward.y=0;forward.normalize();
  for(const side of [0,1]){
   const across=p[side].clone().sub(p[1-side]);across.y=0;across.normalize();
   sheet(9,7,(u,v)=>{
    const base=p[side].clone().lerp(p[side+3],u),ridge=p[2].clone().lerp(p[5],u);
    const billow=Math.sin(Math.PI*u)*Math.sin(Math.PI*v)*(.045+.018*Math.cos(4*Math.PI*u));
    return base.lerp(ridge,v).addScaledVector(across,billow).addScaledVector(new T.Vector3(0,1,0),.026*Math.sin(Math.PI*v));
   },fabric);
   for(const i of [0,3]){
    const attach=p[side+i].clone().lerp(p[2+i],.58),anchor=p[side+i].clone().addScaledVector(across,.48).addScaledVector(forward,i===0?-.32:.32);
    anchor.y=(ground(anchor.x+origin.x,anchor.z+origin.z)??(p[side+i].y+origin.y))-origin.y;cords.push(attach,anchor);
   }
  }
  for(const i of [0,3]){
   const axis=forward.clone().multiplyScalar(i===0?-.018:.018),base=p[i].clone().lerp(p[i+1],.5);
   sheet(8,6,(u,v)=>p[i].clone().lerp(p[i+1],u).lerp(p[i+2],v),fabric);
   const a=base.clone().lerp(p[i],.62),b=base.clone().lerp(p[i+1],.62),c=base.clone().lerp(p[i+2],.78);
   sheet(5,4,(u,v)=>a.clone().lerp(b,u).lerp(c,v).add(axis),dark);
   zips.push(base.clone().add(axis).add(axis),c.clone().add(axis).add(axis));
  }
  for(const [items,mat] of [[cords,cordMat],[zips,zipMat]])if(items.length)group.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(items),mat));
 }
 areas.userData.observe=(x,z)=>{
  for(const site of areas.children){
   const c=site.userData.centre,t=Math.min(1,Math.max(0,(Math.hypot(c.x-x,c.z-z)-9)/22));
   // Uniform 1:50 travel compresses the distance, but tents do not become distant
   // buildings a hundred metres wide. Keep their usable 1:1 size in camp.
   site.scale.setScalar(1.-.955*t*t*(3.-2.*t));
  }
 };
 return areas;
}
