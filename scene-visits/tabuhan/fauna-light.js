import {CAUSTIC_GLSL} from './water-optics.js';
import {OCEAN_COLUMN_GLSL} from './water-column.js';

// These set the contrast of the directional-light caustic in scene-linear
// space. Each material's BRDF still controls the diffuse and specular lobes.
const contrast = {
  Tank: .95, Lens: .80, Regulator: .82, Buckle: .8,
  Skin: .60, Fin: .50, MaskFrame: .54, Ochre: .54,
  Glove: .36, Neoprene: .38, Suit: .34, Webbing: .35,
};

export function makeFaunaLight(atlas, waterZ) {
  const time = {value: 0}, enabled = {value: false};
  const absorption = {value: true}, fog = {value: true}, captureRange = {value: 1.35};
  const texture = {value: atlas}, surface = {value: waterZ};
  const materials = new WeakSet();

  function bind(material, kind) {
    if (!material.isMeshStandardMaterial || materials.has(material)) return;
    materials.add(material);
    const previous = material.onBeforeCompile;
    const previousKey = material.customProgramCacheKey();
    const strength = {value: kind === 'fish' ? .90 : (contrast[material.name] ?? .46)};
    material.onBeforeCompile = function(shader, renderer) {
      previous.call(this, shader, renderer);
      Object.assign(shader.uniforms, {
        reefCausticAtlas: texture, reefWaterZ: surface, reefLightTime: time,
        reefLightEnabled: enabled, reefMaterialResponse: strength,
        reefAbsorptionEnabled: absorption, reefFogEnabled: fog, reefCaptureRangeM: captureRange,
      });
      shader.vertexShader = 'varying vec3 vReefLightWorld;\n' + shader.vertexShader.replace(
        '#include <project_vertex>', `#include <project_vertex>
        // transformed includes the diver skin and each fish's tail displacement.
        vec4 reefPosition = vec4(transformed, 1.0);
        #ifdef USE_BATCHING
          reefPosition = batchingMatrix * reefPosition;
        #endif
        #ifdef USE_INSTANCING
          reefPosition = instanceMatrix * reefPosition;
        #endif
        vReefLightWorld = (modelMatrix * reefPosition).xyz;`);
      shader.fragmentShader = `varying vec3 vReefLightWorld;
        uniform float reefWaterZ, reefLightTime, reefMaterialResponse;
        uniform bool reefLightEnabled;
        ${CAUSTIC_GLSL}\n${OCEAN_COLUMN_GLSL}\n` + shader.fragmentShader.replace(
        '#include <lights_fragment_end>', `#include <lights_fragment_end>
        if (reefLightEnabled) {
          float wave = reefIrradiance(vReefLightWorld, reefLightTime, reefWaterZ) - 1.;
          float visibility = exp(-.075 * distance(vReefLightWorld, cameraPosition));
          vec3 refracted = wave * visibility * reefMaterialResponse * vec3(.90,1.,.97);
          // The sun already carries N.L and its visibility in both BRDF terms.
          // Shaded bellies and fabrics retain their ambient water illumination.
          reflectedLight.directDiffuse *= max(vec3(.10), vec3(1.) + refracted);
          reflectedLight.directSpecular *= max(vec3(.10), vec3(1.) + refracted * 1.12);
        }`).replace('#include <colorspace_fragment>', `#include <colorspace_fragment>
          vec3 pathInWater=vReefLightWorld-cameraPosition;
          gl_FragColor.rgb=throughWater(gl_FragColor.rgb,length(pathInWater),normalize(pathInWater));`);
    };
    material.customProgramCacheKey = () => previousKey + '|reef-world-caustic-v2';
    material.needsUpdate = true;
  }

  return {
    bind,
    bindDiver(root) {
      root.traverse(object => {
        if (object.isMesh) [].concat(object.material).forEach(material => bind(material, 'diver'));
      });
    },
    update(t, on, probeState) {
      time.value = t;
      enabled.value = !!(on && atlas.image?.width);
      if (probeState) {
        if (probeState.absorption !== undefined) absorption.value = !!probeState.absorption;
        if (probeState.fog !== undefined) fog.value = !!probeState.fog;
      }
    },
    setProbe09(probeState = {}) {
      if (probeState.absorption !== undefined) absorption.value = !!probeState.absorption;
      if (probeState.fog !== undefined) fog.value = !!probeState.fog;
      if (probeState.caustics !== undefined) enabled.value = !!(probeState.caustics && atlas.image?.width);
    },
  };
}
