const baseMesh='d36ef11b5e7f7d0d9f9994be0f5b877445b97e3a4f8eb44363e6b4f5b7ca32c7';
const key=(a,b,c)=>a*17179869184+b*131072+c;
function unpack(bytes,regional){
 const d=new DataView(bytes);if(bytes.byteLength<20||d.getUint32(0)!==0x45565231)throw Error('未识别山脊测绘');
 const n=d.getUint32(4,true),groups=d.getUint32(8,true),positions=new Float32Array(n*3),normals=new Float32Array(n*3),sub=new Float32Array(n*4);
 let off=12;if(n>65535||groups!==4||off+n*16>=bytes.byteLength)throw Error('山脊测绘不完整');
 for(let i=0;i<n;i++,off+=16){
   const j=i*3,k=i*4;positions[j]=d.getInt32(off,true)*.25;positions[j+1]=5500+d.getInt16(off+8,true)*.25;positions[j+2]=d.getInt32(off+4,true)*.25;
   // The parent mesh bends into globe space beyond 4.5km. Apply the identical survey-to-world transform to refined vertices.
   const km=Math.hypot(positions[j],positions[j+2]),r=Math.min(1,Math.max(0,(km-4500)/9500));
   if(regional)positions[j+1]-=km*km/(2*6371008.8)*r*r*(3-2*r);
   normals[j]=d.getInt8(off+12)/127;normals[j+2]=d.getInt8(off+13)/127;normals[j+1]=Math.sqrt(Math.max(0,1-normals[j]**2-normals[j+2]**2));
   sub[k]=d.getInt16(off+10,true)*.025;sub[k+1]=d.getInt8(off+14)/127;sub[k+2]=d.getInt8(off+15)/127;sub[k+3]=1;
 }
 const faces=new Map();
 for(let g=0;g<groups;g++){
   const count=d.getUint32(off,true),m=d.getUint32(off+4,true);off+=8;
   const countOff=off+count*12,idxOff=countOff+count*2;if(idxOff+m*2>bytes.byteLength)throw Error('山脊索引不完整');
   const view=new Uint16Array(bytes,idxOff,m);let start=0;
   for(let j=0;j<count;j++){
     const a=d.getUint32(off+12*j,true),b=d.getUint32(off+12*j+4,true),c=d.getUint32(off+12*j+8,true),len=d.getUint16(countOff+j*2,true);
     faces.set(key(a,b,c),view.subarray(start,start+len));start+=len;
   }
   if(start!==m)throw Error('片区和原三角面不匹配');off=idxOff+m*2;
 }
 if(off!==bytes.byteLength)throw Error('山脊资料长度不符');
 return {positions,normals,sub,faces};
}
function surveyMaterial(base,morph){
 const m=base.clone();m.name='昆布 · 原址山脊';m.customProgramCacheKey=()=>base.customProgramCacheKey()+':khumbu-visible-ridges';
 m.onBeforeCompile=function(shader,renderer){
  base.onBeforeCompile.call(base,shader,renderer);shader.uniforms.khRidgeAmount=morph;
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
   attribute vec4 khRidgeDelta; uniform float khRidgeAmount;`)
  .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
    float khRidgePart=khRidgeDelta.w*khRidgeAmount;
    vec2 khNewN=khRidgeDelta.yz;vec3 khMeasuredN=normalize(vec3(khNewN.x,sqrt(max(.0001,1.-dot(khNewN,khNewN))),khNewN.y));
    objectNormal=normalize(mix(objectNormal,khMeasuredN,khRidgePart));`)
  .replace('#include <begin_vertex>',`#include <begin_vertex>
    transformed.y+=khRidgeDelta.x*khRidgeAmount;`)
  .replace('cwmSmoothWorldNormal=mat3(modelMatrix)*normal;', 'cwmSmoothWorldNormal=mat3(modelMatrix)*objectNormal;');
 };
 return m;
}
function reconstruct(T,obj,input,faces){
 const base=obj.geometry,idx=base.index.array,source=base.attributes.position.array,normal=base.attributes.normal.array;
 const remap=new Map(),position=[],n=[],delta=[],indices=[];let touched=0;
 function local(k,record){
   const tag=record?-k-1:k;let j=remap.get(tag);if(j!==undefined)return j;
   j=remap.size;remap.set(tag,j);const a=k*3,d=k*4;
   const pos=record?input.positions:source,norm=record?input.normals:normal;
   position.push(pos[a],pos[a+1],pos[a+2]);n.push(norm[a],norm[a+1],norm[a+2]);
   if(record)delta.push(input.sub[d],input.sub[d+1],input.sub[d+2],1);else delta.push(0,0,0,0);
   return j;
 }
 for(let k=0;k<idx.length;k+=3){
   const part=faces.get(key(idx[k],idx[k+1],idx[k+2]));
   if(part){touched++;for(const p of part)indices.push(local(p,true));}
   else indices.push(local(idx[k],false),local(idx[k+1],false),local(idx[k+2],false));
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('khRidgeDelta',new T.Float32BufferAttribute(delta,4));
 g.setIndex(indices);g.boundingSphere=base.boundingSphere.clone();g.boundingSphere.radius+=220;
 return {g,touched};
}
export function createValleyRidges({T,terrain,survey,signal,invalidate=()=>{},regional=false}){
 const state={ready:false,active:false,requests:0,replaced:0,issue:null},morph={value:0};let disposed=false,phase='idle',readyAt=0;
 const owners=[],materials=new Map(),control=new AbortController(),abort=()=>control.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 const branch=survey?.meta?.mesh?.sha256===baseMesh;
 async function begin(){
  phase='loading';state.requests++;
  try{
   const r=await fetch(new URL(regional?'./khumbu-route-ridges.bin.gz?build=khumbu-field-30':'./khumbu-valley-ridges.bin.gz?build=khumbu-field-30',import.meta.url),{signal:control.signal,priority:'low'});if(!r.ok)throw Error('暂未收到山脊高程');
   const data=unpack(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),regional);
   const all=terrain.mesh.children.slice();let matched=0,triangles=0;
   // Build compact local buffers per existing visibility sector. The number of draw calls never changes.
   for(const obj of all){
     const g=obj.geometry,idx=g?.index?.array;if(!idx||!g.boundingSphere||regional&&(g.getAttribute('khRidgeDelta')||g.getAttribute('peakRefinement')))continue;
     const bounds=g.boundingBox;
     if(regional&&(obj.material.userData.khumbuSurveyLevel!=='fine'||!bounds||bounds.max.x<4590||bounds.min.x>5720||bounds.max.z<3630||bounds.min.z>5310))continue;
     const matches=new Map();for(let k=0;k<idx.length;k+=3){const key0=key(idx[k],idx[k+1],idx[k+2]),part=data.faces.get(key0);if(part)matches.set(key0,part);}
     if(!matches.size)continue;
     const a=reconstruct(T,obj,data,matches);matched+=a.touched;triangles+=(a.g.index.count-g.index.count)/3;
     if(!materials.has(obj.material))materials.set(obj.material,surveyMaterial(obj.material,morph));
     owners.push({obj,original:g,base:obj.material,patched:a.g,material:materials.get(obj.material)});
     // Yield before building the next sector; the player can move while the terrain arrives.
     if(owners.length%3===0)await new Promise(done=>setTimeout(done,0));
     if(disposed||control.signal.aborted)return;
   }
   if(matched!==data.faces.size)throw Error('山脊与当前测绘版本不匹配');
   state.replaced=matched;state.maxAdditionalTriangles=triangles;state.sectors=owners.length;state.ready=true;phase='ready';readyAt=performance.now();invalidate();
  }catch(e){if(!disposed){state.issue=String(e.message||e);phase='failed';}}
 }
 function update({position,zoom,visible,still=false,now=performance.now()}){
   if(disposed||!branch||typeof DecompressionStream!=='function')return;
   const dist=Math.hypot(position[0]+3920,position[2]-35);
   const relevant=regional?Math.hypot(position[0]-4810,position[2]-4360)<9200:dist<9200;
   if(phase==='idle'&&visible&&relevant&&zoom<14000)begin();
   if(!state.ready)return;
   if(still)readyAt=Math.min(readyAt,now-1250);
   const t=still?1:Math.min(1,Math.max(0,(now-readyAt)/1200)),far=1-Math.max(0,Math.min(1,(zoom-10500)/16000));
   morph.value=t*t*(3-2*t)*far;
   const on=morph.value>.0003;
   if(on!==state.active){state.active=on;for(const o of owners){o.obj.geometry=on?o.patched:o.original;o.obj.material=on?o.material:o.base;}}
 }
 function dispose(){disposed=true;abort();signal?.removeEventListener('abort',abort);
   for(const o of owners){if(o.obj.geometry===o.patched){o.obj.geometry=o.original;o.obj.material=o.base;}o.patched.dispose();}
   for(const m of materials.values())m.dispose();owners.length=0;materials.clear();
 }
 return {update,stats:()=>({...state,weight:morph.value}),dispose};
}
