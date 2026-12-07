import * as T from 'three';

// The licensed Khumbu photo and its inferred range share the exact pixel grid.
// Reposition the resulting distant valley for this authored climb, preserving
// the existing appearance, foreground occlusion, and camera-dependent parallax.
export async function createBackdrop(scene) {
  const cols = 241, rows = 175;
  const photo=scene.children.find(mesh=>mesh.material?.userData.climbReferencePhoto)?.material.userData.climbReferencePhoto;
  if(!photo)throw new Error('Climb reference texture is unavailable');
  const range=await fetch(new URL('./khumbu-range.u16',import.meta.url)).then(response => {
      if (!response.ok) throw new Error('Glacier range is unavailable');
      return response.arrayBuffer();
    }).then(data => new Uint16Array(data));
  if (range.length !== rows * cols) throw new Error('Unexpected glacier range dimensions');

  const positions = [], uvs = [], indices = [];
  const azimuth = -.42, cs = Math.cos(azimuth), sn = Math.sin(azimuth);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const u = i / (cols-1), v = 1 - j / (rows-1);
    const sourceRange = range[j*cols+i]/200;
    // Compress distant range within the playable camera's 200 m far plane.
    const z = 17 + 74 * (1-Math.exp(-sourceRange/66));
    // Extra peripheral coverage only outside the center reference crop.
    const edge = Math.pow(Math.abs(2*u-1),5);
    const x = (.5-u) * (2.32 + .85*edge) * z;
    const y = 6.85 + (v-.79) * 1.64 * z;
    positions.push(.7 + x*cs + z*sn, y, -2.3 + z*cs - x*sn);
    uvs.push(u,v);
    if (i+1<cols && j+1<rows) {
      const a = j*cols+i;
      indices.push(a,a+1,a+cols,a+1,a+cols+1,a+cols);
    }
  }
  // When the wall forces the player to look upward, the camera sees well above
  // the source photograph. Extend its clean sky at the actual top-row vertices
  // so that the sill cannot produce a straight band in the middle of the sky.
  const extensionStart = rows*cols;
  for (let i=0; i<cols; i++) {
    const v=i*3;
    positions.push(positions[v],positions[v+1]+112,positions[v+2]);
    uvs.push(i/(cols-1),1);
    if (i+1<cols) {
      const raised=extensionStart+i;
      indices.push(i,i+1,raised,i+1,raised+1,raised);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs,2));
  const skyBlend=new Float32Array(positions.length/3);
  skyBlend.fill(1,extensionStart);
  geometry.setAttribute('skyBlend',new T.BufferAttribute(skyBlend,1));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  const material = new T.MeshBasicMaterial({
    map:photo, color:0xe0eaef, toneMapped:false, fog:false, side:T.DoubleSide,
  });
  material.onBeforeCompile=program=>{
    program.vertexShader=program.vertexShader.replace('#include <common>',
      '#include <common>\nattribute float skyBlend; varying float vSkyBlend;'
    ).replace('#include <begin_vertex>','#include <begin_vertex>\nvSkyBlend=skyBlend;');
    program.fragmentShader=program.fragmentShader.replace('#include <common>',
      '#include <common>\nvarying float vSkyBlend;').replace('#include <map_fragment>',
      '#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.0002,.019,.079),smoothstep(0.,.12,vSkyBlend));');
  };
  const glacier = new T.Mesh(geometry,material);
  glacier.name='Khumbu photographic icefall beyond climb';
  scene.add(glacier);
  scene.background = new T.Color(0x073051);
  return {update() {}};
}
