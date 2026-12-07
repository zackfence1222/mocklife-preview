// PR7's scan includes both boots and their old twelve-point crampons in the same connected skin.
// The 84 mm bind-space section is a closed contour on each boot. All measures below are in
// the source mesh's metres, before its internal 100x skeleton binding and scene normalization.
const cutY=.084;
const sides=['Left','Right'];
const cross2=(a,b)=>a.x*b.z-a.z*b.x;

function blendWeights(entries){
  const sums=new Map();
  for(const [skin,factor] of entries)for(let k=0;k<4;k++){
    const w=skin.weights[k]*factor;
    if(w>0)sums.set(skin.ids[k],(sums.get(skin.ids[k])||0)+w);
  }
  const pairs=[...sums].sort((a,b)=>b[1]-a[1]).slice(0,4);
  const total=pairs.reduce((n,e)=>n+e[1],0);
  const ids=[0,0,0,0],weights=[0,0,0,0];
  pairs.forEach(([id,w],i)=>{ids[i]=id;weights[i]=w/total;});
  return {ids,weights};
}

function soleOutline(lines){
  const lengths=lines.map(([a,b])=>Math.hypot(a.x-b.x,a.z-b.z));
  const length=lengths.reduce((a,b)=>a+b,0);
  const mean=(key)=>lines.reduce((sum,[a,b],i)=>sum+(a[key]+b[key])*.5*lengths[i],0)/length;
  const x=mean('x'),z=mean('z');
  let xx=0,zz=0,xz=0;
  lines.forEach(([a,b],i)=>{const dx=(a.x+b.x)*.5-x,dz=(a.z+b.z)*.5-z;xx+=lengths[i]*dx*dx;zz+=lengths[i]*dz*dz;xz+=lengths[i]*dx*dz;});
  const theta=.5*Math.atan2(2*xz,zz-xx);
  const forward={x:Math.sin(theta),z:Math.cos(theta)},right={x:forward.z,z:-forward.x};
  const project=p=>({u:(p.x-x)*right.x+(p.z-z)*right.z,v:(p.x-x)*forward.x+(p.z-z)*forward.z});
  const world=(u,y,v)=>({x:x+right.x*u+forward.x*v,y,z:z+right.z*u+forward.z*v});
  const ring=[];
  for(let i=0;i<44;i++){
    const angle=2*Math.PI*i/44,d={x:Math.cos(angle)*right.x+Math.sin(angle)*forward.x,z:Math.cos(angle)*right.z+Math.sin(angle)*forward.z};
    let hit=null,reach=0;
    for(const [a,b] of lines){
      const edge={x:b.x-a.x,z:b.z-a.z},origin={x:a.x-x,z:a.z-z},den=cross2(d,edge);
      if(Math.abs(den)<1e-9)continue;
      const t=cross2(origin,edge)/den,s=cross2(origin,d)/den;
      if(t>reach&&s>=0&&s<=1){reach=t;hit={...project({x:x+d.x*t,z:z+d.z*t}),...blendWeights([[a,1-s],[b,s]])};}
    }
    if(!hit)throw Error('靴底截面不闭合。');
    ring.push(hit);
  }
  const minV=Math.min(...ring.map(p=>p.v)),maxV=Math.max(...ring.map(p=>p.v));
  function crossSection(fraction){
    const v=minV+(maxV-minV)*fraction,edges=[];
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length];
      if((a.v<=v)!==(b.v<=v))edges.push(a.u+(b.u-a.u)*(v-a.v)/(b.v-a.v));
    }
    edges.sort((a,b)=>a-b);return {v,left:edges[0],right:edges.at(-1)};
  }
  function weightsAt(p){
    const closest=[];
    for(const a of ring){
      const du=a.u-p.u,dv=a.v-p.v,d2=du*du+dv*dv;
      if(d2<1e-10)return a;
      if(closest.length===4&&closest[3].d2<=d2)continue;
      closest.push({a,d2});closest.sort((x,y)=>x.d2-y.d2);closest.length=Math.min(4,closest.length);
    }
    return blendWeights(closest.map(({a,d2})=>[a,1/(d2+.000018)**1.6]));
  }
  return {ring,minV,maxV,world,project,crossSection,weightsAt};
}

export function fitBootSections(T,mesh){
  const source=mesh.geometry,pos=source.attributes.position,ids=source.attributes.skinIndex,weights=source.attributes.skinWeight;
  if(!source.index||!pos||!ids||!weights)return null;
  const names=mesh.skeleton.bones.map(b=>b.name),sideOf=new Int8Array(pos.count);
  const minimum=[Infinity,Infinity],maximum=[-Infinity,-Infinity];
  for(let i=0;i<pos.count;i++){
    if(pos.getY(i)>.18)continue;
    let best=0;
    for(let k=0;k<4;k++){
      const weight=weights.getComponent(i,k);if(weight<=best)continue;
      const side=/^(Left|Right)(?:Foot|Toe)/.exec(names[ids.getComponent(i,k)]||'')?.[1];
      if(side){best=weight;sideOf[i]=side==='Left'?1:2;}
    }
    if(sideOf[i]){
      const j=sideOf[i]-1;minimum[j]=Math.min(minimum[j],pos.getY(i));maximum[j]=Math.max(maximum[j],pos.getY(i));
    }
  }
  // Other rigs or separately split portrait skins do not use this calibrated cut.
  if(minimum.some((v,i)=>Math.abs(v-.035)>.010||maximum[i]<.14))return null;
  const index=source.index.array,kept=[],extra=[],cache=new Map(),lines=[[],[]];
  const skin=i=>({ids:[0,1,2,3].map(k=>ids.getComponent(i,k)),weights:[0,1,2,3].map(k=>weights.getComponent(i,k))});
  function intersection(a,b){
    const lo=Math.min(a,b),hi=Math.max(a,b),key=lo*pos.count+hi;
    if(cache.has(key))return cache.get(key);
    const t=(cutY-pos.getY(lo))/(pos.getY(hi)-pos.getY(lo));
    const record={lo,hi,t,x:pos.getX(lo)+(pos.getX(hi)-pos.getX(lo))*t,z:pos.getZ(lo)+(pos.getZ(hi)-pos.getZ(lo))*t,...blendWeights([[skin(lo),1-t],[skin(hi),t]])};
    const idx=pos.count+extra.length;extra.push(record);cache.set(key,idx);return idx;
  }
  for(let i=0;i<index.length;i+=3){
    const face=[index[i],index[i+1],index[i+2]];
    if(!face.some(j=>sideOf[j]&&pos.getY(j)<cutY)){kept.push(...face);continue;}
    const polygon=[],cuts=[];
    for(let j=0;j<3;j++){
      const a=face[j],b=face[(j+1)%3],inside=pos.getY(a)>=cutY;
      if(inside)polygon.push(a);
      if(inside!==(pos.getY(b)>=cutY)){const edge=intersection(a,b);polygon.push(edge);cuts.push(extra[edge-pos.count]);}
    }
    for(let j=1;j+1<polygon.length;j++)kept.push(polygon[0],polygon[j],polygon[j+1]);
    if(cuts.length===2)lines[(sideOf[face[0]]||sideOf[face[1]]||sideOf[face[2]])-1].push(cuts);
  }
  if(lines.some(x=>x.length<16))return null;
  const geometry=source.clone();
  for(const [name,a] of Object.entries(source.attributes)){
    const data=new a.array.constructor((pos.count+extra.length)*a.itemSize);
    data.set(a.array);let i=pos.count*a.itemSize;
    for(const e of extra)for(let k=0;k<a.itemSize;k++){
      if(name==='skinIndex')data[i++]=e.ids[k];
      else if(name==='skinWeight')data[i++]=e.weights[k];
      else data[i++]=a.getComponent(e.lo,k)+(a.getComponent(e.hi,k)-a.getComponent(e.lo,k))*e.t;
    }
    geometry.setAttribute(name,new T.BufferAttribute(data,a.itemSize,a.normalized));
  }
  geometry.setIndex(kept);geometry.clearGroups();
  return {geometry,outlines:lines.map(soleOutline)};
}

function bootMesh(T,source,outline,id,side){
  const technical=id==='technical-crampons',light=id==='light-traction',casual=id==='trail-shoes';
  const layers=new Map(),colour=new T.Color(),{world,project,weightsAt,crossSection,ring,minV,maxV}=outline;
  function batch(metal){
    if(!layers.has(metal))layers.set(metal,{positions:[],colors:[],ids:[],weights:[],indices:[]});
    return layers.get(metal);
  }
  function vertex(data,p,tone,skin){
    const index=data.positions.length/3;colour.setHex(tone);
    skin??=weightsAt(project(p));data.positions.push(p.x,p.y,p.z);data.colors.push(colour.r,colour.g,colour.b);
    data.ids.push(...skin.ids);data.weights.push(...skin.weights);return index;
  }
  function lift(v){const t=(v-minV)/(maxV-minV);return .010*Math.max(0,(t-.69)/.31)**2+.003*Math.max(0,(.16-t)/.16)**2;}
  const base=technical?.064:light?.058:.053;
  const rubber=batch(false),steel=batch(true);
  // Asymmetric welt follows the real cut, including the compressed medial arch and toe spring.
  const bands=casual
    ?[[.955,base,0x34312d],[1.004,base+.0045,0x49443d],[1.018,.073,0x6a5e4e],[1.010,.081,0x766957],[.998,.086,0x5c5346],[.988,.088,0x7d7466]]
    :[[.961,base,0x303330],[1.012,base+.0045,0x292d2b],[1.032,.078,0x444840],[1.024,.085,0x373a35],[1.007,.091,0x525146],[.992,.092,0x45463f]];
  for(let j=0;j<bands.length;j++)for(let i=0;i<ring.length;i++){
    const p=ring[i],[scale,height,color]=bands[j];
    const a=vertex(rubber,world(p.u*scale,height+lift(p.v)*(1-j/(bands.length-1)),p.v*scale),color,p);
    if(j){const d=j*ring.length+(i+1)%ring.length,b=a-ring.length;rubber.indices.push(b,a,d-ring.length,d-ring.length,a,d);}
  }
  const bottom=vertex(rubber,world(0,base,0),0x363832);
  for(let i=0;i<ring.length;i++)rubber.indices.push(bottom,i,(i+1)%ring.length);
  function prism(data,outline2D,yTop,yBottom,tone){
    const n=outline2D.length,a=data.positions.length/3;
    for(const h of [yTop,yBottom])for(const [u,v] of outline2D)vertex(data,world(u,h+lift(v),v),tone);
    for(let i=1;i<n-1;i++){data.indices.push(a,a+i+1,a+i,a+n,a+n+i,a+n+i+1);}
    for(let i=0;i<n;i++){const b=a+i,c=a+(i+1)%n;data.indices.push(b,b+n,c,b+n,c+n,c);}
  }
  function bar(data,a,b,width,depth,tone){
    const axis=new T.Vector3().subVectors(b,a),length=axis.length();
    const geometry=new T.BoxGeometry(width,depth,length);geometry.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),axis.normalize()));
    geometry.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);addPrimitive(data,geometry,tone);
  }
  function addPrimitive(data,g,tone){
    const a=data.positions.length/3,p=g.attributes.position;
    for(let i=0;i<p.count;i++)vertex(data,{x:p.getX(i),y:p.getY(i),z:p.getZ(i)},tone);
    for(const i of g.index.array)data.indices.push(a+i);g.dispose();
  }
  function tube(data,points,radius,tone){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(p.x,p.y,p.z)));
    addPrimitive(data,new T.TubeGeometry(path,Math.max(8,points.length*3),radius,6,false),tone);
  }
  function at(fraction,h,lateral){
    const e=crossSection(fraction),u=e.left+(e.right-e.left)*(lateral+1)/2;
    return world(u,h+lift(e.v),e.v);
  }
  const lugRows=technical?[.12,.36,.62,.83]:[.09,.20,.32,.47,.61,.75,.86,.94];
  for(const f of lugRows){
    const e=crossSection(f),mid=(e.left+e.right)/2,half=(e.right-e.left)/2;
    for(const sign of [-1,1]){
      const u=mid+half*.52*sign,r=half*.31,d=(f>.92?.0075:.010);
      prism(rubber,[[u-r,e.v-d],[u+r,e.v-d*.48],[u+r,e.v+d],[u-r,e.v+d*.48]],base+.001,base-(technical?.003:light?.009:.013),0x363a35);
    }
  }
  if(technical||light){
    const fractions=technical?[.10,.29,.52,.70,.85]:[.19,.55,.80];
    for(const sign of [-1,1]){
      if(technical){
        const rail=[.09,.28,.51,.70,.89].map(f=>at(f,base-.003,sign*.78));
        for(let i=0;i<rail.length-1;i++)bar(steel,rail[i],rail[i+1],.009,.004,0x70817d);
      }
      for(const f of fractions){
        const e=crossSection(f),u=(e.left+e.right)/2+sign*(e.right-e.left)*(technical?.407:.34),v=e.v;
        const top=base-(technical?.003:.002)+lift(v),low=technical?.036+.002*(f>.80):.039+lift(v);
        const tri=[world(u-.004,top,v-.010),world(u+.004,top,v-.010),world(u+.004,top,v+.010),world(u-.004,top,v+.010),world(u+sign*.003,low,v+(technical?.007:.001))];
        const start=steel.positions.length/3;tri.forEach(p=>vertex(steel,p,technical?0x82918c:0x6e7976));
        for(let i=0;i<4;i++)steel.indices.push(start+i,start+(i+1)%4,start+4);
      }
    }
    if(technical){
      for(const f of [.16,.67,.86])bar(steel,at(f,base-.003,-.78),at(f,base-.003,.78),.009,.004,0x778782);
      for(const sign of [-1,1]){
        const e=crossSection(.90),h=base+.002,u=(e.left+e.right)*.5+sign*(e.right-e.left)*.25,v=e.v;
        const verts=[world(u-.007,h+.004,v),world(u+.007,h+.004,v),world(u+.005,h-.004,v),world(u-.005,h-.004,v),world(u+sign*.006,.048,maxV+.027)];
        const a=steel.positions.length/3;verts.forEach(p=>vertex(steel,p,0x899892));for(let i=0;i<4;i++)steel.indices.push(a+i,a+4,a+(i+1)%4);
      }
      tube(steel,[at(.71,.068,-.94),at(.79,.096,-1.02),at(.93,.109,-.74),at(.97,.107,.07),at(.92,.107,.77),at(.78,.095,1.01),at(.71,.068,.94)],.0038,0x9aaba7);
      tube(steel,[at(.20,.067,-.98),at(.09,.092,-1.01),at(.026,.111,-.72),at(.015,.118,0),at(.037,.11,.75),at(.12,.092,1),at(.20,.067,.96)],.0040,0x82918c);
      const lever=at(.028,.118,.04);const g=new T.BoxGeometry(.021,.034,.008);g.translate(lever.x,lever.y,lever.z);addPrimitive(rubber,g,0x5f5142);
    }else{
      for(const f of [.24,.72]){const e=crossSection(f),mid=(e.left+e.right)/2,h=(e.right-e.left)*.48;
        prism(rubber,[[mid-h,e.v-.008],[mid+h,e.v-.008],[mid+h,e.v+.008],[mid-h,e.v+.008]],base+.001,base-.004,0x4e5650);}
    }
  }
  const meshes=[];
  for(const [metal,data] of layers){
    if(!data.indices.length)continue;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(data.positions,3));geo.setAttribute('color',new T.Float32BufferAttribute(data.colors,3));
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(data.ids,4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(data.weights,4));
    geo.setIndex(data.indices);geo.computeVertexNormals();geo.computeBoundingSphere();
    const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:metal?.42:.025,roughness:metal?.59:.92,side:T.DoubleSide});
    const mesh=new T.SkinnedMesh(geo,mat);mesh.name=(side==='Left'?'左':'右')+(metal?'冰齿与扣具':'随靴滚动的橡胶底');
    mesh.userData.appearanceSlot='footwear';mesh.userData.bootSide=side;mesh.userData.fit='native-outline';
    // The original locomotor queries feet against the current terrain. Give it actual rubber
    // lugs / steel points at 18 mm intervals, including the two forward-projecting teeth.
    const samples=new Map(),p=geo.attributes.position;
    for(let i=0;i<p.count;i++){
      if(p.getY(i)>.078)continue;
      const cell=Math.floor(p.getX(i)/.018)+128*Math.floor(p.getZ(i)/.018),prior=samples.get(cell);
      if(prior===undefined||p.getY(i)<p.getY(prior))samples.set(cell,i);
    }
    mesh.userData.soleSupportIndices=[...samples.values()];
    source.add(mesh);mesh.bindMode=source.bindMode;mesh.bind(source.skeleton,source.bindMatrix);
    mesh.bindMatrixInverse.copy(source.bindMatrixInverse);mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;
    meshes.push(mesh);
  }
  return meshes;
}

export function wearFittedBoots(T,mesh,fit,id,owner){
  for(let i=0;i<sides.length;i++)for(const part of bootMesh(T,mesh,fit.outlines[i],id,sides[i]))owner.userData.attached.push(part);
}
