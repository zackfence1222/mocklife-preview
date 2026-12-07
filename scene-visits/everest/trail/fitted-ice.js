import * as T from 'three';
import {addIceStrata} from './ice-strata.js';

const source = 'assets/fitted-ice/';

async function array(name, Type) {
 const response = await fetch(source + name + '.bin');
 if (!response.ok) throw new Error('冰壁资源加载失败：' + name);
 return new Type(await response.arrayBuffer());
}

function surface(positions, indices, uv, material) {
 const geometry = new T.BufferGeometry();
 geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
 geometry.setAttribute('uv', new T.BufferAttribute(uv, 2));
 geometry.setIndex(new T.BufferAttribute(indices, 1));
 geometry.computeVertexNormals();
 geometry.computeBoundingBox();
 geometry.computeBoundingSphere();
 const mesh = new T.Mesh(geometry, material);
 mesh.castShadow = mesh.receiveShadow = true;
 return mesh;
}

export async function loadFittedIce(scene, renderer, baseTexture, strata) {
 const [fit, positions, photoUV, frontIndices, shellIndices, retained, vertices, indices, texture] =
  await Promise.all([
   fetch(source + 'fit.json').then(r => r.json()),
   array('wall-vertices', Float32Array), array('wall-photo-uv', Float32Array),
   array('wall-front-faces', Uint32Array), array('wall-shell-faces', Uint32Array),
   array('background-faces', Uint32Array), array('collision-vertices', Float32Array),
   array('collision-faces', Uint32Array),
   new T.TextureLoader().loadAsync('assets/hero-ice/albedo.webp'),
  ]);
 texture.colorSpace = T.SRGBColorSpace;
 texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
 const shellUV = new Float32Array(positions.length / 3 * 2);
 for (let i = 0; i < positions.length / 3; i++) {
  shellUV[i * 2] = (positions[i * 3] + .37 * positions[i * 3 + 2]) * .37;
  shellUV[i * 2 + 1] = positions[i * 3 + 1] * .35;
 }
 const frontMaterial = new T.MeshStandardMaterial({
  map: texture, roughness: .78, metalness: 0, side: T.DoubleSide,
  emissiveMap: texture, emissive: 0xcddaea, emissiveIntensity: .26,
 });
 const shellMaterial = new T.MeshStandardMaterial({
  map: baseTexture, color: 0xccdae4, roughness: .72, side: T.DoubleSide,
  emissive: 0x202d38, emissiveIntensity: .46,
 });
 shellMaterial.onBeforeCompile = shader => addIceStrata(shader,strata,.94);
 shellMaterial.customProgramCacheKey = () => 'khumbu-ice-shell-photo-strata';
 const front = surface(positions, frontIndices, photoUV, frontMaterial);
 const shell = surface(positions, shellIndices, shellUV, shellMaterial);
 const meshes = [front, shell];
 for (const mesh of meshes) {
  scene.add(mesh);
  mesh.updateMatrixWorld(true);
  mesh.geometry.computeBoundsTree?.({indirect: true});
 }
 return {
  retained, vertices, indices, replacedPiece: fit.replacedPiece, meshes,
  setWhite(white) {
   front.material = white || frontMaterial;
   shell.material = white || shellMaterial;
  }
 };
}
