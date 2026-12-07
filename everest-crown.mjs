/* An optional refinement of 813 already present triangles.
 * Source meshes keep their exact perimeter, normal lighting, material slots and current contact window.
 */
const sourceHash='d36ef11b5e7f7d0d9f9994be0f5b877445b97e3a4f8eb44363e6b4f5b7ca32c7';
const key=(a,b,c)=>a*17179869184+b*131072+c;
const mid={x:3456,z:1328};
function blend(lo,hi,x){const u=Math.max(0,Math.min(1,(x-lo)/(hi-lo)));return u*u*(3-2*u);}
function decode(buffer,T){
 const v=new DataView(buffer);if(buffer.byteLength<20||v.getUint32(0)!==0x45564331||v.getUint32(8,true)!==8||v.getUint32(12,true)!==2)throw Error('峰冠资料头不匹配');
 const n=v.getUint32(4,true);if(n<300||n>65535||n*20+16>v.byteLength)throw Error('峰冠网格不完整');
 const positions=new Float32Array(n*3),normals=new Float32Array(n*3),fine=new Float32Array(n*4),observed=new Uint8Array(n*3);
 for(let i=0;i<n;i++){
   const off=16+20*i,j=i*3,k=i*4;
   positions[j]=mid.x+v.getInt16(off,true)*.5;positions[j+1]=v.getFloat32(off+4,true);positions[j+2]=mid.z+v.getInt16(off+2,true)*.5;
   normals[j]=v.getInt8(off+10)/127;normals[j+2]=v.getInt8(off+11)/127;normals[j+1]=Math.sqrt(Math.max(0,1-normals[j]**2-normals[j+2]**2));
   fine[k]=v.getInt16(off+8,true)*.01;fine[k+1]=v.getInt8(off+12)/127;fine[k+2]=v.getInt8(off+13)/127;fine[k+3]=v.getUint8(off+17)/255;
   observed[j]=v.getUint8(off+14);observed[j+1]=v.getUint8(off+15);observed[j+2]=v.getUint8(off+16);
 }
 let at=16+n*20;const source=new Map(),groups=[],medium=[],far=[];
 for(let id=0;id<2;id++){
   if(at+8>v.byteLength)throw Error('未收到峰冠的面索引');
   const original=v.getUint32(at,true),newN=v.getUint32(at+4,true);at+=8;
   if(!original||newN!==original*192||at+original*12+newN*2>v.byteLength)throw Error('峰冠的量测网格与底图不匹配');
   const keys=[];for(let k=0;k<original;k++){keys.push(key(v.getUint32(at,true),v.getUint32(at+4,true),v.getUint32(at+8,true)));at+=12;}
   const indices=new Uint16Array(newN);for(let k=0;k<newN;k++){indices[k]=v.getUint16(at,true);at+=2;if(indices[k]>=n)throw Error('峰冠三角形超出测区');}
   const dense=[],regional=[],wide=[];
   for(let face=0;face<original;face++){
     const base=face*192;let active=false;
     for(let j=base;j<base+192;j++){const k=indices[j];if(fine[k*4+3]||observed[k*3+1])active=true;}
     // A missing observation is exactly the existing face. Leave it in the original draw and GPU buffer.
     if(!active)continue;source.set(keys[face],id);
     for(let j=base;j<base+192;j++)dense.push(indices[j]);
     const grid=new Int32Array(81);let j=base;
     for(let a=0;a<8;a++)for(let b=0;b<8-a;b++){grid[9*a+b]=indices[j];grid[9*(a+1)+b]=indices[j+1];grid[9*a+b+1]=indices[j+2];j+=a+b<7?6:3;}
     const fill=(target,stride)=>{
       for(let a=0;a<8;a+=stride)for(let b=0;b<8-a;b+=stride){
         target.push(grid[9*a+b],grid[9*(a+stride)+b],grid[9*a+b+stride]);
         if(a+b<8-stride)target.push(grid[9*(a+stride)+b],grid[9*(a+stride)+b+stride],grid[9*a+b+stride]);
       }
     };
     // Every face in a level uses the same boundary splits. Native no-data neighbours are collinear on each shared edge.
     fill(regional,2);fill(wide,4);
   }
   groups.push(new Uint16Array(dense));medium.push(new Uint16Array(regional));far.push(new Uint16Array(wide));

 }
 if(at!==v.byteLength)throw Error('峰冠资料长度有误');
 return {source,groups,medium,far,positions,normals,fine,attributes:{
   position:new T.BufferAttribute(positions,3),normal:new T.BufferAttribute(normals,3),
   peakRefinement:new T.BufferAttribute(fine,4),peakObservation:new T.BufferAttribute(observed,3,true)
 }};
}
function improvedMaterial(T,base,uniforms){
 const m=base.clone();m.name='主峰岩雪 · 原地实测细化';
 m.customProgramCacheKey=()=>base.customProgramCacheKey()+':registered-crown-1';
 m.onBeforeCompile=function(shader,renderer){
   base.onBeforeCompile.call(base,shader,renderer);Object.assign(shader.uniforms,uniforms);
   shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
     attribute vec4 peakRefinement;attribute vec3 peakObservation;
     uniform vec2 peakClimber;uniform float peakDetail;
     varying vec3 crownRecord;
     float distantCrownGeometry(){vec2 delta=abs(position.xz-peakClimber);
       return peakRefinement.w*peakDetail*smoothstep(205.,295.,max(delta.x,delta.y));}
   `).replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
     float weightCrown=distantCrownGeometry();
     vec3 measuredCrownNormal=normalize(vec3(peakRefinement.y,sqrt(max(.001,1.-dot(peakRefinement.yz,peakRefinement.yz))),peakRefinement.z));
     objectNormal=normalize(mix(objectNormal,measuredCrownNormal,weightCrown));
   `).replace('#include <begin_vertex>',`#include <begin_vertex>
     transformed.y+=peakRefinement.x*distantCrownGeometry();
     crownRecord=peakObservation;
     crownRecord.g*=peakDetail*smoothstep(50.,113.,length(position.xz-peakClimber));
   `);
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 crownRecord;')
     .replace('#include <alphamap_fragment>',`#include <alphamap_fragment>
       float observation=smoothstep(.04,.67,crownRecord.g);
       if(observation>.0001){
         float snow=smoothstep(.07,.88,crownRecord.b);
         // An occlusion-tested reflectance from the photographed face; the sun remains the scene's sun.
         vec3 garnetAndSnow=mix(vec3(.142,.132,.126),vec3(.78,.804,.823),snow);
         garnetAndSnow*=clamp(exp2((crownRecord.r-.50)*2.2),.52,1.58);
         diffuseColor.rgb=mix(diffuseColor.rgb,garnetAndSnow,observation*.86);
       }`);
 };
 return m;
}
function buildOwners(T,terrain,data){
 const swaps=[],baseForGroup=[];let matches=0;const siblings=terrain.mesh.children.slice();
 try{
   for(const mesh of siblings){
     const g=mesh.geometry,sphere=g?.boundingSphere;if(!g?.index||!sphere)continue;
     if(Math.hypot(sphere.center.x-mid.x,sphere.center.z-mid.z)>sphere.radius+700)continue;
     const idx=g.index.array,retained=[];let removed=0;
     for(let k=0;k<idx.length;k+=3){const id=data.source.get(key(idx[k],idx[k+1],idx[k+2]));
       if(id===undefined)retained.push(idx[k],idx[k+1],idx[k+2]);else{baseForGroup[id]=mesh.material;removed++;}}
     if(!removed)continue;matches+=removed;
     const outside=new T.BufferGeometry();for(const [name,att]of Object.entries(g.attributes))outside.setAttribute(name,att);
     outside.setIndex(new T.BufferAttribute(new Uint32Array(retained),1));outside.boundingSphere=sphere.clone();
     swaps.push({mesh,original:g,outside});
   }
   if(matches!==data.source.size||!baseForGroup[0]||!baseForGroup[1])throw Error('峰冠与当前测绘分片不一致');
 }catch(error){for(const s of swaps)s.outside.dispose();throw error;}
 return {swaps,baseForGroup};
}
export function createEverestCrown({T,terrain,survey,signal,baseURL=new URL('./everest-crown.bin?build=khumbu-field-30',import.meta.url)}){
 const uniforms={peakClimber:{value:new T.Vector2()},peakDetail:{value:0}};
 const state={available:false,active:false,requests:0,baseTriangles:0,detailTriangles:0,level:null,fade:0,issue:null};
 const controller=new AbortController(),abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 let phase='idle',disposed=false,lastFailure=-1e8,loadedAt=0,owners=null,patches=[],data=null,cellIndex=null,anchorCell=null;
 const readyToLoad=survey?.meta?.mesh?.sha256===sourceHash;
 const cellKey=(x,z)=>Math.floor(x/32)+2048*Math.floor(z/32);
 function indexSurface(source){
   const grid=new Map(),pos=source.positions;
   for(let group=0;group<source.groups.length;group++){
     const indices=source.groups[group];
     for(let k=0;k<indices.length;k+=3){
       const a=3*indices[k],b=3*indices[k+1],c=3*indices[k+2];
       const west=Math.min(pos[a],pos[b],pos[c]),east=Math.max(pos[a],pos[b],pos[c]);
       const north=Math.min(pos[a+2],pos[b+2],pos[c+2]),south=Math.max(pos[a+2],pos[b+2],pos[c+2]);
       for(let col=Math.floor(west/32);col<=Math.floor(east/32);col++)for(let row=Math.floor(north/32);row<=Math.floor(south/32);row++){
         const ix=col+2048*row;if(!grid.has(ix))grid.set(ix,[]);grid.get(ix).push(group*1000000+k);
       }
     }
   }
   return grid;
 }
 function lookupCell(x,z){
   const cell=cellIndex?.get(cellKey(x,z));if(!cell)return null;
   const a=data.positions;
   for(const code of cell){
     const indices=data.groups[Math.floor(code/1000000)],k=code%1000000;
     const ia=indices[k],ib=indices[k+1],ic=indices[k+2],i=ia*3,j=ib*3,l=ic*3;
     const dx=x-a[i],dz=z-a[i+2],Bx=a[j]-a[i],Bz=a[j+2]-a[i+2],Cx=a[l]-a[i],Cz=a[l+2]-a[i+2],det=Bx*Cz-Bz*Cx;if(!det)continue;
     const u=(dx*Cz-dz*Cx)/det,v=(dz*Bx-dx*Bz)/det;if(u<-.00001||v<-.00001||u+v>1.00001)continue;
     return [[ia,1-u-v],[ib,u],[ic,v]];
   }
   return null;
 }
 function start(now){
   if(disposed||phase==='loading'||!readyToLoad||now-lastFailure<1900)return;
   phase='loading';state.requests++;
   fetch(baseURL,{signal:controller.signal}).then(r=>{if(!r.ok)throw Error('峰冠观测暂未就绪');return r.arrayBuffer();}).then(bin=>{
     if(disposed||controller.signal.aborted)return;
     data=decode(bin,T);owners=buildOwners(T,terrain,data);cellIndex=indexSurface(data);anchorCell=lookupCell(3456.898,1327.514);
     patches=data.groups.map((indices,id)=>{
       const g=new T.BufferGeometry();for(const [name,a]of Object.entries(data.attributes))g.setAttribute(name,a);
       g.setIndex(new T.BufferAttribute(indices,1));g.computeBoundingSphere();g.boundingSphere.radius+=100;
       const m=improvedMaterial(T,owners.baseForGroup[id],uniforms),o=new T.Mesh(g,m);
       const alternate=indices=>{const part=new T.BufferGeometry();for(const [name,a]of Object.entries(data.attributes))part.setAttribute(name,a);
         part.setIndex(new T.BufferAttribute(indices,1));part.boundingSphere=g.boundingSphere.clone();return part;};
       o.userData.peakLevels={close:g,middle:alternate(data.medium[id]),far:alternate(data.far[id])};o.name='珠峰主峰测绘 · '+id;o.visible=false;o.receiveShadow=true;
       terrain.mesh.add(o);return o;
     });
     loadedAt=performance.now();phase='loaded';state.available=true;state.baseTriangles=data.source.size;
     state.detailTriangles=data.groups.reduce((n,v)=>n+v.length/3,0);state.issue=null;
   }).catch(e=>{if(disposed||controller.signal.aborted)return;phase='idle';lastFailure=performance.now();state.issue=String(e?.message||e);});
 }
 function toggle(on){
   if(on===state.active||!owners)return;
   for(const s of owners.swaps)s.mesh.geometry=on?s.outside:s.original;
   for(const patch of patches)patch.visible=on;
   state.active=on;
 }
 function update({camera,zoom,position,height=globalThis.innerHeight??720,now=performance.now(),covered=false,summitCover=covered?1:0}){
   if(disposed||!Array.isArray(position)&&!ArrayBuffer.isView(position))return;
   const d=Math.hypot(camera.position.x-mid.x,camera.position.y-8848,camera.position.z-mid.z);
   // Load proactively anywhere within the Khumbu/Everest basin so the peak crown never pops mid-flight.
   const interest=d<24000&&(zoom>14||Math.hypot(position[0]-mid.x,position[2]-mid.z)<6500);
   if(phase==='idle'&&interest)start(now);
   if(phase!=='loaded')return;
   const coverFade=1-blend(0.05,0.45,summitCover);
   const strength=(1-blend(11000,24500,d))*blend(0,950,now-loadedAt)*coverFade;
   uniforms.peakClimber.value.set(position[0],position[2]);uniforms.peakDetail.value=strength;state.fade=strength;
   // Keep highest-detail crown mesh ('close') locked to eliminate discrete close/middle/far LOD pops.
   if(state.level!=='close'){
     state.level='close';state.detailTriangles=0;
     for(const patch of patches){patch.geometry=patch.userData.peakLevels.close;state.detailTriangles+=patch.geometry.index.count/3;}
   }
   toggle(strength>.0002);
 }
 function renderedCell(cell,original){
   if(!cell)return original;
   const q=uniforms.peakClimber.value;let h=0;
   for(const [idx,b]of cell){const p=idx*3,f=idx*4;
     const guard=blend(205,295,Math.max(Math.abs(data.positions[p]-q.x),Math.abs(data.positions[p+2]-q.y)));
     h+=b*data.fine[f]*data.fine[f+3]*guard*state.fade;
   }
   return original+h;
 }
 function renderedPeak(original){return state.active?renderedCell(anchorCell,original):original;}
 function renderedHeight(x,z,original){
   if(!state.active||Math.abs(x-mid.x)>690||Math.abs(z-mid.z)>690)return original;
   if(x===3456.898&&z===1327.514)return renderedPeak(original);
   return renderedCell(lookupCell(x,z),original);
 }
 return {update,renderedPeak,renderedHeight,stats:()=>({...state}),dispose(){
   disposed=true;abort();signal?.removeEventListener('abort',abort);toggle(false);
   for(const patch of patches){terrain.mesh.remove(patch);patch.material.dispose();
     for(const part of Object.values(patch.userData.peakLevels))part.dispose();}
   if(owners)for(const s of owners.swaps)s.outside.dispose();owners=null;data=null;patches=[];cellIndex=null;anchorCell=null;
 }};
}
