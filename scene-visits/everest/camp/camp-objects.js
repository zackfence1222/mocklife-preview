import * as T from 'three';

function mesh(positions, faces, uv, material) {
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(faces);g.computeVertexNormals();
 const m=new T.Mesh(g,material);
 m.castShadow=m.receiveShadow=true;
 return m;
}

export function buildCampTents(scene, ground, toWorld, angle, nylon, flysheet) {
 const entries=[
  {x:-4,z:-5.2,w:1.45,h:1.72,l:4.8,angle:.18,coat:0xd89221,door:true},
  {x:4.5,z:-6.4,w:1.55,h:1.84,l:4.3,angle:-.18,coat:0xbd7b18,door:true},
  {x:-6,z:1.2,w:1.08,h:1.35,l:2.8,angle:-.43,coat:0xcfa131,door:true,dome:true},
  {x:7.6,z:1.5,w:1.04,h:1.03,l:2.5,angle:.44,coat:0xcba231,door:true,dome:true},
  {x:-9,z:-5.5,w:1.10,h:1.12,l:2.4,angle:.28,coat:0x9c8835,door:false,dome:true},
  {x:8.5,z:-9,w:1.10,h:1.04,l:2.2,angle:.37,coat:0xcb9329,door:false,dome:true}
 ];
 const ropeMaterial=new T.LineBasicMaterial({color:0x908b7d});
 const seamMaterial=new T.LineBasicMaterial({color:0x5c3e20});
 const windowMat=new T.MeshStandardMaterial({color:0x645f53,roughness:.55,side:T.DoubleSide});
 const zipperMaterial=new T.LineBasicMaterial({color:0x4e3b22});
 const bottomMaterial=new T.LineBasicMaterial({color:0x5b5141});
 const gearMaterial=new T.MeshStandardMaterial({color:0x665851,roughness:.96});
 const footprints=[];
 for(const s of entries){
  const [x,z]=toWorld(s.x,s.z);
  const heading=s.angle-angle;
  const body=new T.Group();body.position.set(x,ground(x,z)+.06,z);body.rotation.y=heading;
  scene.add(body);
  const localToGround=(lx,lz)=>{const p=body.localToWorld(new T.Vector3(lx,0,lz));return ground(p.x,p.z)-body.position.y+.028;};
  const mat=new T.MeshStandardMaterial({map:nylon,color:s.coat,roughness:.9,side:T.DoubleSide});
  const cloth=new T.MeshStandardMaterial({map:flysheet,color:new T.Color(s.coat).multiplyScalar(.93),roughness:.85,side:T.DoubleSide});
  const flapCloth=new T.MeshStandardMaterial({map:flysheet,color:new T.Color(s.coat).multiplyScalar(.64),roughness:.88,side:T.DoubleSide});
  const positions=[],uv=[],faces=[],arcSteps=32,zSteps=38;
  const profile=(i,j)=>{
   const a=j/arcSteps*Math.PI,z=(i/zSteps-.5)*s.l;
   const end=Math.min(1,Math.min(i,zSteps-i)/6);
   const fullness=s.dome
    ? .31+.69*Math.pow(Math.max(0,Math.sin(Math.PI*i/zSteps)),.48)
    : .93+.07*Math.sin(end*Math.PI/2);
   // The large expedition shelter uses near-vertical walls and a pitched
   // roof; small sleeping tents retain their rounded dome profiles.
   const t=j/arcSteps,side=Math.abs(2*t-1);
   const ridge=s.dome?Math.pow(Math.sin(a),.69):
     (side>.5?(1-side)*1.48:.74+(1-2*side)*.26);
   const horizontal=s.dome?Math.cos(a):Math.sign(.5-t)*Math.min(1,side*2);
   const betweenPoles=(1.-Math.abs(Math.cos(z*2.84)));
   const wrinkle=(.013*Math.sin(a*16.2+z*9.1)+.011*Math.cos(z*13.4-a*11.1))*ridge;
   const fabricSag=betweenPoles*.022*Math.pow(ridge,1.4);
   const px=s.w*horizontal*fullness;
   const edgeBlend=Math.pow(Math.abs(horizontal),10)*(s.dome?1:Math.pow(1-ridge,2));
   const y=s.h*fullness*ridge+wrinkle-fabricSag+localToGround(px,z)*edgeBlend;
   return new T.Vector3(px,y,z);
  };
  for(let i=0;i<=zSteps;i++){
   for(let j=0;j<=arcSteps;j++){
    const p=profile(i,j);positions.push(p.x,p.y,p.z);
    uv.push(j/arcSteps,i/zSteps);
    if(i<zSteps&&j<arcSteps){
     const a=i*(arcSteps+1)+j,b=a+arcSteps+1;
     faces.push(a,b,a+1,a+1,b,b+1);
    }
   }
  }
  body.add(mesh(positions,faces,uv,mat));
  for(const end of [0,zSteps]){
   const edge=Array.from({length:arcSteps+1},(_,j)=>profile(end,j));
   const endSize=s.dome?.31:.93;
   const opening=.55*s.w*endSize, doorHeight=.64*s.h*endSize;
   const facing=end===zSteps?1:-1;
   const panelZ=facing*s.l*.5;
   const filler=[0,localToGround(0,panelZ),panelZ,...edge.flatMap(p=>p.toArray())];
   const fillUV=[.5,0,...edge.flatMap(p=>[(p.x/s.w+1)*.5,p.y/s.h])],fillFaces=[];
   for(let i=0;i<arcSteps;i++)fillFaces.push(0,i+1,i+2);
   body.add(mesh(filler,fillFaces,fillUV,cloth));
   if(end===zSteps && s.door){
    // The photographed pavilion has a tensioned flap. The sewn border,
    // recessed zipper and bowed fabric read even as the player passes the end.
    const coords=[],tat=[],faces=[];
    const rows=18,columns=24;
    const foot=localToGround(0,panelZ)+.035;
    const flapPoint=(u,v)=>{
     const rise=Math.pow(Math.max(0,1-u*u),.58);
     const y=foot+doorHeight*v*(.39+.61*rise);
     const bow=(.043+.075*Math.sin(v*Math.PI))*(1-u*u);
     return new T.Vector3(u*opening*(1-.13*v),y,panelZ+.014+bow);
    };
    for(let row=0;row<=rows;row++){
     for(let c=0;c<=columns;c++){
      const u=(2*c/columns)-1,v=row/rows;
      coords.push(...flapPoint(u,v).toArray());tat.push(c/columns,v);
      if(row<rows&&c<columns){
       const i=row*(columns+1)+c,j=i+columns+1;
       faces.push(i,i+1,j,i+1,j+1,j);
      }
     }
    }
    const flap=mesh(coords,faces,tat,flapCloth);
    body.add(flap);
    const hem=Array.from({length:25},(_,k)=>flapPoint(k/12-1,1).add(new T.Vector3(0,0,.004)));
    const zip=Array.from({length:19},(_,k)=>flapPoint(.18,k/18).add(new T.Vector3(0,0,.008)));
    body.add(new T.Line(new T.BufferGeometry().setFromPoints(hem),zipperMaterial));
    body.add(new T.Line(new T.BufferGeometry().setFromPoints(zip),zipperMaterial));
    const ventWidth=.075*s.w*endSize,ventHeight=.10*s.h*endSize;
    const ventX=.48*s.w*endSize,ventY=doorHeight*1.08,ventZ=panelZ+.025;
    const vent=mesh([ventX-ventWidth,ventY,ventZ,ventX+ventWidth,ventY,ventZ,ventX,ventY+ventHeight,ventZ],[0,1,2],[0,0,1,0,.5,1],windowMat);
    body.add(vent);
    for (const x of [-.39*s.w,.44*s.w]) {
     const sack=new T.Mesh(new T.BoxGeometry(.30,.12,.20),gearMaterial);
     sack.position.set(x,localToGround(x,panelZ+.31)+.06,panelZ+.31);
     sack.rotation.y=x>0?.15:-.18;sack.castShadow=true;
     body.add(sack);
    }
   }else{
    const w=.10*s.w*endSize,y=s.h*.52*endSize,z=panelZ+facing*.022;
    const m=mesh([-w,y,z,w,y,z,0,y+w*1.05,z],[0,1,2],[0,0,1,0,.5,1],windowMat);
    body.add(m);
   }
   body.add(new T.Line(new T.BufferGeometry().setFromPoints(edge),seamMaterial));
  }
  for(const j of [0,arcSteps]){
   const binding=Array.from({length:zSteps+1},(_,i)=>profile(i,j).add(new T.Vector3(0,.021,0)));
   body.add(new T.Line(new T.BufferGeometry().setFromPoints(binding),bottomMaterial));
  }
  for(const i of [8,19,30]){
   body.add(new T.Line(new T.BufferGeometry().setFromPoints(
    Array.from({length:arcSteps+1},(_,j)=>profile(i,j).add(new T.Vector3(0,.006,0)))),seamMaterial));
   if(i===19)continue;
   for(const dir of [-1,1]){
    const attach=profile(i,dir<0?25:7);
    const lx=dir*(s.w+.75),lz=attach.z+(i<19?-.28:.28);
    const peg=new T.Vector3(lx,localToGround(lx,lz),lz);
    body.add(new T.Line(new T.BufferGeometry().setFromPoints([attach,peg]),ropeMaterial));
   }
  }
  footprints.push({x,z,w:s.w+.2,l:s.l*.5+.18,angle:heading});
 }
 return footprints;
}

export function scatterDebris(scene, ground, center, footprints, texture) {
 let seed=183726;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const mat=new T.MeshStandardMaterial({map:texture,color:0xd0c9ba,roughness:.96});
 const stone=new T.IcosahedronGeometry(1,1);
 const pos=stone.attributes.position;
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
  const factor=.88+.16*Math.sin(x*14.6+y*23.2+z*17.5);
  pos.setXYZ(i,x*factor,y*factor,z*factor);
 }
 stone.computeVertexNormals();
 const rubble=new T.InstancedMesh(stone,mat,2300);
 rubble.castShadow=rubble.receiveShadow=true;
 const chips=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),mat,2520);
 chips.receiveShadow=true;
 const place=new T.Object3D();
 let used=0;
 for(let i=0;i<2900&&used<2300;i++){
  const x=center[0]+(rand()-.5)*54,z=center[1]+(rand()-.5)*54;
  if(footprints.some(p=>Math.abs(x-p.x)<p.w+.4&&Math.abs(z-p.z)<p.l+.3))continue;
  const size=.027+Math.pow(rand(),5.8)*.50;
  const yOffset=size*(.08+.21*rand());
  place.position.set(x,ground(x,z)+yOffset,z);
  place.rotation.set(rand()*.8,rand()*Math.PI*2,rand()*.7);
  place.scale.set(size,.52*size,size*(.8+.48*rand()));
  place.updateMatrix();
  rubble.setMatrixAt(used,place.matrix);
  const shade=.73+.27*rand();
  rubble.setColorAt(used,new T.Color(shade,shade*(.94+.05*rand()),shade*.93));
  used++;
 }
 rubble.count=used;
 used=0;
 for(let i=0;i<4800&&used<chips.instanceMatrix.count;i++){
  const x=center[0]+(rand()-.5)*28,z=center[1]+(rand()-.5)*28;
  if(footprints.some(p=>Math.abs(x-p.x)<p.w+.2&&Math.abs(z-p.z)<p.l+.2))continue;
  const density=.64+.28*Math.sin(x*.43+z*.55+1.2*Math.cos(z*.41));
  if(rand()>density)continue;
  const size=.013+.060*Math.pow(rand(),2.4);
  place.position.set(x,ground(x,z)+size*.16,z);
  place.rotation.set(rand()*.93,rand()*Math.PI*2,rand()*.9);
  place.scale.set(size,.44*size,size*(.7+.56*rand()));
  place.updateMatrix();
  chips.setMatrixAt(used,place.matrix);
  const pale=.55+.45*rand();
  chips.setColorAt(used,new T.Color(pale,pale,pale*.94));
  used++;
 }
 chips.count=used;
 scene.add(rubble,chips);
}
