/** Simulated individual moraine cobbles atop the measured glacier, plus flatter high-col scree.
 * The walkable relief and drawn meshes share the same deformed spherical cap.
 */
function seeded(seed){let x=seed>>>0;return ()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296;};}
const hashCell=(x,z)=>Math.floor(x/4)+8192+16384*(Math.floor(z/4)+8192);
function nearPath(ground,station){
  const p=[];
  for(let off=-64;off<=64;off+=1.2){const a=ground.at(Math.max(0,Math.min(ground.lengthM,station+off)));p.push(a);}
  return (x,z)=>{let closest=100;
    for(const q of p){const dx=x-q.x,dz=z-q.z;closest=Math.min(closest,dx*dx+dz*dz);}
    return Math.sqrt(closest);
  };
}
export function capAt(stone,x,z){
 const dx=x-stone.x,dz=z-stone.z;
 const u=(dx*stone.c-dz*stone.s)/stone.rx,v=(dx*stone.s+dz*stone.c)/stone.rz;
 const r2=u*u+v*v;if(r2>=1)return 0;
 const edge=1-r2;
 const facet=Math.min(1.04,1.14-.29*Math.abs(u+.21*v)+.19*u-.10*v,1.18-.37*Math.abs(v-.31*u)-.10*u+.17*v);
 return stone.h*edge**.65*facet;
}
function southColRockField(field){
 if(!field||field.width!==864||field.height!==1342)return [];
 function byte(k){const cell=Math.floor(k/3);return field.data[4*((1008+Math.floor(cell/200))*field.width+656+cell%200)+k%3];}
 if(byte(0)!==83||byte(1)!==67||byte(2)!==82||byte(5)!==1)return [];
 const length=256*byte(3)+byte(4),rocks=[];
 if(length>600)return rocks;
 for(let i=0;i<length;i++){
   const b=6+i*9,x=3700+(256*byte(b)+byte(b+1))/16,z=2690+(256*byte(b+2)+byte(b+3))/16;
   const rx=byte(b+4)/200,rz=rx*byte(b+5)/255,angle=2*Math.PI*byte(b+7)/255;
   rocks.push({id:'south-col',x,z,rx,rz,h:byte(b+6)/255,s:Math.sin(angle),c:Math.cos(angle),tone:byte(b+8)/255,colScree:true});
 }
 return rocks;
}
export function makeMoraine(ground,materialField){
 const stones=[],cells=new Map(),bySite={base:[],'south-col':[]};
 for(const [index,id] of ['base','south-col'].entries()){
   const stat=ground.stations.find(q=>q.id===id);if(!stat)continue;
   const at=ground.at(stat.stationM),distance=nearPath(ground,stat.stationM),random=seeded(173123+911*index);
   const cos=Math.cos(at.yaw),sin=Math.sin(at.yaw),low=id==='base';
   const number=low?175:115;
   for(let i=0;i<number;i++){
     const angle=random()*Math.PI*2,radius=3+37*Math.sqrt(random());
     const u=radius*Math.cos(angle),v=radius*Math.sin(angle);
     const x=at.x+u*cos+v*sin,z=at.z-u*sin+v*cos,beside=distance(x,z);
     if(beside<.90)continue;
     const large=random()**2.05,rx=(low?.125:.097)+large*(low?.82:.52),rz=rx*(.55+.49*random()),h=Math.min((low?.66:.49)*rx,Math.max(0,beside-.8)*.52),rot=random()*Math.PI;
     if(beside-1<Math.max(rx,rz))continue;
     const rock={id,rx,rz,h,x,z,s:Math.sin(rot),c:Math.cos(rot),tone:random()};
     if(stones.some(o=>Math.abs(o.x-x)<2&&Math.abs(o.z-z)<2&&Math.hypot(o.x-x,o.z-z)<.62*(o.rx+rx)))continue;
     stones.push(rock);bySite[id].push(rock);
     const r=Math.max(rx,rz);
     for(let J=Math.floor((z-r)/4);J<=Math.floor((z+r)/4);J++)for(let I=Math.floor((x-r)/4);I<=Math.floor((x+r)/4);I++){
       const k=hashCell(I*4,J*4),existing=cells.get(k)??[];existing.push(rock);cells.set(k,existing);
     }
   }
 }
 for(const rock of southColRockField(materialField)){
   // Keep the historical expedition line and the actor's saved camp position clear.
   const pos=ground.nearest(rock.x,rock.z),loc=ground.at(pos.stationM);
   if(Math.hypot(rock.x-loc.x,rock.z-loc.z)<1.05+rock.rx||Math.hypot(rock.x-3951.105,rock.z-2938.248)<8)continue;
   bySite['south-col'].push(rock);
   const r=rock.rx;
   for(let j=Math.floor((rock.z-r)/4);j<=Math.floor((rock.z+r)/4);j++)for(let i=Math.floor((rock.x-r)/4);i<=Math.floor((rock.x+r)/4);i++){
     const k=hashCell(i*4,j*4),bin=cells.get(k)??[];bin.push(rock);cells.set(k,bin);
   }
 }
 function height(x,z){const matches=cells.get(hashCell(x,z));if(!matches)return 0;let h=0;
   for(const q of matches)h=Math.max(h,capAt(q,x,z));return h;}
 return {bySite,height};
}
export function drawMoraine(T,group,stones,sampleGround){
 if(!stones?.length)return;
 const points=[],colors=[],indices=[];
 const tones=[0x89827a,0x918c81,0x6b6863,0x807f7c,0x6b6664,0x9b9790];
 const colTones=[0x635c58,0x716861,0x555154,0x90897e,0x78716b,0x504e50];
 for(const s of stones){
   const baseIndex=points.length/3;
   const sides=s.colScree?7:13,palette=s.colScree?colTones:tones;
   const color=new T.Color(palette[Math.min(palette.length-1,Math.floor(s.tone*palette.length))]);
   const phase=s.tone*Math.PI*2,rings=s.colScree?[.006,.68,1.02]:[.005,.46,.77,1.02];
   for(let j=0;j<rings.length;j++){
     for(let i=0;i<sides;i++){
       const t=(i/sides)*Math.PI*2,rad=rings[j]*(1+.012*Math.cos(3*t+phase));
       const u=s.rx*rad*Math.cos(t),v=s.rz*rad*Math.sin(t);
       const x=s.x+u*s.c+v*s.s,z=s.z-u*s.s+v*s.c,y=sampleGround(x,z);
       points.push(x,y+(j===rings.length-1?-.22:.008),z);
       const brightness=.95+.09*Math.cos(2*t+.5)+.06*Math.sin(3*t+phase)*(1+.2*j);
       colors.push(color.r*brightness,color.g*brightness,color.b*brightness);
       if(j){const k=baseIndex+j*sides+i,next=baseIndex+j*sides+(i+1)%sides;indices.push(k-sides,next-sides,k,k,next-sides,next);}
     }
   }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
 const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.94});
 const mesh=new T.Mesh(g,m);mesh.name='与靴下表面共用支承的冰碛块石';mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
}
