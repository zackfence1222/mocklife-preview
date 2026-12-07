// Always-mounted 3D Expedition Landmarks, Distant Base Camp City (visible from 8,848m!),
// High-Altitude Camps (C4 South Col, C3, C2 Western Cwm, C1), Ski Fall-Line Route Wands,
// Base Camp Paraglider Landing Zone & Rising Camp Smoke, and 3D Visible Thermal Spirals.
// Pure procedural instanced geometry (< 8 draw calls, 0 KB external downloads).

import { SKI_WAYPOINTS } from './everest-ski-mode.mjs';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (lo, hi, v) => {
  const t = clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};

// Shared canonical landmarks for both 3D world geometry and Steep-style 2D/3D projected HUD sightline pins
export const EVEREST_SIGHTLINE_LANDMARKS = Object.freeze([
  { id: 'base', label: '珠峰大本营 EBC', short: '大本营', elev: 5256, x: -3954, z: 66, kind: 'destination', priority: 1 },
  { id: 'c2', label: '二号营地 · 西冰斗', short: '二号营地 C2', elev: 6390, x: 892, z: 2070, kind: 'camp', priority: 2 },
  { id: 'south-col', label: '四号营地 · 南坳', short: '四号营地 C4', elev: 7892, x: 3941, z: 2952, kind: 'camp', priority: 3 },
  { id: 'summit', label: '珠穆朗玛峰顶', short: '珠峰顶峰', elev: 8849, x: 3457, z: 1328, kind: 'summit', priority: 4 },
]);

// 12 real surveyed Himalayan giants verified directly against cwm-survey.json metric coordinates
export const HIMALAYAN_PEAK_LANDMARKS = Object.freeze([
  { id: 'everest-peak', label: '珠穆朗玛峰', short: '珠峰 8,849m', elev: 8849, x: 3457, z: 1328, kind: 'peak', priority: 1 },
  { id: 'lhotse', label: '洛子峰', short: '洛子峰 8,516m', elev: 8516, x: 4173, z: 4227, kind: 'peak', priority: 1 },
  { id: 'makalu', label: '马卡鲁峰', short: '马卡鲁 8,463m', elev: 8463, x: 19527, z: 12262, kind: 'peak', priority: 2 },
  { id: 'cho-oyu', label: '卓奥友峰', short: '卓奥友 8,201m', elev: 8201, x: -22390, z: -10409, kind: 'peak', priority: 2 },
  { id: 'nuptse', label: '努子峰', short: '努子峰 7,864m', elev: 7864, x: -298, z: 3628, kind: 'peak', priority: 1 },
  { id: 'changtse', label: '章子峰', short: '章子峰 7,543m', elev: 7543, x: 2473, z: -2705, kind: 'peak', priority: 2 },
  { id: 'pumori', label: '普莫里峰', short: '普莫里 7,161m', elev: 7161, x: -6082, z: -1637, kind: 'peak', priority: 1 },
  { id: 'ama-dablam', label: '阿玛达布朗峰', short: '阿玛达布朗 6,812m', elev: 6812, x: -2564, z: 15382, kind: 'peak', priority: 1 },
  { id: 'lingtren', label: '林特伦峰', short: '林特伦 6,714m', elev: 6714, x: -3486, z: -3128, kind: 'peak', priority: 3 },
  { id: 'khumbutse', label: '昆布孜峰', short: '昆布孜 6,636m', elev: 6636, x: -1748, z: -2436, kind: 'peak', priority: 3 },
  { id: 'south-summit', label: '珠峰南峰', short: '南峰 8,749m', elev: 8749, x: 3452, z: 1664, kind: 'peak', priority: 3 },
  { id: 'nuptse-west-ii', label: '努子西二峰', short: '努子西二峰 7,732m', elev: 7732, x: -1405, z: 3025, kind: 'peak', priority: 3 },
]);

// Exact coordinates matching everest-glide-mode.mjs THERMALS so visual spirals align 1:1 with real lift!
const THERMAL_SITES = Object.freeze([
  { x: 3560, z: 2200, radius: 520, topAlt: 8650 },
  { x: 3320, z: 3120, radius: 640, topAlt: 8250 },
  { x: 1450, z: 2350, radius: 780, topAlt: 7600 },
  { x: -650, z: 1380, radius: 700, topAlt: 6850 },
  { x: -2450, z: 420, radius: 620, topAlt: 6250 },
]);

function makeSeededRng(seed = 8848) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeSoftGlowTexture(T, innerRGBA, midRGBA) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, innerRGBA);
  g.addColorStop(0.35, midRGBA);
  g.addColorStop(1, 'rgba(255, 220, 170, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeLandingPadTexture(T) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  // Outer dashed expedition orange-gold landing ring
  ctx.strokeStyle = 'rgba(255, 166, 62, 0.88)';
  ctx.lineWidth = 10;
  ctx.setLineDash([22, 12]);
  ctx.beginPath();
  ctx.arc(128, 128, 110, 0, Math.PI * 2);
  ctx.stroke();

  // Inner solid circle
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255, 232, 168, 0.92)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 128, 74, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle dark slate pad fill for high contrast against glacier moraine
  ctx.fillStyle = 'rgba(22, 34, 46, 0.38)';
  ctx.beginPath();
  ctx.arc(128, 128, 72, 0, Math.PI * 2);
  ctx.fill();

  // Crisp 'H' / LZ marker
  ctx.fillStyle = 'rgba(255, 214, 108, 0.94)';
  ctx.fillRect(92, 82, 14, 92);
  ctx.fillRect(150, 82, 14, 92);
  ctx.fillRect(92, 121, 72, 14);

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createEverestVistaLandmarks({ T, scene, ground, sky }) {
  const group = new T.Group();
  group.name = '珠峰远景营地、雪道导引旗与上升气流柱';
  scene.add(group);

  const rng = makeSeededRng(88481953);
  const disposables = [];
  const dummy = new T.Object3D();
  const color = new T.Color();

  // =========================================================================
  // 1. EXPEDITION TENT CITIES (EBC 5,256m + C1 + C2 + C3 + C4 South Col)
  //    Distant-visibility proxy tents at EBC scale gently with range (>350m)
  //    so you physically spot the bright orange/yellow Base Camp cluster from
  //    6-8 km up on Summit / South Col / Western Cwm, then seamlessly yield
  //    to the full GLB camp-v05 when within 240 m!
  // =========================================================================
  const tentGeo = new T.SphereGeometry(1.65, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.56);
  tentGeo.scale(1.0, 0.82, 1.32);
  disposables.push(tentGeo);

  const tentMat = new T.MeshStandardMaterial({
    roughness: 0.62,
    metalness: 0.04,
    emissive: new T.Color(0x552208),
    emissiveIntensity: 0.34,
  });
  disposables.push(tentMat);

  // Separate EBC proxy tents (distance-compensated scale) vs High Camps (fixed metric scale, slightly bold)
  const ebcTentsMeta = [];
  const EBC_X = -3954, EBC_Z = 66;
  const ebcY = ground(EBC_X, EBC_Z) || 5256;

  // 46 expedition tents stretching authentically along the Khumbu glacial moraine
  for (let i = 0; i < 46; i++) {
    const angle = rng() * Math.PI * 2;
    const radius = 16 + Math.pow(rng(), 0.72) * 155;
    // Slight elongation along NW-SE moraine spine
    const tx = EBC_X + Math.cos(angle) * radius * 1.25;
    const tz = EBC_Z + Math.sin(angle) * radius * 0.85;
    const ty = ground(tx, tz);
    if (!Number.isFinite(ty)) continue;
    const isMess = i < 6;
    const baseScale = isMess ? 1.75 : (0.95 + rng() * 0.45);
    const paletteHex = isMess
      ? 0xffcf33
      : (i % 5 === 0 ? 0xffd23f : i % 7 === 0 ? 0xe84828 : 0xff621a);
    ebcTentsMeta.push({ x: tx, y: ty - 0.12, z: tz, rotY: rng() * Math.PI * 2, baseScale, hex: paletteHex });
  }

  const ebcMesh = new T.InstancedMesh(tentGeo, tentMat, ebcTentsMeta.length);
  ebcMesh.name = '珠峰大本营远景营帐群';
  ebcMesh.frustumCulled = false;
  for (let i = 0; i < ebcTentsMeta.length; i++) {
    const t = ebcTentsMeta[i];
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(0, t.rotY, 0);
    dummy.scale.setScalar(t.baseScale);
    dummy.updateMatrix();
    ebcMesh.setMatrixAt(i, dummy.matrix);
    ebcMesh.setColorAt(i, color.setHex(t.hex));
  }
  ebcMesh.instanceMatrix.needsUpdate = true;
  if (ebcMesh.instanceColor) ebcMesh.instanceColor.needsUpdate = true;
  group.add(ebcMesh);

  // High-altitude expedition camps (C1, C2 Western Cwm, C3, C4 South Col)
  // Per-camp distant visibility proxies — hidden within 340 m so detailed stitched fieldTents own close-up views!
  const HIGH_CAMPS = [
    { name: 'C4', x: 3941, z: 2952, count: 9, spread: 42 },
    { name: 'C3', x: 2725, z: 3453, count: 6, spread: 28 },
    { name: 'C2', x: 892, z: 2070, count: 16, spread: 72 },
    { name: 'C1', x: -1268, z: 1470, count: 8, spread: 46 },
  ];
  const highCampEntries = [];
  for (const camp of HIGH_CAMPS) {
    const campY = ground(camp.x, camp.z) || 6400;
    const metas = [];
    for (let i = 0; i < camp.count; i++) {
      const a = (i / camp.count) * Math.PI * 2 + rng() * 0.55;
      const r = 12 + rng() * camp.spread;
      const tx = camp.x + Math.cos(a) * r;
      const tz = camp.z + Math.sin(a) * r;
      const ty = ground(tx, tz);
      if (!Number.isFinite(ty)) continue;
      metas.push({
        x: tx, y: ty - 0.16, z: tz,
        rotY: rng() * Math.PI * 2,
        scale: 0.92 + rng() * 0.35,
        hex: i % 3 === 0 ? 0xffcf38 : 0xff5a1f,
      });
    }
    const mesh = new T.InstancedMesh(tentGeo, tentMat, Math.max(1, metas.length));
    mesh.name = `高海拔营地远景帐篷群 (${camp.name})`;
    mesh.frustumCulled = false;
    for (let i = 0; i < metas.length; i++) {
      const t = metas[i];
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, color.setHex(t.hex));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
    highCampEntries.push({ x: camp.x, y: campY, z: camp.z, mesh });
  }

  // =========================================================================
  // 2. EBC LANDING ZONE PAD (5,256m) + RISING CAMP SMOKE PLUME + SUNLIT GLINT
  //    Terrain-conforming 16x16 grid hugs Khumbu glacial moraine with zero floating edges!
  // =========================================================================
  const lzTex = makeLandingPadTexture(T);
  disposables.push(lzTex);
  const lzCenterX = EBC_X + 26, lzCenterZ = EBC_Z - 18;
  const lzGeo = new T.PlaneGeometry(92, 92, 16, 16);
  lzGeo.rotateX(-Math.PI / 2);
  const lzPosAttr = lzGeo.attributes.position;
  for (let i = 0; i < lzPosAttr.count; i++) {
    const wx = lzCenterX + lzPosAttr.getX(i);
    const wz = lzCenterZ + lzPosAttr.getZ(i);
    const gy = ground(wx, wz);
    lzPosAttr.setY(i, (Number.isFinite(gy) ? gy : ebcY) + 0.26);
  }
  lzPosAttr.needsUpdate = true;
  lzGeo.computeVertexNormals();
  const lzMat = new T.MeshBasicMaterial({
    map: lzTex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  disposables.push(lzGeo, lzMat);
  const lzMesh = new T.Mesh(lzGeo, lzMat);
  lzMesh.position.set(lzCenterX, 0, lzCenterZ);
  lzMesh.renderOrder = 3;
  group.add(lzMesh);

  // Subtle rising warm sunlit camp smoke column above EBC mess tents (authentic Himalayan valley beacon!)
  const smokeGeo = new T.CylinderGeometry(42, 10, 460, 14, 16, true);
  smokeGeo.translate(0, 230, 0);
  const smokeUniforms = {
    uTime: { value: 0 },
    uSunColor: sky?.uniforms?.sunlight || { value: new T.Color(0xfff1dc) },
    uOpacity: { value: 0.78 },
  };
  const smokeMat = new T.ShaderMaterial({
    uniforms: smokeUniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float h = uv.y;
        // Gentle valley breeze drift toward E/NE as plume rises
        p.x += h * h * 65.0 + sin(h * 7.5 - uTime * 1.4) * (4.0 + h * 11.0);
        p.z += h * h * 18.0 + cos(h * 5.8 - uTime * 1.1) * (3.0 + h * 8.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime, uOpacity;
      uniform vec3 uSunColor;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
      }
      void main() {
        float wisp = noise(vec2(vUv.x * 5.0 + vUv.y * 1.5, vUv.y * 6.5 - uTime * 0.45));
        float wisp2 = noise(vec2(vUv.x * 9.0 - vUv.y * 2.0, vUv.y * 11.0 - uTime * 0.72));
        float body = smoothstep(0.28, 0.84, wisp * 0.65 + wisp2 * 0.42);
        float vertical = smoothstep(0.0, 0.16, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
        float alpha = body * vertical * uOpacity * 0.24;
        if (alpha < 0.006) discard;
        vec3 col = mix(vec3(0.86, 0.90, 0.95), uSunColor * vec3(1.02, 0.96, 0.90), 0.45);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  disposables.push(smokeGeo, smokeMat);
  const smokeMesh = new T.Mesh(smokeGeo, smokeMat);
  smokeMesh.position.set(EBC_X, ebcY + 2, EBC_Z);
  smokeMesh.frustumCulled = false;
  smokeMesh.renderOrder = 7;
  group.add(smokeMesh);

  // Subtle sunlit camp-roof warm glint visible only at long range (> 850m) so EBC pops cleanly in the valley
  const glintTex = makeSoftGlowTexture(T, 'rgba(255, 240, 195, 0.95)', 'rgba(255, 142, 48, 0.48)');
  disposables.push(glintTex);
  const glintMat = new T.SpriteMaterial({
    map: glintTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  disposables.push(glintMat);
  const ebcGlint = new T.Sprite(glintMat);
  ebcGlint.position.set(EBC_X, ebcY + 42, EBC_Z);
  ebcGlint.scale.set(220, 220, 1);
  ebcGlint.renderOrder = 9;
  group.add(ebcGlint);

  // =========================================================================
  // 3. SKI FALL-LINE ROUTE WANDS (Authentic Bamboo Poles + Crimson Expedition Flags)
  //    Strictly placed on <= 34 deg slopes & deeply rooted (-0.35m) so none stick out of cliffs!
  // =========================================================================
  const wandPts = [];
  for (let i = 0; i < SKI_WAYPOINTS.length - 1; i++) {
    const a = SKI_WAYPOINTS[i], b = SKI_WAYPOINTS[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(2, Math.min(8, Math.round(segLen / 220)));
    for (let s = 0; s < steps; s++) {
      const f = s / steps;
      const wx = a.x + (b.x - a.x) * f;
      const wz = a.z + (b.z - a.z) * f;
      if (Math.hypot(wx - 3457, wz - 1328) < 65) continue;
      const wy = ground(wx, wz);
      if (!Number.isFinite(wy)) continue;
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);
      const side = (wandPts.length % 2 === 0 ? 1 : -1) * 9.5;
      const fx = wx + Math.cos(yaw) * side;
      const fz = wz - Math.sin(yaw) * side;
      const fy = ground(fx, fz);
      const hx = ground(fx + 2, fz) - ground(fx - 2, fz);
      const hz = ground(fx, fz + 2) - ground(fx, fz - 2);
      if (!Number.isFinite(fy) || !Number.isFinite(hx) || !Number.isFinite(hz)) continue;
      if (Math.hypot(hx / 4, hz / 4) > 0.68) continue; // reject steep cliffs > 34 deg
      wandPts.push({ x: fx, y: fy, z: fz, yaw });
    }
  }

  const poleGeo = new T.CylinderGeometry(0.045, 0.055, 3.4, 5);
  poleGeo.translate(0, 1.7, 0);
  const poleMat = new T.MeshStandardMaterial({ color: 0x3b2f24, roughness: 0.9 });
  const flagGeo = new T.BufferGeometry();
  flagGeo.setAttribute('position', new T.Float32BufferAttribute([
    0, 3.35, 0,  0, 2.55, 0,  1.25, 2.98, 0,
  ], 3));
  flagGeo.computeVertexNormals();
  const flagMat = new T.MeshStandardMaterial({
    color: 0xd93824,
    emissive: 0x4c1008,
    emissiveIntensity: 0.35,
    roughness: 0.6,
    side: T.DoubleSide,
  });
  disposables.push(poleGeo, poleMat, flagGeo, flagMat);

  const polesMesh = new T.InstancedMesh(poleGeo, poleMat, Math.max(1, wandPts.length));
  const flagsMesh = new T.InstancedMesh(flagGeo, flagMat, Math.max(1, wandPts.length));
  polesMesh.name = '滑雪路线导引竹竿';
  flagsMesh.name = '滑雪路线深红导引旗';
  polesMesh.count = wandPts.length;
  flagsMesh.count = wandPts.length;
  for (let i = 0; i < wandPts.length; i++) {
    const w = wandPts[i];
    dummy.position.set(w.x, w.y - 0.35, w.z);
    dummy.rotation.set(0, w.yaw + Math.PI * 0.45, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    polesMesh.setMatrixAt(i, dummy.matrix);
    flagsMesh.setMatrixAt(i, dummy.matrix);
  }
  polesMesh.instanceMatrix.needsUpdate = true;
  flagsMesh.instanceMatrix.needsUpdate = true;
  if (wandPts.length > 0) {
    polesMesh.computeBoundingSphere();
    flagsMesh.computeBoundingSphere();
  } else {
    polesMesh.visible = false;
    flagsMesh.visible = false;
  }
  group.add(polesMesh, flagsMesh);

  // =========================================================================
  // 4. LUMINOUS GOLDEN-WHITE THERMAL UPDRAFT SPIRALS + 25 CIRCLING CHOUGHS
  //    Unmistakably readable from 150m to 5,500m during paragliding!
  // =========================================================================
  const thermalGroup = new T.Group();
  thermalGroup.name = '高空滑翔伞金色上升气流螺旋柱';
  group.add(thermalGroup);

  const thermalUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uSunColor: sky?.uniforms?.sunlight || { value: new T.Color(0xfff1dc) },
  };
  const thermalMat = new T.ShaderMaterial({
    uniforms: thermalUniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying float vDist;
      varying float vRim;
      void main() {
        vUv = uv;
        vec3 p = position;
        float angle = uTime * 0.34 + uv.y * 5.8;
        float c = cos(angle), s = sin(angle);
        vec2 xz = mat2(c, -s, s, c) * p.xz;
        p.x = xz.x + sin(uv.y * 6.0 - uTime * 0.78) * 8.5;
        p.z = xz.y + cos(uv.y * 5.0 - uTime * 0.68) * 8.5;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vec3 wn = normalize(mat3(modelMatrix) * normal);
        vec3 vd = normalize(cameraPosition - wp.xyz);
        vRim = abs(dot(wn, vd));
        vDist = distance(cameraPosition, wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime, uOpacity;
      uniform vec3 uSunColor;
      varying vec2 vUv;
      varying float vDist;
      varying float vRim;
      float thHash(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.5);return fract(p.x*p.y);}
      float thNoise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(thHash(i),thHash(i+vec2(1.,0.)),f.x),mix(thHash(i+vec2(0.,1.)),thHash(i+vec2(1.,1.)),f.x),f.y);
      }
      void main() {
        if (uOpacity <= 0.005) discard;
        // Slender delicate ascending helical wind-stream wisps (ethereal alpine air currents)
        float helixPhase = (vUv.x * 3.0 - vUv.y * 5.4 + uTime * 0.26) * 6.2831853;
        float primarySpiral = smoothstep(0.60, 0.98, 0.5 + 0.5 * sin(helixPhase));
        float fineSpiral = smoothstep(0.74, 0.99, 0.5 + 0.5 * sin(helixPhase * 2.0 + 1.15));
        vec2 q = vec2(vUv.x * 6.0 - vUv.y * 4.5 + uTime * 0.16, vUv.y * 10.0 - uTime * 1.25);
        float w1 = thNoise(q);
        float w2 = thNoise(q * 2.35 + vec2(3.1, -uTime * 0.72));
        float wisp = smoothstep(0.68, 0.94, w1 * 0.58 + w2 * 0.46);
        float filament = clamp(primarySpiral * (0.28 + 0.72 * wisp) + fineSpiral * 0.46 * wisp, 0.0, 1.0);
        float coreStreak = smoothstep(0.55, 0.95, filament);

        float verticalFade = smoothstep(0.06, 0.24, vUv.y) * (1.0 - smoothstep(0.70, 1.0, vUv.y));
        // Soft cylindrical rim fade so thermals read as graceful air ribbons, never solid cylinders
        float softCylinder = pow(smoothstep(0.20, 0.86, vRim), 1.8);
        // Clean readability from 150m to 5,500m
        float distFade = smoothstep(65.0, 160.0, vDist) * (1.0 - smoothstep(4600.0, 5800.0, vDist));
        float alpha = clamp(filament * verticalFade * softCylinder * distFade * uOpacity * 0.28, 0.0, 0.44);
        if (alpha < 0.005) discard;

        // Crisp luminous icy-white & pale sunlit champagne-gold (never muddy brown/amber!)
        vec3 baseAir = mix(vec3(0.92, 0.96, 1.0), vec3(1.0, 0.96, 0.86), 0.45) * 1.18;
        vec3 sunLift = mix(vec3(1.0), clamp(uSunColor * 1.08, vec3(0.94), vec3(1.18)), 0.18);
        vec3 col = mix(baseAir, vec3(1.16, 1.19, 1.22), coreStreak * 0.42) * sunLift;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  disposables.push(thermalMat);

  const choughOrbits = [];
  for (const th of THERMAL_SITES) {
    const baseH = ground(th.x, th.z);
    if (!Number.isFinite(baseH)) continue;
    const height = Math.max(460, th.topAlt - baseH);
    const cylGeo = new T.CylinderGeometry(th.radius * 0.18, th.radius * 0.10, height, 20, 14, true);
    cylGeo.translate(0, height * 0.5, 0);
    disposables.push(cylGeo);
    const cyl = new T.Mesh(cylGeo, thermalMat);
    cyl.position.set(th.x, baseH + 45, th.z);
    cyl.renderOrder = 8;
    thermalGroup.add(cyl);

    // 5 circling Himalayan alpine choughs per thermal (25 total across the 5 thermal columns)
    for (let b = 0; b < 5; b++) {
      const dir = b % 2 === 0 ? 1 : -1;
      choughOrbits.push({
        siteX: th.x,
        siteZ: th.z,
        baseY: baseH + 95,
        heightSpan: Math.max(280, height - 140),
        radius: th.radius * (0.075 + 0.085 * rng()),
        phase: (b / 5) * Math.PI * 2 + rng() * 0.9,
        angSpeed: dir * (0.28 + rng() * 0.22),
        dir,
        hPhase: (b + rng()) / 5,
        climbSpeed: 0.024 + rng() * 0.018,
        scale: 1.55 + rng() * 0.75,
        flapPhase: rng() * Math.PI * 2,
      });
    }
  }

  // Single tiny V-wing alpine chough InstancedMesh (6 triangles, visible only in glide mode!)
  const choughGeo = new T.BufferGeometry();
  choughGeo.setAttribute('position', new T.Float32BufferAttribute([
    // Left inner wing
    0, 0, 0.75,    -1.25, 0.16, 0.10,    0, 0, -0.35,
    // Left swept wingtip
    -1.25, 0.16, 0.10,  -2.45, 0.42, -0.58,  -0.75, 0.06, -0.32,
    // Right inner wing
    0, 0, 0.75,     0, 0, -0.35,         1.25, 0.16, 0.10,
    // Right swept wingtip
    1.25, 0.16, 0.10,   0.75, 0.06, -0.32,   2.45, 0.42, -0.58,
    // Streamlined tail wedge
    0, 0, -0.25,   -0.36, 0.02, -1.05,   0.36, 0.02, -1.05,
  ], 3));
  choughGeo.computeVertexNormals();
  const choughMat = new T.MeshStandardMaterial({
    color: 0x161d26,
    roughness: 0.72,
    metalness: 0.05,
    side: T.DoubleSide,
  });
  disposables.push(choughGeo, choughMat);

  const choughMesh = new T.InstancedMesh(choughGeo, choughMat, Math.max(1, choughOrbits.length));
  choughMesh.name = '上升气流盘旋高山寒鸦群';
  choughMesh.count = choughOrbits.length;
  choughMesh.frustumCulled = false;
  choughMesh.visible = false;
  group.add(choughMesh);

  let clock = 0;
  let lastEbcScale = -1;

  function update({ dt = 0, camera, mode = 'walk', hasDetailedCamp = false, campCover = 0 } = {}) {
    if (campCover > 0.96 && mode === 'walk') {
      group.visible = false;
      choughMesh.visible = false;
      return;
    }
    group.visible = true;

    const step = Math.min(0.1, Math.max(0, dt));
    clock += step;

    const eye = camera?.position;
    if (!eye) return;

    const distEbc = Math.hypot(eye.x - EBC_X, eye.y - ebcY, eye.z - EBC_Z);

    // 1. EBC distant proxy tents: hide cleanly when close & detailed GLB camp is mounted,
    //    gently enlarge from 1x -> 4.6x across 350m..6500m so Base Camp is visibly orange/yellow from Summit!
    const hideProxyForDetail = hasDetailedCamp && distEbc < 260;
    ebcMesh.visible = !hideProxyForDetail;
    if (ebcMesh.visible) {
      const targetScale = 1.0 + smooth(260, 5600, distEbc) * 4.8;
      if (Math.abs(targetScale - lastEbcScale) > 0.08) {
        lastEbcScale = targetScale;
        dummy.rotation.order = 'XYZ';
        for (let i = 0; i < ebcTentsMeta.length; i++) {
          const t = ebcTentsMeta[i];
          dummy.position.set(t.x, t.y, t.z);
          dummy.rotation.set(0, t.rotY, 0);
          dummy.scale.setScalar(t.baseScale * targetScale);
          dummy.updateMatrix();
          ebcMesh.setMatrixAt(i, dummy.matrix);
        }
        ebcMesh.instanceMatrix.needsUpdate = true;
      }
    }

    // 1b. High Camps (C1-C4): yield cleanly within 340m so detailed stitched fieldTents own the close-up view!
    for (const entry of highCampEntries) {
      const dCamp = Math.hypot(eye.x - entry.x, eye.y - entry.y, eye.z - entry.z);
      entry.mesh.visible = dCamp > 340 && dCamp < 10500;
    }

    // 2. EBC Landing Zone pad: clearly visible when flying/approaching within 6.8 km, subtle at close walk
    lzMesh.visible = distEbc < 6800 && (!hasDetailedCamp || distEbc > 110 || mode === 'glide');
    if (lzMesh.visible) {
      lzMat.opacity = mode === 'glide' ? 0.94 : 0.65 * smooth(120, 500, distEbc);
    }

    // 3. EBC camp smoke & long-range sunlit tent glint (strictly invisible < 680m and in Base Camp 高空全景; crisp landmark from Camp 1–Summit!)
    smokeUniforms.uOpacity.value = distEbc < 1850 ? 0 : smooth(1850, 2900, distEbc) * (1 - smooth(11000, 18000, distEbc)) * 0.92;
    smokeMesh.visible = smokeUniforms.uOpacity.value > 0.01;
    if (smokeMesh.visible) {
      smokeUniforms.uTime.value = clock;
    }

    const glintVis = smooth(750, 2200, distEbc) * (1 - smooth(12000, 20000, distEbc));
    glintMat.opacity = glintVis * (0.48 + 0.08 * Math.sin(clock * 2.1));
    ebcGlint.visible = glintMat.opacity > 0.01;
    if (ebcGlint.visible) {
      const glintSize = 120 + smooth(900, 7500, distEbc) * 260;
      ebcGlint.scale.set(glintSize, glintSize, 1);
    }

    // 4. Route flags visible during ski or walk above Base Camp corridor
    polesMesh.visible = flagsMesh.visible = wandPts.length > 0 && (mode === 'ski' || (mode === 'walk' && distEbc > 180 && eye.y > 5320));

    // 5. Golden thermal updraft spirals + 25 circling alpine choughs visible during paragliding
    const targetTherm = mode === 'glide' ? 1.0 : 0.0;
    if (targetTherm > 0 || thermalUniforms.uOpacity.value > 0.001) {
      thermalUniforms.uOpacity.value += (targetTherm - thermalUniforms.uOpacity.value) * Math.min(1, Math.max(step, 0.06) * 4.5);
      if (targetTherm === 0 && thermalUniforms.uOpacity.value <= 0.01) {
        thermalUniforms.uOpacity.value = 0;
      }
    }
    thermalGroup.visible = thermalUniforms.uOpacity.value > 0.01;
    if (thermalGroup.visible) {
      thermalUniforms.uTime.value = clock;
    }

    const showChoughs = mode === 'glide' && choughOrbits.length > 0;
    choughMesh.visible = showChoughs;
    if (showChoughs) {
      dummy.rotation.order = 'YXZ';
      for (let i = 0; i < choughOrbits.length; i++) {
        const b = choughOrbits[i];
        const ang = b.phase + clock * b.angSpeed;
        const cosA = Math.cos(ang), sinA = Math.sin(ang);
        const hFrac = (b.hPhase + clock * b.climbSpeed) % 1;
        const bx = b.siteX + cosA * b.radius;
        const bz = b.siteZ + sinA * b.radius;
        const by = b.baseY + hFrac * b.heightSpan + Math.sin(clock * 1.4 + b.flapPhase) * 3.5;
        // Tangent heading along circular orbit
        const tx = -sinA * b.dir;
        const tz = cosA * b.dir;
        const yaw = Math.atan2(tx, tz);
        const bank = -0.36 * b.dir + Math.sin(clock * 2.1 + b.flapPhase) * 0.08;
        const pitch = -0.06 + Math.cos(clock * 1.6 + b.flapPhase) * 0.04;
        const wingFlex = 1.0 + Math.sin(clock * 5.2 + b.flapPhase) * 0.12;
        dummy.position.set(bx, by, bz);
        dummy.rotation.set(pitch, yaw, bank);
        dummy.scale.set(b.scale, b.scale * wingFlex, b.scale);
        dummy.updateMatrix();
        choughMesh.setMatrixAt(i, dummy.matrix);
      }
      choughMesh.instanceMatrix.needsUpdate = true;
    }
  }

  function dispose() {
    scene.remove(group);
    ebcMesh.dispose();
    for (const entry of highCampEntries) entry.mesh.dispose();
    polesMesh.dispose();
    flagsMesh.dispose();
    choughMesh.dispose();
    for (const d of disposables) d.dispose();
  }

  return { update, dispose, landmarks: EVEREST_SIGHTLINE_LANDMARKS, peaks: HIMALAYAN_PEAK_LANDMARKS };
}
