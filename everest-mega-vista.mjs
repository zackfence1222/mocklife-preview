// 360-degree ultra-distant Himalayan skyline & photographic mega-vista shell.
// Renders strictly behind all 3D terrain (gl_Position = p.xyww, depthFunc = LessEqualDepth, renderOrder = 10000)
// so real 1:1 Everest/Lhotse/Nuptse/Khumbu peaks always occlude it cleanly with zero seams.
// Frame 0 uses zero-byte procedural serrated Himalayan ridge layers, then asynchronously crossfades
// in the real 4K 360-degree Everest photographic horizon panorama post-first-frame.

import { bitmapTexture } from './cwm-terrain.mjs?build=khumbu-camera-33';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (lo, hi, v) => {
  const t = clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};

const VERTEX_SHADER = `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position = p.xyww;
}
`;

const FRAGMENT_SHADER = `
varying vec3 vDir;
uniform sampler2D uPhoto;
uniform float uPhotoReady;
uniform float uStrength;
uniform float uObserverAlt;
uniform float uDaylight;
uniform float uDirect;
uniform float uCloudCover;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uHorizon;
uniform vec3 uZenith;

float h11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

float ridgeNoise(float x) {
  float i = floor(x);
  float f = fract(x);
  float u = f * f * (3.0 - 2.0 * f);
  return mix(h11(i), h11(i + 1.0), u);
}

// Sharp angular Himalayan peak profile (procedural fallback & ultra-distant silhouette reinforcement)
float himalayanProfile(float azRad, float freq, float seed) {
  float p = azRad * freq + seed;
  float r = 0.0;
  float amp = 0.55;
  for (int i = 0; i < 5; i++) {
    float n = 1.0 - abs(ridgeNoise(p) * 2.0 - 1.0);
    r += n * n * amp;
    p = p * 2.08 + 1.73;
    amp *= 0.48;
  }
  return r;
}

vec4 sampleVistaTile(float tileIdx, float localU, float vNorm) {
  float t = mod(tileIdx + 4.0, 4.0);
  float uInset = 1.5 / 2048.0;
  float vInset = 2.5 / 1024.0;
  vec2 uv = vec2(
    mod(t, 2.0) + mix(uInset, 1.0 - uInset, clamp(localU, 0.0, 1.0)),
    1.0 - floor(t * 0.5) + mix(vInset, 1.0 - vInset, clamp(vNorm, 0.0, 1.0))
  ) * 0.5;
  return texture2D(uPhoto, uv);
}

vec4 sampleVistaCrossfade(float heading, float vNorm) {
  float h4 = clamp(heading * 4.0, 0.0, 3.999999);
  float tile = floor(h4);
  float localU = clamp(h4 - tile, 0.0, 1.0);
  vec4 px = sampleVistaTile(tile, localU, vNorm);
  float seamW = 0.0035;
  if (localU < seamW) {
    vec4 prevPx = sampleVistaTile(tile - 1.0, 1.0, vNorm);
    px = mix(prevPx, px, smoothstep(0.0, seamW, localU) * 0.5 + 0.5);
  } else if (localU > 1.0 - seamW) {
    vec4 nextPx = sampleVistaTile(tile + 1.0, 0.0, vNorm);
    px = mix(px, nextPx, smoothstep(1.0 - seamW, 1.0, localU) * 0.5);
  }
  return px;
}

vec4 sampleEverestPanorama(vec3 d, float altShiftDeg, out float topMistOut) {
  topMistOut = 0.0;
  float heading = fract(atan(d.x, -d.z) / 6.28318530718 + 1.0);
  float elevDeg = degrees(asin(clamp(d.y, -1.0, 1.0)));
  // Shift horizon slightly upward when observer is below 8,848 m so 8,000 m giants physically tower!
  float v = (elevDeg - altShiftDeg + 40.0) / 45.0;
  if (v <= 0.02 || v >= 0.892) return vec4(0.0);
  vec4 px = sampleVistaCrossfade(heading, v);
  // Erode lower blurry dark fringe (< -15 deg) cleanly
  float botZone = 1.0 - smoothstep(0.46, 0.56, v);
  if (botZone > 0.001 && px.a > 0.004) {
    float aB1 = sampleVistaCrossfade(heading, max(0.0, v - 0.022)).a;
    float aB2 = sampleVistaCrossfade(heading, max(0.0, v - 0.044)).a;
    px.a *= mix(1.0, smoothstep(0.22, 0.96, min(aB1, aB2)) * smoothstep(0.35, 0.96, px.a), botZone);
  }
  // Upper skyline atmospheric mist & feathering (eliminates dark grey horizontal ruler cutoff in p2_17!)
  float topZone = smoothstep(0.64, 0.82, v);
  if (topZone > 0.001 && px.a > 0.004) {
    float aU1 = sampleVistaCrossfade(heading, min(0.999, v + 0.018)).a;
    float aU2 = sampleVistaCrossfade(heading, min(0.999, v + 0.040)).a;
    float relElev = elevDeg - altShiftDeg;
    float skyEdgeMist = (1.0 - smoothstep(0.08, 0.98, aU2)) * topZone;
    float elevMist = exp(-max(0.0, -relElev + 0.15) * 0.44) * 0.86;
    topMistOut = clamp(max(skyEdgeMist * 0.94, elevMist), 0.0, 0.97);
    px.a *= 1.0 - topZone * (1.0 - smoothstep(0.04, 0.88, aU1)) * 0.78;
  }
  // Dissolve cleanly right at the geometric horizon (v = 0.888 -> elevDeg <= altShiftDeg)
  // so no floating cut-out cloud arch above Makalu ever leaks into the upper sky!
  float topFeather = 1.0 - smoothstep(0.855, 0.888, v);
  float botFeather = smoothstep(0.05, 0.22, v);
  px.a *= topFeather * botFeather;
  return px;
}

void main() {
  if (uStrength <= 0.005) discard;
  vec3 d = normalize(vDir);
  float elevDeg = degrees(asin(clamp(d.y, -1.0, 1.0)));

  // Only paint the horizon / mountain vista band (-22 deg .. +9 deg)
  if (elevDeg > 9.5 || elevDeg < -26.0) discard;

  float altShiftDeg = clamp((8848.86 - uObserverAlt) * 0.00072, 0.0, 2.2);
  float az = atan(d.x, -d.z);
  float sunAlign = dot(normalize(vec2(d.x, d.z)), normalize(uSunDir.xz + vec2(0.0001, 0.0)));
  float lowSun = 1.0 - smoothstep(0.06, 0.44, uSunDir.y);

  // 1. Zero-byte procedural Himalayan skyline ONLY while 4K photo is still streaming in
  float fallbackWeight = 1.0 - smoothstep(0.15, 0.92, uPhotoReady);
  float procAlpha = 0.0;
  vec3 procCol = vec3(0.0);

  if (fallbackWeight > 0.01) {
    float pFar = himalayanProfile(az, 3.5, 11.3) * 3.4 - 1.4 + altShiftDeg * 0.7;
    float pMid = himalayanProfile(az, 5.2, 47.9) * 2.6 - 2.6 + altShiftDeg * 0.6;
    if (elevDeg < pFar + 0.35) {
      float maskFar = 1.0 - smoothstep(pFar - 0.14, pFar + 0.26, elevDeg);
      float dropFar = clamp(pFar - elevDeg, 0.0, 12.0);
      float snowLine = smoothstep(2.2, 0.15, dropFar);
      // Soft ridge-crest shading modulated by vertical depth (eliminates vertical barcode stripes!)
      float facetSlope = (himalayanProfile(az + 0.025, 3.5, 11.3) - himalayanProfile(az - 0.025, 3.5, 11.3)) * 3.2;
      float vertBreak = ridgeNoise(az * 9.0 + elevDeg * 0.95) * 0.22 - 0.11;
      float crestW = exp(-dropFar * 0.55);
      float lit = clamp(0.46 + (facetSlope * sunAlign * 0.42 + vertBreak) * crestW + 0.22 * snowLine, 0.18, 0.96);
      vec3 shadowCol = mix(uZenith * 0.48 + vec3(0.08, 0.12, 0.20), uHorizon * 0.80, 0.55);
      vec3 litCol = mix(vec3(0.76, 0.83, 0.90), uSunColor * vec3(1.03, 1.00, 0.97), 0.50 + 0.32 * lowSun);
      vec3 farPeak = mix(shadowCol, litCol, lit * uDaylight);
      float depthMist = clamp(0.48 + 0.36 * (1.0 - crestW), 0.42, 0.88);
      farPeak = mix(farPeak, uHorizon * (0.80 + 0.20 * uDaylight), depthMist);
      procCol = farPeak;
      procAlpha = maskFar * fallbackWeight;
    }
    if (elevDeg < pMid + 0.3) {
      float maskMid = 1.0 - smoothstep(pMid - 0.12, pMid + 0.22, elevDeg);
      float dropMid = clamp(pMid - elevDeg, 0.0, 12.0);
      float snowLine = smoothstep(2.4, 0.12, dropMid);
      float facetSlope = (himalayanProfile(az + 0.020, 5.2, 47.9) - himalayanProfile(az - 0.020, 5.2, 47.9)) * 3.5;
      float vertBreak = ridgeNoise(az * 13.0 - elevDeg * 1.15) * 0.24 - 0.12;
      float crestW = exp(-dropMid * 0.45);
      float lit = clamp(0.44 + (facetSlope * sunAlign * 0.46 + vertBreak) * crestW + 0.20 * snowLine, 0.16, 0.96);
      vec3 shadowCol = mix(uZenith * 0.38 + vec3(0.06, 0.10, 0.18), uHorizon * 0.68, 0.48);
      vec3 litCol = mix(vec3(0.82, 0.88, 0.94), uSunColor * vec3(1.04, 1.01, 0.96), 0.48 + 0.36 * lowSun);
      vec3 midPeak = mix(shadowCol, litCol, lit * uDaylight);
      float depthMist = clamp(0.34 + 0.40 * (1.0 - crestW), 0.32, 0.80);
      midPeak = mix(midPeak, uHorizon * (0.78 + 0.22 * uDaylight), depthMist);
      procCol = mix(procCol, midPeak, maskMid);
      procAlpha = max(procAlpha, maskMid * fallbackWeight);
    }
  }

  // 2. Real 4K 360-degree Himalayan summit panorama (loaded async post-first-frame)
  vec3 finalCol = procCol;
  float finalAlpha = procAlpha;
  if (uPhotoReady > 0.005) {
    float topMist = 0.0;
    vec4 photo = sampleEverestPanorama(d, altShiftDeg, topMist);
    if (photo.a > 0.01) {
      vec3 raw = photo.rgb;
      float lum = dot(raw, vec3(0.2126, 0.7152, 0.0722));
      vec3 contrasted = mix(vec3(lum), raw, 1.16);
      contrasted = pow(max(contrasted, vec3(0.001)), vec3(1.12));
      vec3 coolShadow = mix(vec3(0.30, 0.46, 0.68), vec3(0.50, 0.64, 0.82), uDaylight);
      vec3 duskShadow = mix(coolShadow, vec3(0.46, 0.34, 0.48), lowSun * 0.62);
      vec3 warmSun = mix(vec3(0.95, 0.98, 1.02), uSunColor * vec3(1.22, 0.94, 0.78), 0.46 + 0.54 * lowSun);
      vec3 graded = contrasted * mix(duskShadow, warmSun, smoothstep(0.16, 0.72, lum));
      float rimBlend = smoothstep(altShiftDeg - 1.2, altShiftDeg + 3.8, elevDeg);
      // Match cwm-atmosphere horizon limb glow so distant horizon melts invisibly into the sky dome!
      vec3 airTint = uHorizon * (0.88 + 0.22 * uDaylight) + uSunColor * (0.08 + 0.14 * lowSun) * uDirect * pow(max(0.0, dot(d, uSunDir)), 4.0);
      float hazeAmt = clamp(max(topMist, rimBlend * 0.42) + uCloudCover * 0.16 + lowSun * 0.12, 0.0, 0.98);
      graded = mix(graded, airTint, hazeAmt);
      graded *= mix(0.06, 1.0, uDaylight);

      float photoMix = photo.a * uPhotoReady;
      finalCol = mix(finalCol, graded, photoMix);
      finalAlpha = max(procAlpha, photoMix);
    }
  }

  // Smoothly soften far bottom fade below -14 deg (covered by 3D terrain anyway)
  float lowerFade = smoothstep(-24.0, -10.0, elevDeg);
  float alpha = clamp(finalAlpha * lowerFade * uStrength, 0.0, 1.0);
  if (alpha < 0.008) discard;

  gl_FragColor = vec4(finalCol, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function createEverestMegaVista({ T, scene, sky, signal, onReady = () => {} }) {
  const fallback = new T.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, T.RGBAFormat);
  fallback.needsUpdate = true;

  const uniforms = {
    uPhoto: { value: fallback },
    uPhotoReady: { value: 0 },
    uStrength: { value: 1 },
    uObserverAlt: { value: 8848.86 },
    uDaylight: { value: 1 },
    uDirect: { value: 1 },
    uCloudCover: { value: 0.08 },
    uSunDir: sky.uniforms.sunDir,
    uSunColor: sky.uniforms.sunlight,
    uHorizon: sky.uniforms.horizon,
    uZenith: sky.uniforms.zenith,
  };

  const geo = new T.SphereGeometry(1, 56, 28);
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    side: T.BackSide,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    depthFunc: T.LessEqualDepth,
    fog: false,
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.name = '喜马拉雅 360° 超远景巨峰天际线';
  mesh.frustumCulled = false;
  // Render first in the transparent pass (after opaque terrain & sky dome, before clouds/tracks/FX)
  mesh.renderOrder = -100;
  scene.add(mesh);

  let photoTex = null;
  let loadedAt = 0;
  let started = false;
  let disposed = false;

  function startLoad() {
    if (started || disposed || signal?.aborted) return;
    started = true;
    const url = new URL('./assets/summit-scene/photographic-horizon.webp', import.meta.url);
    bitmapTexture(T, url, signal)
      .then((tex) => {
        if (disposed || signal?.aborted) {
          tex.image?.close?.();
          tex.dispose();
          return;
        }
        tex.wrapS = T.ClampToEdgeWrapping;
        tex.wrapT = T.ClampToEdgeWrapping;
        tex.generateMipmaps = false;
        tex.minFilter = T.LinearFilter;
        tex.magFilter = T.LinearFilter;
        tex.anisotropy = 1;
        tex.needsUpdate = true;
        photoTex = tex;
        uniforms.uPhoto.value = tex;
        loadedAt = performance.now();
        onReady();
      })
      .catch(() => {});
  }

  function update({ camera, summitCover = 0, campCover = 0 }) {
    if (disposed) return;
    const eyeY = camera?.position?.y ?? 6400;
    const altM = camera
      ? Math.hypot(camera.position.x, eyeY + 6371008.8, camera.position.z) - 6371008.8
      : eyeY;
    uniforms.uObserverAlt.value = altM;
    uniforms.uDaylight.value = sky.uniforms.daylightLevel.value;
    uniforms.uDirect.value = sky.uniforms.direct.value;
    uniforms.uCloudCover.value = sky.uniforms.cwmCloudCover.value;
    if (photoTex) {
      uniforms.uPhotoReady.value = smooth(loadedAt, loadedAt + 900, performance.now());
    }
    const orbitFade = 1 - smooth(13500, 26000, altM);
    const strength = (1 - smooth(0.08, 0.55, summitCover)) * (1 - smooth(0.05, 0.5, campCover)) * orbitFade;
    uniforms.uStrength.value = strength;
    mesh.visible = strength > 0.01;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    scene.remove(mesh);
    geo.dispose();
    mat.dispose();
    fallback.dispose();
    if (photoTex) {
      photoTex.image?.close?.();
      photoTex.dispose();
      photoTex = null;
    }
  }

  return { startLoad, update, dispose, get photoReady() { return !!photoTex; } };
}
