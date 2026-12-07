/**
 * Baked Multi-Bounce GI (`uv1` `lightMap` + zone-isolated `LightProbe` + `PMREMGenerator`),
 * optional curated `lightingPresets` (`setLightingPreset(id)` per PM #5, NO continuous sun slider),
 * and Clipped Planar Mirror Water (`512x512`) with automatic `PMREM`/probe fallback (`Probe 05`)
 * and toggleable water/caustic/fog uniforms (`Probe 09`).
 */
import * as THREE from 'three';
import { resolveSceneAssetUrl } from './chunk-streamer.mjs';
import { disposeObjectSubtree } from './renderer-pool.mjs';

export function createLightingAndWater({
  scene,
  renderer,
  manifest,
  manifestUrl = './scene-v2.json',
  loaders,
  qualityTier = 'balanced',
} = {}) {
  let disposed = false;
  let activePresetId = manifest?.lightingPresets?.[0]?.id || 'default';
  let activeMaskMode = manifest?.lightingPresets?.[0]?.maskMode || 'none';
  let activeLightingConfig = null;
  let activeLightMapChannel = 1;
  let currentEnvMap = null;
  let currentLightMap = null;
  const currentLightMapGroups = new Map();
  let presetAbort = null;

  function resolveSnowStrength(maskMode, preset = null, cfg = null) {
    const explicitIntensity = cfg?.snowIntensity ?? preset?.snowIntensity;
    if (
      explicitIntensity !== null &&
      explicitIntensity !== undefined &&
      explicitIntensity !== '' &&
      Number.isFinite(Number(explicitIntensity))
    ) {
      return Math.max(0, Math.min(1, Number(explicitIntensity)));
    }
    if (maskMode === 'snow-slope' || maskMode === 'winter' || preset?.maskMode === 'winter') {
      return 1.0;
    }
    if (maskMode === 'autumn' || maskMode === 'none') {
      return 0.0;
    }
    if (preset?.season === 'winter' || preset?.id === 'winter') {
      return 1.0;
    }
    return 0.0;
  }

  const pmremGenerator = renderer ? new THREE.PMREMGenerator(renderer) : null;
  pmremGenerator?.compileEquirectangularShader?.();

  const sunLight = new THREE.DirectionalLight('#fff4de', 1.85);
  sunLight.position.set(24, 36, 18);
  sunLight.castShadow = qualityTier !== 'mobile';
  const shadowSize = qualityTier === 'mobile' ? 1024 : 2048;
  sunLight.shadow.mapSize.set(shadowSize, shadowSize);
  sunLight.shadow.camera.left = -70;
  sunLight.shadow.camera.right = 70;
  sunLight.shadow.camera.top = 70;
  sunLight.shadow.camera.bottom = -70;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 220;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.025;
  sunLight.shadow.camera.updateProjectionMatrix?.();
  scene?.add?.(sunLight);

  const hemiFill = new THREE.HemisphereLight('#d9e8f5', '#6e6559', 0.42);
  scene?.add?.(hemiFill);

  const lightProbes = [];
  const defaultProbe = new THREE.LightProbe();
  defaultProbe.intensity = 0.85;
  scene?.add?.(defaultProbe);

  const seasonUniforms = {
    uSnowStrength: { value: activeMaskMode === 'snow-slope' ? 1.0 : 0.0 },
    uSnowColor: { value: new THREE.Color('#eef3f8') },
  };

  const waterCfg = manifest?.water;
  const waterUniforms = {
    uReflectionMap: { value: null },
    uTextureMatrix: { value: new THREE.Matrix4() },
    uUsePlanarReflection: { value: 0.0 },
    uWaterColor: { value: new THREE.Color(waterCfg?.color || '#1c4f5e') },
    uSunDir: { value: new THREE.Vector3(0.4, 0.75, 0.5).normalize() },
    uTime: { value: 0 },
    uWaterEnabled: { value: 1.0 },
    uCausticsEnabled: { value: 1.0 },
    uFogEnabled: { value: 1.0 },
    uEnvTint: { value: new THREE.Color('#86aab8') },
  };

  const clonedGroupMaterials = new Map();

  function applySeasonAndLightMapToObject(root) {
    if (!root) return;
    root.traverse?.((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const isArrayMat = Array.isArray(obj.material);
      const mats = isArrayMat ? obj.material : [obj.material];
      const hasUv1 = Boolean(obj.geometry?.attributes?.uv1 || obj.geometry?.attributes?.uv2);

      // Resolve target lightMap & group key once per mesh
      let targetLm = currentLightMap;
      let matchedGroupKey = 'default';
      if (hasUv1 && currentLightMapGroups.size > 0) {
        const objName = String(obj.name || '').toLowerCase();
        for (const [groupKey, groupTex] of currentLightMapGroups.entries()) {
          const keys = groupKey === 'treasury'
            ? ['alkhazneh', 'treasury']
            : groupKey === 'siq'
              ? ['siq']
              : groupKey === 'plaza'
                ? ['plaza', 'massif', 'rug', 'terrace', 'scree']
                : [groupKey];
          if (keys.some((k) => objName.includes(k))) {
            targetLm = groupTex;
            matchedGroupKey = groupKey;
            break;
          }
        }
      }

      for (let mIdx = 0; mIdx < mats.length; mIdx++) {
        let mat = mats[mIdx];
        if (!mat) continue;
        // Isolate shared materials per lightMap group so e.g. dark Siq walls never share Plaza's bright lightMap
        if (
          hasUv1 &&
          targetLm &&
          currentLightMapGroups.size > 1 &&
          mat.userData.__mocklifeLmGroup &&
          mat.userData.__mocklifeLmGroup !== matchedGroupKey
        ) {
          const baseUuid = mat.userData.__mocklifeBaseMatUuid || mat.uuid;
          const cacheKey = `${baseUuid}::${matchedGroupKey}`;
          let isolated = clonedGroupMaterials.get(cacheKey);
          if (!isolated && typeof mat.clone === 'function') {
            isolated = mat.clone();
            isolated.userData = {
              ...mat.userData,
              __mocklifeBaseMatUuid: baseUuid,
              __mocklifeLmGroup: matchedGroupKey,
              __mocklifeSeasonPatched: false,
            };
            clonedGroupMaterials.set(cacheKey, isolated);
          }
          if (isolated) {
            mat = isolated;
            if (isArrayMat) obj.material[mIdx] = mat;
            else obj.material = mat;
          }
        } else if (hasUv1 && targetLm && currentLightMapGroups.size > 1 && !mat.userData.__mocklifeLmGroup) {
          mat.userData.__mocklifeBaseMatUuid = mat.uuid;
          mat.userData.__mocklifeLmGroup = matchedGroupKey;
        }

        // Bind uv1 lightMap if geometry provides uv1/uv2 and lighting provides a baked lightMap;
        // update existing runtime-managed lightMaps whenever preset switches so meshes never stay bound to a disposed texture.
        if (hasUv1) {
          if (targetLm) {
            if (mat.lightMap !== targetLm) {
              if (mat.userData.__mocklifeOriginalLightMap === undefined) {
                mat.userData.__mocklifeOriginalLightMap = mat.lightMap || null;
              }
              mat.lightMap = targetLm;
              mat.userData.__mocklifeAppliedLightMap = targetLm;
              mat.lightMapIntensity = Number(activeLightingConfig?.lightMapIntensity ?? 1.0);
              mat.needsUpdate = true;
            } else if (mat.userData.__mocklifeAppliedLightMap === targetLm) {
              mat.lightMapIntensity = Number(activeLightingConfig?.lightMapIntensity ?? 1.0);
            }
          } else if (mat.userData.__mocklifeAppliedLightMap && mat.lightMap === mat.userData.__mocklifeAppliedLightMap) {
            mat.lightMap = mat.userData.__mocklifeOriginalLightMap || null;
            mat.userData.__mocklifeAppliedLightMap = null;
            mat.needsUpdate = true;
          }
        }
        // Inject lightweight snow-slope uniform hook once without rebuilding geometry (PM #5)
        if (!mat.userData.__mocklifeSeasonPatched && (mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial)) {
          mat.userData.__mocklifeSeasonPatched = true;
          const prevCompile = mat.onBeforeCompile;
          mat.onBeforeCompile = (shader, r) => {
            if (prevCompile) prevCompile(shader, r);
            shader.uniforms.uSnowStrength = seasonUniforms.uSnowStrength;
            shader.uniforms.uSnowColor = seasonUniforms.uSnowColor;
            shader.vertexShader = `varying vec3 vMockWorldNormal;\n` + shader.vertexShader.replace(
              '#include <worldpos_vertex>',
              `#include <worldpos_vertex>\nvMockWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
            );
            shader.fragmentShader =
              `uniform float uSnowStrength;\nuniform vec3 uSnowColor;\nvarying vec3 vMockWorldNormal;\n` +
              shader.fragmentShader.replace(
                '#include <color_fragment>',
                `#include <color_fragment>\nif (uSnowStrength > 0.001) {\n  float snowMask = smoothstep(0.55, 0.88, clamp(vMockWorldNormal.y, 0.0, 1.0)) * uSnowStrength;\n  diffuseColor.rgb = mix(diffuseColor.rgb, uSnowColor, snowMask * 0.82);\n}`
              );
          };
          mat.customProgramCacheKey = () => 'mocklife-season-slope-v1';
          mat.needsUpdate = true;
        }
      }
    });
  }

  function applyLightingConfig(cfg, maskMode = 'none') {
    activeLightingConfig = cfg || {};
    activeMaskMode = maskMode || cfg?.maskMode || 'none';
    seasonUniforms.uSnowStrength.value = activeMaskMode === 'snow-slope' ? 1.0 : 0.0;

    const sunDir = cfg?.sunDir || manifest?.lighting?.sunDir;
    if (Array.isArray(sunDir) && sunDir.length === 3) {
      const dirVec = new THREE.Vector3(sunDir[0], sunDir[1], sunDir[2]);
      if (dirVec.lengthSq() > 1e-6) {
        dirVec.normalize();
        sunLight.position.copy(dirVec).multiplyScalar(60);
        waterUniforms.uSunDir.value.copy(dirVec);
      }
    }
    if (Number.isFinite(cfg?.sunIntensity)) sunLight.intensity = cfg.sunIntensity;
    if (cfg?.sunColor) sunLight.color.set(cfg.sunColor);
    if (cfg?.hemiSkyColor) hemiFill.color.set(cfg.hemiSkyColor);
    if (cfg?.hemiGroundColor) hemiFill.groundColor.set(cfg.hemiGroundColor);
    if (Number.isFinite(cfg?.hemiIntensity)) hemiFill.intensity = cfg.hemiIntensity;
    if (scene && Number.isFinite(cfg?.envIntensity)) scene.environmentIntensity = cfg.envIntensity;
    if (scene && Number.isFinite(cfg?.skyIntensity)) scene.backgroundIntensity = cfg.skyIntensity;

    const exposure = Number.isFinite(cfg?.exposure)
      ? cfg.exposure
      : Number.isFinite(manifest?.lighting?.exposure)
        ? manifest.lighting.exposure
        : 1.0;
    if (renderer) renderer.toneMappingExposure = exposure;

    // Optional exponential atmospheric distance fog (toggled cleanly by Probe 09 fogEnabled uniform)
    const fogCfg = cfg?.fog || manifest?.lighting?.fog || null;
    if (scene) {
      if (fogCfg && Number(fogCfg.density) > 0 && waterUniforms.uFogEnabled.value > 0.5) {
        scene.fog = new THREE.FogExp2(fogCfg.color || '#c8d8e6', Number(fogCfg.density));
      } else if (cfg?.fog === null || cfg?.fog?.enabled === false) {
        scene.fog = null;
      }
    }

    let hasProbeSH = false;
    if (Array.isArray(cfg?.shCoefficients) && cfg.shCoefficients.length >= 9) {
      const sh = new THREE.SphericalHarmonics3();
      for (let i = 0; i < 9; i++) {
        const c = cfg.shCoefficients[i];
        if (Array.isArray(c) && c.length >= 3) sh.coefficients[i].set(c[0], c[1], c[2]);
      }
      defaultProbe.sh.copy(sh);
      defaultProbe.intensity = Number(cfg.probeIntensity ?? 1.0);
      hasProbeSH = true;
    }

    // Compute dynamic Probe 05 water fallback reflection tint from active SH probe or lighting config
    if (cfg?.envTint) {
      waterUniforms.uEnvTint.value.set(cfg.envTint);
    } else if (hasProbeSH) {
      // SphericalHarmonics3 DC band (L0): c0 * Y00 * pi (~0.886227) * probe intensity
      const dc = defaultProbe.sh.coefficients[0];
      const scale = 0.886227 * Math.max(0.25, defaultProbe.intensity);
      waterUniforms.uEnvTint.value.setRGB(
        Math.max(0.05, Math.min(1.0, dc.x * scale)),
        Math.max(0.05, Math.min(1.0, dc.y * scale)),
        Math.max(0.05, Math.min(1.0, dc.z * scale))
      );
    } else {
      const skyTint = hemiFill.color.clone().lerp(sunLight.color, 0.28);
      const lumScale = Math.max(0.45, Math.min(1.15, 0.52 + sunLight.intensity * 0.18));
      waterUniforms.uEnvTint.value.copy(skyTint).multiplyScalar(lumScale);
    }

    // Zone-isolated LightProbes prevent cross-wall/interior light bleed
    while (lightProbes.length) {
      const p = lightProbes.pop();
      scene?.remove?.(p.probe);
    }
    if (Array.isArray(cfg?.zones)) {
      for (const z of cfg.zones) {
        if (!Array.isArray(z?.shCoefficients) || z.shCoefficients.length < 9) continue;
        const zp = new THREE.LightProbe();
        for (let i = 0; i < 9; i++) {
          const c = z.shCoefficients[i];
          if (Array.isArray(c) && c.length >= 3) zp.sh.coefficients[i].set(c[0], c[1], c[2]);
        }
        zp.intensity = Number(z.intensity ?? 1.0);
        scene?.add?.(zp);
        lightProbes.push({
          probe: zp,
          bounds: z.bounds || null,
          baseIntensity: zp.intensity,
        });
      }
    }
  }

  async function loadLightingFromUrl(lightingUrl, { maskMode = 'none', signal } = {}) {
    if (!lightingUrl || !loaders) {
      if (currentLightMap) {
        currentLightMap.dispose?.();
        currentLightMap = null;
      }
      applyLightingConfig(manifest?.lighting || {}, maskMode);
      if (scene) applySeasonAndLightMapToObject(scene);
      return;
    }
    const resolved = resolveSceneAssetUrl(manifestUrl, lightingUrl);
    if (resolved.endsWith('.hdr')) {
      const hdrTex = await loaders.loadHDR(resolved, { signal });
      if (disposed || signal?.aborted) {
        hdrTex.dispose();
        return;
      }
      const envRT = pmremGenerator ? pmremGenerator.fromEquirectangular(hdrTex) : null;
      hdrTex.dispose();
      if (envRT) {
        currentEnvMap?.dispose?.();
        currentEnvMap = envRT.texture;
        if (scene) {
          scene.environment = currentEnvMap;
          scene.background = currentEnvMap;
        }
      }
      if (currentLightMap) {
        currentLightMap.dispose?.();
        currentLightMap = null;
      }
      applyLightingConfig(manifest?.lighting || {}, maskMode);
      if (scene) applySeasonAndLightMapToObject(scene);
      return;
    }

    const cfg = await loaders.fetchJson(resolved, { signal }).catch(() => null);
    if (disposed || signal?.aborted) return;
    if (cfg?.hdrUrl) {
      const hdrUrl = resolveSceneAssetUrl(resolved, cfg.hdrUrl);
      const hdrTex = await loaders.loadHDR(hdrUrl, { signal }).catch(() => null);
      if (hdrTex && !disposed && !signal?.aborted) {
        const envRT = pmremGenerator ? pmremGenerator.fromEquirectangular(hdrTex) : null;
        hdrTex.dispose();
        if (envRT) {
          currentEnvMap?.dispose?.();
          currentEnvMap = envRT.texture;
          if (scene) {
            scene.environment = currentEnvMap;
            if (cfg.useEnvAsBackground !== false) scene.background = currentEnvMap;
          }
        }
      }
    }
    for (const tex of currentLightMapGroups.values()) tex?.dispose?.();
    currentLightMapGroups.clear();
    if (cfg?.lightMapGroups && typeof cfg.lightMapGroups === 'object') {
      await Promise.all(
        Object.entries(cfg.lightMapGroups).map(async ([groupKey, relUrl]) => {
          if (!relUrl) return;
          const lmUrl = resolveSceneAssetUrl(resolved, relUrl);
          const lmTex = await loaders.loadTexture(lmUrl, {
            signal,
            colorSpace: THREE.SRGBColorSpace,
            channel: activeLightMapChannel,
          }).catch(() => null);
          if (lmTex && !disposed && !signal?.aborted) {
            lmTex.channel = activeLightMapChannel;
            lmTex.flipY = false;
            currentLightMapGroups.set(groupKey, lmTex);
          }
        })
      );
    }
    if (cfg?.lightMapUrl) {
      const lmUrl = resolveSceneAssetUrl(resolved, cfg.lightMapUrl);
      const lmTex = await loaders.loadTexture(lmUrl, {
        signal,
        colorSpace: THREE.NoColorSpace,
        channel: activeLightMapChannel,
      }).catch(() => null);
      if (lmTex && !disposed && !signal?.aborted) {
        lmTex.channel = activeLightMapChannel;
        currentLightMap?.dispose?.();
        currentLightMap = lmTex;
      }
    } else if (currentLightMap) {
      currentLightMap.dispose?.();
      currentLightMap = null;
    }
    applyLightingConfig(cfg || manifest?.lighting || {}, maskMode);
    if (scene) applySeasonAndLightMapToObject(scene);
  }

  // --- Clipped Planar Mirror Water (512x512 + Probe 05 PMREM fallback + Probe 09 toggles) ---
  let waterMesh = null;
  let waterRT = null;
  let waterMat = null;
  let virtualCamera = null;
  const clipPlane = new THREE.Plane();
  const mirrorMatrix = new THREE.Matrix4();
  const rotationMatrix = new THREE.Matrix4();
  const normalVec = new THREE.Vector3(0, 1, 0);
  const viewNormal = new THREE.Vector3();
  const clipVector = new THREE.Vector4();
  const qVec = new THREE.Vector4();

  if (waterCfg?.enabled) {
    const levelY = Number(waterCfg.levelY ?? 0);
    const bounds = waterCfg.bounds || { min: [-120, levelY, -120], max: [120, levelY, 120] };
    const sizeX = Math.max(4, (bounds.max?.[0] ?? 120) - (bounds.min?.[0] ?? -120));
    const sizeZ = Math.max(4, (bounds.max?.[2] ?? 120) - (bounds.min?.[2] ?? -120));
    const cx = ((bounds.min?.[0] ?? -120) + (bounds.max?.[0] ?? 120)) * 0.5;
    const cz = ((bounds.min?.[2] ?? -120) + (bounds.max?.[2] ?? 120)) * 0.5;

    const rtSize = qualityTier === 'mobile' ? 256 : 512;
    waterRT = new THREE.WebGLRenderTarget(rtSize, rtSize, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
    });
    waterUniforms.uReflectionMap.value = waterRT.texture;
    virtualCamera = new THREE.PerspectiveCamera();

    waterMat = new THREE.ShaderMaterial({
      uniforms: waterUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `
        uniform mat4 uTextureMatrix;
        varying vec4 vReflCoord;
        varying vec3 vWorldPos;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          vReflCoord = uTextureMatrix * worldPos;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform sampler2D uReflectionMap;
        uniform float uUsePlanarReflection;
        uniform vec3 uWaterColor;
        uniform vec3 uSunDir;
        uniform float uTime;
        uniform float uWaterEnabled;
        uniform float uCausticsEnabled;
        uniform float uFogEnabled;
        uniform vec3 uEnvTint;
        varying vec4 vReflCoord;
        varying vec3 vWorldPos;
        void main() {
          if (uWaterEnabled < 0.5) discard;
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          vec3 reflDir = reflect(-viewDir, vec3(0.0, 1.0, 0.0));
          float sunSpec = pow(max(0.0, dot(normalize(reflDir), normalize(uSunDir))), 36.0) * 0.45;
          float ripple = sin(vWorldPos.x * 2.1 + uTime * 1.4) * cos(vWorldPos.z * 1.8 - uTime * 1.1) * 0.012;
          vec2 projUv = (vReflCoord.xy / max(0.0001, vReflCoord.w)) + vec2(ripple, ripple * 0.7);
          vec3 refl = mix(uEnvTint * 0.78, uEnvTint * 1.18, clamp(reflDir.y * 0.65 + 0.35, 0.0, 1.0)) + vec3(sunSpec);
          if (uUsePlanarReflection > 0.5 && projUv.x >= 0.0 && projUv.x <= 1.0 && projUv.y >= 0.0 && projUv.y <= 1.0) {
            refl = texture2D(uReflectionMap, projUv).rgb + vec3(sunSpec * 0.35);
          }
          float fresnel = pow(1.0 - max(0.0, dot(viewDir, vec3(0.0, 1.0, 0.0))), 3.2);
          float caustic = uCausticsEnabled > 0.5
            ? max(0.0, sin(vWorldPos.x * 3.7 + uTime * 2.2) * sin(vWorldPos.z * 3.3 - uTime * 1.9)) * 0.09
            : 0.0;
          vec3 base = uWaterColor + vec3(caustic);
          vec3 col = mix(base, refl, clamp(0.18 + fresnel * 0.76, 0.0, 0.94));
          if (uFogEnabled > 0.5) {
            float dist = length(cameraPosition - vWorldPos);
            float fogF = clamp((dist - 40.0) / 260.0, 0.0, 0.55);
            col = mix(col, uEnvTint, fogF);
          }
          gl_FragColor = vec4(col, mix(0.76, 0.94, fresnel));
        }
      `,
    });

    const geom = new THREE.PlaneGeometry(sizeX, sizeZ);
    geom.rotateX(-Math.PI / 2);
    waterMesh = new THREE.Mesh(geom, waterMat);
    waterMesh.position.set(cx, levelY, cz);
    waterMesh.name = 'real-scene-planar-water';
    waterMesh.renderOrder = 2;
    scene?.add?.(waterMesh);
  }

  function updatePlanarReflection(camera, currentTierId) {
    if (!waterMesh || !waterRT || !renderer || !scene || !camera || waterUniforms.uWaterEnabled.value < 0.5) {
      waterUniforms.uUsePlanarReflection.value = 0.0;
      return;
    }

    const levelY = waterMesh.position.y;
    const isMobileFallback = currentTierId === 'mobile';
    const viewDir = new THREE.Vector3();
    camera.getWorldDirection(viewDir);
    const grazingOrSubmerged = camera.position.y <= levelY + 0.08 || Math.abs(viewDir.y) > 0.985;

    // Probe 05 fallback: switch cleanly to PMREM/probe tint on mobile or grazing/submerged angles
    if (isMobileFallback || grazingOrSubmerged) {
      waterUniforms.uUsePlanarReflection.value = 0.0;
      return;
    }

    waterUniforms.uUsePlanarReflection.value = 1.0;

    // Reflect virtual camera across y = levelY
    const d = levelY;
    mirrorMatrix.set(
      1, 0, 0, 0,
      0, -1, 0, 2 * d,
      0, 0, 1, 0,
      0, 0, 0, 1
    );
    virtualCamera.copy(camera);
    virtualCamera.position.applyMatrix4(mirrorMatrix);
    const lookTarget = camera.position.clone().add(viewDir).applyMatrix4(mirrorMatrix);
    virtualCamera.up.copy(camera.up).setY(-camera.up.y);
    virtualCamera.lookAt(lookTarget);
    virtualCamera.updateMatrixWorld();
    virtualCamera.projectionMatrix.copy(camera.projectionMatrix);

    // Oblique near-plane clipping across water plane to clip submerged geometry
    clipPlane.set(normalVec, -levelY);
    clipPlane.applyMatrix4(virtualCamera.matrixWorldInverse);
    clipVector.set(clipPlane.normal.x, clipPlane.normal.y, clipPlane.normal.z, clipPlane.constant);
    const proj = virtualCamera.projectionMatrix;
    qVec.x = (Math.sign(clipVector.x) + proj.elements[8]) / proj.elements[0];
    qVec.y = (Math.sign(clipVector.y) + proj.elements[9]) / proj.elements[5];
    qVec.z = -1.0;
    qVec.w = (1.0 + proj.elements[10]) / proj.elements[14];
    clipVector.multiplyScalar(2.0 / clipVector.dot(qVec));
    proj.elements[2] = clipVector.x;
    proj.elements[6] = clipVector.y;
    proj.elements[10] = clipVector.z + 1.0;
    proj.elements[14] = clipVector.w;

    waterUniforms.uTextureMatrix.value.set(
      0.5, 0.0, 0.0, 0.5,
      0.0, 0.5, 0.0, 0.5,
      0.0, 0.0, 0.5, 0.5,
      0.0, 0.0, 0.0, 1.0
    );
    waterUniforms.uTextureMatrix.value.multiply(virtualCamera.projectionMatrix);
    waterUniforms.uTextureMatrix.value.multiply(virtualCamera.matrixWorldInverse);

    const prevVis = waterMesh.visible;
    const prevRT = renderer.getRenderTarget();
    waterMesh.visible = false;
    renderer.setRenderTarget(waterRT);
    renderer.clear();
    renderer.render(scene, virtualCamera);
    renderer.setRenderTarget(prevRT);
    waterMesh.visible = prevVis;
  }

  function updateZones(cameraPos, dtSeconds = 0.016) {
    waterUniforms.uTime.value += dtSeconds;
    if (!cameraPos || !lightProbes.length) return;
    for (const item of lightProbes) {
      if (!item.bounds) continue;
      const min = item.bounds.min || [-Infinity, -Infinity, -Infinity];
      const max = item.bounds.max || [Infinity, Infinity, Infinity];
      const inside =
        cameraPos.x >= min[0] && cameraPos.x <= max[0] &&
        cameraPos.y >= min[1] && cameraPos.y <= max[1] &&
        cameraPos.z >= min[2] && cameraPos.z <= max[2];
      item.probe.intensity = inside ? item.baseIntensity : 0.0;
    }
  }

  async function init({ signal } = {}) {
    const initialPreset = manifest?.lightingPresets?.[0] || null;
    const initialUrl = initialPreset?.lightingUrl || manifest?.lighting?.url || null;
    const initialMask = initialPreset?.maskMode || 'none';
    await loadLightingFromUrl(initialUrl, { maskMode: initialMask, signal });
  }

  async function setLightingPreset(presetId) {
    const presets = manifest?.lightingPresets || [];
    const match = presets.find((p) => p.id === presetId);
    if (!match) return { changed: false, activePresetId, reason: 'unknown-preset' };

    presetAbort?.abort?.();
    presetAbort = new AbortController();
    activePresetId = match.id;
    activeMaskMode = match.maskMode || 'none';
    await loadLightingFromUrl(match.lightingUrl, {
      maskMode: activeMaskMode,
      signal: presetAbort.signal,
    });
    return {
      changed: true,
      activePresetId,
      maskMode: activeMaskMode,
      label: match.label,
    };
  }

  return {
    init,
    applyToObject: applySeasonAndLightMapToObject,
    setLightingPreset,
    getLightingPresets() {
      return Array.isArray(manifest?.lightingPresets) ? manifest.lightingPresets : [];
    },
    getActiveLightingPresetId() {
      return activePresetId;
    },
    getActiveMaskMode() {
      return activeMaskMode;
    },
    setWaterUniforms({ waterEnabled, causticsEnabled, fogEnabled } = {}) {
      if (waterEnabled !== undefined) waterUniforms.uWaterEnabled.value = waterEnabled ? 1.0 : 0.0;
      if (causticsEnabled !== undefined) waterUniforms.uCausticsEnabled.value = causticsEnabled ? 1.0 : 0.0;
      if (fogEnabled !== undefined) {
        waterUniforms.uFogEnabled.value = fogEnabled ? 1.0 : 0.0;
        const fogCfg = activeLightingConfig?.fog || manifest?.lighting?.fog || null;
        if (scene) {
          if (fogEnabled && fogCfg && Number(fogCfg.density) > 0) {
            scene.fog = new THREE.FogExp2(fogCfg.color || '#c8d8e6', Number(fogCfg.density));
          } else if (!fogEnabled) {
            scene.fog = null;
          }
        }
      }
    },
    getWaterUniforms() {
      return {
        usePlanarReflection: waterUniforms.uUsePlanarReflection.value > 0.5,
        sunDir: [waterUniforms.uSunDir.value.x, waterUniforms.uSunDir.value.y, waterUniforms.uSunDir.value.z],
        envTint: `#${waterUniforms.uEnvTint.value.getHexString()}`,
      };
    },
    update(camera, dtSeconds, currentTierId) {
      updateZones(camera?.position, dtSeconds);
      updatePlanarReflection(camera, currentTierId);
    },
    dispose() {
      disposed = true;
      presetAbort?.abort?.();
      pmremGenerator?.dispose?.();
      currentEnvMap?.dispose?.();
      currentLightMap?.dispose?.();
      waterRT?.dispose?.();
      if (waterMesh) {
        scene?.remove?.(waterMesh);
        disposeObjectSubtree(waterMesh);
      }
      scene?.remove?.(sunLight);
      scene?.remove?.(hemiFill);
      scene?.remove?.(defaultProbe);
      for (const p of lightProbes) scene?.remove?.(p.probe);
    },
  };
}
