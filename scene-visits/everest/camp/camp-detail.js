import * as THREE from 'three';

// The photographed door and grey fly panels retain their own albedo. Only dyed
// orange nylon picks up a batch tint; all tents share the original normal map.
const nylonBatches=new Map();
const dyes=[[.92,1.16,1.0],[.94,.88,.88],[1,1,1],[.80,1.29,.92]];
export function campFabric(original, batch){
  const key=original.uuid+':'+batch;
  if(nylonBatches.has(key))return nylonBatches.get(key);
  const mat=original.clone();
  mat.onBeforeCompile=shader=>{
    shader.uniforms.campDye={value:new THREE.Vector3(...dyes[batch])};
    shader.fragmentShader='uniform vec3 campDye;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float orange=smoothstep(.02,.14,diffuseColor.r-diffuseColor.g)*smoothstep(.005,.045,diffuseColor.g-diffuseColor.b);
      diffuseColor.rgb*=mix(vec3(1.),campDye,orange);`);
  };
  mat.customProgramCacheKey=()=>'camp-fabric-v1';
  nylonBatches.set(key,mat);
  return mat;
}

export async function fitCases(props){
  const response=await fetch(new URL('./case-bounds.json',import.meta.url));
  if(!response.ok)throw new Error('Equipment case geometry metadata unavailable');
  const boxes=await response.json();
  const parts=[[],[],[]];
  const transform=new THREE.Object3D();
  for(const [x,y,z,w,h,d] of boxes){
    const top=y+h*.5;
    const add=(group,dx,py,dz,sx,sy,sz)=>{
      transform.position.set(x+dx,py,z+dz);
      transform.scale.set(sx,sy,sz);
      transform.updateMatrix();
      parts[group].push(transform.matrix.clone());
    };
    // Lid overlap and seal wrap the complete box. Ribs are molded into its lid.
    add(0,0,top-.060,0,w+.010,.013,d+.010);
    add(1,0,top-.028,0,w+.007,.052,d+.007);
    for(const dx of [-.30*w,0,.30*w])add(1,dx,top+.004,0,.018,.014,.76*d);
    // Two working sides have recessed pulls with a gap behind the handle.
    for(const sign of [-1,1]){
      const face=sign*d*.5;
      add(0,0,top-.113,face,.14,.075,.010);
      for(const dx of [-.052,.052])add(2,dx,top-.108,face+sign*.012,.012,.032,.028);
      add(2,0,top-.120,face+sign*.025,.11,.014,.009);
      for(const dx of [-.34*w,.34*w])add(2,dx,top-.063,face+sign*.008,.026,.045,.012);
    }
  }
  const geometry=new THREE.BoxGeometry();
  const materials=[
    new THREE.MeshStandardMaterial({color:0x1f2a31,roughness:.91}),
    new THREE.MeshStandardMaterial({color:0x344955,roughness:.75}),
    new THREE.MeshStandardMaterial({color:0x879096,roughness:.45,metalness:.55})
  ];
  parts.forEach((list,index)=>{
    const fittings=new THREE.InstancedMesh(geometry,materials[index],list.length);
    list.forEach((mat,i)=>fittings.setMatrixAt(i,mat));
    fittings.castShadow=fittings.receiveShadow=true;
    props.add(fittings);
  });
}
