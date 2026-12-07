import * as THREE from 'three';

const probeURL = new URL('./data/diver-light.webp', import.meta.url);

// The panorama contains the same photographed seabed and refracted daylight
// seen in the viewer. Its RGB transfer function is decoded before GGX filtering.
export async function createDiverEnvironment(renderer) {
  const source = await new THREE.TextureLoader().loadAsync(probeURL.href);
  source.colorSpace = THREE.SRGBColorSpace;
  source.mapping = THREE.EquirectangularReflectionMapping;
  const filter = new THREE.PMREMGenerator(renderer);
  let target;
  try {
    target = filter.fromEquirectangular(source);
  } finally {
    filter.dispose();
    source.dispose();
  }
  target.texture.name = 'Tabuhan reef and water surface';
  function bind(root) {
    const previous = new Map();
    root.traverse(object => {
      if (!object.isMesh) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (!material?.isMeshStandardMaterial || previous.has(material)) continue;
        const compile=material.onBeforeCompile, cacheKey=material.customProgramCacheKey;
        const programKey=cacheKey.call(material);
        previous.set(material, {map:material.envMap,strength:material.envMapIntensity,compile,cacheKey});
        material.envMap = target.texture;
        material.envMapIntensity = 1.05;
        // The reef already has a photographic response. Compress the strongest
        // actor highlights before display conversion, retaining chromaticity.
        material.onBeforeCompile=function(shader,context){
          compile.call(this,shader,context);
          shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
            #ifdef USE_ENVMAP
              float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
              if(peak>.65){
                float mapped=.65+.31*(1.-exp(-((peak-.65)/.31)));
                outgoingLight*=mapped/peak;
              }
            #endif
            #include <opaque_fragment>`);
        };
        material.customProgramCacheKey=()=>programKey+'|diver-highlight-response';
        material.needsUpdate = true;
      }
    });
    // Detach shared probe ownership before disposing a replaced character.
    return () => {
      for (const [material, {map,strength,compile,cacheKey}] of previous) {
        if (material.envMap !== target.texture) continue;
        material.envMap = map;
        material.envMapIntensity = strength;
        material.onBeforeCompile=compile;
        material.customProgramCacheKey=cacheKey;
        material.needsUpdate = true;
      }
      previous.clear();
    };
  }
  return {bind, dispose: () => target.dispose()};
}

