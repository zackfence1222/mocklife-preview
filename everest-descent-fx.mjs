// Terrain-conforming high-contrast carved dual ski tracks, explosive sunlit snow powder
// rooster-tail plumes & multi-ring stomp bursts, twin paraglider wingtip condensation
// vortex ribbons, and high-speed peripheral snow/wind flecks. Zero per-frame GC.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function makeSkiTrackTexture(T) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);

  // Two natural sunlit parallel carved ski tracks (soft glacial snow-shadow + sunlit white snow berms)
  for (const cx of [78, 178]) {
    const berm = ctx.createLinearGradient(cx - 28, 0, cx + 28, 0);
    berm.addColorStop(0, 'rgba(248, 252, 255, 0)');
    berm.addColorStop(0.22, 'rgba(252, 254, 255, 0.36)');
    berm.addColorStop(0.40, 'rgba(92, 126, 166, 0.30)');
    berm.addColorStop(0.50, 'rgba(132, 162, 196, 0.20)');
    berm.addColorStop(0.62, 'rgba(84, 118, 158, 0.32)');
    berm.addColorStop(0.80, 'rgba(252, 254, 255, 0.36)');
    berm.addColorStop(1, 'rgba(248, 252, 255, 0)');
    ctx.fillStyle = berm;
    ctx.fillRect(cx - 28, 0, 56, 128);

    // Subtle cool-blue steel-edge grooves on snow
    ctx.fillStyle = 'rgba(62, 98, 142, 0.28)';
    ctx.fillRect(cx - 8, 0, 2.4, 128);
    ctx.fillRect(cx + 5.6, 0, 2.4, 128);
  }

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.ClampToEdgeWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function makePowderPuffTexture(T) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);

  // Soft, organic, multi-lobed billowing cloud/powder mist puff (ZERO sharp star/snowflake spikes)
  let seed = 918273;
  const nextR = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // 1. Subtle cool-alpine translucent shadow cushion near lower core for volumetric mist depth
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + 0.5 + (nextR() - 0.5) * 0.5;
    const dist = 5 + nextR() * 11;
    const cx = 64 + Math.cos(angle) * dist;
    const cy = 67 + Math.sin(angle) * dist * 0.85;
    const r = 18 + nextR() * 10; // outer edge strictly <= 48px
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
    g.addColorStop(0, 'rgba(204, 224, 242, 0.19)');
    g.addColorStop(0.55, 'rgba(222, 236, 248, 0.08)');
    g.addColorStop(1, 'rgba(235, 245, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Central creamy mist core lobe
  {
    const core = ctx.createRadialGradient(64, 63, 2, 64, 64, 34);
    core.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
    core.addColorStop(0.42, 'rgba(252, 254, 255, 0.30)');
    core.addColorStop(0.78, 'rgba(242, 249, 255, 0.09)');
    core.addColorStop(1, 'rgba(236, 246, 255, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(64, 64, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. 14 overlapping organic soft radial cloud lobes concentrated near center (all inside radius 50px)
  const LOBE_COUNT = 14;
  for (let i = 0; i < LOBE_COUNT; i++) {
    const angle = (i / LOBE_COUNT) * Math.PI * 2 + (nextR() - 0.5) * 0.42;
    const ring = i < 6 ? (5 + nextR() * 9) : (12 + nextR() * 11);
    const cx = 64 + Math.cos(angle) * ring;
    const cy = 64 + Math.sin(angle) * ring;
    const maxAllowedR = Math.max(12, 49 - ring);
    const r = Math.min(maxAllowedR, (i < 6 ? 21 : 16) + nextR() * 10);
    const aspect = 0.88 + nextR() * 0.24; // gently organic, never needle-thin
    const rot = nextR() * Math.PI;
    const a = (i < 6 ? 0.30 : 0.22) + nextR() * 0.12;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(1, aspect);
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, r);
    g.addColorStop(0, `rgba(255, 255, 255, ${a.toFixed(3)})`);
    g.addColorStop(0.45, `rgba(250, 253, 255, ${(a * 0.58).toFixed(3)})`);
    g.addColorStop(0.78, `rgba(240, 248, 255, ${(a * 0.18).toFixed(3)})`);
    g.addColorStop(1, 'rgba(232, 244, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 4. Tiny subtle sunlit sparkle mist dots clustered inside the cloud core
  for (let i = 0; i < 18; i++) {
    const angle = nextR() * Math.PI * 2;
    const dist = Math.pow(nextR(), 0.78) * 32;
    const x = 64 + Math.cos(angle) * dist;
    const y = 64 + Math.sin(angle) * dist;
    const r = 1.2 + nextR() * 1.4;
    const a = (0.18 + nextR() * 0.20) * (1 - dist / 42);
    const g = ctx.createRadialGradient(x, y, 0.15, x, y, r);
    g.addColorStop(0, `rgba(255, 255, 255, ${clamp(a, 0, 0.42).toFixed(3)})`);
    g.addColorStop(1, 'rgba(246, 251, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Guaranteed smooth feathered radial mask hitting alpha = 0 strictly before radius 54px
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(64, 64, 18, 64, 64, 53);
  mask.addColorStop(0, 'rgba(255, 255, 255, 1)');
  mask.addColorStop(0.52, 'rgba(255, 255, 255, 0.88)');
  mask.addColorStop(0.82, 'rgba(255, 255, 255, 0.28)');
  mask.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, 128, 128);
  ctx.restore();

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createEverestDescentFx(T, scene, { ground, sky }) {
  const group = new T.Group();
  group.name = '珠峰速降雪痕、粉雪雾与翼尖涡流特效';
  scene.add(group);

  // =========================================================================
  // 1. PERSISTENT TERRAIN-CONFORMING HIGH-CONTRAST CARVED DUAL SKI TRACKS
  // =========================================================================
  const MAX_SEGS = 240; // ~500m of continuous carved S-turns
  const trackPositions = new Float32Array(MAX_SEGS * 4 * 3);
  const trackUvs = new Float32Array(MAX_SEGS * 4 * 2);
  const trackBirths = new Float32Array(MAX_SEGS * 4).fill(-10000);
  const trackIndices = new Uint16Array(MAX_SEGS * 6);
  for (let i = 0; i < MAX_SEGS; i++) {
    const b = i * 4;
    const idx = i * 6;
    trackIndices[idx] = b;
    trackIndices[idx + 1] = b + 2;
    trackIndices[idx + 2] = b + 1;
    trackIndices[idx + 3] = b + 1;
    trackIndices[idx + 4] = b + 2;
    trackIndices[idx + 5] = b + 3;
    const u = i * 8;
    trackUvs[u] = 0; trackUvs[u + 1] = 0;
    trackUvs[u + 2] = 1; trackUvs[u + 3] = 0;
    trackUvs[u + 4] = 0; trackUvs[u + 5] = 1;
    trackUvs[u + 6] = 1; trackUvs[u + 7] = 1;
  }
  const trackGeo = new T.BufferGeometry();
  const trackPosAttr = new T.BufferAttribute(trackPositions, 3).setUsage(T.DynamicDrawUsage);
  const trackBornAttr = new T.BufferAttribute(trackBirths, 1).setUsage(T.DynamicDrawUsage);
  trackGeo.setAttribute('position', trackPosAttr);
  trackGeo.setAttribute('uv', new T.BufferAttribute(trackUvs, 2));
  trackGeo.setAttribute('aBorn', trackBornAttr);
  trackGeo.setIndex(new T.BufferAttribute(trackIndices, 1));
  trackGeo.setDrawRange(0, 0);

  const trackTex = makeSkiTrackTexture(T);
  const trackUniforms = {
    uMap: { value: trackTex },
    uTime: { value: 0 },
    uSun: { value: new T.Color(0xffffff) },
    uLight: { value: 1 },
  };
  const trackMat = new T.ShaderMaterial({
    uniforms: trackUniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    vertexShader: `
      attribute float aBorn;
      varying vec2 vUv;
      varying float vBorn;
      void main() {
        vUv = uv;
        vBorn = aBorn;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uTime, uLight;
      uniform vec3 uSun;
      varying vec2 vUv;
      varying float vBorn;
      void main() {
        float age = uTime - vBorn;
        if (age < 0.0 || age > 240.0) discard;
        float fade = (1.0 - smoothstep(160.0, 240.0, age)) * smoothstep(0.0, 0.04, age);
        vec4 c = texture2D(uMap, vUv);
        c.rgb *= mix(vec3(0.30, 0.48, 0.76), uSun, clamp(uLight, 0.26, 1.0));
        c.a *= fade * 0.88;
        if (c.a < 0.01) discard;
        gl_FragColor = c;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const WHITE_COL = new T.Color(0xffffff);
  const SNOW_TINT_COL = new T.Color(0xfafcff);

  const trackMesh = new T.Mesh(trackGeo, trackMat);
  trackMesh.frustumCulled = false;
  trackMesh.renderOrder = 4;
  trackMesh.visible = false;
  group.add(trackMesh);

  let segHead = 0;
  let segCount = 0;
  let hasTrackAnchor = false;
  let anchorX = 0, anchorY = 0, anchorZ = 0, anchorYaw = 0;
  let lastTrackTime = -10000;

  function writeTrackPair(outOff, px, pz, pyaw, halfW) {
    const rx = Math.cos(pyaw) * halfW;
    const rz = -Math.sin(pyaw) * halfW;
    const lx = px + rx, lz = pz + rz;
    const rrX = px - rx, rrZ = pz - rz;
    const hl = ground(lx, lz);
    const hr = ground(rrX, rrZ);
    const base = ground(px, pz);
    const baseSafe = Number.isFinite(base) ? base : anchorY;
    trackPositions[outOff] = lx;
    trackPositions[outOff + 1] = (Number.isFinite(hl) ? hl : baseSafe) + 0.11;
    trackPositions[outOff + 2] = lz;
    trackPositions[outOff + 3] = rrX;
    trackPositions[outOff + 4] = (Number.isFinite(hr) ? hr : baseSafe) + 0.11;
    trackPositions[outOff + 5] = rrZ;
  }

  function addSkiTrackSegment(x, z, yaw, edgeLoad) {
    const hCenter = ground(x, z);
    if (!Number.isFinite(hCenter)) return;
    if (!hasTrackAnchor) {
      hasTrackAnchor = true;
      anchorX = x; anchorY = hCenter; anchorZ = z; anchorYaw = yaw;
      return;
    }
    const dist = Math.hypot(x - anchorX, z - anchorZ);
    if (dist < 0.92) return;
    if (dist > 14.0) {
      anchorX = x; anchorY = hCenter; anchorZ = z; anchorYaw = yaw;
      return;
    }

    const halfW = 0.25 + Math.min(0.17, Math.abs(edgeLoad) * 0.14);
    const baseV = segHead * 4;
    writeTrackPair(baseV * 3, anchorX, anchorZ, anchorYaw, halfW);
    writeTrackPair((baseV + 2) * 3, x, z, yaw, halfW);
    trackBirths[baseV] = trackBirths[baseV + 1] = trackBirths[baseV + 2] = trackBirths[baseV + 3] = clock;
    trackPosAttr.needsUpdate = true;
    trackBornAttr.needsUpdate = true;

    segHead = (segHead + 1) % MAX_SEGS;
    segCount = Math.min(MAX_SEGS, segCount + 1);
    lastTrackTime = clock;
    trackGeo.setDrawRange(0, segCount * 6);
    trackMesh.visible = true;
    anchorX = x; anchorY = hCenter; anchorZ = z; anchorYaw = yaw;
  }

  // =========================================================================
  // 2. SUNLIT POWDER ROOSTER-TAIL PLUMES, STOMP EXPLOSIONS & SPEED FLECKS
  //    Single T.Points draw call (MAX_PUFFS = 1280, zero per-frame allocations)
  // =========================================================================
  const MAX_PUFFS = 1280;
  const puffPos = new Float32Array(MAX_PUFFS * 3);
  const puffVel = new Float32Array(MAX_PUFFS * 3);
  const puffSize = new Float32Array(MAX_PUFFS);
  const puffAlpha = new Float32Array(MAX_PUFFS);
  const puffRot = new Float32Array(MAX_PUFFS);
  const puffSpin = new Float32Array(MAX_PUFFS);
  const puffCrisp = new Float32Array(MAX_PUFFS);
  const puffGrow = new Float32Array(MAX_PUFFS).fill(0.55);
  const puffPeak = new Float32Array(MAX_PUFFS).fill(0.75);
  const puffAge = new Float32Array(MAX_PUFFS).fill(99);
  const puffLife = new Float32Array(MAX_PUFFS).fill(1);
  const puffGravity = new Float32Array(MAX_PUFFS).fill(1);

  const puffGeo = new T.BufferGeometry();
  const puffPosAttr = new T.BufferAttribute(puffPos, 3).setUsage(T.DynamicDrawUsage);
  const puffSizeAttr = new T.BufferAttribute(puffSize, 1).setUsage(T.DynamicDrawUsage);
  const puffAlphaAttr = new T.BufferAttribute(puffAlpha, 1).setUsage(T.DynamicDrawUsage);
  const puffRotAttr = new T.BufferAttribute(puffRot, 1).setUsage(T.DynamicDrawUsage);
  const puffCrispAttr = new T.BufferAttribute(puffCrisp, 1).setUsage(T.DynamicDrawUsage);
  puffGeo.setAttribute('position', puffPosAttr);
  puffGeo.setAttribute('aSize', puffSizeAttr);
  puffGeo.setAttribute('aAlpha', puffAlphaAttr);
  puffGeo.setAttribute('aRot', puffRotAttr);
  puffGeo.setAttribute('aCrisp', puffCrispAttr);

  const puffTex = makePowderPuffTexture(T);
  const puffUniforms = {
    uMap: { value: puffTex },
    uTint: { value: new T.Color(0xfafcff) },
    uPixelRatio: { value: Math.min(globalThis.devicePixelRatio || 1, 2) },
  };
  const puffMat = new T.ShaderMaterial({
    uniforms: puffUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      attribute float aRot;
      attribute float aCrisp;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vRot;
      varying float vCrisp;
      varying float vCamDist;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vCamDist = -mvPosition.z;
        vAlpha = aAlpha;
        vRot = aRot;
        vCrisp = aCrisp;
        gl_Position = projectionMatrix * mvPosition;
        float sizePx = aSize * uPixelRatio * (185.0 / max(1.0, vCamDist));
        gl_PointSize = clamp(sizePx, 2.0, 58.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uTint;
      varying float vAlpha;
      varying float vRot;
      varying float vCrisp;
      varying float vCamDist;
      void main() {
        if (vAlpha <= 0.005 || vCamDist <= 1.6) discard;
        float nearCamFade = smoothstep(1.6, 5.2, vCamDist);
        vec2 p = gl_PointCoord - 0.5;
        float radial = length(p) * 2.0;
        if (radial >= 0.98) discard;
        float ca = cos(vRot), sa = sin(vRot);
        vec2 uv = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca) + 0.5;
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;
        vec4 tex = texture2D(uMap, uv);
        float edgeFeather = 1.0 - smoothstep(0.56, 0.96, radial);
        float softMist = pow(tex.a, mix(0.86, 1.08, vCrisp));
        float a = softMist * edgeFeather * vAlpha * nearCamFade;
        if (a < 0.008) discard;
        // Creamy sunlit snow-white crown with cool alpine ambient mist underside
        vec3 shade = mix(vec3(0.84, 0.91, 0.99), vec3(1.13, 1.12, 1.10), smoothstep(0.14, 0.86, 1.0 - gl_PointCoord.y));
        gl_FragColor = vec4(tex.rgb * uTint * shade, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const puffPoints = new T.Points(puffGeo, puffMat);
  puffPoints.frustumCulled = false;
  puffPoints.renderOrder = 6;
  puffPoints.visible = false;
  group.add(puffPoints);

  let puffCursor = 0;
  let activePuffs = false;
  let puffsDirty = false;
  let rngState = 133742;
  const rand = () => {
    rngState = (Math.imul(1664525, rngState) + 1013904223) >>> 0;
    return rngState / 4294967296;
  };

  function emitPowder(
    x, y, z, vx, vy, vz, size, life, peakAlpha = 0.68,
    spreadPos = 0.09, spreadVel = 0.44, grow = 0.58, crisp = 0.45, gravScale = 1.0,
  ) {
    const i = puffCursor;
    puffCursor = (puffCursor + 1) % MAX_PUFFS;
    const i3 = i * 3;
    puffPos[i3] = x + (rand() - 0.5) * spreadPos;
    puffPos[i3 + 1] = y + rand() * (spreadPos * 0.7);
    puffPos[i3 + 2] = z + (rand() - 0.5) * spreadPos;
    puffVel[i3] = vx + (rand() - 0.5) * spreadVel;
    puffVel[i3 + 1] = vy + (rand() - 0.35) * (spreadVel * 0.85);
    puffVel[i3 + 2] = vz + (rand() - 0.5) * spreadVel;
    puffSize[i] = size;
    puffRot[i] = rand() * Math.PI * 2;
    puffSpin[i] = (rand() - 0.5) * 4.4;
    puffCrisp[i] = crisp;
    puffGrow[i] = grow;
    puffGravity[i] = gravScale;
    puffAge[i] = 0;
    puffLife[i] = life * (0.76 + rand() * 0.42);
    puffPeak[i] = peakAlpha;
    puffAlpha[i] = peakAlpha * 0.52;
    activePuffs = true;
    puffsDirty = true;
    puffPoints.visible = true;
  }

  function flushPuffs() {
    if (!puffsDirty) return;
    puffsDirty = false;
    puffPosAttr.needsUpdate = true;
    puffSizeAttr.needsUpdate = true;
    puffAlphaAttr.needsUpdate = true;
    puffRotAttr.needsUpdate = true;
    puffCrispAttr.needsUpdate = true;
  }

  // =========================================================================
  // 3. TWIN PARAGLIDER WINGTIP CONDENSATION VAPOR RIBBONS (40 SEGS × 2)
  //    Organic, swirling, short-lived (~0.95s) aerodynamic condensation vapor;
  //    2 lightweight dynamic triangle-strip meshes, auto-hidden outside glide!
  // =========================================================================
  const VORTEX_SEGS = 40;
  const VORTEX_PTS = VORTEX_SEGS + 1;
  const VORTEX_MAX_AGE = 0.95;

  const vortexUniforms = {
    uTime: { value: 0 },
    uSun: { value: new T.Color(0xfffaf0) },
    uLight: { value: 1 },
  };
  const vortexMat = new T.ShaderMaterial({
    uniforms: vortexUniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
      attribute float aAlpha;
      attribute float aAge;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vAge;
      void main() {
        vUv = uv;
        vAlpha = aAlpha;
        vAge = aAge;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime, uLight;
      uniform vec3 uSun;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vAge;
      void main() {
        if (vAlpha <= 0.004) discard;
        float d = (vUv.y - 0.5) * 2.0;
        float edgeFade = 1.0 - smoothstep(0.56, 1.0, abs(d));
        if (edgeFade <= 0.004) discard;
        // Soften cross-section progressively as the condensed wingtip vapor diffuses into mist
        float coreSpread = mix(5.2, 2.0, clamp(vAge, 0.0, 1.0));
        float core = exp(-d * d * coreSpread);
        float halo = exp(-d * d * 1.85);
        // Gentle organic swirling condensation wisps flowing seamlessly along aging vapor
        float swirlA = sin(vAge * 13.5 - uTime * 4.4 + d * 2.9) * 0.5 + 0.5;
        float swirlB = sin(vAge * 29.0 + uTime * 2.8 - d * 4.2) * 0.5 + 0.5;
        float organic = mix(0.60, 1.06, swirlA * 0.64 + swirlB * 0.36);
        float alpha = (core * 0.44 + halo * 0.36) * organic * edgeFade * vAlpha;
        if (alpha < 0.005) discard;
        vec3 baseCol = mix(vec3(0.86, 0.93, 1.0), uSun * vec3(1.04, 1.03, 1.01), clamp(uLight, 0.35, 1.0));
        vec3 col = mix(baseCol, vec3(1.0, 1.0, 1.0), core * 0.38);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.38));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  function createVortexRibbon(name, swirlSign = 1) {
    const vertCount = VORTEX_PTS * 2;
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const alphas = new Float32Array(vertCount);
    const ages = new Float32Array(vertCount);
    const indices = new Uint16Array(VORTEX_SEGS * 6);
    for (let i = 0; i < VORTEX_PTS; i++) {
      const u = i / VORTEX_SEGS;
      uvs[i * 4] = u;
      uvs[i * 4 + 1] = 0;
      uvs[i * 4 + 2] = u;
      uvs[i * 4 + 3] = 1;
    }
    for (let i = 0; i < VORTEX_SEGS; i++) {
      const b = i * 2;
      const o = i * 6;
      indices[o] = b;
      indices[o + 1] = b + 2;
      indices[o + 2] = b + 1;
      indices[o + 3] = b + 1;
      indices[o + 4] = b + 2;
      indices[o + 5] = b + 3;
    }
    const geo = new T.BufferGeometry();
    const posAttr = new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage);
    const alphaAttr = new T.BufferAttribute(alphas, 1).setUsage(T.DynamicDrawUsage);
    const ageAttr = new T.BufferAttribute(ages, 1).setUsage(T.DynamicDrawUsage);
    geo.setAttribute('position', posAttr);
    geo.setAttribute('uv', new T.BufferAttribute(uvs, 2));
    geo.setAttribute('aAlpha', alphaAttr);
    geo.setAttribute('aAge', ageAttr);
    geo.setIndex(new T.BufferAttribute(indices, 1));
    geo.setDrawRange(0, 0);

    const mesh = new T.Mesh(geo, vortexMat);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.renderOrder = 7;
    mesh.visible = false;
    group.add(mesh);

    // Preallocated centerline trail state (zero GC!)
    const cx = new Float32Array(VORTEX_PTS);
    const cy = new Float32Array(VORTEX_PTS);
    const cz = new Float32Array(VORTEX_PTS);
    const baseW = new Float32Array(VORTEX_PTS);
    const baseA = new Float32Array(VORTEX_PTS);
    const age = new Float32Array(VORTEX_PTS);
    const born = new Float32Array(VORTEX_PTS);
    let count = 0;
    let sampleClock = 0;

    function reset() {
      count = 0;
      sampleClock = 0;
      geo.setDrawRange(0, 0);
      mesh.visible = false;
    }

    function step(dt, tx, ty, tz, halfWidth, emitAlpha, camX, camY, camZ) {
      if (!Number.isFinite(tx) || !Number.isFinite(ty) || !Number.isFinite(tz)) {
        reset();
        return;
      }
      if (count === 0) {
        if (emitAlpha <= 0.01) {
          mesh.visible = false;
          return;
        }
        cx[0] = tx; cy[0] = ty; cz[0] = tz;
        baseW[0] = halfWidth; baseA[0] = emitAlpha; age[0] = 0; born[0] = clock;
        cx[1] = tx; cy[1] = ty; cz[1] = tz;
        baseW[1] = halfWidth; baseA[1] = emitAlpha; age[1] = 0; born[1] = clock;
        count = 2;
        sampleClock = 0;
      } else {
        const jumpDist = Math.hypot(tx - cx[0], ty - cy[0], tz - cz[0]);
        if (jumpDist > 36) {
          reset();
          return;
        }
        // Advance ages with gentle aerodynamic wake downwash + organic turbulent helical curl/drift
        for (let i = 1; i < count; i++) {
          age[i] += dt;
          const af = clamp(age[i] / VORTEX_MAX_AGE, 0, 1);
          const phase = born[i] * 3.7 + age[i] * 6.4 * swirlSign;
          const gust = born[i] * 2.1 - age[i] * 4.3;
          const curlAmp = (0.42 + 1.65 * af) * dt;
          cx[i] += (Math.cos(phase) * 0.68 + Math.sin(gust) * 0.42) * curlAmp;
          cy[i] += (-0.42 - 0.52 * af + Math.sin(phase) * 0.58) * dt;
          cz[i] += (Math.sin(phase * 0.85) * 0.62 + Math.cos(gust * 1.15) * 0.38) * curlAmp;
        }
        sampleClock += dt;
        const segDist = Math.hypot(tx - cx[1], ty - cy[1], tz - cz[1]);
        if (segDist >= 0.42 || sampleClock >= 0.022) {
          sampleClock = 0;
          const nextCount = Math.min(VORTEX_PTS, count + 1);
          for (let i = nextCount - 1; i >= 1; i--) {
            cx[i] = cx[i - 1];
            cy[i] = cy[i - 1];
            cz[i] = cz[i - 1];
            baseW[i] = baseW[i - 1];
            baseA[i] = baseA[i - 1];
            age[i] = age[i - 1];
            born[i] = born[i - 1];
          }
          count = nextCount;
        }
        // Keep head vertex welded smoothly to the live wingtip
        cx[0] = tx; cy[0] = ty; cz[0] = tz;
        baseW[0] = halfWidth; baseA[0] = emitAlpha; age[0] = 0; born[0] = clock;
      }

      // Trim completely expired tail samples
      while (count > 2 && age[count - 1] > VORTEX_MAX_AGE) {
        count--;
      }
      if (count < 2) {
        mesh.visible = false;
        return;
      }

      let maxVisibleAlpha = 0;
      const denom = Math.max(1, count - 1);
      for (let i = 0; i < count; i++) {
        const px = cx[i], py = cy[i], pz = cz[i];
        const prev = i > 0 ? i - 1 : 0;
        const next = i + 1 < count ? i + 1 : count - 1;
        let dx = cx[next] - cx[prev];
        let dy = cy[next] - cy[prev];
        let dz = cz[next] - cz[prev];
        const dLen = Math.hypot(dx, dy, dz);
        if (dLen > 1e-4) {
          dx /= dLen; dy /= dLen; dz /= dLen;
        } else {
          dx = 0; dy = 0; dz = 1;
        }

        // Camera-facing ribbon cross axis: normalize(tangent × toCamera)
        const vx = camX - px, vy = camY - py, vz = camZ - pz;
        let sx = dy * vz - dz * vy;
        let sy = dz * vx - dx * vz;
        let sz = dx * vy - dy * vx;
        const sLen = Math.hypot(sx, sy, sz);
        if (sLen > 1e-4) {
          sx /= sLen; sy /= sLen; sz /= sLen;
        } else {
          sx = 0; sy = 1; sz = 0;
        }

        const ageFrac = clamp(age[i] / VORTEX_MAX_AGE, 0, 1);
        const tailFrac = i / denom;
        const headPinch = i === 0 ? 0.30 : Math.min(1, i / 4.0);
        // Gradual billowing width expansion as the condensed vortex tail diffuses into thin alpine air
        const w = baseW[i] * (0.55 + Math.pow(ageFrac, 0.85) * 3.15) * (0.55 + headPinch * 0.45);
        // Smooth organic dissipation: pow(1 - ageFrac, 2.2) with soft tail taper
        const a = baseA[i] * headPinch * Math.pow(1 - ageFrac, 2.2) * (1 - tailFrac * 0.35);
        if (a > maxVisibleAlpha) maxVisibleAlpha = a;

        const vOff = i * 6;
        positions[vOff] = px - sx * w;
        positions[vOff + 1] = py - sy * w;
        positions[vOff + 2] = pz - sz * w;
        positions[vOff + 3] = px + sx * w;
        positions[vOff + 4] = py + sy * w;
        positions[vOff + 5] = pz + sz * w;
        alphas[i * 2] = a;
        alphas[i * 2 + 1] = a;
        ages[i * 2] = ageFrac;
        ages[i * 2 + 1] = ageFrac;
      }

      if (maxVisibleAlpha <= 0.004) {
        mesh.visible = false;
        return;
      }

      geo.setDrawRange(0, (count - 1) * 6);
      posAttr.needsUpdate = true;
      alphaAttr.needsUpdate = true;
      ageAttr.needsUpdate = true;
      mesh.visible = true;
    }

    function dispose() {
      geo.dispose();
    }

    return { mesh, reset, step, dispose };
  }

  const leftVortex = createVortexRibbon('滑翔伞左翼尖凝结涡流带', 1);
  const rightVortex = createVortexRibbon('滑翔伞右翼尖凝结涡流带', -1);

  // Preallocated scratch math objects for camera-relative peripheral flecks & wingtip fallback
  const _camFwd = new T.Vector3();
  const _camRight = new T.Vector3();
  const _camUp = new T.Vector3();
  const _worldUp = new T.Vector3(0, 1, 0);
  const _eGlider = new T.Euler(0, 0, 0, 'YXZ');
  const _eCanopy = new T.Euler(0, 0, 0, 'YXZ');
  const _qGlider = new T.Quaternion();
  const _qCanopy = new T.Quaternion();
  const _wtLeft = new T.Vector3();
  const _wtRight = new T.Vector3();

  let clock = 0;
  let steppedThisFrame = false;
  let emitAccum = 0;
  let fleckAccum = 0;
  let lastStompId = null;

  function triggerLandingBurst(pos, strength = 1.0) {
    let x, y, z, s;
    if (typeof pos === 'number') {
      // Support (x, y, z, strength) overload safely
      x = pos;
      y = arguments[1];
      z = arguments[2];
      s = arguments[3] ?? 1.0;
    } else if (Array.isArray(pos)) {
      x = pos[0]; y = pos[1]; z = pos[2]; s = strength;
    } else if (pos && typeof pos.x === 'number') {
      x = pos.x; y = pos.y; z = pos.z; s = strength;
    } else {
      return;
    }
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
    const str = clamp(Number.isFinite(s) ? s : 1.0, 0.35, 1.85);
    const groundY = ground(x, z);
    const baseY = Number.isFinite(groundY) ? Math.max(groundY, y - 0.3) : y;

    // Ring 1: Wide low sunlit shockwave snow-mist curtain rushing outward across the slope
    const ring1Count = Math.round(28 + str * 26);
    for (let i = 0; i < ring1Count; i++) {
      const a = (i / ring1Count) * Math.PI * 2 + (rand() - 0.5) * 0.24;
      const radial = (4.4 + rand() * 5.2) * (0.68 + str * 0.45);
      emitPowder(
        x + Math.cos(a) * 0.28, baseY + 0.08, z + Math.sin(a) * 0.28,
        Math.cos(a) * radial, (1.2 + rand() * 1.6) * (0.72 + str * 0.38), Math.sin(a) * radial,
        clamp((0.62 + rand() * 0.44) * (0.88 + str * 0.22), 0.58, 1.36),
        0.68 + rand() * 0.34,
        clamp(0.58 + str * 0.15, 0.54, 0.82),
        0.14, 0.64, 0.58, 0.20, 0.76,
      );
    }

    // Ring 2: Billowing sunlit volumetric snow-mist crown erupting upward into alpine light
    const ring2Count = Math.round(26 + str * 24);
    for (let i = 0; i < ring2Count; i++) {
      const a = (i / ring2Count) * Math.PI * 2 + 0.18 + (rand() - 0.5) * 0.32;
      const radial = (2.2 + rand() * 3.8) * (0.68 + str * 0.42);
      const lift = (3.4 + rand() * 3.8) * (0.74 + str * 0.42);
      emitPowder(
        x + Math.cos(a) * 0.16, baseY + 0.18, z + Math.sin(a) * 0.16,
        Math.cos(a) * radial, lift, Math.sin(a) * radial,
        clamp((0.70 + rand() * 0.48) * (0.90 + str * 0.22), 0.66, 1.46),
        0.86 + rand() * 0.40,
        clamp(0.64 + str * 0.14, 0.60, 0.86),
        0.18, 0.72, 0.68, 0.16, 0.70,
      );
    }

    // Ring 3: Fine sunlit alpine snow-spray droplets arcing above the mist wave
    const ring3Count = Math.round(18 + str * 14);
    for (let i = 0; i < ring3Count; i++) {
      const a = (i / ring3Count) * Math.PI * 2 + (rand() - 0.5) * 0.4;
      const radial = (5.0 + rand() * 6.4) * (0.7 + str * 0.42);
      const lift = (4.0 + rand() * 4.5) * (0.72 + str * 0.42);
      emitPowder(
        x + Math.cos(a) * 0.12, baseY + 0.14, z + Math.sin(a) * 0.12,
        Math.cos(a) * radial, lift, Math.sin(a) * radial,
        0.24 + rand() * 0.22,
        0.50 + rand() * 0.26,
        clamp(0.64 + str * 0.12, 0.60, 0.82),
        0.09, 0.52, 0.24, 0.52, 1.20,
      );
    }

    flushPuffs();
  }

  function handleStompTrigger(position, stompBurst, landingStrength) {
    if (stompBurst && typeof stompBurst === 'object') {
      if (stompBurst.id != null) {
        if (stompBurst.id === lastStompId) return;
        lastStompId = stompBurst.id;
      }
      const p = stompBurst.pos || stompBurst.position || (typeof stompBurst.x === 'number' ? stompBurst : position);
      const str = stompBurst.strength ?? landingStrength ?? 1.15;
      triggerLandingBurst(p, str);
      return;
    }
    if (typeof stompBurst === 'number' && stompBurst > 0) {
      triggerLandingBurst(position, stompBurst);
      return;
    }
    if (stompBurst === true) {
      triggerLandingBurst(position, landingStrength > 0 ? landingStrength : 1.15);
      return;
    }
    if (typeof landingStrength === 'number' && landingStrength > 0) {
      triggerLandingBurst(position, landingStrength);
    }
  }

  function stepPeripheralFlecks(dt, mode, position, facing, skiState, glideState, camera) {
    if (dt <= 0) return;
    let spd = 0;
    let threshold = 24;
    let prox = 0;
    if (mode === 'ski' && skiState) {
      spd = skiState.speedMps ?? skiState.speed ?? 0;
      threshold = 24;
    } else if (mode === 'glide' && glideState) {
      spd = glideState.airspeedMps ?? glideState.airspeed ?? 0;
      prox = clamp(glideState.proximityFrac ?? 0, 0, 1);
      threshold = prox > 0.35 ? 20 : 26;
    } else {
      return;
    }
    if (spd <= threshold && prox <= 0.35) return;

    const excess = clamp((spd - threshold) / 14, 0, 1.4);
    const proxBoost = prox > 0.35 ? clamp((prox - 0.35) / 0.65, 0, 1) * 1.1 : 0;
    const isFpv = Boolean(camera?.position && position && Math.hypot(
      camera.position.x - position[0],
      camera.position.y - position[1],
      camera.position.z - position[2],
    ) < 3.2);
    const fpvMult = isFpv ? 1.55 : 1.0;

    fleckAccum += dt * (18 + excess * 38 + proxBoost * 32) * fpvMult;
    if (fleckAccum < 1) return;

    let originX, originY, originZ;
    if (camera?.position) {
      originX = camera.position.x;
      originY = camera.position.y;
      originZ = camera.position.z;
      camera.getWorldDirection(_camFwd);
    } else if (position) {
      originX = position[0];
      originY = position[1] + 1.5;
      originZ = position[2];
      _camFwd.set(Math.sin(facing || 0), -0.08, Math.cos(facing || 0)).normalize();
    } else {
      return;
    }
    _camRight.crossVectors(_camFwd, _worldUp);
    if (_camRight.lengthSq() < 1e-4) _camRight.set(1, 0, 0);
    else _camRight.normalize();
    _camUp.crossVectors(_camRight, _camFwd).normalize();

    let budget = 14;
    while (fleckAccum >= 1 && budget-- > 0) {
      fleckAccum -= 1;
      const theta = rand() * Math.PI * 2;
      const minRad = isFpv ? 1.45 : 2.35;
      const rad = minRad + rand() * (isFpv ? 4.4 : 5.6);
      const ahead = 6.5 + rand() * 19.5;
      const cosT = Math.cos(theta), sinT = Math.sin(theta);

      const fx = originX + _camFwd.x * ahead + (_camRight.x * cosT + _camUp.x * sinT) * rad;
      const fy = originY + _camFwd.y * ahead + (_camRight.y * cosT + _camUp.y * sinT) * rad;
      const fz = originZ + _camFwd.z * ahead + (_camRight.z * cosT + _camUp.z * sinT) * rad;

      const rushBack = spd * (0.28 + rand() * 0.22);
      emitPowder(
        fx, fy, fz,
        -_camFwd.x * rushBack + (rand() - 0.5) * 1.4,
        -_camFwd.y * rushBack + (rand() - 0.5) * 1.1,
        -_camFwd.z * rushBack + (rand() - 0.5) * 1.4,
        0.10 + rand() * 0.11,
        0.26 + rand() * 0.24,
        clamp(0.36 + excess * 0.22 + proxBoost * 0.16, 0.34, 0.68),
        0.04, 0.25, 0.04, 0.48, 0.12,
      );
    }
    if (fleckAccum > 4) fleckAccum = 4;
  }

  function stepVortexRibbons(dt, mode, position, facing, glideState, wingtips, camera) {
    if (mode !== 'glide' || !glideState) {
      leftVortex.reset();
      rightVortex.reset();
      return;
    }
    const air = glideState.airspeedMps ?? glideState.airspeed ?? 0;
    const bankMag = Math.abs(glideState.wingRoll ?? glideState.roll ?? 0);
    const prox = clamp(glideState.proximityFrac ?? 0, 0, 1);

    // Condensation scales with high airspeed (>18 m/s), aggressive bank, and proximity rush
    const speedFactor = clamp((air - 16.5) / 13.5, 0, 1.1);
    const bankFactor = clamp((bankMag - 0.14) / 0.50, 0, 1.0);
    const proxFactor = prox;
    const phaseScale = glideState.phase === 'launch' ? 0.15 : 1.0;
    const intensity = clamp((speedFactor * 0.78 + bankFactor * 0.58 + proxFactor * 0.74) * phaseScale, 0, 1.35);

    const halfW = 0.055 + intensity * 0.115;
    const emitA = intensity > 0.06 ? clamp(0.08 + intensity * 0.24, 0, 0.38) : 0;

    let lx, ly, lz, rx, ry, rz;
    const isArrTips = Array.isArray(wingtips) && wingtips.length >= 2;
    const leftSrc = isArrTips ? wingtips[0] : wingtips?.left;
    const rightSrc = isArrTips ? wingtips[1] : wingtips?.right;
    if (leftSrc && rightSrc) {
      if (Array.isArray(leftSrc)) {
        lx = leftSrc[0]; ly = leftSrc[1]; lz = leftSrc[2];
      } else {
        lx = leftSrc.x; ly = leftSrc.y; lz = leftSrc.z;
      }
      if (Array.isArray(rightSrc)) {
        rx = rightSrc[0]; ry = rightSrc[1]; rz = rightSrc[2];
      } else {
        rx = rightSrc.x; ry = rightSrc.y; rz = rightSrc.z;
      }
    } else if (position) {
      // Exact analytical wingtip match to everest-descent-gear.mjs canopy rig when caller omits wingtips
      const yaw = glideState.yaw ?? facing ?? 0;
      const roll = glideState.roll ?? 0;
      const pitch = glideState.pitch ?? 0;
      const wingLagRoll = glideState.wingRoll ?? roll;
      const inf = clamp(glideState.inflation ?? 1, 0.15, 1);
      _eGlider.set(pitch * 0.35, yaw, roll * 0.72, 'YXZ');
      _qGlider.setFromEuler(_eGlider);
      _eCanopy.set(pitch * 0.22, 0, wingLagRoll * 0.28, 'YXZ');
      _qCanopy.setFromEuler(_eCanopy);
      _qGlider.multiply(_qCanopy);

      const spanX = 5.32 * (0.28 + 0.72 * inf);
      const tipY = 4.77 * inf + 1.5 * (1 - inf);
      const tipZ = -0.35;
      _wtLeft.set(spanX, tipY, tipZ).applyQuaternion(_qGlider);
      _wtRight.set(-spanX, tipY, tipZ).applyQuaternion(_qGlider);
      lx = position[0] + _wtLeft.x; ly = position[1] + _wtLeft.y; lz = position[2] + _wtLeft.z;
      rx = position[0] + _wtRight.x; ry = position[1] + _wtRight.y; rz = position[2] + _wtRight.z;
    } else {
      leftVortex.reset();
      rightVortex.reset();
      return;
    }

    const camX = camera?.position ? camera.position.x : (position ? position[0] : lx);
    const camY = camera?.position ? camera.position.y : (position ? position[1] + 2 : ly + 2);
    const camZ = camera?.position ? camera.position.z : (position ? position[2] : lz);

    leftVortex.step(dt, lx, ly, lz, halfW, emitA, camX, camY, camZ);
    rightVortex.step(dt, rx, ry, rz, halfW, emitA, camX, camY, camZ);
    vortexUniforms.uTime.value = clock;
  }

  function stepFx({ dt, mode, position, facing, skiState, glideState, stompBurst, landingStrength }) {
    if (mode !== 'glide') {
      leftVortex.reset();
      rightVortex.reset();
    }
    if (stompBurst || landingStrength > 0) {
      handleStompTrigger(position, stompBurst, landingStrength);
    }
    if (mode === 'walk' && !activePuffs && segCount === 0) {
      puffPoints.visible = false;
      trackMesh.visible = false;
      return;
    }
    const step = Math.min(0.1, Math.max(0, dt || 0));
    if (step <= 0) return;
    clock += step;
    steppedThisFrame = true;
    if (segCount > 0 && clock - lastTrackTime > 242) {
      segCount = 0;
      segHead = 0;
      trackGeo.setDrawRange(0, 0);
      trackMesh.visible = false;
    }

    // Emit terrain-conforming high-contrast dual ski tracks, continuous high-speed snow-mist wake
    // (grounded & speed > 10 m/s), and 3x denser billowing backlit rooster-tail plumes on carves (|edge| > 0.14)!
    if (mode === 'ski' && skiState) {
      const spd = skiState.speedMps ?? skiState.speed ?? 0;
      const gAtPos = ground(position[0], position[2]);
      const realAgl = Number.isFinite(gAtPos) ? (position[1] - gAtPos) : 0;
      const onSnow = Boolean(skiState.grounded && (skiState.airHeightAGL || 0) < 0.20 && realAgl < 0.35);
      if (onSnow && spd > 1.0) {
        addSkiTrackSegment(position[0], position[2], facing, skiState.edge || 0);
        const edge = skiState.edge || 0;
        const edgeMag = Math.abs(edge);
        const braking = Boolean(skiState.braking);
        const isWakeSpeed = spd > 10.0;
        const isCarving = edgeMag > 0.14 || braking;
        const hardCarve = edgeMag > 0.24 && spd > 7.0;

        if (isWakeSpeed || isCarving) {
          const hardScale = hardCarve ? (1.0 + clamp((edgeMag - 0.24) / 0.55, 0, 1) * 1.45) : 1.0;
          const wakeRate = isWakeSpeed ? (72 + clamp(spd - 10, 0, 36) * 3.6) : (32 + spd * 4.2);
          const carveMult = isCarving
            ? (3.0 + clamp((edgeMag - 0.14) / 0.62, 0, 1) * 1.45 + (braking ? 0.95 : 0))
            : 1.0;
          emitAccum += step * wakeRate * carveMult;

          const sy = Math.sin(facing), cy = Math.cos(facing);
          const rx = cy, rz = -sy; // local +X = skier's left
          // Edge > 0 turns RIGHT (-rx), so outside carving edge throws rooster-tail outward toward +rx (+Math.sign(edge))!
          const mainSprayDir = edgeMag > 0.05 ? Math.sign(edge) : (rand() < 0.5 ? 1 : -1);
          let budget = isCarving ? 58 : 18;

          while (emitAccum >= 1 && budget-- > 0) {
            emitAccum -= 1;
            if (!isCarving) {
              // Continuous lively backlit wind-whipped ski wake during straight 36-155 km/h tucks
              const skiSign = rand() < 0.5 ? 1 : -1;
              const alongSki = -0.92 + rand() * 0.66;
              const originX = position[0] + sy * alongSki + rx * (skiSign * 0.22);
              const originZ = position[2] + cy * alongSki + rz * (skiSign * 0.22);
              const groundY = ground(originX, originZ);
              const originY = (Number.isFinite(groundY) ? Math.max(groundY, position[1] - 0.35) : position[1]) + 0.08;

              const excessSpd = clamp(spd - 10, 0, 34);
              // Realistic forward slipstream carry drags quickly into a billowing trailing mist cloud behind the skis
              const alongSpd = spd * (0.14 + rand() * 0.10);
              const sideSpd = (1.65 + excessSpd * 0.088 + rand() * 0.95) * skiSign;
              const upSpd = (1.55 + excessSpd * 0.068) * (0.80 + rand() * 0.48);

              if (rand() < 0.22) {
                emitPowder(
                  originX, originY + 0.05, originZ,
                  rx * sideSpd * 1.18 + sy * alongSpd,
                  upSpd * 1.24,
                  rz * sideSpd * 1.18 + cy * alongSpd,
                  clamp(0.22 + Math.min(0.16, spd * 0.005) + rand() * 0.12, 0.22, 0.50),
                  0.38 + Math.min(0.28, spd * 0.009),
                  clamp(0.42 + excessSpd * 0.005, 0.40, 0.58),
                  0.09, 0.42, 0.24, 0.48, 0.96,
                );
              } else {
                const wakeSize = clamp(0.48 + spd * 0.013 + rand() * 0.22, 0.48, 1.18);
                const wakeLife = 0.50 + Math.min(0.40, spd * 0.011);
                const wakeAlpha = clamp(0.38 + excessSpd * 0.0055, 0.38, 0.58);
                emitPowder(
                  originX, originY + 0.06, originZ,
                  rx * sideSpd + sy * alongSpd,
                  upSpd,
                  rz * sideSpd + cy * alongSpd,
                  wakeSize,
                  wakeLife,
                  wakeAlpha,
                  0.12, 0.46, 0.50, 0.22, 0.86,
                );
              }
            } else {
              // 3x denser billowing sunlit rooster-tail plumes on carves (|edge| > 0.14) and hard snow-brakes
              const skiSign = hardCarve && rand() < 0.78 ? mainSprayDir : (rand() < 0.5 ? 1 : -1);
              const isOuter = skiSign === mainSprayDir;
              const sprayDir = mainSprayDir;
              const alongSki = -0.88 + rand() * (braking ? 1.22 : (hardCarve ? 0.96 : 0.74));
              const originX = position[0] + sy * alongSki + rx * (skiSign * 0.18 + sprayDir * 0.08);
              const originZ = position[2] + cy * alongSki + rz * (skiSign * 0.18 + sprayDir * 0.08);
              const groundY = ground(originX, originZ);
              const originY = (Number.isFinite(groundY) ? Math.max(groundY, position[1] - 0.35) : position[1]) + 0.07;

              const edgeWeight = (braking ? 1.24 : (isOuter ? 1.18 : 0.80)) * (hardCarve ? 1.22 : 1.0);
              const fanAngle = (rand() - 0.32) * (braking ? 0.44 : (hardCarve ? 0.36 : 0.28));
              const sideSpd = (3.4 + spd * 0.32 + edgeMag * 5.2 + (braking ? 4.4 : 0)) * edgeWeight * sprayDir;
              const alongSpd = spd * (braking ? 0.04 : 0.11) + Math.sin(fanAngle) * 1.6;
              const upSpd = (2.15 + spd * 0.16 + edgeMag * 2.85 + (braking ? 2.4 : 0)) * edgeWeight * (0.82 + rand() * 0.48);

              if (rand() < (hardCarve ? 0.20 : 0.24)) {
                emitPowder(
                  originX, originY + 0.05, originZ,
                  rx * sideSpd * 1.22 + sy * alongSpd,
                  upSpd * 1.28,
                  rz * sideSpd * 1.22 + cy * alongSpd,
                  clamp(0.24 + Math.min(0.18, spd * 0.007) + rand() * 0.14, 0.24, 0.56),
                  0.44 + Math.min(0.32, spd * 0.012),
                  clamp(0.52 + edgeMag * 0.18 + (braking ? 0.10 : 0), 0.50, 0.74),
                  0.09, 0.44, 0.26, 0.50, 1.02,
                );
              } else {
                const plumeSize = clamp(
                  (0.60 + Math.min(0.40, spd * 0.015) + (braking ? 0.14 : 0) + rand() * 0.28) * (0.96 + (hardScale - 1.0) * 0.24),
                  0.60,
                  1.38,
                );
                const plumeGrow = (0.56 + (hardCarve ? 0.26 : 0)) * (0.88 + rand() * 0.24);
                const plumeLife = (0.64 + Math.min(0.48, spd * 0.017)) * (hardCarve ? 1.20 : 1.0);
                const plumeAlpha = clamp(0.48 + edgeMag * 0.24 + (braking ? 0.12 : 0), 0.48, 0.74);
                emitPowder(
                  originX, originY + 0.06, originZ,
                  rx * sideSpd + sy * alongSpd,
                  upSpd * (hardCarve ? 1.14 : 1.0),
                  rz * sideSpd + cy * alongSpd,
                  plumeSize,
                  plumeLife,
                  plumeAlpha,
                  hardCarve ? 0.15 : 0.11,
                  hardCarve ? 0.60 : 0.48,
                  plumeGrow,
                  hardCarve ? 0.15 : 0.22,
                  hardCarve ? 0.72 : 0.88,
                );
              }
            }
          }
          if (emitAccum > 12) emitAccum = 12;
        }
      } else {
        hasTrackAnchor = false;
      }
    } else if (mode === 'glide' && glideState) {
      const air = glideState.airspeedMps ?? glideState.airspeed ?? 0;
      if (glideState.phase === 'launch' && air > 3.2) {
        emitAccum += step * 18;
        while (emitAccum >= 1) {
          emitAccum -= 1;
          emitPowder(
            position[0], position[1] + 0.08, position[2],
            (rand() - 0.5) * 2.2, 0.95, (rand() - 0.5) * 2.2,
            0.55 + rand() * 0.28, 0.52, 0.42,
            0.14, 0.52, 0.38, 0.22, 0.95,
          );
        }
      }
    }

    // Advance powder particles only while at least one puff is alive
    if (activePuffs) {
      let stillActive = false;
      for (let i = 0; i < MAX_PUFFS; i++) {
        if (puffAge[i] >= puffLife[i]) {
          puffAlpha[i] = 0;
          continue;
        }
        puffAge[i] += step;
        if (puffAge[i] >= puffLife[i]) {
          puffAlpha[i] = 0;
          continue;
        }
        stillActive = true;
        const i3 = i * 3;
        const lifeFrac = clamp(puffAge[i] / puffLife[i], 0, 1);
        const drag = Math.exp(-step * (2.4 + (1 - puffCrisp[i]) * 0.85));
        puffVel[i3] *= drag;
        puffVel[i3 + 1] = puffVel[i3 + 1] * drag - (4.6 + puffCrisp[i] * 2.4) * puffGravity[i] * step;
        puffVel[i3 + 2] *= drag;
        puffPos[i3] += puffVel[i3] * step;
        puffPos[i3 + 1] += puffVel[i3 + 1] * step;
        puffPos[i3 + 2] += puffVel[i3 + 2] * step;
        puffRot[i] += puffSpin[i] * step;
        puffSize[i] = Math.min(1.65, puffSize[i] + step * puffGrow[i]);
        const fadeIn = Math.min(1, lifeFrac * 8.0);
        const fadeOut = Math.pow(1 - lifeFrac, 1.32);
        puffAlpha[i] = fadeIn * fadeOut * puffPeak[i];
      }
      activePuffs = stillActive;
      puffPoints.visible = activePuffs;
      if (activePuffs) {
        puffsDirty = true;
        flushPuffs();
      }
    } else {
      puffPoints.visible = false;
    }

    if (segCount > 0) {
      trackUniforms.uTime.value = clock;
      trackMesh.visible = true;
    } else {
      trackMesh.visible = false;
    }
  }

  return {
    resetTracks() {
      hasTrackAnchor = false;
      lastTrackTime = -10000;
      trackBirths.fill(-10000);
      trackBornAttr.needsUpdate = true;
      trackGeo.setDrawRange(0, 0);
      segHead = 0;
      segCount = 0;
      trackMesh.visible = false;
      leftVortex.reset();
      rightVortex.reset();
    },
    breakTrack() {
      hasTrackAnchor = false;
    },
    triggerLandingBurst,
    burstLanding(x, y, z, speed = 8) {
      const strength = clamp(0.45 + (Number.isFinite(speed) ? speed : 8) / 22, 0.45, 1.6);
      triggerLandingBurst(x, y, z, strength);
    },
    stepFx,
    update({
      dt, mode, position, facing, skiState, glideState,
      camera, light, wingtips, stompBurst, landingStrength, skipStep = false,
    }) {
      if (mode !== 'glide') {
        leftVortex.reset();
        rightVortex.reset();
      }
      if (stompBurst || landingStrength > 0) {
        handleStompTrigger(position, stompBurst, landingStrength);
      }

      const step = Math.min(0.1, Math.max(0, dt || 0));
      if (!skipStep && step > 0) {
        stepFx({ dt: step, mode, position, facing, skiState, glideState });
      }
      if (!steppedThisFrame && step > 0) {
        clock += step;
      }
      steppedThisFrame = false;

      if (mode === 'walk' && !activePuffs && segCount === 0) {
        puffPoints.visible = false;
        trackMesh.visible = false;
        return;
      }

      if (step > 0) {
        if (mode === 'glide') {
          stepVortexRibbons(step, mode, position, facing, glideState, wingtips, camera);
        }
        stepPeripheralFlecks(step, mode, position, facing, skiState, glideState, camera);
        flushPuffs();
      }

      puffPoints.visible = activePuffs;
      trackMesh.visible = segCount > 0;

      const vortexVisible = leftVortex.mesh.visible || rightVortex.mesh.visible;
      if (!activePuffs && segCount === 0 && !vortexVisible) return;

      if (sky?.uniforms) {
        const sunVal = sky.uniforms.sunlight?.value;
        if (sunVal) {
          if (segCount > 0) {
            trackUniforms.uSun.value.copy(sunVal).lerp(WHITE_COL, 0.35);
            trackUniforms.uLight.value = light?.localSun ?? 0.75;
          }
          if (activePuffs) {
            puffUniforms.uTint.value.copy(sunVal).lerp(SNOW_TINT_COL, 0.72);
          }
          if (vortexVisible) {
            vortexUniforms.uSun.value.copy(sunVal).lerp(WHITE_COL, 0.52);
            vortexUniforms.uLight.value = light?.localSun ?? 0.85;
          }
        }
      }
    },
    dispose() {
      scene.remove(group);
      trackGeo.dispose();
      trackMat.dispose();
      trackTex.dispose();
      puffGeo.dispose();
      puffMat.dispose();
      puffTex.dispose();
      leftVortex.dispose();
      rightVortex.dispose();
      vortexMat.dispose();
    },
  };
}

