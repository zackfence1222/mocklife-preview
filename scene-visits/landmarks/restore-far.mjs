// Install on a Three.js GLTFLoader scene. Use the unlit map from chunk 07 unchanged.
// Its glTF texture already has the correct sRGB interpretation and UV orientation.
export function restoreRomeDistantProjection(root, panoramaTexture) {
  const patched = new Set();
  root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const geometry = mesh.geometry;
    const weight = geometry.getAttribute("uv2");
    const photoUV = geometry.getAttribute("uv1");
    if (!weight || !photoUV) return;
    geometry.setAttribute("romeFarWeight", weight);
    geometry.setAttribute("romePhotoUV", photoUV);
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      if (!material.isMeshStandardMaterial || patched.has(material)) continue;
      patched.add(material);
      const existing = material.onBeforeCompile.bind(material);
      const priorKey = material.customProgramCacheKey.bind(material);
      const key = priorKey() + "-rome-far-v1";
      material.customProgramCacheKey = () => key;
      material.onBeforeCompile = (shader, renderer) => {
        existing(shader, renderer);
        shader.uniforms.romePanorama = { value: panoramaTexture };
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", `#include <common>
            attribute vec2 romeFarWeight;
            attribute vec2 romePhotoUV;
            varying float vRomeFarWeight;
            varying vec2 vRomePhotoUV;
            varying vec3 vRomeWorldNormal;`)
          .replace("#include <defaultnormal_vertex>", `#include <defaultnormal_vertex>
            vRomeWorldNormal = inverseTransformDirection(transformedNormal, viewMatrix);
            vRomeFarWeight = romeFarWeight.x;
            vRomePhotoUV = romePhotoUV;`);
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", `#include <common>
            uniform sampler2D romePanorama;
            varying float vRomeFarWeight;
            varying vec2 vRomePhotoUV;
            varying vec3 vRomeWorldNormal;`)
          .replace("#include <opaque_fragment>", `float verticalSurface = 1.0 - step(0.75, abs(normalize(vRomeWorldNormal).y));
            outgoingLight = mix(outgoingLight, texture2D(romePanorama, vRomePhotoUV).rgb,
                                clamp(vRomeFarWeight, 0.0, 1.0) * verticalSurface);
            #include <opaque_fragment>`);
      };
      material.needsUpdate = true;
    }
  });
}
