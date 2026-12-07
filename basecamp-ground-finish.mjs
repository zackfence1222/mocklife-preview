// scene_asset v05: source metre UVs, micro-height relief, authored snow,
// photographic colour gains and the original 24 morainic rock prototypes.
import {bitmapTexture} from './cwm-terrain.mjs?build=khumbu-camera-33';
import {rockFootprint,rockOccupies} from './basecamp-rock-contact.mjs';

const surfUniforms = `
uniform sampler2D campRubble, campIce, campFusion, campSurface;
vec2 campA(vec2 p){return p/2.5+.12*vec2(sin(p.y*.37+p.x*.13),cos(p.x*.27-p.y*.11));}
vec2 campB(vec2 p){return vec2(.819648*p.x-.572867*p.y,.572867*p.x+.819648*p.y)/3.1+vec2(.31,.73);}
vec3 campGain(vec2 xz){vec2 uv=clamp((xz+256.)/512.,0.,1.);return texture2D(campFusion,vec2(uv.x,1.-uv.y)).rgb*.5+.75;}
vec3 campColor(vec2 xz,float snow,out float relief){
 vec2 p=xz*vec2(1.,-1.);
 float w=smoothstep(.43,.57,.5+.32*sin(p.x*.37+p.y*.19)*cos(p.y*.43));
 vec4 sampleAB=mix(texture2D(campRubble,campA(p)),texture2D(campIce,campB(p)),w);
 relief=sampleAB.a*.4-.15;
 vec3 color=sampleAB.rgb;
 float top=max(color.r,max(color.g,color.b));
 return mix((top+(color-top)*.90)*1.03,vec3(.72,.79,.82),snow)*campGain(xz);
}
vec3 campBump(vec3 n,vec3 viewPos,float bump){
 vec3 sx=dFdx(-viewPos),sy=dFdy(-viewPos),r1=cross(sy,n),r2=cross(n,sx);
 float det=dot(sx,r1);
 return normalize(max(abs(det),1e-9)*n-sign(det)*(dFdx(bump)*r1+dFdy(bump)*r2)*(1.-smoothstep(12.,28.,length(viewPos)))*.45);
}`;

function decodeStones(T,buffer){
 const shapes = new Map(), data = new DataView(buffer);
 let offset=0;
 while(offset<buffer.byteLength){
  const id=data.getUint32(offset,true), n=data.getUint32(offset+4,true), count=data.getUint32(offset+8,true);
  offset+=12;
  if(id>=24 || shapes.has(id) || n===0 || count%3 || offset+n*18+count*2>buffer.byteLength)throw Error('营地岩块数据损坏');
  // The next record may be 2-byte aligned; copy just the vertex payload.
  const pos=new Float32Array(buffer.slice(offset,offset+n*12));offset+=n*12;
  const normals=new Int16Array(buffer,offset,n*3);offset+=n*6;
  const indices=new Uint16Array(buffer,offset,count);offset+=count*2;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.BufferAttribute(normals,3,true));
  geo.setIndex(new T.BufferAttribute(indices,1));geo.computeBoundingSphere();shapes.set(id,geo);
 }
 if(shapes.size!==24)throw Error('营地岩块原型不全');
 return shapes;
}

export async function loadCampGroundFinish(T,baseURL,signal){
 const textures=[],controller=new AbortController(),stones=[],landmarkRocks=[],materials=new Set();
 const abort=()=>controller.abort();
 signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();
 let shapes,closed=false,frame,previousX=Infinity,previousZ=Infinity,wasNear=false;
 const uniforms={};
 async function texture(name,key,repeat=false,linear=false){
  const map=await bitmapTexture(T,new URL(name,baseURL),controller.signal);
  if(closed||controller.signal.aborted){map.image?.close?.();map.dispose();throw new DOMException('已离开营地','AbortError');}
  if(repeat)map.wrapS=map.wrapT=T.RepeatWrapping;
  map.colorSpace=linear?T.NoColorSpace:T.SRGBColorSpace;
  map.needsUpdate=true;textures.push(map);uniforms[key]={value:map};
 }
 async function geometry(){
  const r=await fetch(new URL('moraine-rocks.bin.gz',baseURL),{signal:controller.signal});
  if(!r.ok)throw Error('营地碎石暂未载入');
  // Hosting may already have decoded Content-Encoding: gzip.
  const bytes=new Uint8Array(await r.arrayBuffer());
  const arr=bytes[0]===31&&bytes[1]===139?await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():bytes.buffer;
  if(controller.signal.aborted||closed)throw new DOMException('已离开营地','AbortError');
  shapes=decodeStones(T,arr);
 }
 function dispose(){
  if(closed)return;closed=true;abort();
  for(const map of textures){map.dispose();map.image?.close?.();}
  for(const geo of shapes?.values()||[])geo.dispose();
  for(const material of materials)material.dispose();
 }
 try{
  await Promise.all([texture('rubble-relief.webp','campRubble',true),texture('icebed-relief.webp','campIce',true),
   texture('moraine-color.webp','campRock',true),texture('camp-fusion.png','campFusion',false,true),
   texture('camp-surface.webp','campSurface',false,true),geometry()]);
 }catch(error){dispose();throw error;}
 finally{signal.removeEventListener('abort',abort);}

 function applyMaterial(material){
  const prior=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'-camp-surface-relief';
  material.onBeforeCompile=function(shader,renderer){
   prior.call(this,shader,renderer);Object.assign(shader.uniforms,uniforms);
   shader.fragmentShader=shader.fragmentShader
    .replace('#include <common>','#include <common>\nuniform vec4 campBasis;\n'+surfUniforms)
    .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
     vec2 rel=zoneWorld.xz-campBasis.xy;
     vec2 campXZ=vec2(dot(rel,vec2(campBasis.z,-campBasis.w)),18.+dot(rel,campBasis.wz));
     vec2 st=(campXZ+vec2(32.,36.))/64.;
     float edge=64.*min(min(st.x,1.-st.x),min(st.y,1.-st.y));
     float rockBlend=0.,relief=0.,residual=0.;vec3 campN=vec3(0.,1.,0.);
     if(edge>0.){
      float aerial=smoothstep(18.,105.,distance(cameraPosition,zoneWorld));
      float rim=32.*(1.-length(st*2.-1.))+1.7*sin(.21*campXZ.x+.12*campXZ.y)+1.3*sin(.19*campXZ.y-.09*campXZ.x);
      float inner=mix(edge,min(edge,rim),aerial);
      rockBlend=smoothstep(0.,mix(1.6,23.,aerial),inner)*(1.-.68*aerial);
      // 641 samples include both metric endpoints; address texel centres.
      vec4 surface=texture2D(campSurface,(st*640.+.5)/641.);
      vec2 nz=surface.rg*2.-1.;
      campN=vec3(campBasis.z*nz.x+campBasis.w*nz.y,sqrt(max(.0001,1.-dot(nz,nz))),-campBasis.w*nz.x+campBasis.z*nz.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,campColor(campXZ,surface.b,relief),rockBlend);
      residual=(relief-(surface.a*.4-.15))*(1.-surface.b);
     }`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     if(rockBlend>0.){
      vec3 trueN=normalize(mat3(viewMatrix)*campN);
      normal=normalize(mix(normal,campBump(trueN,vViewPosition,residual),rockBlend));
      roughnessFactor=mix(roughnessFactor,.9,rockBlend);
     }`);
  };
  material.needsUpdate=true;
 }
 let surround;
 function makeGroundMaterial(){
  if(surround)return surround;
  surround=new T.MeshStandardMaterial({roughness:.9,metalness:0});
  materials.add(surround);
  surround.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms);
   shader.vertexShader='attribute float snowCover; varying float campSnow; varying vec2 outerCampXZ;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n outerCampXZ=position.xz;campSnow=snowCover;');
   shader.fragmentShader='varying vec2 outerCampXZ; varying float campSnow;\n'+surfUniforms+'\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','float relief;diffuseColor.rgb=campColor(outerCampXZ,campSnow,relief);');
   // This static surface starts outside the core; each vertex normal comes
   // from the upstream mesh. Distant fragments need no sub-centimetre bump.
  };
  return surround;
 }
 let rockMaterial;
 function bind(root,registration){
  frame=registration;uniforms.campBasis={value:new T.Vector4(frame.entry.x,frame.entry.z,frame.c,frame.s)};
  rockMaterial=new T.MeshStandardMaterial({roughness:.91});
  materials.add(rockMaterial);
  rockMaterial.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms);
   shader.vertexShader='varying vec3 rockLocal;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','rockLocal=(instanceMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>');
   shader.fragmentShader='varying vec3 rockLocal;uniform sampler2D campRock,campFusion;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    vec3 p=rockLocal/2.7;
    vec3 n=abs(normalize(cross(dFdx(rockLocal),dFdy(rockLocal))));
    vec3 w=pow(n,vec3(4.));w/=max(dot(w,vec3(1.)),.0001);
    vec3 rc=texture2D(campRock,p.yz).rgb*w.x+texture2D(campRock,p.xz).rgb*w.y+texture2D(campRock,p.xy).rgb*w.z;
    float mx=max(rc.r,max(rc.g,rc.b));vec2 gainUV=clamp((rockLocal.xz+256.)/512.,0.,1.);
    diffuseColor.rgb=(mx+(rc-mx)*.28)*(.75+.5*texture2D(campFusion,vec2(gainUV.x,1.-gainUV.y)).rgb);`);
  };
  const group=root.getObjectByName('Rocks');
  const discarded=new Set();
  const fromWorld=new T.Matrix4().copy(root.matrixWorld).invert();
  const instance=new T.Matrix4();
  for(const low of group?.children.slice()||[]){
   const match=low.name.match(/(\d+)$/);
   if(!low.isInstancedMesh||!match)continue;
   const proto=Number(match[1]),geo=shapes.get(proto);
   if(!geo)continue;
   const mat=low.instanceMatrix.array.slice(),count=low.count;
   const isLandmark=Boolean(low.userData.name?.startsWith('landmark rock '));
   if(isLandmark){
    const toCamp=new T.Matrix4().multiplyMatrices(fromWorld,low.matrixWorld);
    for(let i=0;i<count;i++){
     low.getMatrixAt(i,instance);
     instance.premultiply(toCamp);
     const rock=rockFootprint(T,geo,instance,frame);
     if(rock)landmarkRocks.push(rock);
    }
   }
   let sumScale=0;
   for(let i=0;i<count;i++){
    const off=i*16;
    sumScale+=Math.hypot(mat[off],mat[off+1],mat[off+2]);
   }
   const geoRadius=geo.boundingSphere?.radius??0;
   const avgWorldRadius=(count>0?sumScale/count:0)*geoRadius;
   const castsShadow=geoRadius>=.38&&(isLandmark||avgWorldRadius>=.38);
   low.castShadow=castsShadow;low.receiveShadow=true;
   const high=new T.InstancedMesh(geo,rockMaterial,count);high.name='close '+low.name;
   high.castShadow=castsShadow;high.receiveShadow=true;
   low.instanceMatrix.setUsage(T.DynamicDrawUsage);high.instanceMatrix.setUsage(T.DynamicDrawUsage);
   const colors=new Float32Array(count*3),detailRadius2=new Float32Array(count);
   for(let i=0;i<count;i++){
    const seed=Math.sin(i*127.1+proto*311.7)*43758.5453;
    colors.fill(.7+(seed-Math.floor(seed))*.65,i*3,i*3+3);
    const off=i*16;
    const radius=Math.min(15,2.1+13*Math.hypot(mat[off],mat[off+1],mat[off+2]));
    detailRadius2[i]=radius*radius;
   }
   low.instanceColor=new T.InstancedBufferAttribute(colors.slice(),3).setUsage(T.DynamicDrawUsage);
   high.instanceColor=new T.InstancedBufferAttribute(colors.slice(),3).setUsage(T.DynamicDrawUsage);
   low.computeBoundingSphere();high.boundingSphere=low.boundingSphere.clone();
   high.count=0;low.parent.add(high);discarded.add(low.material);low.material=rockMaterial;
   stones.push({low,high,count,mat,colors,detailRadius2});
  }
  for(const m of discarded){m.map?.image?.close?.();m.map?.dispose();m.dispose();}
 }
 function update(pos,zoom){
  if(!frame)return;
  const near=zoom<22;
  const [x,z]=frame.local(pos[0],pos[2]);
  if(near===wasNear && (!near || Math.hypot(x-previousX,z-previousZ)<1.5))return;
  previousX=x;previousZ=z;wasNear=near;
  const mobileScale=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches?.55:1.;
  for(const entry of stones){
   const {low,high,count,mat,colors,detailRadius2}=entry;
   let highN=0,lowN=0;
   for(let i=0;i<count;i++){
    const off=i*16,dx=x-mat[off+12],dz=z-mat[off+14];
    const detail=near && dx*dx+dz*dz<detailRadius2[i]*mobileScale;
    const dst=detail?high:low,index=detail?highN++:lowN++;
    const destMatrix=dst.instanceMatrix.array,destColor=dst.instanceColor.array;
    for(let j=0;j<16;j++)destMatrix[index*16+j]=mat[off+j];
    for(let j=0;j<3;j++)destColor[index*3+j]=colors[i*3+j];
   }
   for(const [mesh,n] of [[low,lowN],[high,highN]]){
    mesh.count=n;mesh.visible=n!==0;mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
   }
  }
 }
 function rockAt(x,z,y,radius){
  return landmarkRocks.some(rock=>rockOccupies(rock,x,z,y,radius));
 }
 return {applyMaterial,makeGroundMaterial,bind,update,dispose,rockAt};
}
