// Local, rights-cleared derivative. The original photographic/Gaussian capture is never requested.
// Content digest of the JSON, geometry and texture, in that order. The profile
// still carries this same revision because it was rendered with these assets.
const faceRevision='0cc63a369d28';
const triangleKey = (a,b,c) => (a*131072+b)*131072+c;
const linear = byte => {
  const s=byte/255;
  return s<=.04045?s/12.92:Math.pow((s+.055)/1.055,2.4);
};
async function download(file,signal) {
  const url=new URL(file,import.meta.url);
  url.searchParams.set('rev',faceRevision);
  const response=await fetch(url,{signal,cache:'force-cache'});
  if(!response.ok)throw Error('Portrait asset unavailable: '+file);
  return response;
}
async function readTexture(T,blob) {
  const url=URL.createObjectURL(blob);
  try {
    const image=new Image();image.decoding='async';image.src=url;
    if(image.decode)await image.decode();
    else if(!image.complete)await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;});
    if(!image.naturalWidth)throw Error('Portrait image decode failed');
    const texture=new T.Texture(image);
    texture.flipY=false;texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=2;texture.needsUpdate=true;
    return texture;
  }finally{URL.revokeObjectURL(url);}
}
function uncoverBody(T,geometry,opening) {
  const original=geometry.index,src=original.array,remove=new Set();
  for(let i=0;i<opening.length;i+=3)remove.add(triangleKey(opening[i],opening[i+1],opening[i+2]));
  const out=new src.constructor(src.length-opening.length);
  let next=0,removed=0;
  for(let i=0;i<src.length;i+=3){
    if(remove.has(triangleKey(src[i],src[i+1],src[i+2]))){removed++;continue;}
    if(next+3>out.length)throw Error('Portrait aperture mismatch');
    out[next++]=src[i];out[next++]=src[i+1];out[next++]=src[i+2];
  }
  if(removed!==remove.size||next!==out.length)throw Error('Portrait aperture mismatch');
  return {original,index:new T.BufferAttribute(out,1)};
}
function bindGeometry(T,meta,data) {
  const read=(key,Type)=>new Type(data,...meta.sections[key]);
  const q=read('points',Uint16Array),pos=new Float32Array(q.length),weights=read('weights',Uint8Array),w=new Float32Array(weights.length);
  for(let i=0;i<q.length;i++){const k=i%3;pos[i]=meta.boundsOrigin[k]+meta.boundsSize[k]*q[i]/65535;}
  const seam=read('seam',Uint8Array),edge=new Float32Array(seam.length);
  for(let i=0;i<weights.length;i+=4){
    const sum=weights[i]+weights[i+1]+weights[i+2]+weights[i+3]||1;
    for(let k=0;k<4;k++){w[i+k]=weights[i+k]/sum;edge[i+k]=k<3?linear(seam[i+k]):seam[i+k]/255;}
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.BufferAttribute(pos,3));
  geom.setAttribute('uv',new T.BufferAttribute(read('uv',Uint16Array),2,true));
  geom.setAttribute('skinIndex',new T.BufferAttribute(read('joints',Uint8Array),4));
  geom.setAttribute('skinWeight',new T.BufferAttribute(w,4));
  geom.setAttribute('portraitSeam',new T.BufferAttribute(edge,4));
  geom.setIndex(new T.BufferAttribute(read('indices',Uint16Array),1));
  geom.setAttribute('normal',new T.BufferAttribute(read('normals',Int8Array),3,true));
  geom.computeBoundingBox();geom.computeBoundingSphere();
  return geom;
}
// Both panels share one sRGB GPU texture. The detail panel was encoded in sRGB
// so the hardware decode recovers signed tangent XY and perceptual roughness.
function skinMaterial(T,texture){
  const material=new T.MeshStandardMaterial({map:texture,normalMap:texture,roughness:.72,metalness:0});
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nattribute vec4 portraitSeam; varying vec4 vPortraitSeam;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvPortraitSeam=portraitSeam;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec4 vPortraitSeam;')
      .replace('#include <map_fragment>',`
        vec2 uvSkin = clamp(vMapUv,0.,1.);
        // The half-texel inset and padded rows keep the mip chain from borrowing the other panel.
        vec2 colorUv = (vec2(.5) + uvSkin * vec2(703.,463.)) / 704.;
        vec2 detailUv = (vec2(.5,468.5) + uvSkin * vec2(351.,231.)) / 704.;
        vec3 faceProperties = texture2D(map,detailUv).rgb;
        vec3 faceColour = texture2D(map,colorUv).rgb;
        diffuseColor.rgb *= mix(vPortraitSeam.rgb,faceColour,vPortraitSeam.a);
      `)
      .replace('#include <roughnessmap_fragment>',`
        float roughnessFactor = mix(.84,clamp(faceProperties.b,.23,.88),vPortraitSeam.a);
      `)
      .replace('#include <normal_fragment_maps>',`
        vec2 detailXY = (faceProperties.rg * 2. - 1.) * vPortraitSeam.a;
        vec3 tangentN = vec3(detailXY, sqrt(max(.01, 1.-dot(detailXY,detailXY))));
        normal = normalize(tbn * tangentN);
      `);
  };
  material.customProgramCacheKey=()=>'mobile-expedition-face-material-2';
  return material;
}
export async function mountExpeditionPortrait(T,root,{signal,isCancelled=()=>false}={}){
  let texture,geometry,material,face,body,bodyGeometry,mask,disposed=false;
  const cancelled=()=>signal?.aborted||isCancelled();
  function dispose(){
    if(disposed)return;
    disposed=true;face?.removeFromParent();
    if(mask&&bodyGeometry?.index===mask.index)bodyGeometry.setIndex(mask.original);
    geometry?.dispose();material?.dispose();texture?.dispose();
  }
  try{
    const [spec,data,blob]=await Promise.all([
      download('./expedition-face.json?build=khumbu-field-30',signal).then(r=>r.json()),
      download('./expedition-face.bin?build=khumbu-field-30',signal).then(r=>r.arrayBuffer()),
      download('./expedition-face.webp?build=khumbu-field-30',signal).then(r=>r.blob())
    ]);
    if(cancelled())return null;
    root.traverse(node=>{
      if(body||!node.isSkinnedMesh||node.userData.portraitSurface)return;
      const geometry=node.geometry;
      const source=geometry.userData.sourceTopology||{vertices:geometry.attributes.position.count,indices:geometry.index?.count};
      if(source.vertices===spec.sourceVertices&&source.indices===spec.sourceIndices&&node.skeleton.bones.some(b=>b.name==='Head'))body=node;
    });
    if(!body||spec.version!==1)throw Error('No matching expedition body');
    bodyGeometry=body.geometry;
    mask=uncoverBody(T,bodyGeometry,new Uint32Array(data,...spec.sections.removeTriples));
    geometry=bindGeometry(T,spec,data);texture=await readTexture(T,blob);
    if(cancelled()){dispose();return null;}
    material=skinMaterial(T,texture);face=new T.SkinnedMesh(geometry,material);
    face.name='Expedition portrait';face.userData.portraitSurface=true;
    face.position.copy(body.position);face.quaternion.copy(body.quaternion);face.scale.copy(body.scale);face.updateMatrix();
    face.bindMode=body.bindMode;face.bind(body.skeleton,body.bindMatrix);
    face.castShadow=body.castShadow;face.receiveShadow=body.receiveShadow;face.frustumCulled=false;
    body.parent.add(face);bodyGeometry.setIndex(mask.index);face.updateWorldMatrix(true,false);
    const stats={name:'fitted-expedition-portrait',triangles:spec.triangles,removed:spec.removed,sharedBoneCount:body.skeleton.bones.length};
    return {face,stats,dispose};
  }catch(error){
    dispose();
    if(!cancelled())console.warn('Expedition portrait stayed on the existing equipment model.',error.message);
    return null;
  }
}
