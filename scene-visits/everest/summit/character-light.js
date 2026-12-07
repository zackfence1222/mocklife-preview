import * as T from "three";

export function createSummitCharacterLight(renderer, sunDirection) {
  const width = 128;
  const height = 64;
  const pixels = new Uint16Array(width * height * 4);
  const horizon = new T.Color(0.49, 0.62, 0.82);
  const sky = new T.Color(0.18, 0.32, 0.59);
  const snow = new T.Color(0.82, 0.91, 1.04);
  const radiance = new T.Color();
  const angular = new T.Vector3();

  for (let row = 0; row < height; row++) {
    const elevation = ((row + 0.5) / height - 0.5) * Math.PI;
    const y = Math.sin(elevation);
    const radius = Math.cos(elevation);
    for (let col = 0; col < width; col++) {
      const angle = ((col + 0.5) / width - 0.5) * 2 * Math.PI;
      angular.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      radiance.copy(horizon).lerp(y > 0 ? sky : snow, Math.sqrt(Math.abs(y)));
      // Broad scatter from the sunlit sky, with direct light left to the scene sun.
      const sunward = Math.pow(Math.max(0, angular.dot(sunDirection)), 5);
      radiance.r += sunward * 0.18;
      radiance.g += sunward * 0.16;
      radiance.b += sunward * 0.13;
      const offset = (row * width + col) * 4;
      pixels[offset] = T.DataUtils.toHalfFloat(radiance.r);
      pixels[offset + 1] = T.DataUtils.toHalfFloat(radiance.g);
      pixels[offset + 2] = T.DataUtils.toHalfFloat(radiance.b);
      pixels[offset + 3] = 0x3c00; // Half-float 1.
    }
  }

  const skyAndSnow = new T.DataTexture(pixels, width, height, T.RGBAFormat, T.HalfFloatType);
  skyAndSnow.mapping = T.EquirectangularReflectionMapping;
  skyAndSnow.minFilter = skyAndSnow.magFilter = T.LinearFilter;
  skyAndSnow.needsUpdate = true;
  const filter = new T.PMREMGenerator(renderer);
  const reflection = filter.fromEquirectangular(skyAndSnow);
  filter.dispose();
  skyAndSnow.dispose();

  function apply(root) {
    root.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of materials) {
        if (!material.isMeshStandardMaterial || material.envMap === reflection.texture) continue;
        material.envMap = reflection.texture;
        material.envMapIntensity = 0.78;
        // The climbing kit is mostly woven fabric and painted shells.
        if (mesh.isSkinnedMesh) {
          material.metalness = Math.min(material.metalness, 0.36);
          material.onBeforeCompile = (shader) => {
            shader.fragmentShader = shader.fragmentShader.replace(
              "#include <roughnessmap_fragment>",
              "#include <roughnessmap_fragment>\nroughnessFactor = max(roughnessFactor, 0.38);",
            );
          };
        } else {
          material.roughness = Math.max(material.roughness, 0.39);
        }
        material.needsUpdate = true;
      }
    });
  }

  return { apply, dispose: () => reflection.dispose() };
}
