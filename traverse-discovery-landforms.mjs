import {sharedTrailAtlas} from './traverse-material.mjs?build=khumbu-field-30';

// Station-local geometry. The material samples the existing, credited photographs of rock and snow grain.
// All large shapes and old tracks are authored metre-scale examples, not a scan of these exact objects.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const ice=0x92b7c3, deep=0x7196a4;
const shale=0x777269, scree=0x978b7a, gneiss=0x5f605c;

function fieldMaterial(T,surface,signal){
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.84,metalness:.015});
  const atlas=sharedTrailAtlas(T,surface);
  const neutral=new T.DataTexture(new Uint8Array([116,160,187,255]),1,1);
  neutral.needsUpdate=true;
  const icePhoto={value:neutral},photoReady={value:0},controller=new AbortController();
  let loading=false,disposed=false,bitmap=null;
  const abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});
  async function ensure(){
    if(loading||disposed||signal?.aborted||!atlas)return;
    loading=true;
    try{
      const response=await fetch(new URL('./assets/khumbu3d/khumbu-seamless-ice.jpg',import.meta.url),{signal:controller.signal,cache:'force-cache'});
      if(!response.ok)return;
      const source=await response.blob();if(disposed||controller.signal.aborted)return;
      const decoded=await createImageBitmap(source);
      if(disposed||controller.signal.aborted){decoded.close();return;}
      bitmap=decoded;
      const texture=new T.Texture(bitmap);texture.wrapS=texture.wrapT=T.RepeatWrapping;
      texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;texture.colorSpace=T.NoColorSpace;
      texture.generateMipmaps=true;texture.anisotropy=2;texture.needsUpdate=true;icePhoto.value=texture;photoReady.value=1;
    }catch{/* The shared lower-resolution facies remains on screen. */}
  }
  material.onBeforeCompile=shader=>{
    if(!atlas)return;
    shader.uniforms.fieldGrain={value:atlas};
    shader.uniforms.fieldSheet={value:new T.Vector2(surface.facies.width,surface.facies.height)};
    shader.uniforms.fieldIcePhoto=icePhoto;shader.uniforms.fieldIceReady=photoReady;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float bedded; varying float mineralBed; varying vec3 specimenPosition; varying vec3 specimenNormal;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nmineralBed=bedded;specimenPosition=position;specimenNormal=normal;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying float mineralBed;varying vec3 specimenPosition;varying vec3 specimenNormal;uniform sampler2D fieldGrain;uniform vec2 fieldSheet;
uniform sampler2D fieldIcePhoto;uniform float fieldIceReady;float specimenBump=0.;
float sampleFieldGrain(vec2 p,float column){
 vec2 d=max(abs(dFdx(p)),abs(dFdy(p)))*216.;
 float lod=clamp(log2(max(1.,max(d.x,d.y))),0.,4.75),guard=1.5*exp2(ceil(lod));
 vec2 tile=clamp(fract(p)*216.,vec2(guard),vec2(216.-guard));
 return textureLod(fieldGrain,(vec2(216.*column,470.)+tile)/fieldSheet,lod).r-.5;
}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
 vec3 n=pow(abs(normalize(specimenNormal))+.002,vec3(4.));n/=n.x+n.y+n.z;
 vec3 p=specimenPosition;
 float frozen=smoothstep(-.015,.035,vColor.b-vColor.r);
 // The archived ice-face crop contains a fracture across its entire width. Use a single
 // contiguous part for a multi-metre face. Repeating the crop on a one-metre grid prints artificial seams.
 vec2 faceUV=vec2(.35+.029*p.z+.022*p.x,.34+.071*p.y+.026*p.z);
 float face=sampleFieldGrain(faceUV,1.);
 vec3 q=p*1.19+vec3(.22,.48,.34);
 float detail=n.x*sampleFieldGrain(q.zy,0.)+n.y*sampleFieldGrain(q.xz,0.)+n.z*sampleFieldGrain(q.xy,0.);
 float photo=texture2D(fieldIcePhoto,vec2(.17+.27*p.z+.12*p.x,.46+.36*p.y-.055*p.z)).g-.628;
 float light=mix(detail*1.85,detail*.52+face*.70+photo*6.4*fieldIceReady,frozen);
 specimenBump=(photo*.12*fieldIceReady+detail*.026)*frozen+detail*.036*(1.-frozen);
 diffuseColor.rgb*=exp2(light);
 float level=p.y-.31*p.z+.17*p.x-.57+.058*sin(p.z*1.59)+.032*detail;
 float seam=(1.-smoothstep(.022,.078,abs(level)))*mineralBed;
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.56,1.44,1.20),seam);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 vec3 qx=dFdx(-vViewPosition),qy=dFdy(-vViewPosition);
 vec3 tangentX=cross(qy,normal),tangentY=cross(normal,qx);
 float det=dot(qx,tangentX);
 if(abs(det)>1e-10)normal=normalize(abs(det)*normal-sign(det)*(tangentX*dFdx(specimenBump)+tangentY*dFdy(specimenBump)));`);
  };
  material.customProgramCacheKey=()=>'khumbu-exposed-landforms-5';
  return {material,ensure,dispose(){if(disposed)return;disposed=true;abort();signal?.removeEventListener('abort',abort);
    if(icePhoto.value!==neutral)icePhoto.value.dispose();neutral.dispose();bitmap?.close();material.dispose();}};
}

function sectionWorkshop(T,site,parent,sample,material){
  const group=new T.Group();group.name=site.id;group.position.set(site.x,site.y,site.z);group.rotation.y=site.yaw;parent.add(group);
  const hand=Math.sign(site.side)||1,cs=Math.cos(site.yaw),sn=Math.sin(site.yaw);
  const positions=[],colors=[],indices=[],solids=[],owned=[],tint=new T.Color();
  function world(u,v){
    return {x:site.x+cs*hand*u+sn*v,z:site.z-sn*hand*u+cs*v};
  }
  function point(u,v,height=0){const q=world(u,v);return {...q,y:sample(q.x,q.z)+height};}
  function local(x,z){
    const dx=x-site.x,dz=z-site.z;
    return {u:hand*(dx*cs-dz*sn),v:dx*sn+dz*cs};
  }
  function vertex(u,v,h,color,light=1){
    const at=point(u,v,h);positions.push(hand*u,at.y-site.y,v);
    tint.setHex(color).multiplyScalar(light);colors.push(tint.r,tint.g,tint.b);
    return positions.length/3-1;
  }
  function tri(a,b,c){if(hand>0)indices.push(a,b,c);else indices.push(a,c,b);}
  // Longitudinal sections expose different structures across and along strike. Every toe ends beneath the measured surface.
  function bank({length,width=1,height=1,center=0,along=0,tilt=0,bend=0,phase=0,section,solid=true,endShape=.55,crestBias=.04}){
    const count=Math.max(8,Math.round(length*3.2)),row=section.length,start=positions.length/3,sections=[];
    function plan(t){
      const q=t*2-1;
      const envelope=Math.max(0,1-Math.abs(q)**2.35)**endShape;
      const u=center+tilt*q+bend*Math.sin(t*5.3+phase);
      const v=along+q*length*.5;
      return {u,v,width:width*(.27+.73*envelope)*(1+.055*Math.sin(t*17.5+phase)),
        height:height*envelope*(1+.085*Math.sin(7.1*t+phase)+.048*Math.sin(t*16.4-phase))};
    }
    for(let i=0;i<=count;i++){
      const t=i/count,b=plan(t),cross=[];
      for(let j=0;j<row;j++){
        const [offset,elevation,color]=section[j];
        const scale=elevation>0?Math.min(1,elevation*5):0;
        const gouge=Math.sin(14.7*t+phase+scale*.7)*Math.cos(8.3*t-.33*j);
        const u=b.u+offset*b.width+gouge*.042*scale;
        const h=elevation*b.height-.045+scale*b.height*crestBias*Math.sin(t*27+phase+.21*j);
        const v=b.v+.12*offset*Math.sin(t*6+phase);
        vertex(u,v,h,color,.965+.042*Math.sin(7*t+phase)+.030*gouge);
        cross.push([u,h]);
        if(i&&j){const k=start+i*row+j;tri(k-row-1,k-1,k-row);tri(k-row,k-1,k);}
      }
      sections.push({v:b.v,cross});
    }
    if(solid)solids.push(sections);
  }
  function stone(cx,cz,rx,rz,h,phase,color){
    const n=9,rings=[[1,-.055],[.94,.30],[.67,.83],[.28,1.0]],start=positions.length/3;
    for(let j=0;j<rings.length;j++)for(let i=0;i<n;i++){
      const t=i*2*Math.PI/n,rad=rings[j][0]*(.94+.12*Math.sin(t*3+phase)+.06*Math.cos(t*5-phase));
      const u=cx+rx*Math.cos(t)*rad+(j*.025*rx),v=cz+rz*Math.sin(t)*rad;
      const height=j===0?-.08:h*(rings[j][1]+.085*Math.cos(t+phase)+.046*Math.sin(t*3));
      vertex(u,v,height,color,.83+j*.055+.07*Math.sin(t*2+phase));
      if(j){const a=start+(j-1)*n+i,b=start+(j-1)*n+(i+1)%n;tri(a,a+n,b);tri(b,a+n,b+n);}
    }
    const last=start+(rings.length-1)*n;
    for(let i=1;i<n-1;i++)tri(last,last+i+1,last+i);
  }
  function build(){
    if(!positions.length)return;
    const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.setAttribute('bedded',new T.BufferAttribute(new Float32Array(colors.length/3).fill(site.mode==='beds'?1:0),1));
    geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
    const mesh=new T.Mesh(geometry,material);mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);owned.push(geometry);
  }
  function solid(x,z){
    if(Math.abs(x-site.x)>10||Math.abs(z-site.z)>10)return false;
    const {u,v}=local(x,z);
    for(const sections of solids){
      if(v<sections[0].v||v>sections.at(-1).v)continue;
      const i=clamp(Math.round((v-sections[0].v)/(sections.at(-1).v-sections[0].v)*(sections.length-1)),0,sections.length-1);
      const row=sections[i].cross;
      for(let j=1;j<row.length;j++){
        const [xa,ha]=row[j-1],[xb,hb]=row[j];
        if(u<Math.min(xa,xb)-.10||u>Math.max(xa,xb)+.10)continue;
        const t=clamp((u-xa)/(xb-xa||.0001),0,1);
        if(ha+(hb-ha)*t>.24)return true;
      }
    }
    return false;
  }
  return {group,world,point,local,bank,stone,build,solid,own:x=>(owned.push(x),x),
    dispose(){parent.remove(group);group.clear();for(const x of owned)x.dispose?.();}};
}

const cutFace=[
 [-1.06,-.03,shale],[-.82,.09,0x667879],[-.65,.27,deep],[-.56,.47,ice],[-.57,.50,0x7b8684],
 [-.54,.535,0x6b7c7e],[-.50,.58,ice],[-.39,.78,0xb2c9ca],[-.30,.81,0x817a70],[-.28,.95,shale],
 [-.14,1.04,scree],[.19,.93,0x8a8274],[.46,.58,shale],[.91,.19,0x716c65],[1.28,-.05,shale]
];
const rockBeds=[[-1.04,-.14,shale],[-.79,.15,0x706d63],[-.58,.45,0x837b6a],[-.45,.73,0x7c7566],
  [-.24,.86,0x898170],[.085,.94,0x928977],[.38,.63,0x7c776b],[.68,.23,0x6f6f66],[1.02,-.14,shale]];

function makeDebrisCut(k,layered){
  k.bank({length:layered?5.5:6.0,width:1.08,height:layered?2.2:1.62,bend:.22,tilt:-.24,phase:.5,section:cutFace,endShape:.64});
  for(let i=0;i<14;i++){
    const t=i/13,u=-1.1-.43*Math.sin(i*1.63),v=(t-.5)*5.4,r=.08+.13*(.5+.5*Math.sin(i*5+1));
    k.stone(u,v,r,r*.77,r*.69,i+.4,i%3===0?gneiss:scree);
  }
  return k.point(-.42,-.3,layered?1.06:.80);
}
function makeChannel(k){
  const inside=[[-.62,-.05,scree],[-.39,.12,shale],[-.12,.47,ice],[-.07,.72,0xadbdc0],[.06,1,0x88867b],[.36,.75,scree],[.82,.27,shale],[1.25,-.05,shale]];
  const lower=[[-1.03,-.05,scree],[-.58,.44,scree],[-.24,.79,shale],[-.04,1,0x91a4a4],[.17,.55,ice],[.38,.18,deep],[.62,-.04,shale]];
  k.bank({length:6.8,width:.82,height:1.10,center:.71,bend:.32,tilt:-.18,phase:.28,section:inside});
  k.bank({length:5.65,width:.64,height:.51,center:-.60,bend:.33,tilt:-.15,phase:.18,along:.18,section:lower});
  for(let i=0;i<14;i++){
    const a=i*2.32,r=.055+.12*(.5+.5*Math.cos(i*.71));
    k.stone(.15+Math.sin(a)*.40,-2.40+Math.cos(a)*.73,r,r*.68,r*.72,a,i%3===0?gneiss:scree);
  }
  return k.point(.49,-.64,.53);
}
// The same negative relief already changes the route's terrain triangles, camera and
// boot support. This transparent ice skin only shades the exposed walls of that cut.
function buildFracture({T,parent,site,sample,material,footSurface,surface}){
  const rift=surface.fieldRift;
  const group=new T.Group();group.name='昆布雪岸内的浅冰隙';group.position.set(site.x,site.y,site.z);parent.add(group);
  const geometry=new T.BufferGeometry(),positions=[],colours=[],indices=[];
  // The regular vertices of the active contact window remain on this world lattice when it moves.
  const spacing=.625,half=9,count=1+Math.ceil(2*half/spacing),x0=Math.floor((site.x-half)/spacing)*spacing,z0=Math.floor((site.z-half)/spacing)*spacing;
  const lip=new T.Color(0xb4c9cf),floor=new T.Color(0x527580),tint=new T.Color();
  for(let iz=0;iz<count;iz++)for(let ix=0;ix<count;ix++){
    const x=x0+ix*spacing,z=z0+iz*spacing,{u,v}=rift.local(x,z),section=rift.section(u,v);
    positions.push(x-site.x,sample(x,z)-site.y,z-site.z);
    tint.copy(lip).lerp(floor,clamp(section.depth/2.2,0,1));
    const vein=1-.09*Math.exp(-((section.depth-.65-.025*v)**2)/.024);
    colours.push(tint.r*vein,tint.g*vein,tint.b*vein,section.face);
  }
  for(let iz=0;iz<count-1;iz++)for(let ix=0;ix<count-1;ix++){
    const a=iz*count+ix,b=a+count,c=a+1,d=b+1;
    if(Math.max(colours[4*a+3],colours[4*c+3],colours[4*b+3],colours[4*d+3])<.001)continue;
    indices.push(a,b,c,c,b,d);
  }
  const coord=new T.Float32BufferAttribute(positions,3);geometry.setAttribute('position',coord);
  geometry.setAttribute('color',new T.Float32BufferAttribute(colours,4));
  geometry.setAttribute('bedded',new T.BufferAttribute(new Float32Array(positions.length/3),1));
  geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
  const lining=material.clone();lining.onBeforeCompile=material.onBeforeCompile;
  lining.customProgramCacheKey=()=>material.customProgramCacheKey()+'-fissure';
  lining.transparent=true;lining.depthWrite=false;lining.polygonOffset=true;lining.polygonOffsetFactor=-2;lining.polygonOffsetUnits=-1;
  const mesh=new T.Mesh(geometry,lining);mesh.receiveShadow=true;mesh.renderOrder=2;group.add(mesh);
  const wall=rift.world(1.34,.25),focus={...wall,y:sample(wall.x,wall.z)+.07};
  let fitted=false;
  function step(session,pos){
    const dist=Math.hypot(pos[0]-site.x,pos[2]-site.z);group.visible=dist<36;
    if(!footSurface||fitted||dist>10)return;
    for(let i=0;i<coord.count;i++){const x=site.x+coord.getX(i),z=site.z+coord.getZ(i);coord.setY(i,footSurface(x,z)-site.y+.001);}
    coord.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere();
    focus.y=footSurface(wall.x,wall.z)+.07;fitted=true;
  }
  return {focus,step,solid:()=>false,stats:()=>({ready:true,source:'field-rift-terrain',clearance:rift.anchor.clearance,
    sideApproach:rift.world(-2.0,-8.7),opening:rift.floorAt(-7.75),through:rift.floorAt(.5),exit:rift.floorAt(8.4),floorLine:Array.from({length:17},(_,i)=>rift.floorAt(-8+i))}),
    dispose(){parent.remove(group);group.clear();geometry.dispose();lining.dispose();}};
}
function makeBeds(k){
  k.bank({length:4.85,width:1.35,height:1.32,bend:.18,tilt:-.29,phase:.85,section:rockBeds,endShape:.69,crestBias:.055});
  for(let i=0;i<7;i++)k.stone(-1.17-.50*Math.cos(i*.9),-2.25+i*.61,.17+.07*(i%3),.17,.12,i+.73,i%2?scree:gneiss);
  return k.point(-.44,.18,.84);
}

function makeOldTracks(T,k,site,parent,footSurface){
  // A single continuous skin blends into the drift and ground. Compressed toe/heel hollows,
  // raised rims and the edges of old sole marks all share that skin; there are no floating cover disks.
  const marks=[],loose=new T.Group();parent.add(loose);
  const hand=Math.sign(site.side)||1;
  for(let i=0;i<15;i++){
    const v=(i-7)*.56,u=-.33+.27*Math.sin(i*.35)+(i%2?.125:-.12);
    marks.push({p:k.point(u,v),u,v,index:i,covered:i>=5&&i<=9});
  }
  const columns=46,rows=168,num=(columns+1)*(rows+1),ground=new Float32Array(num);
  const surfacePos=new Float32Array(3*num),surfaceCol=new Float32Array(4*num),indices=[];
  const coverGeometry=new T.BufferGeometry();
  const coverPosition=new T.BufferAttribute(surfacePos,3).setUsage(T.DynamicDrawUsage);
  const coverColor=new T.BufferAttribute(surfaceCol,4).setUsage(T.DynamicDrawUsage);
  coverGeometry.setAttribute('position',coverPosition);coverGeometry.setAttribute('color',coverColor);
  const shade=new T.Color(),compressed=new T.Color(0x687f90);let seenMask=0;
  function cover(){
    let j=0;
    for(let iz=0;iz<=rows;iz++)for(let ix=0;ix<=columns;ix++,j++){
      const v=4.6*(2*iz/rows-1),u=1.47*(2*ix/columns-1)-.20;
      let carve=0,lip=0,pressed=0,edge=0;
      const closest=Math.round(v/.56)+7;
      for(let mi=Math.max(0,closest-1);mi<=Math.min(marks.length-1,closest+1);mi++){
        const m=marks[mi];
        const dz=v-m.v;if(Math.abs(dz)>.30)continue;
        const dx=u-m.u-.065*dz;if(Math.abs(dx)>.22)continue;
        const fore=Math.hypot(dx/.108,(dz-.068)/.144);
        const heel=Math.hypot((dx+.012)/.085,(dz+.126)/.083);
        const r=Math.min(fore,heel),fresh=!m.covered||!!(seenMask&(1<<m.index));
        const inside=1-clamp((r-.53)/.52,0,1),rim=Math.max(0,1-Math.abs(r-1.07)/.40);
        const held=fresh?1:.19,sole=.76+.24*Math.cos(dz*76+Math.abs(dx)*17)**2;
        carve=Math.max(carve,inside*held*.017);
        lip=Math.max(lip,rim*held*.028*(1+.34*Math.cos(dx*17)));
        pressed=Math.max(pressed,inside*held*sole);edge=Math.max(edge,rim*held);
      }
      const color=shade.setHex(0xd9e2e5).lerp(compressed,pressed);
      coverPosition.setXYZ(j,hand*u,ground[j]+.023-carve+lip,v);
      coverColor.setXYZW(j,color.r,color.g,color.b,clamp(pressed*.89+edge*.39,0,.89));
    }
    coverPosition.needsUpdate=coverColor.needsUpdate=true;coverGeometry.computeVertexNormals();coverGeometry.computeBoundingSphere();
  }
  for(let iz=0;iz<=rows;iz++)for(let ix=0;ix<=columns;ix++){
    const v=4.6*(2*iz/rows-1),u=1.47*(2*ix/columns-1)-.20,j=iz*(columns+1)+ix;
    ground[j]=k.point(u,v).y-site.y;
    if(iz&&ix){let a=j-columns-2,b=j-1,c=j-columns-1;
      if(hand>0)indices.push(a,b,c,c,b,j);else indices.push(a,c,b,c,j,b);}
  }
  coverGeometry.setIndex(indices);cover();
  const traceMaterial=new T.MeshStandardMaterial({vertexColors:true,transparent:true,depthWrite:false,roughness:.98,polygonOffset:true,polygonOffsetFactor:-1});
  const skin=new T.Mesh(coverGeometry,traceMaterial);skin.receiveShadow=true;skin.renderOrder=3;k.group.add(skin);
  // A short plume belongs to a real foot crossing. Reuse one small batch; it merely falls in still air.
  const count=54,coords=new Float32Array(count*3);
  const pg=new T.BufferGeometry(),positions=new T.BufferAttribute(coords,3).setUsage(T.DynamicDrawUsage);pg.setAttribute('position',positions);
  const dust=new T.PointsMaterial({color:0xd6e0e2,size:.037,transparent:true,opacity:0,depthWrite:false});
  const spray=new T.Points(pg,dust);spray.frustumCulled=false;spray.visible=false;loose.add(spray);
  const coverable=marks.reduce((mask,m)=>m.covered?mask|(1<<m.index):mask,0);
  let pulse=null,last=null,lastSession=null,fitted=false;
  function step(s,pos,paused,wind){
    const record=s.fieldNotes?.snowSteps?.[site.id],mask=Number.isInteger(record)?record&coverable:0;
    let refit=false;
    if(footSurface&&!fitted&&Math.hypot(pos[0]-site.x,pos[2]-site.z)<10){
      for(let iz=0;iz<=rows;iz++)for(let ix=0;ix<=columns;ix++){
        const q=k.world(1.47*(2*ix/columns-1)-.20,4.6*(2*iz/rows-1));
        ground[iz*(columns+1)+ix]=footSurface(q.x,q.z)-site.y;
      }
      for(const m of marks)m.p.y=footSurface(m.p.x,m.p.z);
      fitted=refit=true;
    }
    const before=seenMask;
    if(s!==lastSession){lastSession=s;last=null;seenMask=mask;pulse=null;spray.visible=false;}
    seenMask|=mask;
    const dx=last?pos[0]-last[0]:0,dz=last?pos[2]-last[1]:0,d2=dx*dx+dz*dz;
    if(!paused&&d2>1e-6&&d2<9&&['out','back'].includes(s.leg)){
      for(const m of marks){
        if(!m.covered||(seenMask&(1<<m.index)))continue;
        const t=clamp(((m.p.x-last[0])*dx+(m.p.z-last[1])*dz)/d2,0,1);
        if(Math.hypot(last[0]+t*dx-m.p.x,last[1]+t*dz-m.p.z)>.27)continue;
        seenMask|=1<<m.index;
        if(!s.fieldNotes||typeof s.fieldNotes!=='object')s.fieldNotes={};
        if(!s.fieldNotes.snowSteps||typeof s.fieldNotes.snowSteps!=='object')s.fieldNotes.snowSteps={};
        s.fieldNotes.snowSteps[site.id]=seenMask;
        pulse={at:s.seconds,origin:m.p,wind:clamp(wind||0,0,28)};
      }
    }
    if(refit||before!==seenMask)cover();
    last=[pos[0],pos[2]];
    if(!pulse){
      const sweep=(s.seconds+.017*site.stationM)%5.7;
      if(wind<6||sweep>1.65||Math.hypot(pos[0]-site.x,pos[2]-site.z)>15){spray.visible=false;return;}
      const m=marks[7].p;spray.position.set(m.x-.62,m.y+.09,m.z);spray.visible=true;
      dust.opacity=.29*Math.sin(sweep/1.65*Math.PI)*clamp((wind-5)/10,0,1);
      for(let i=0;i<count;i++){
        const t=(i*.061+sweep*.72)%1,z=Math.sin(i*2.399)*.47;
        positions.setXYZ(i,t*(.70+.12*wind),.028+.083*Math.sin(Math.PI*t)+.025*Math.sin(i*1.22),z+.054*t*Math.sin(i));
      }
      positions.needsUpdate=true;return;
    }
    const t=s.seconds-pulse.at;
    if(t>1.0||t<0){pulse=null;spray.visible=false;return;}
    const p=pulse.origin;spray.position.set(p.x,p.y+.06,p.z);spray.visible=true;dust.opacity=.76*(1-t);
    for(let i=0;i<count;i++){
      const a=i*2.39996,b=(i%11)/10,age=t*(.76+.24*b);
      positions.setXYZ(i,Math.cos(a)*(.08+.26*age)+pulse.wind*.12*age,Math.max(.008,(.83+.44*b)*age-.91*age*age),Math.sin(a)*(.11+.33*age));
    }
    positions.needsUpdate=true;
  }
  return {focus:k.point(-.28,-.94,.075),step,stats:()=>({tracks:marks.length,uncovered:marks.filter(m=>seenMask&(1<<m.index)).map(m=>m.index),
    covered:marks.filter(m=>m.covered).map(m=>[m.p.x,m.p.z]),snowMoving:!!pulse}),dispose(){parent.remove(loose);loose.clear();coverGeometry.dispose();traceMaterial.dispose();pg.dispose();dust.dispose();}};
}

export const discoveryModes=new Set(['cut','channel','fins','drift','beds']);
export function createDiscoveryMaterials(T,surface,signal){return fieldMaterial(T,surface,signal);}
export function buildDiscovery(args){
  const {T,parent,site,sample,material,footSurface}=args;
  if(site.mode==='fins')return buildFracture(args);
  const k=sectionWorkshop(T,site,parent,sample,material);
  let focus,track=null;
  switch(site.mode){
    case 'cut':focus=makeDebrisCut(k,site.id==='lower-ice-layers');break;
    case 'channel':focus=makeChannel(k);break;
    case 'beds':focus=makeBeds(k);break;
    case 'drift':track=makeOldTracks(T,k,site,parent,footSurface);focus=track.focus;break;
  }
  k.build();
  return {focus,solid:k.solid,step:track?.step,stats:track?.stats,dispose(){track?.dispose();k.dispose();}};
}
