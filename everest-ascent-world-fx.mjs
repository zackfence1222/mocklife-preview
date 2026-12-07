// 3D World Visual Effects & Markers for Everest's 5-Act Grandeur Ascent
// - Preserves 1:1 Everest scale with low draw calls & zero per-frame allocations
// - Terrain-Conforming Hollow Cyan Glacier Pulse Scan Ring + 3D diamond safety beacons
// - Luminous Golden 15.5km Expedition Route Ribbon (visible during 3D Flyover, Panorama & Summit Lookback)
// - Lhotse Face Visible Foothold Highlights (deep blue rest vs amber fast high edge) + Placed 3D Pitons
// - Grounded Alpine Stone Cairns, Grounded Lantern Wonders, 2.4m Tibetan Prayer-Flag Arches, Personal Crimson-Gold Summit Flag
// - Act 4 Pre-Dawn "Headlamp Star-River" (36 glowing ascending summit headlamps)
// - Distant Avalanche Powder Plume spectacle

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function makeRadialSpriteTexture(T, stops, size = 64, srgb = false) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const half = size * 0.5;
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  for (const [pos, col] of stops) g.addColorStop(pos, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new T.CanvasTexture(c);
  if (srgb) tex.colorSpace = T.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makePrayerFlagTexture(T) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  const cols = ['#1e64b8', '#f5f2e8', '#cf3028', '#25874b', '#efb82d'];
  const count = 10;
  const step = c.width / count;
  for (let i = 0; i < count; i++) {
    const x = i * step + 2;
    const w = step - 4;
    const h = 48 + (i % 2 === 0 ? 4 : 0);
    ctx.fillStyle = cols[i % cols.length];
    ctx.beginPath();
    ctx.moveTo(x, 5);
    ctx.lineTo(x + w, 5);
    ctx.lineTo(x + w - 1, 5 + h);
    ctx.lineTo(x + w * 0.5, 5 + h - 4);
    ctx.lineTo(x + 1, 5 + h);
    ctx.closePath();
    ctx.fill();
    // Subtle woodblock mantra print bars
    ctx.fillStyle = 'rgba(20, 22, 26, 0.24)';
    ctx.fillRect(x + 4, 14, w - 8, 2.5);
    ctx.fillRect(x + 5, 22, w - 10, 2.5);
    ctx.fillRect(x + 4, 30, w - 8, 2.5);
    ctx.fillRect(x + 6, 38, w - 12, 2.5);
  }
  // Weathered hemp prayer cord across top
  ctx.fillStyle = '#5c4e3d';
  ctx.fillRect(0, 1, c.width, 5);
  ctx.fillStyle = '#d9ccb0';
  ctx.fillRect(0, 2, c.width, 2);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeBreathWispTexture(T) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 64, 64);
  const puffs = [
    [32, 32, 27, 0.62],
    [23, 28, 19, 0.42],
    [41, 35, 18, 0.40],
    [30, 40, 17, 0.34],
    [36, 24, 16, 0.32],
  ];
  for (const [x, y, r, a] of puffs) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0.0, `rgba(255, 255, 255, ${a})`);
    g.addColorStop(0.45, `rgba(232, 244, 255, ${a * 0.55})`);
    g.addColorStop(1.0, 'rgba(215, 236, 255, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeSummitFlagTexture(T, customText = '') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);

  // Crisp 512x256 tapered crimson-gold expedition pennant silhouette
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.lineTo(500, 38);
  ctx.lineTo(444, 128);
  ctx.lineTo(500, 218);
  ctx.lineTo(0, 248);
  ctx.closePath();
  ctx.clip();

  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0.0, '#a81316');
  grad.addColorStop(0.48, '#d6281c');
  grad.addColorStop(0.82, '#e8491e');
  grad.addColorStop(1.0, '#f46724');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle woven nylon ripstop micro-grid & sunlit crest sheen
  ctx.fillStyle = 'rgba(255, 224, 168, 0.05)';
  for (let y = 0; y < 256; y += 8) ctx.fillRect(0, y, 512, 2);
  ctx.fillStyle = 'rgba(40, 4, 4, 0.06)';
  for (let x = 0; x < 512; x += 8) ctx.fillRect(x, 0, 2, 256);
  const sheen = ctx.createRadialGradient(240, 96, 16, 240, 128, 260);
  sheen.addColorStop(0, 'rgba(255, 210, 125, 0.22)');
  sheen.addColorStop(1, 'rgba(90, 8, 8, 0.14)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 512, 256);

  // Hoist crimson-gold reinforcement sleeve + brass grommets
  ctx.fillStyle = '#730d10';
  ctx.fillRect(0, 0, 28, 256);
  ctx.fillStyle = '#ffd764';
  ctx.fillRect(28, 0, 10, 256);
  for (const gy of [36, 128, 220]) {
    ctx.fillStyle = '#f8d264';
    ctx.beginPath();
    ctx.arc(14, gy, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#380909';
    ctx.beginPath();
    ctx.arc(14, gy, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Radiant gold top & bottom trim bars
  ctx.fillStyle = '#ffd862';
  ctx.fillRect(38, 20, 464, 10);
  ctx.fillRect(38, 226, 464, 10);

  // Everest 3-peak crest emblem in crisp ivory-gold with dark drop shadow
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(72, 10, 10, 0.55)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(74, 168);
  ctx.lineTo(148, 88);
  ctx.lineTo(192, 124);
  ctx.lineTo(264, 52);
  ctx.lineTo(336, 124);
  ctx.lineTo(376, 96);
  ctx.lineTo(422, 168);
  ctx.stroke();

  ctx.strokeStyle = '#fff5cc';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(72, 164);
  ctx.lineTo(146, 84);
  ctx.lineTo(190, 120);
  ctx.lineTo(262, 48);
  ctx.lineTo(334, 120);
  ctx.lineTo(374, 92);
  ctx.lineTo(420, 164);
  ctx.stroke();

  // Golden sun crest over Everest peak
  const sunGlow = ctx.createRadialGradient(352, 72, 4, 352, 72, 30);
  sunGlow.addColorStop(0, '#fff7cf');
  sunGlow.addColorStop(0.55, '#ffe078');
  sunGlow.addColorStop(1, 'rgba(255, 210, 88, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(352, 72, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffebb0';
  ctx.beginPath();
  ctx.arc(352, 72, 15, 0, Math.PI * 2);
  ctx.fill();

  // Crisp 8848.86m summit typography + optional custom player inscription
  ctx.textAlign = 'center';
  const cleanMsg = String(customText || '').trim().slice(0, 14);
  if (cleanMsg) {
    ctx.font = '700 32px "Songti SC", "PingFang SC", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(58, 6, 8, 0.72)';
    ctx.fillText(cleanMsg, 246, 178);
    ctx.fillStyle = '#fff9df';
    ctx.fillText(cleanMsg, 244, 175);
    ctx.font = '700 28px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = 'rgba(58, 6, 8, 0.66)';
    ctx.fillText('8,848.86 m', 246, 214);
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText('8,848.86 m', 244, 212);
  } else {
    ctx.font = '800 46px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = 'rgba(58, 6, 8, 0.72)';
    ctx.fillText('8,848.86 m', 248, 210);
    ctx.fillStyle = '#fff9df';
    ctx.fillText('8,848.86 m', 244, 206);
  }
  ctx.restore();

  // Gold perimeter outline along pennant edge
  ctx.strokeStyle = '#ffdc70';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(4, 12);
  ctx.lineTo(496, 40);
  ctx.lineTo(442, 128);
  ctx.lineTo(496, 216);
  ctx.lineTo(4, 244);
  ctx.closePath();
  ctx.stroke();

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function makeCatenaryBannerGeometry(T, width, height, sag = 0.24, segX = 18, segY = 3) {
  const geo = new T.PlaneGeometry(width, height, segX, segY);
  const pos = geo.attributes.position;
  const halfW = width * 0.5;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const u = halfW > 0 ? x / halfW : 0; // -1..+1
    const droop = sag * (1 - u * u);
    pos.setY(i, pos.getY(i) - droop);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function makeCrossedWindRibbonGeometry(T, segX = 8) {
  const a = new T.PlaneGeometry(1.0, 1.0, segX, 1);
  a.rotateX(Math.PI * 0.22);
  const b = new T.PlaneGeometry(1.0, 1.0, segX, 1);
  b.rotateX(-Math.PI * 0.28);
  const pa = a.index ? a.toNonIndexed() : a;
  const pb = b.index ? b.toNonIndexed() : b;
  const posA = pa.attributes.position;
  const uvA = pa.attributes.uv;
  const posB = pb.attributes.position;
  const uvB = pb.attributes.uv;
  const total = posA.count + posB.count;
  const pos = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  for (let i = 0; i < posA.count; i++) {
    pos[i * 3] = posA.getX(i);
    pos[i * 3 + 1] = posA.getY(i);
    pos[i * 3 + 2] = posA.getZ(i);
    uv[i * 2] = uvA.getX(i);
    uv[i * 2 + 1] = uvA.getY(i);
  }
  const off = posA.count;
  for (let i = 0; i < posB.count; i++) {
    const k = off + i;
    pos[k * 3] = posB.getX(i);
    pos[k * 3 + 1] = posB.getY(i);
    pos[k * 3 + 2] = posB.getZ(i);
    uv[k * 2] = uvB.getX(i);
    uv[k * 2 + 1] = uvB.getY(i);
  }
  a.dispose();
  b.dispose();
  if (pa !== a) pa.dispose();
  if (pb !== b) pb.dispose();
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
  geo.computeBoundingSphere();
  return geo;
}

function mergeColoredGeos(T, parts) {
  let totalVerts = 0;
  const prepared = [];
  for (const part of parts) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
    if (part.matrix) g.applyMatrix4(part.matrix);
    g.computeVertexNormals();
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    totalVerts += pos.count;
    prepared.push({ g, pos, norm, color: new T.Color(part.color) });
    part.geo.dispose();
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  let offset = 0;
  for (const { g, pos, norm, color } of prepared) {
    const cnt = pos.count;
    for (let i = 0; i < cnt; i++) {
      const k = (offset + i) * 3;
      positions[k] = pos.getX(i);
      positions[k + 1] = pos.getY(i);
      positions[k + 2] = pos.getZ(i);
      normals[k] = norm.getX(i);
      normals[k + 1] = norm.getY(i);
      normals[k + 2] = norm.getZ(i);
      colors[k] = color.r;
      colors[k + 1] = color.g;
      colors[k + 2] = color.b;
    }
    offset += cnt;
    g.dispose();
  }
  const merged = new T.BufferGeometry();
  merged.setAttribute('position', new T.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new T.BufferAttribute(normals, 3));
  merged.setAttribute('color', new T.BufferAttribute(colors, 3));
  merged.computeBoundingSphere();
  return merged;
}

export function createAscentWorldFx({ T, scene, trip, ground, signal }) {
  const root = new T.Group();
  root.name = 'everest-ascent-world-fx';
  scene.add(root);

  const ownedGeos = [];
  const ownedMats = [];
  const ownedTexs = [];
  const ownGeo = (g) => { ownedGeos.push(g); return g; };
  const ownMat = (m) => { ownedMats.push(m); return m; };
  const ownTex = (t) => { ownedTexs.push(t); return t; };

  const dummy = new T.Object3D();
  const tmpColor = new T.Color();
  const zeroScale = new T.Vector3(0, 0, 0);
  const safeY = (x, z, fallback = 5400) => {
    try {
      const y = ground(x, z);
      return Number.isFinite(y) ? y : fallback;
    } catch {
      return fallback;
    }
  };

  let clock = 0;
  let disposed = false;

  // ---------------------------------------------------------------------------
  // 1. 3D Luminous Golden Expedition Route Ribbon (1 draw call)
  // ---------------------------------------------------------------------------
  const ribbonUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
  };
  let ribbonMesh = null;
  if (trip?.g && Number.isFinite(trip.g.lengthM) && trip.g.lengthM > 100) {
    const len = trip.g.lengthM;
    const N = Math.max(240, Math.round(len / 38)); // ~38m spline step = zero sharp polygonal kinks
    const positions = new Float32Array((N + 1) * 2 * 3);
    const uvs = new Float32Array((N + 1) * 2 * 2);
    const indices = [];
    const halfW = 3.6; // 7.2m total luminous golden route ribbon width
    for (let i = 0; i <= N; i++) {
      const frac = i / N;
      const s = frac * len;
      const p = trip.g.at(s);
      const pPrev = trip.g.at(Math.max(0, s - 16));
      const pNext = trip.g.at(Math.min(len, s + 16));
      let tx = pNext.x - pPrev.x;
      let tz = pNext.z - pPrev.z;
      const tLen = Math.hypot(tx, tz);
      let rx, rz;
      if (tLen > 0.01) {
        tx /= tLen;
        tz /= tLen;
        rx = tz;
        rz = -tx;
      } else {
        rx = Math.cos(p.yaw || 0);
        rz = -Math.sin(p.yaw || 0);
      }
      const lx = p.x - rx * halfW;
      const lz = p.z - rz * halfW;
      const rxp = p.x + rx * halfW;
      const rzp = p.z + rz * halfW;
      const yCenter = safeY(p.x, p.z, p.y);
      const yL = Math.max(yCenter, safeY(lx, lz, yCenter)) + 2.8;
      const yR = Math.max(yCenter, safeY(rxp, rzp, yCenter)) + 2.8;
      const v0 = i * 2;
      positions[v0 * 3] = lx;
      positions[v0 * 3 + 1] = yL;
      positions[v0 * 3 + 2] = lz;
      positions[(v0 + 1) * 3] = rxp;
      positions[(v0 + 1) * 3 + 1] = yR;
      positions[(v0 + 1) * 3 + 2] = rzp;
      uvs[v0 * 2] = 0;
      uvs[v0 * 2 + 1] = frac;
      uvs[(v0 + 1) * 2] = 1;
      uvs[(v0 + 1) * 2 + 1] = frac;
      if (i < N) {
        const a = v0, b = v0 + 1, c = v0 + 2, d = v0 + 3;
        indices.push(a, b, c, b, d, c);
      }
    }
    const geo = ownGeo(new T.BufferGeometry());
    geo.setAttribute('position', new T.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new T.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeBoundingSphere();

    const mat = ownMat(new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.NormalBlending,
      side: T.DoubleSide,
      fog: false,
      uniforms: ribbonUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime;
        uniform float uOpacity;
        void main() {
          float edge = 1.0 - abs(vUv.x * 2.0 - 1.0);
          float body = smoothstep(0.0, 0.48, edge);
          float spine = pow(smoothstep(0.35, 1.0, edge), 2.2);
          float flow = 0.72 + 0.28 * sin(vUv.y * 120.0 - uTime * 3.8);
          float chevron = smoothstep(0.25, 0.75, sin((vUv.y * 280.0 - abs(vUv.x * 2.0 - 1.0) * 2.6) - uTime * 2.6) * 0.5 + 0.5);
          vec3 goldOuter = vec3(0.96, 0.69, 0.26);
          vec3 goldMain = vec3(1.0, 0.831, 0.471); // #ffd478 luminous expedition gold
          vec3 goldCore = vec3(1.0, 0.965, 0.84);
          vec3 col = mix(goldOuter, goldMain, body);
          col = mix(col, goldCore, spine * (0.55 + 0.35 * chevron));
          float alpha = (body * (0.68 + 0.22 * flow) + spine * 0.30) * uOpacity;
          alpha = clamp(alpha, 0.0, 0.96);
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    }));
    ribbonMesh = new T.Mesh(geo, mat);
    ribbonMesh.frustumCulled = false;
    ribbonMesh.visible = false;
    ribbonMesh.renderOrder = 3;
    root.add(ribbonMesh);
  }

  // ---------------------------------------------------------------------------
  // 2. Terrain-Conforming Hollow Cyan Glacier Pulse Scan Ring + 3D Diamond Beacons (2 draw calls)
  // ---------------------------------------------------------------------------
  const SCAN_SEGMENTS = 48;
  const SCAN_RINGS = 3; // inner, mid, outer so the hollow ring hugs steep icefall slopes without clipping
  const scanRingPos = new Float32Array((SCAN_SEGMENTS + 1) * SCAN_RINGS * 3);
  const scanRingUv = new Float32Array((SCAN_SEGMENTS + 1) * SCAN_RINGS * 2);
  const scanRingIdx = [];
  for (let i = 0; i <= SCAN_SEGMENTS; i++) {
    const u = i / SCAN_SEGMENTS;
    const baseUv = i * SCAN_RINGS * 2;
    scanRingUv[baseUv] = u;
    scanRingUv[baseUv + 1] = 0.0;
    scanRingUv[baseUv + 2] = u;
    scanRingUv[baseUv + 3] = 0.5;
    scanRingUv[baseUv + 4] = u;
    scanRingUv[baseUv + 5] = 1.0;
    if (i < SCAN_SEGMENTS) {
      const a0 = i * SCAN_RINGS;
      const b0 = (i + 1) * SCAN_RINGS;
      // Inner band quad (0 -> 1)
      scanRingIdx.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0);
      // Outer band quad (1 -> 2)
      scanRingIdx.push(a0 + 1, a0 + 2, b0 + 1, a0 + 2, b0 + 2, b0 + 1);
    }
  }
  const scanRingGeo = ownGeo(new T.BufferGeometry());
  const scanPosAttr = new T.BufferAttribute(scanRingPos, 3);
  scanPosAttr.setUsage(T.DynamicDrawUsage);
  scanRingGeo.setAttribute('position', scanPosAttr);
  scanRingGeo.setAttribute('uv', new T.BufferAttribute(scanRingUv, 2));
  scanRingGeo.setIndex(scanRingIdx);
  const scanRingUniforms = { uAlpha: { value: 0 }, uTime: { value: 0 } };
  const scanRingMat = ownMat(new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.NormalBlending,
    side: T.DoubleSide,
    fog: false,
    uniforms: scanRingUniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uAlpha;
      uniform float uTime;
      void main() {
        // Subtle alpine spindrift mist ripple (Ghost of Tsushima style — zero neon arcade rings!)
        float trail = smoothstep(0.0, 0.72, vUv.y) * (1.0 - smoothstep(0.84, 1.0, vUv.y));
        float leadEdge = smoothstep(0.76, 0.91, vUv.y) * (1.0 - smoothstep(0.95, 1.0, vUv.y));
        float mist = 0.72 + 0.28 * sin(vUv.x * 56.0 + uTime * 2.4) * cos(vUv.x * 23.0 - uTime * 1.5);
        vec3 frostTail = vec3(0.86, 0.90, 0.95);
        vec3 frostEdge = vec3(0.98, 0.96, 0.91);
        vec3 col = mix(frostTail, frostEdge, pow(leadEdge, 1.2));
        float a = (trail * 0.14 * mist + leadEdge * 0.34) * uAlpha;
        a = clamp(a, 0.0, 0.40);
        if (a < 0.008) discard;
        gl_FragColor = vec4(col, a);
      }
    `,
  }));
  const scanRingMesh = new T.Mesh(scanRingGeo, scanRingMat);
  scanRingMesh.frustumCulled = false;
  scanRingMesh.visible = false;
  scanRingMesh.renderOrder = 120;
  root.add(scanRingMesh);

  // 2b. Odradek 60m Terrain-Hugging Luminous Trail Chevron Ribbon (+1 draw call, active only during Q scan!)
  const SCAN_PATH_SEGS = 32;
  const scanPathPos = new Float32Array((SCAN_PATH_SEGS + 1) * 2 * 3);
  const scanPathUv = new Float32Array((SCAN_PATH_SEGS + 1) * 2 * 2);
  const scanPathCol = new Float32Array((SCAN_PATH_SEGS + 1) * 2 * 3);
  const scanPathIdx = [];
  for (let i = 0; i < SCAN_PATH_SEGS; i++) {
    const a = i * 2;
    scanPathIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const scanPathGeo = ownGeo(new T.BufferGeometry());
  const scanPathPosAttr = new T.BufferAttribute(scanPathPos, 3);
  const scanPathUvAttr = new T.BufferAttribute(scanPathUv, 2);
  const scanPathColAttr = new T.BufferAttribute(scanPathCol, 3);
  scanPathPosAttr.setUsage(T.DynamicDrawUsage);
  scanPathUvAttr.setUsage(T.DynamicDrawUsage);
  scanPathColAttr.setUsage(T.DynamicDrawUsage);
  scanPathGeo.setAttribute('position', scanPathPosAttr);
  scanPathGeo.setAttribute('uv', scanPathUvAttr);
  scanPathGeo.setAttribute('aPathColor', scanPathColAttr);
  scanPathGeo.setIndex(scanPathIdx);
  const scanPathUniforms = {
    uTime: { value: 0 },
    uAlpha: { value: 0 },
    uWaveDist: { value: 0 },
    uSpanM: { value: 60 },
  };
  const scanPathMat = ownMat(new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    fog: false,
    uniforms: scanPathUniforms,
    vertexShader: `
      attribute vec3 aPathColor;
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        vColor = aPathColor;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      uniform float uTime;
      uniform float uAlpha;
      uniform float uWaveDist;
      uniform float uSpanM;
      void main() {
        if (uAlpha < 0.008 || vUv.y > uWaveDist) discard;
        float edge = 1.0 - abs(vUv.x * 2.0 - 1.0);
        float nearFade = smoothstep(0.6, 3.6, vUv.y);
        float farFade = 1.0 - smoothstep(max(8.0, uSpanM - 10.0), uSpanM, vUv.y);
        float waveReveal = 1.0 - smoothstep(uWaveDist - 2.6, uWaveDist, vUv.y);
        float waveFlash = smoothstep(uWaveDist - 7.0, uWaveDist - 0.4, vUv.y) * (1.0 - smoothstep(uWaveDist - 0.4, uWaveDist, vUv.y));
        // Forward-pointing glowing chevrons (>>>) scrolling smoothly up the upcoming trail!
        float chevCoord = fract((vUv.y * 0.42 - edge * 0.72) - uTime * 1.65);
        float chev = smoothstep(0.24, 0.44, chevCoord) * (1.0 - smoothstep(0.54, 0.74, chevCoord)) * smoothstep(0.08, 0.36, edge);
        float rail = smoothstep(0.0, 0.14, edge) * (1.0 - smoothstep(0.14, 0.30, edge));
        float spine = pow(smoothstep(0.25, 1.0, edge), 2.4) * 0.24;
        vec3 col = mix(vColor, vec3(0.86, 0.99, 1.0), clamp(chev * 0.55 + waveFlash * 0.75, 0.0, 1.0));
        float body = (chev * 0.88 + rail * 0.42 + spine + waveFlash * 0.70) * nearFade * farFade * (0.28 + 0.72 * waveReveal);
        float alpha = clamp(body * uAlpha, 0.0, 0.94);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  }));
  const scanPathMesh = new T.Mesh(scanPathGeo, scanPathMat);
  scanPathMesh.frustumCulled = false;
  scanPathMesh.visible = false;
  scanPathMesh.renderOrder = 120;
  root.add(scanPathMesh);

  // 2c. 10m Translucent Vertical Landmark Scan Light-Pillars (replaces old 8cm octahedrons 1-for-1: +0 net draw calls!)
  const PILLAR_POOL = 32;
  const pillarGeo = ownGeo(new T.CylinderGeometry(0.14, 0.36, 10.0, 8, 1, true));
  pillarGeo.translate(0, 5.0, 0);
  const pillarUniforms = { uTime: { value: 0 }, uAlpha: { value: 0 } };
  const pillarMat = ownMat(new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    fog: false,
    uniforms: pillarUniforms,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec3 vCol;
      void main() {
        vUv = uv;
        vec4 lp = vec4(position, 1.0);
        vec3 n = normal;
        #ifdef USE_INSTANCING
          lp = instanceMatrix * lp;
          n = mat3(instanceMatrix) * n;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vCol = instanceColor;
        #else
          vCol = vec3(0.30, 0.94, 1.0);
        #endif
        vec4 wp = modelMatrix * lp;
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * n);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec3 vCol;
      uniform float uTime;
      uniform float uAlpha;
      void main() {
        if (uAlpha < 0.008) discard;
        vec3 vDir = normalize(cameraPosition - vWorldPos);
        float core = pow(abs(dot(normalize(vNormalW), vDir)), 1.15);
        float baseRing = smoothstep(0.0, 0.06, vUv.y) * (1.0 - smoothstep(0.06, 0.22, vUv.y)) * 0.72;
        float shaft = smoothstep(0.0, 0.05, vUv.y) * pow(1.0 - vUv.y, 1.38);
        float pulse = 0.74 + 0.26 * sin(vUv.y * 18.0 - uTime * 5.6);
        float alpha = (shaft * pulse * 0.64 + baseRing) * core * uAlpha;
        if (alpha < 0.008) discard;
        vec3 col = mix(vCol, vec3(1.0, 0.98, 0.90), clamp(baseRing * 0.55 + core * 0.22, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
      }
    `,
  }));
  const scanPillarMesh = new T.InstancedMesh(pillarGeo, pillarMat, PILLAR_POOL);
  scanPillarMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  tmpColor.setHex(0x4ff5ff);
  scanPillarMesh.setColorAt(0, tmpColor);
  scanPillarMesh.count = 0;
  scanPillarMesh.frustumCulled = false;
  scanPillarMesh.visible = false;
  scanPillarMesh.renderOrder = 120;
  root.add(scanPillarMesh);
  const pillarData = Array.from({ length: PILLAR_POOL }, () => ({ x: 0, y: 0, z: 0, dist: 0, heightScale: 1 }));
  let scanState = { active: false, elapsed: 0, ox: 0, oy: 0, oz: 0, count: 0, hasPath: false };
  let lastScanRingUpdate = -1;

  // 2d. Ghost of Tsushima Guiding Wind Ribbons (+1 InstancedMesh draw call, 28 translucent windswept snow-streamers)
  const WIND_RIBBON_COUNT = 28;
  const WIND_SPLINE_N = 22;
  const windSpline = new Float32Array(WIND_SPLINE_N * 4); // [x, y, z, yaw]
  let windSplineStation = -9999;
  let windSplineGoal = -9999;
  let windSplineValid = false;
  let windSurgeTimer = 0;

  const windRibbonGeo = ownGeo(makeCrossedWindRibbonGeometry(T, 8));
  const windPhaseArr = new Float32Array(WIND_RIBBON_COUNT);
  const windSeeds = Array.from({ length: WIND_RIBBON_COUNT }, (_, i) => {
    const ph = (i / WIND_RIBBON_COUNT) * Math.PI * 2;
    windPhaseArr[i] = ph;
    return {
      offset01: i / WIND_RIBBON_COUNT,
      speed: 0.145 + (i % 5) * 0.022,
      sideBase: ((i % 7) - 3) * 0.85 + Math.sin(i * 2.17) * 0.45,
      heightBase: 0.52 + (i % 4) * 0.28,
      lenScale: 2.6 + (i % 5) * 0.55,
      widthScale: 0.085 + (i % 3) * 0.025,
      phase: ph,
    };
  });
  windRibbonGeo.setAttribute('aPhase', new T.InstancedBufferAttribute(windPhaseArr, 1));
  const windRibbonUniforms = {
    uTime: { value: 0 },
    uSurge: { value: 0 },
    uWind: { value: 14 },
    uNight: { value: 0 },
  };
  const windRibbonMat = ownMat(new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.NormalBlending,
    side: T.DoubleSide,
    fog: false,
    uniforms: windRibbonUniforms,
    vertexShader: `
      attribute float aPhase;
      uniform float uTime, uSurge, uWind;
      varying vec2 vUv;
      varying float vPhase;
      void main() {
        vUv = uv;
        vPhase = aPhase;
        vec3 p = position;
        float along = uv.x;
        float wSpd = 6.0 + uWind * 0.22 + uSurge * 3.2;
        float amp = (0.10 + 0.08 * uSurge) * sin(along * 3.14159);
        p.y += sin(along * 6.4 - uTime * wSpd + aPhase) * amp;
        p.z += cos(along * 5.0 - uTime * (wSpd * 0.84) + aPhase * 1.7) * amp * 0.8;
        vec4 lp = vec4(p, 1.0);
        #ifdef USE_INSTANCING
          lp = instanceMatrix * lp;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * lp;
      }
    `,
    fragmentShader: `
      uniform float uTime, uSurge, uNight;
      varying vec2 vUv;
      varying float vPhase;
      void main() {
        float along = vUv.x;
        float across = 1.0 - abs(vUv.y * 2.0 - 1.0);
        float taper = smoothstep(0.0, 0.26, along) * (1.0 - smoothstep(0.58, 1.0, along));
        float core = pow(smoothstep(0.0, 0.92, across), 1.7);
        float shimmer = 0.82 + 0.18 * sin(along * 14.0 - uTime * (6.2 + uSurge * 3.6) + vPhase);
        vec3 passiveCol = mix(vec3(0.88, 0.94, 0.99), vec3(0.76, 0.88, 0.98), uNight);
        vec3 surgeCol = mix(vec3(0.84, 0.94, 1.0), vec3(0.98, 0.92, 0.78), smoothstep(0.18, 0.88, along));
        vec3 col = mix(passiveCol, surgeCol, uSurge);
        float baseOp = mix(mix(0.16, 0.22, uNight), 0.42, uSurge);
        float alpha = taper * core * shimmer * baseOp;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.46));
      }
    `,
  }));
  const windRibbonMesh = new T.InstancedMesh(windRibbonGeo, windRibbonMat, WIND_RIBBON_COUNT);
  windRibbonMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  windRibbonMesh.frustumCulled = false;
  windRibbonMesh.visible = false;
  windRibbonMesh.renderOrder = 5;
  root.add(windRibbonMesh);

  const xAxis = new T.Vector3(1, 0, 0);
  const zAxis = new T.Vector3(0, 0, 1);
  const tmpFwd = new T.Vector3();
  const tmpCamDir = new T.Vector3();
  const tmpQuat = new T.Quaternion();
  const tmpRotQuat = new T.Quaternion();

  function refreshWindSpline(startStationM, goalM) {
    if (!trip?.g || !Number.isFinite(trip.g.lengthM)) return;
    const maxLen = trip.g.lengthM;
    const s0 = clamp(startStationM + 2.5, 0, Math.max(0, maxLen - 6));
    const desiredEnd = goalM > s0 + 8 ? Math.min(s0 + 52, goalM + 1.5) : Math.min(maxLen, s0 + 50);
    const s1 = clamp(Math.max(s0 + 12, desiredEnd), s0 + 4, maxLen);
    for (let i = 0; i < WIND_SPLINE_N; i++) {
      const f = i / (WIND_SPLINE_N - 1);
      const s = s0 + (s1 - s0) * f;
      const pt = trip.g.at(s);
      const gy = safeY(pt.x, pt.z, pt.y);
      const k = i * 4;
      windSpline[k] = pt.x;
      windSpline[k + 1] = gy;
      windSpline[k + 2] = pt.z;
      windSpline[k + 3] = pt.yaw || 0;
    }
    windSplineStation = startStationM;
    windSplineGoal = goalM;
    windSplineValid = true;
  }

  function updateScanRingGeometry(ox, oz, oy, rOuter) {
    const bandW = Math.min(rOuter * 0.55, clamp(1.6 + rOuter * 0.024, 1.6, 2.6)); // ~2.4m hollow leading ring
    const rInner = Math.max(0.85, rOuter - bandW);
    const rMid = (rInner + rOuter) * 0.5;
    for (let i = 0; i <= SCAN_SEGMENTS; i++) {
      const ang = (i / SCAN_SEGMENTS) * Math.PI * 2;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const ix = ox + ca * rInner, iz = oz + sa * rInner;
      const mx = ox + ca * rMid, mz = oz + sa * rMid;
      const ex = ox + ca * rOuter, ez = oz + sa * rOuter;
      const iy = safeY(ix, iz, oy) + 0.28;
      const my = safeY(mx, mz, oy) + 0.28;
      const ey = safeY(ex, ez, oy) + 0.28;
      const base = i * SCAN_RINGS * 3;
      scanRingPos[base] = ix;
      scanRingPos[base + 1] = iy;
      scanRingPos[base + 2] = iz;
      scanRingPos[base + 3] = mx;
      scanRingPos[base + 4] = my;
      scanRingPos[base + 5] = mz;
      scanRingPos[base + 6] = ex;
      scanRingPos[base + 7] = ey;
      scanRingPos[base + 8] = ez;
    }
    scanPosAttr.needsUpdate = true;
  }

  function buildScanPathRibbon(ox, oz, oy, explicitStationM = NaN) {
    if (!trip?.g || !Number.isFinite(trip.g.lengthM)) return false;
    const maxLen = trip.g.lengthM;
    let s0 = Number.isFinite(explicitStationM) ? explicitStationM : NaN;
    if (!Number.isFinite(s0)) {
      const nearest = trip.g.nearest ? trip.g.nearest(ox, oz) : null;
      s0 = Number.isFinite(nearest?.stationM) ? nearest.stationM : (Number.isFinite(lastStationCache) ? lastStationCache : 0);
    }
    const spanM = Math.max(12, Math.min(60, maxLen - s0));
    scanPathUniforms.uSpanM.value = spanM;
    const halfW = 0.72;
    for (let i = 0; i <= SCAN_PATH_SEGS; i++) {
      const frac = i / SCAN_PATH_SEGS;
      const alongM = frac * spanM;
      const s = clamp(s0 + alongM, 0, maxLen);
      const pt = trip.g.at(s);
      const pPrev = trip.g.at(Math.max(0, s - 2.0));
      const pNext = trip.g.at(Math.min(maxLen, s + 2.0));
      let tx = pNext.x - pPrev.x;
      let tz = pNext.z - pPrev.z;
      const tLen = Math.hypot(tx, tz);
      const rx = tLen > 0.01 ? tz / tLen : Math.cos(pt.yaw || 0);
      const rz = tLen > 0.01 ? -tx / tLen : -Math.sin(pt.yaw || 0);
      // Smoothly pull the first 7m from the climber's feet onto the route spline if standing off-axis
      const pull = clamp(1 - alongM / 7.5, 0, 1);
      const pullEase = pull * pull;
      const cx = pt.x + (ox - pt.x) * pullEase;
      const cz = pt.z + (oz - pt.z) * pullEase;
      const lx = cx - rx * halfW;
      const lz = cz - rz * halfW;
      const rxp = cx + rx * halfW;
      const rzp = cz + rz * halfW;
      const yc = safeY(cx, cz, pt.y);
      const yl = Math.max(yc, safeY(lx, lz, yc)) + 0.26;
      const yr = Math.max(yc, safeY(rxp, rzp, yc)) + 0.26;
      const slope = Math.hypot((safeY(cx + 1.2, cz, yc) - yc) / 1.2, (safeY(cx, cz + 1.2, yc) - yc) / 1.2);
      const matId = trip?.surface?.materialAt?.(cx, cz, yc, slope)?.id || 'snow';
      let hex = 0x22ecff; // firm snow = electric cyan
      if (matId === 'ice' || slope > 0.50) hex = 0xff4c62; // blue ice / steep edge = coral
      else if (slope > 0.28 || matId === 'scree') hex = 0xffb638; // steep effort = warm amber
      tmpColor.setHex(hex);
      const v0 = i * 2;
      scanPathPos[v0 * 3] = lx;
      scanPathPos[v0 * 3 + 1] = yl;
      scanPathPos[v0 * 3 + 2] = lz;
      scanPathPos[(v0 + 1) * 3] = rxp;
      scanPathPos[(v0 + 1) * 3 + 1] = yr;
      scanPathPos[(v0 + 1) * 3 + 2] = rzp;
      scanPathUv[v0 * 2] = 0;
      scanPathUv[v0 * 2 + 1] = alongM;
      scanPathUv[(v0 + 1) * 2] = 1;
      scanPathUv[(v0 + 1) * 2 + 1] = alongM;
      scanPathCol[v0 * 3] = tmpColor.r;
      scanPathCol[v0 * 3 + 1] = tmpColor.g;
      scanPathCol[v0 * 3 + 2] = tmpColor.b;
      scanPathCol[(v0 + 1) * 3] = tmpColor.r;
      scanPathCol[(v0 + 1) * 3 + 1] = tmpColor.g;
      scanPathCol[(v0 + 1) * 3 + 2] = tmpColor.b;
    }
    scanPathPosAttr.needsUpdate = true;
    scanPathUvAttr.needsUpdate = true;
    scanPathColAttr.needsUpdate = true;
    return true;
  }

  let lastStationCache = 0;

  function triggerScanWave(pos, yaw, stationM = NaN) {
    if (!pos || !Number.isFinite(pos[0]) || !Number.isFinite(pos[2])) return;
    const ox = pos[0];
    const oz = pos[2];
    const oy = safeY(ox, oz, pos[1] || 5400);
    // Surge Ghost of Tsushima Guiding Wind Ribbons into delicate sunlit spindrift for 4.2s
    windSurgeTimer = 4.2;
    scanState = { active: true, elapsed: 0, ox, oy, oz, count: 0, hasPath: false };
    lastScanRingUpdate = -1;
    updateScanRingGeometry(ox, oz, oy, 2.0);
    scanRingUniforms.uAlpha.value = 0.42;
    scanRingMesh.visible = true;
    // Never show arcade racing arrows or MMO vertical skybeams
    scanPathUniforms.uAlpha.value = 0.0;
    scanPathMesh.visible = false;
    scanPillarMesh.count = 0;
    scanPillarMesh.visible = false;
  }

  // ---------------------------------------------------------------------------
  // 3. Lhotse Face Visible Footholds, High-Vis Placed Pitons (+Spark/Ice Burst) & Climber Breath Vapor
  // ---------------------------------------------------------------------------
  let wallHoldsBuilt = false;
  let wallHoldsMesh = null;
  let wallHoldOrigin = null;

  function ensureWallHolds(wallFooting) {
    if (wallHoldsBuilt || !wallFooting?.ready || !Array.isArray(wallFooting.rows) || !wallFooting.rows.length) return;
    wallHoldsBuilt = true;
    const rows = wallFooting.rows;
    const count = rows.length * 2;
    const geo = ownGeo(new T.CircleGeometry(0.14, 10));
    geo.rotateX(-Math.PI / 2);
    const mat = ownMat(new T.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.24,
      side: T.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }));
    wallHoldsMesh = new T.InstancedMesh(geo, mat, count);
    let idx = 0;
    for (const row of rows) {
      for (const hold of [row.deep, row.high]) {
        if (!hold || !Number.isFinite(hold.x) || !Number.isFinite(hold.z)) continue;
        const hy = safeY(hold.x, hold.z, 6800) + 0.025;
        if (!wallHoldOrigin) wallHoldOrigin = [hold.x, hy, hold.z];
        dummy.position.set(hold.x, hy, hold.z);
        dummy.rotation.set(0, hold.kind === 'high' ? Math.PI / 4 : 0, 0);
        const sc = hold.kind === 'deep' ? 1.05 : 0.78;
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        wallHoldsMesh.setMatrixAt(idx, dummy.matrix);
        tmpColor.setHex(hold.kind === 'deep' ? 0x3f6e96 : 0x7b6a4e);
        wallHoldsMesh.setColorAt(idx, tmpColor);
        idx++;
      }
    }
    wallHoldsMesh.count = idx;
    wallHoldsMesh.instanceMatrix.needsUpdate = true;
    if (wallHoldsMesh.instanceColor) wallHoldsMesh.instanceColor.needsUpdate = true;
    wallHoldsMesh.renderOrder = 3;
    wallHoldsMesh.visible = false;
    root.add(wallHoldsMesh);
  }

  // Grounded Brushed-Steel Ice Screw & Matte Burgundy Dyneema Runner (1 InstancedMesh: +0 draw calls!)
  const PITON_POOL = 16;
  const pitonGeo = ownGeo(mergeColoredGeos(T, [
    {
      // Forged brushed-steel shaft driven deep into snow/ice
      geo: new T.CylinderGeometry(0.022, 0.008, 0.36, 6),
      matrix: new T.Matrix4().makeTranslation(0, 0.04, 0),
      color: 0xc8d2dc,
    },
    {
      // Compact forged steel hanger & carabiner eye
      geo: new T.BoxGeometry(0.115, 0.038, 0.038),
      matrix: new T.Matrix4().compose(
        new T.Vector3(0.032, 0.20, 0),
        new T.Quaternion().setFromEuler(new T.Euler(0, 0, -0.18)),
        new T.Vector3(1, 1, 1)
      ),
      color: 0x9aa8b6,
    },
    {
      // Matte expedition burgundy Dyneema runner loop hanging naturally from hanger
      geo: new T.TorusGeometry(0.088, 0.015, 6, 12),
      matrix: new T.Matrix4().compose(
        new T.Vector3(0.082, 0.12, 0),
        new T.Quaternion().setFromEuler(new T.Euler(0, 0.22, 0.26)),
        new T.Vector3(0.56, 1.38, 0.62)
      ),
      color: 0x9c2c24,
    },
    {
      // Flush steel washer collar seated tight on ice surface
      geo: new T.TorusGeometry(0.068, 0.012, 6, 12),
      matrix: new T.Matrix4().compose(
        new T.Vector3(0, 0.028, 0),
        new T.Quaternion().setFromEuler(new T.Euler(Math.PI * 0.5, 0, 0)),
        new T.Vector3(1, 1, 1)
      ),
      color: 0x7e8c98,
    },
  ]));
  const pitonMat = ownMat(new T.MeshStandardMaterial({
    vertexColors: true,
    emissive: 0x000000,
    emissiveIntensity: 0,
    metalness: 0.62,
    roughness: 0.38,
  }));
  const pitonMesh = new T.InstancedMesh(pitonGeo, pitonMat, PITON_POOL);
  pitonMesh.count = 0;
  pitonMesh.frustumCulled = false;
  pitonMesh.renderOrder = 4;
  root.add(pitonMesh);
  let pitonCount = 0;

  // 16-Particle Metallic Spark & Ice-Chip Burst on Piton Placement (+1 draw call, visible 0.65s only!)
  const PITON_BURST_POOL = 16;
  const pitonBurstGeo = ownGeo(new T.OctahedronGeometry(0.042, 0));
  const pitonBurstMat = ownMat(new T.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.88,
    blending: T.AdditiveBlending,
    depthWrite: false,
    fog: false,
  }));
  const pitonBurstMesh = new T.InstancedMesh(pitonBurstGeo, pitonBurstMat, PITON_BURST_POOL);
  pitonBurstMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  pitonBurstMesh.frustumCulled = false;
  pitonBurstMesh.visible = false;
  pitonBurstMesh.renderOrder = 6;
  const pitonBurstPalette = [0xfff5b0, 0xc8f6ff, 0xffba42, 0xffffff];
  const pitonBurstParts = Array.from({ length: PITON_BURST_POOL }, (_, i) => {
    tmpColor.setHex(pitonBurstPalette[i % pitonBurstPalette.length]);
    pitonBurstMesh.setColorAt(i, tmpColor);
    return { vx: 0, vy: 0, vz: 0, spin: 8 + (i % 5) * 3.5, scale0: 0.65 + (i % 4) * 0.20 };
  });
  if (pitonBurstMesh.instanceColor) pitonBurstMesh.instanceColor.needsUpdate = true;
  root.add(pitonBurstMesh);
  const pitonBurstState = { active: false, elapsed: 0, ox: 0, oy: 0, oz: 0 };

  function addPlacedPiton(pos, yaw = NaN, stationMOrOpts = null) {
    if (!pos || !Number.isFinite(pos[0]) || !Number.isFinite(pos[2]) || pitonCount >= PITON_POOL) return;
    const silent = stationMOrOpts === true || Boolean(stationMOrOpts && typeof stationMOrOpts === 'object' && stationMOrOpts.silent);
    const py = safeY(pos[0], pos[2], pos[1] || 6800);
    const pYaw = Number.isFinite(yaw) ? yaw : pitonCount * 1.1;
    dummy.position.set(pos[0], py - 0.08, pos[2]);
    dummy.rotation.set(0.10, pYaw, 0.08);
    dummy.scale.set(0.72, 0.72, 0.72);
    dummy.updateMatrix();
    pitonMesh.setMatrixAt(pitonCount, dummy.matrix);
    pitonCount++;
    pitonMesh.count = pitonCount;
    pitonMesh.instanceMatrix.needsUpdate = true;

    if (!silent) {
      pitonBurstState.active = true;
      pitonBurstState.elapsed = 0;
      pitonBurstState.ox = pos[0];
      pitonBurstState.oy = py + 0.24;
      pitonBurstState.oz = pos[2];
      for (let i = 0; i < PITON_BURST_POOL; i++) {
        const ang = (i / PITON_BURST_POOL) * Math.PI * 2 + (i % 3) * 0.27;
        const horiz = 1.65 + (i % 5) * 0.58;
        const part = pitonBurstParts[i];
        part.vx = Math.cos(ang) * horiz;
        part.vy = 2.1 + (i % 4) * 0.68;
        part.vz = Math.sin(ang) * horiz;
      }
      pitonBurstMat.opacity = 0.98;
      pitonBurstMesh.visible = true;
    }
  }

  // 3b. Climber Sub-Zero Breath Vapor Puffs (+1 InstancedMesh draw call, 16 soft frost condensation wisps!)
  const BREATH_POOL = 16;
  const breathTex = ownTex(makeBreathWispTexture(T));
  const breathGeo = ownGeo(new T.PlaneGeometry(1, 1));
  const breathAttrArr = new Float32Array(BREATH_POOL * 2); // [alpha, warmth]
  const breathAttr = new T.InstancedBufferAttribute(breathAttrArr, 2);
  breathAttr.setUsage(T.DynamicDrawUsage);
  breathGeo.setAttribute('aBreath', breathAttr);
  const breathUniforms = { tPuff: { value: breathTex } };
  const breathMat = ownMat(new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: breathUniforms,
    vertexShader: `
      attribute vec2 aBreath;
      varying vec2 vUv;
      varying vec2 vBreath;
      void main() {
        vUv = uv;
        vBreath = aBreath;
        vec4 lp = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          lp = instanceMatrix * lp;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * lp;
      }
    `,
    fragmentShader: `
      uniform sampler2D tPuff;
      varying vec2 vUv;
      varying vec2 vBreath;
      void main() {
        if (vBreath.x < 0.008) discard;
        vec4 s = texture2D(tPuff, vUv);
        float a = s.a * vBreath.x;
        if (a < 0.008) discard;
        vec3 frostCol = mix(vec3(0.86, 0.93, 1.0), vec3(1.0, 0.88, 0.68), vBreath.y);
        gl_FragColor = vec4(frostCol * s.rgb, clamp(a, 0.0, 0.72));
      }
    `,
  }));
  const breathMesh = new T.InstancedMesh(breathGeo, breathMat, BREATH_POOL);
  breathMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  breathMesh.frustumCulled = false;
  breathMesh.visible = false;
  breathMesh.renderOrder = 6;
  root.add(breathMesh);
  const breathPuffs = Array.from({ length: BREATH_POOL }, () => ({
    active: false, age: 0, life: 1.35,
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    rot: 0, rotSpd: 0, baseAlpha: 0.45, warmth: 0,
  }));
  let breathCursor = 0;
  let breathPhaseClock = 0;
  let breathEmitTimer = 0;
  let inferredYaw = 0;
  let prevPosX = NaN;
  let prevPosZ = NaN;
  let prevPosY = NaN;

  // ---------------------------------------------------------------------------
  // 4. Grounded Cairns, Lantern Wonders, Organic Amber Shelter Auras,
  //    2.4m Prayer-Flag Arches (+Golden Dawn Beacon) & GPU Cloth-Wave Summit Flags
  // ---------------------------------------------------------------------------
  const markersGroup = new T.Group();
  markersGroup.name = 'ascent-world-markers';
  root.add(markersGroup);

  const prayerTex = ownTex(makePrayerFlagTexture(T));
  const summitFlagTex = ownTex(makeSummitFlagTexture(T));
  const warmGlowTex = ownTex(makeRadialSpriteTexture(T, [
    [0.0, 'rgba(255, 250, 224, 1.0)'],
    [0.28, 'rgba(255, 210, 118, 0.82)'],
    [0.65, 'rgba(255, 148, 46, 0.28)'],
    [1.0, 'rgba(255, 130, 32, 0.0)'],
  ], 64, true));

  // Shared GPU Cloth-Wave Uniforms for Prayer-Flag Arches, Cairn Ribbons & Summit Pennant (+0 draw calls!)
  const flagWaveUniforms = { uTime: { value: 0 }, uWind: { value: 14.0 } };

  // Grounded Himalayan slate cairn stones
  const cairnStoneGeo = ownGeo(new T.DodecahedronGeometry(0.44, 0));
  const cairnStoneMat = ownMat(new T.MeshStandardMaterial({ color: 0x565c62, roughness: 0.94, metalness: 0.04 }));
  const cairnStakeGeo = ownGeo(new T.CylinderGeometry(0.022, 0.032, 1.05, 6));
  const cairnRibbonGeo = ownGeo(new T.PlaneGeometry(0.54, 0.21, 8, 2));
  const glowSpriteGeo = ownGeo(new T.PlaneGeometry(1, 1));

  // Grounded Wonder Expedition Lantern parts (rests solidly on low alpine stone pedestal at y = groundY + 0.35)
  const lanternBaseGeo = ownGeo(new T.CylinderGeometry(0.17, 0.20, 0.06, 10));
  const lanternGlassGeo = ownGeo(new T.CylinderGeometry(0.135, 0.145, 0.24, 10));
  const lanternCapGeo = ownGeo(new T.ConeGeometry(0.19, 0.10, 10));
  const lanternIronMat = ownMat(new T.MeshStandardMaterial({ color: 0x2d2926, roughness: 0.72, metalness: 0.55 }));
  const lanternGlassMat = ownMat(new T.MeshStandardMaterial({
    color: 0xffd078,
    emissive: 0xff9828,
    emissiveIntensity: 1.5,
    roughness: 0.24,
    metalness: 0.08,
  }));

  // Organic Warm Glowing Amber Leeward-Rock Shelter Aura (replaces flat jagged cyan ring 1-for-1: +0 net draw calls!)
  const shelterAuraGeo = ownGeo(new T.SphereGeometry(2.65, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.48));
  shelterAuraGeo.scale(1.0, 0.56, 1.0);
  const shelterAuraUniforms = { uTime: { value: 0 }, uIntensity: { value: 0 } };
  const shelterAuraMat = ownMat(new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    uniforms: shelterAuraUniforms,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime, uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        if (uIntensity < 0.008) discard;
        vec3 vDir = normalize(cameraPosition - vWorldPos);
        float softEdge = pow(abs(dot(normalize(vNormalW), vDir)), 1.35);
        float domeFade = smoothstep(0.0, 0.26, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
        float warmthWave = 0.82 + 0.18 * sin(vUv.y * 14.0 - uTime * 2.6 + vWorldPos.x * 0.7);
        float hearthPulse = 0.86 + 0.14 * sin(uTime * 3.8 + vWorldPos.z * 0.5);
        vec3 col = mix(vec3(1.0, 0.48, 0.14), vec3(1.0, 0.82, 0.42), smoothstep(0.15, 0.85, softEdge));
        float alpha = softEdge * domeFade * warmthWave * hearthPulse * uIntensity * 0.42;
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.65));
      }
    `,
  }));

  // 2.4m Tibetan Prayer-Flag Arch parts + GPU Cloth-Wave Vertex Shader
  const archPoleGeo = ownGeo(new T.CylinderGeometry(0.038, 0.054, 2.4, 8));
  const archFinialGeo = ownGeo(new T.SphereGeometry(0.062, 8, 6));
  const archPoleMat = ownMat(new T.MeshStandardMaterial({ color: 0x3b3129, roughness: 0.84, metalness: 0.16 }));
  const brassMat = ownMat(new T.MeshStandardMaterial({ color: 0xd9a848, roughness: 0.38, metalness: 0.78 }));
  const upperBannerGeo = ownGeo(makeCatenaryBannerGeometry(T, 3.85, 0.54, 0.24, 18, 3));
  const lowerBannerGeo = ownGeo(makeCatenaryBannerGeometry(T, 3.75, 0.44, 0.32, 18, 3));
  const bannerMat = ownMat(new T.MeshBasicMaterial({
    map: prayerTex,
    transparent: true,
    alphaTest: 0.14,
    side: T.DoubleSide,
  }));
  bannerMat.customProgramCacheKey = () => 'everest-prayer-banner-cloth-v2';
  bannerMat.onBeforeCompile = (sh) => {
    sh.uniforms.uFlagTime = flagWaveUniforms.uTime;
    sh.uniforms.uFlagWind = flagWaveUniforms.uWind;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uFlagTime, uFlagWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float hang = clamp(1.0 - uv.y, 0.0, 1.0);
        float worldPhase = modelMatrix[3].x * 0.13 + modelMatrix[3].z * 0.17;
        float wSpd = 5.4 + uFlagWind * 0.28;
        float amp = 0.34 + uFlagWind * 0.022;
        float w1 = sin(uv.x * 16.0 - uFlagTime * wSpd + worldPhase) * 0.115;
        float w2 = sin(uv.x * 31.0 - uFlagTime * (wSpd * 1.55) + hang * 3.1 + worldPhase) * 0.042;
        transformed.z += (w1 + w2) * hang * hang * amp;
        transformed.y += sin(uv.x * 11.5 - uFlagTime * (wSpd * 0.82) + worldPhase) * 0.022 * hang;`);
  };

  // Active Act Goal Golden Dawn Light-Shaft Beacon (+1 draw call, shared across all Acts!)
  const goalBeaconGeo = ownGeo(new T.CylinderGeometry(0.46, 1.48, 46.0, 14, 1, true));
  goalBeaconGeo.translate(0, 23.0, 0);
  const goalBeaconUniforms = { uTime: { value: 0 }, uAlpha: { value: 0 } };
  const goalBeaconMat = ownMat(new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    fog: false,
    uniforms: goalBeaconUniforms,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime, uAlpha;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        if (uAlpha < 0.006) discard;
        vec3 vDir = normalize(cameraPosition - vWorldPos);
        float core = pow(abs(dot(normalize(vNormalW), vDir)), 1.55);
        float vert = smoothstep(0.0, 0.07, vUv.y) * pow(1.0 - vUv.y, 1.85);
        float motes = 0.82 + 0.18 * sin(vUv.y * 28.0 - uTime * 1.65) * sin(vUv.x * 18.85 + uTime * 0.75);
        vec3 col = mix(vec3(1.0, 0.76, 0.34), vec3(1.0, 0.96, 0.82), pow(core, 1.4) * (1.0 - vUv.y * 0.55));
        float alpha = core * vert * motes * uAlpha * 0.56;
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.72));
      }
    `,
  }));
  const goalBeaconMesh = new T.Mesh(goalBeaconGeo, goalBeaconMat);
  goalBeaconMesh.name = 'active-act-goal-golden-beacon';
  goalBeaconMesh.frustumCulled = false;
  goalBeaconMesh.visible = false;
  goalBeaconMesh.renderOrder = 4;
  root.add(goalBeaconMesh);

  // Custom Planted Summit Flag (2.45m pole + 512x256 crimson-gold pennant + GPU travelling cloth wave!)
  const carbonPoleGeo = ownGeo(new T.CylinderGeometry(0.028, 0.038, 1.0, 8));
  const carbonPoleMat = ownMat(new T.MeshStandardMaterial({ color: 0x23282e, roughness: 0.52, metalness: 0.62 }));
  const iceAxeHeadGeo = ownGeo(new T.BoxGeometry(0.32, 0.055, 0.042));
  const iceAxeSteelMat = ownMat(new T.MeshStandardMaterial({ color: 0x87939e, roughness: 0.28, metalness: 0.86 }));
  const summitFlagClothGeo = ownGeo(new T.PlaneGeometry(1.56, 0.78, 16, 4));
  const trailFlagClothGeo = ownGeo(new T.PlaneGeometry(0.98, 0.50, 12, 3));
  const customFlagMat = ownMat(new T.MeshBasicMaterial({
    map: summitFlagTex,
    transparent: true,
    alphaTest: 0.18,
    side: T.DoubleSide,
  }));
  customFlagMat.customProgramCacheKey = () => 'everest-summit-flag-cloth-v2';
  customFlagMat.onBeforeCompile = (sh) => {
    sh.uniforms.uFlagTime = flagWaveUniforms.uTime;
    sh.uniforms.uFlagWind = flagWaveUniforms.uWind;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uFlagTime, uFlagWind;\nvarying float vClothCrest;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float pin = clamp(uv.x, 0.0, 1.0);
        float wSpd = 6.2 + uFlagWind * 0.36;
        float amp = 0.44 + uFlagWind * 0.026;
        float w1 = sin(pin * 10.8 - uFlagTime * wSpd) * 0.145;
        float w2 = sin(pin * 21.0 - uFlagTime * (wSpd * 1.62) + uv.y * 2.4) * 0.048;
        transformed.z += (w1 + w2) * pin * pin * amp;
        transformed.y += cos(pin * 8.2 - uFlagTime * (wSpd * 0.86)) * 0.036 * pin;
        transformed.x -= abs(w1) * 0.14 * pin * pin;
        vClothCrest = clamp(0.5 + (w1 + w2) * 3.2 * pin, 0.0, 1.0);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vClothCrest;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= mix(0.84, 1.14, vClothCrest);`);
  };
  const summitGlintMat = ownMat(new T.SpriteMaterial({
    map: warmGlowTex,
    color: 0xffe49c,
    transparent: true,
    opacity: 0.55,
    blending: T.AdditiveBlending,
    depthWrite: false,
  }));

  const cairnNodes = new Map();
  const wonderNodes = [];
  const shelterNodes = [];
  const archNodes = [];
  const customFlagNodes = [];

  function clearMarkers() {
    while (markersGroup.children.length) markersGroup.remove(markersGroup.children[0]);
    cairnNodes.clear();
    wonderNodes.length = 0;
    shelterNodes.length = 0;
    archNodes.length = 0;
  }

  function syncMarkers(markers) {
    if (!markers) return;
    clearMarkers();

    // Grounded Asynchronous Climber Cairns (7-slab irregular Himalayan flat mani-stone pile + weathered stake + prayer ribbon)
    for (const c of markers.cairns || []) {
      if (!Number.isFinite(c.x) || !Number.isFinite(c.z)) continue;
      const g = new T.Group();
      const y = safeY(c.x, c.z, c.y || 5400);
      g.position.set(c.x, y - 0.08, c.z);
      const slabs = [
        [0, 0.11, 0, 1.38, 0.28, 1.16, 0.25],
        [-0.22, 0.09, 0.18, 0.88, 0.24, 0.78, 1.1],
        [0.24, 0.10, -0.14, 0.82, 0.22, 0.74, 2.2],
        [0.02, 0.27, -0.02, 1.06, 0.23, 0.94, 0.85],
        [-0.03, 0.42, 0.02, 0.80, 0.20, 0.72, 1.75],
        [0.01, 0.55, -0.01, 0.58, 0.17, 0.54, 2.6],
        [0, 0.66, 0, 0.36, 0.14, 0.34, 0.5],
      ];
      for (let s = 0; s < slabs.length; s++) {
        const [sx, sy, sz, rx, ry, rz, rot] = slabs[s];
        const rock = new T.Mesh(cairnStoneGeo, cairnStoneMat);
        rock.position.set(sx, sy, sz);
        rock.scale.set(rx, ry, rz);
        rock.rotation.set(0.05 * (s % 2 ? 1 : -1), rot, 0.04 * ((s % 3) - 1));
        rock.castShadow = s < 4;
        rock.receiveShadow = true;
        g.add(rock);
      }

      const stake = new T.Mesh(cairnStakeGeo, archPoleMat);
      stake.position.set(0.14, 0.46, 0);
      stake.rotation.z = -0.10;
      const ribbon = new T.Mesh(cairnRibbonGeo, bannerMat);
      ribbon.position.set(0.42, 0.82, 0);

      const emberMat = ownMat(new T.MeshBasicMaterial({
        map: warmGlowTex,
        color: c.liked ? 0xfff0a4 : 0xffca74,
        transparent: true,
        opacity: c.liked ? 0.52 : 0.24,
        blending: T.AdditiveBlending,
        depthWrite: false,
        side: T.DoubleSide,
      }));
      const ember = new T.Mesh(glowSpriteGeo, emberMat);
      ember.position.set(0, 0.78, 0);
      const emberScale = c.liked ? 0.56 : 0.38;
      ember.scale.set(emberScale, emberScale, emberScale);

      g.add(stake, ribbon, ember);
      markersGroup.add(g);
      cairnNodes.set(c.id, { group: g, ember, emberMat, ribbon, x: c.x, z: c.z, liked: Boolean(c.liked) });
    }

    // Grounded Wonders / Relics — understated low stone marker + tiny brass survey tag (zero arcade glowing orbs!)
    const wList = markers.wonders || markers.relics || [];
    for (const w of wList) {
      if (!Number.isFinite(w.x) || !Number.isFinite(w.z)) continue;
      const y = safeY(w.x, w.z, w.y || 5600);
      const g = new T.Group();
      g.position.set(w.x, y - 0.06, w.z);

      const pedMain = new T.Mesh(cairnStoneGeo, cairnStoneMat);
      pedMain.position.set(0, 0.08, 0);
      pedMain.scale.set(0.76, 0.26, 0.72);
      pedMain.receiveShadow = true;
      const lBase = new T.Mesh(lanternBaseGeo, lanternIronMat);
      lBase.position.y = 0.20;
      lBase.scale.set(0.65, 0.65, 0.65);

      const haloMat = ownMat(new T.MeshBasicMaterial({
        map: warmGlowTex,
        color: 0xffd280,
        transparent: true,
        opacity: 0.0,
        blending: T.AdditiveBlending,
        depthWrite: false,
        side: T.DoubleSide,
      }));
      const halo = new T.Mesh(glowSpriteGeo, haloMat);
      halo.position.y = 0.34;
      halo.scale.set(0.38, 0.38, 0.38);

      g.add(pedMain, lBase, halo);
      markersGroup.add(g);
      wonderNodes.push({ group: g, halo, haloMat, x: w.x, z: w.z, id: w.id });
    }

    // Warm Organic Amber Leeward-Rock Shelter Auras
    for (const sh of markers.shelters || []) {
      if (!Number.isFinite(sh.x) || !Number.isFinite(sh.z)) continue;
      const y = safeY(sh.x, sh.z, sh.y || 7800);
      const aura = new T.Mesh(shelterAuraGeo, shelterAuraMat);
      aura.position.set(sh.x, y - 0.16, sh.z);
      aura.visible = false;
      aura.renderOrder = 3;
      markersGroup.add(aura);
      shelterNodes.push({ mesh: aura, x: sh.x, y, z: sh.z });
    }

    // Act Goal 2.4m Tibetan Prayer-Flag Arches (at summit, offset cleanly to rear-left flank so it never blocks face or summit pennant!)
    for (const ms of markers.milestones || []) {
      if (!Number.isFinite(ms.x) || !Number.isFinite(ms.z)) continue;
      const isSummitArch = Boolean(ms.id === 'act5' || (Number.isFinite(ms.stationM) && ms.stationM >= 14500));
      const g = new T.Group();
      const yaw = Number.isFinite(ms.yaw) ? ms.yaw : 0;
      const cx0 = Math.cos(yaw), sx0 = Math.sin(yaw);
      const ax = isSummitArch ? (ms.x - cx0 * 3.1 - sx0 * 1.8) : ms.x;
      const az = isSummitArch ? (ms.z + sx0 * 3.1 - cx0 * 1.8) : ms.z;
      const yC = safeY(ax, az, ms.y || 5600);
      g.position.set(ax, yC, az);
      g.rotation.y = isSummitArch ? (yaw + 0.52) : yaw;
      if (isSummitArch) g.scale.setScalar(0.76);

      const halfSpan = isSummitArch ? 1.45 : 1.92;
      const cx = Math.cos(g.rotation.y), sx = Math.sin(g.rotation.y);
      const wxL = ax - cx * halfSpan, wzL = az + sx * halfSpan;
      const wxR = ax + cx * halfSpan, wzR = az - sx * halfSpan;
      const dyL = clamp(safeY(wxL, wzL, yC) - yC, -1.2, 1.2);
      const dyR = clamp(safeY(wxR, wzR, yC) - yC, -1.2, 1.2);
      const topY = Math.max(dyL, dyR, 0) + (isSummitArch ? 1.95 : 2.4);

      const hL = Math.max(1.9, topY - (dyL - 0.18));
      const pL = new T.Mesh(archPoleGeo, archPoleMat);
      pL.scale.set(isSummitArch ? 0.68 : 1, hL / 2.4, isSummitArch ? 0.68 : 1);
      pL.position.set(-halfSpan, (dyL - 0.18) + hL * 0.5, 0);
      const capL = new T.Mesh(archFinialGeo, brassMat);
      capL.position.set(-halfSpan, topY + 0.03, 0);
      const rockL = new T.Mesh(cairnStoneGeo, cairnStoneMat);
      rockL.position.set(-halfSpan, dyL + 0.14, 0);
      rockL.scale.set(0.82, 0.50, 0.78);

      const hR = Math.max(1.9, topY - (dyR - 0.18));
      const pR = new T.Mesh(archPoleGeo, archPoleMat);
      pR.scale.set(isSummitArch ? 0.68 : 1, hR / 2.4, isSummitArch ? 0.68 : 1);
      pR.position.set(halfSpan, (dyR - 0.18) + hR * 0.5, 0);
      const capR = new T.Mesh(archFinialGeo, brassMat);
      capR.position.set(halfSpan, topY + 0.03, 0);
      const rockR = new T.Mesh(cairnStoneGeo, cairnStoneMat);
      rockR.position.set(halfSpan, dyR + 0.14, 0);
      rockR.scale.set(0.82, 0.50, 0.78);

      const flagTop = new T.Mesh(upperBannerGeo, bannerMat);
      flagTop.position.set(0, topY - 0.28, 0);
      const flagLow = new T.Mesh(lowerBannerGeo, bannerMat);
      flagLow.position.set(0, topY - 0.80, 0);

      g.add(pL, capL, rockL, pR, capR, rockR, flagTop, flagLow);
      markersGroup.add(g);
      archNodes.push({
        id: ms.id || null,
        stationM: Number.isFinite(ms.stationM) ? ms.stationM : 0,
        group: g,
        flagTop,
        flagLow,
        x: ax,
        y: yC,
        z: az,
        topY,
      });
    }

    // Sync any pre-existing pitons without triggering spark burst
    for (const pt of markers.pitons || []) {
      if (pt?.pos) addPlacedPiton(pt.pos, pt.yaw, { silent: true });
    }
  }

  function setCairnLiked(id) {
    const node = cairnNodes.get(id);
    if (!node) return;
    node.liked = true;
    node.emberMat.color.setHex(0xfff3b0);
    node.emberMat.opacity = 0.85;
    node.ember.scale.set(0.95, 0.95, 0.95);
  }

  function addCustomFlag(pos, isSummit = false, facingYaw = 0, customMessage = '') {
    if (!pos || !Number.isFinite(pos[0]) || !Number.isFinite(pos[2])) return;
    if (isSummit) {
      for (let i = customFlagNodes.length - 1; i >= 0; i--) {
        if (customFlagNodes[i].isSummit) {
          root.remove(customFlagNodes[i].group);
          customFlagNodes.splice(i, 1);
        }
      }
    }
    const g = new T.Group();
    const groundY = safeY(pos[0], pos[2], pos[1] || 8848);
    const y = isSummit ? Math.max(groundY, Number.isFinite(pos[1]) ? pos[1] - 0.08 : groundY) : groundY;
    g.position.set(pos[0], y, pos[2]);
    // Orient broadside facing the viewer camera so the vivid crimson-and-gold pennant reads clearly in 3D
    g.rotation.y = Number.isFinite(facingYaw) ? facingYaw + Math.PI : 0;

    // Grounded alpine stone base anchoring the pole
    const baseA = new T.Mesh(cairnStoneGeo, cairnStoneMat);
    baseA.position.set(0, 0.14, 0);
    baseA.scale.set(0.76, 0.44, 0.72);
    const baseB = new T.Mesh(cairnStoneGeo, cairnStoneMat);
    baseB.position.set(0.20, 0.10, 0.14);
    baseB.scale.set(0.48, 0.34, 0.46);
    const baseC = new T.Mesh(cairnStoneGeo, cairnStoneMat);
    baseC.position.set(-0.18, 0.10, -0.14);
    baseC.scale.set(0.46, 0.34, 0.44);

    // Heroic 2.45m carbon/ice-axe summit pole (or 1.7m trail marker pole)
    const h = isSummit ? 2.45 : 1.7;
    const pole = new T.Mesh(carbonPoleGeo, carbonPoleMat);
    pole.scale.set(1, h, 1);
    pole.position.y = h * 0.5;

    const axeHead = new T.Mesh(iceAxeHeadGeo, iceAxeSteelMat);
    axeHead.position.set(0, h + 0.01, 0);
    axeHead.rotation.z = -0.12;
    const collar = new T.Mesh(archFinialGeo, brassMat);
    collar.position.set(0, h - 0.04, 0);
    collar.scale.set(0.85, 0.6, 0.85);

    // Pivot at the pole hoist edge so the pennant waves naturally from the pole
    const clothPivot = new T.Group();
    clothPivot.position.set(0, h - (isSummit ? 0.42 : 0.30), 0);
    const clothGeo = isSummit ? summitFlagClothGeo : trailFlagClothGeo;
    const clothW = isSummit ? 1.56 : 0.98;
    let flagMat = customFlagMat;
    if (isSummit && customMessage && String(customMessage).trim()) {
      const customTex = ownTex(makeSummitFlagTexture(T, String(customMessage).trim()));
      flagMat = ownMat(customFlagMat.clone());
      flagMat.map = customTex;
      flagMat.needsUpdate = true;
    }
    const cloth = new T.Mesh(clothGeo, flagMat);
    cloth.position.set(clothW * 0.5, 0, 0);
    clothPivot.add(cloth);

    g.add(baseA, baseB, baseC, pole, axeHead, collar, clothPivot);
    if (isSummit) {
      const glint = new T.Sprite(summitGlintMat);
      glint.position.set(0, h + 0.02, 0);
      glint.scale.set(0.68, 0.68, 1);
      g.add(glint);
    }
    g.frustumCulled = false;
    g.traverse((obj) => {
      obj.frustumCulled = false;
      if (obj.isMesh || obj.isSprite) obj.renderOrder = 5;
    });
    root.add(g);
    customFlagNodes.push({ group: g, clothPivot, isSummit: Boolean(isSummit), phase: customFlagNodes.length * 1.1 });
  }

  // ---------------------------------------------------------------------------
  // 5. Act 4 Pre-Dawn "Headlamp Star-River" (36 glowing headlamps, 1 InstancedMesh draw call!)
  // ---------------------------------------------------------------------------
  const STAR_COUNT = 36;
  const starTex = ownTex(makeRadialSpriteTexture(T, [
    [0.0, 'rgba(255,255,255,1.0)'],
    [0.12, 'rgba(255,252,235,0.96)'],
    [0.28, 'rgba(255,220,136,0.68)'],
    [0.56, 'rgba(255,152,48,0.20)'],
    [1.0, 'rgba(255,130,32,0.0)'],
  ], 128, true));
  const starGeo = ownGeo(new T.PlaneGeometry(1.0, 1.0));
  const starMat = ownMat(new T.MeshBasicMaterial({
    map: starTex,
    color: new T.Color(1.68, 1.28, 0.66),
    transparent: true,
    opacity: 0,
    blending: T.AdditiveBlending,
    depthTest: true,
    depthWrite: false,
    fog: false,
    side: T.DoubleSide,
  }));
  const starRiverMesh = new T.InstancedMesh(starGeo, starMat, STAR_COUNT);
  starRiverMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  starRiverMesh.frustumCulled = false;
  starRiverMesh.visible = false;
  starRiverMesh.renderOrder = 4;
  root.add(starRiverMesh);

  const STAR_START_M = 12735;
  const STAR_END_M = 14480;
  const starPalette = [0xfff6db, 0xffe39a, 0xffd274, 0xffbe54];
  const starOffsets = Array.from({ length: STAR_COUNT }, (_, i) => {
    const u = i / STAR_COUNT;
    const s = STAR_START_M + Math.pow(u, 1.25) * (STAR_END_M - STAR_START_M);
    tmpColor.setHex(starPalette[i % starPalette.length]);
    starRiverMesh.setColorAt(i, tmpColor);
    return {
      s,
      side: Math.sin(i * 1.15) * 7.5 + Math.cos(i * 0.45) * 4.0,
      phase: i * 1.37,
      speed: 0.38 + (i % 5) * 0.07,
    };
  });
  if (starRiverMesh.instanceColor) starRiverMesh.instanceColor.needsUpdate = true;

  // ---------------------------------------------------------------------------
  // 6. Distant Avalanche Powder Plume (1 InstancedMesh draw call)
  // ---------------------------------------------------------------------------
  const AVAL_COUNT = 24;
  const avalTex = ownTex(makeRadialSpriteTexture(T, [
    [0, 'rgba(242, 248, 255, 0.85)'],
    [0.45, 'rgba(220, 234, 248, 0.48)'],
    [1, 'rgba(200, 220, 240, 0.0)'],
  ]));
  const avalGeo = ownGeo(new T.PlaneGeometry(1, 1));
  const avalMat = ownMat(new T.MeshBasicMaterial({
    map: avalTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: T.DoubleSide,
  }));
  const avalMesh = new T.InstancedMesh(avalGeo, avalMat, AVAL_COUNT);
  avalMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  avalMesh.frustumCulled = false;
  avalMesh.visible = false;
  root.add(avalMesh);

  let avalState = { active: false, elapsed: 0, ox: 0, oy: 0, oz: 0 };
  const avalSeeds = Array.from({ length: AVAL_COUNT }, (_, i) => ({
    dx: (Math.sin(i * 4.7) * 0.5) * 42,
    dz: (Math.cos(i * 3.3) * 0.5) * 42,
    fallSpeed: 12 + (i % 6) * 4.2,
    size0: 14 + (i % 5) * 5,
    delay: (i / AVAL_COUNT) * 1.4,
  }));

  function triggerAvalanche(originPos) {
    if (!originPos || !Number.isFinite(originPos[0])) return;
    // Offset slightly upslope/distant so it plays as a dramatic sweeping powder cascade on the nearby wall
    const ox = originPos[0] + 135;
    const oz = originPos[2] - 115;
    const oy = safeY(ox, oz, (originPos[1] || 5700) + 120) + 65;
    avalState = { active: true, elapsed: 0, ox, oy, oz };
    avalMesh.visible = true;
  }

  // ---------------------------------------------------------------------------
  // Main Per-Frame Update (Zero per-frame allocations!)
  // ---------------------------------------------------------------------------
  function update({
    dt = 0,
    pos,
    yaw,
    camera,
    zoom = 4.4,
    solarHour = 7.5,
    ascentState = null,
    flyoverActive = false,
    descentMode = 'walk',
    wallFooting = null,
    windMps,
    speedMps,
    tempC,
    moving,
  } = {}) {
    if (disposed || !pos) return;
    const step = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    clock += step;

    const px = pos[0];
    const py = Number.isFinite(pos[1]) ? pos[1] : 5400;
    const pz = pos[2];
    const walkMode = descentMode === 'walk';
    const isNight = solarHour < 5.75 || solarHour > 18.6 || ascentState?.act?.id === 'act4';
    const gustActive = ascentState?.gust?.state === 'warning' || ascentState?.gust?.state === 'active';
    const effWind = Number.isFinite(windMps) ? windMps : (gustActive ? 24 : 13);

    // Infer facing yaw, speed & climbing grade safely when optional params aren't provided
    let effSpeed = Number.isFinite(speedMps) ? speedMps : 0;
    let climbSlope = 0;
    if (Number.isFinite(prevPosX) && step > 0.0001) {
      const dx = px - prevPosX;
      const dy = py - prevPosY;
      const dz = pz - prevPosZ;
      const horiz = Math.hypot(dx, dz);
      if (!Number.isFinite(speedMps)) effSpeed = horiz / step;
      if (horiz > 0.006 && horiz < 12) {
        climbSlope = dy / horiz;
        inferredYaw = Math.atan2(dx, dz);
      }
    }
    prevPosX = px;
    prevPosY = py;
    prevPosZ = pz;

    let effYaw = Number.isFinite(yaw) ? yaw : inferredYaw;
    if (!Number.isFinite(yaw) && effSpeed < 0.08 && camera) {
      camera.getWorldDirection(tmpCamDir);
      effYaw = Math.atan2(tmpCamDir.x, tmpCamDir.z);
    }
    const effMoving = typeof moving === 'boolean' ? moving : effSpeed > 0.18;

    const curStationM = Number.isFinite(ascentState?.stationM) ? ascentState.stationM : lastStationCache;
    lastStationCache = curStationM;
    const activeGoalM = Number.isFinite(ascentState?.act?.goalM) ? ascentState.act.goalM : curStationM + 52;

    // Drive shared GPU cloth-wave shader uniforms on Summit Flag & Prayer-Flag Arches
    flagWaveUniforms.uTime.value = clock;
    flagWaveUniforms.uWind.value = effWind;

    // 1. Expedition Route Ribbon (ONLY visible during flyover or high-altitude overview zoom > 48 — NEVER during Ski/Paraglide or close walk!)
    if (ribbonMesh) {
      ribbonUniforms.uTime.value = clock;
      const targetOp = flyoverActive ? 0.90 : (zoom > 48 ? 0.68 : 0.0);
      const blend = step <= 0.0001 && flyoverActive ? 1.0 : Math.min(1, step * 6.5 + 0.12);
      ribbonUniforms.uOpacity.value += (targetOp - ribbonUniforms.uOpacity.value) * blend;
      ribbonMesh.visible = ribbonUniforms.uOpacity.value > 0.01;
    }

    // 2. Odradek Q-Scan: Hollow Cyan Wave + 60m Trail Chevron Ribbon + 10m Vertical Landmark Pillars
    const hasDirScan = Boolean(ascentState && ascentState.scan);
    const dirScanActive = Boolean(ascentState?.scan?.active);
    if (hasDirScan && !dirScanActive) {
      windSurgeTimer = 0;
      if (scanState.active) {
        scanState.active = false;
        scanRingMesh.visible = false;
        scanPathMesh.visible = false;
        scanPillarMesh.visible = false;
        lastScanRingUpdate = -1;
      }
    }
    if (scanState.active) {
      scanState.elapsed += step;
      const ringDur = 2.65;
      const pRing = clamp(scanState.elapsed / ringDur, 0, 1);
      const radius = 2.0 + pRing * 60.0;
      scanRingUniforms.uTime.value = clock;
      scanRingUniforms.uAlpha.value = pRing < 0.72
        ? (0.45 + 0.55 * Math.sin(clamp(pRing / 0.14, 0, 1) * Math.PI * 0.5)) * 0.95
        : (1 - (pRing - 0.72) / 0.28) * 0.95;
      scanRingMesh.visible = pRing < 1;
      if (scanRingMesh.visible && (scanState.elapsed - lastScanRingUpdate > 0.016 || lastScanRingUpdate < 0)) {
        updateScanRingGeometry(scanState.ox, scanState.oz, scanState.oy, radius);
        lastScanRingUpdate = scanState.elapsed;
      }

      scanPathMesh.visible = false;
      scanPillarMesh.visible = false;
      if (scanState.elapsed >= 3.2) {
        scanState.active = false;
        scanRingMesh.visible = false;
        lastScanRingUpdate = -1;
      }
    }

    // 2d. Ghost of Tsushima Guiding Wind Ribbons — OPT-IN ON SCAN ONLY, suppressed at Summit where spline collapses
    if (windSurgeTimer > 0) windSurgeTimer = Math.max(0, windSurgeTimer - step);
    const scanWindWeight = hasDirScan
      ? (dirScanActive ? clamp(1.0 - (ascentState.scan.progress || 0), 0, 1) : 0)
      : Math.max(clamp(windSurgeTimer / 1.0, 0, 1), scanState.active ? clamp(1.0 - scanState.elapsed / 4.2, 0, 1) : 0);
    const surge01 = scanWindWeight;
    const routeLen = Number.isFinite(trip?.g?.lengthM) ? trip.g.lengthM : 14680;
    const nearSummitEnd = Boolean(ascentState?.summitReached) || curStationM >= routeLen - 22 || (activeGoalM - curStationM) < 8;
    const showWind = walkMode && !flyoverActive && !nearSummitEnd && Boolean(trip?.g) && scanWindWeight > 0.02;
    windRibbonMesh.visible = showWind;
    if (showWind) {
      if (!windSplineValid || Math.abs(curStationM - windSplineStation) > 1.2 || Math.abs(activeGoalM - windSplineGoal) > 1.0) {
        refreshWindSpline(curStationM, activeGoalM);
      }
      windRibbonUniforms.uTime.value = clock;
      windRibbonUniforms.uSurge.value = surge01;
      windRibbonUniforms.uWind.value = effWind;
      windRibbonUniforms.uNight.value = isNight ? 1.0 : 0.0;
      const speedMult = 1.0 + clamp(effWind / 22, 0, 0.9) + surge01 * 0.85;
      const lastIdx = WIND_SPLINE_N - 1;
      for (let i = 0; i < WIND_RIBBON_COUNT; i++) {
        const ws = windSeeds[i];
        const t = (ws.offset01 + clock * ws.speed * speedMult) % 1.0;
        const fIdx = t * lastIdx;
        const i0 = Math.min(lastIdx - 1, fIdx | 0);
        const frac = fIdx - i0;
        const k0 = i0 * 4;
        const k1 = (i0 + 1) * 4;
        const sx = windSpline[k0] + (windSpline[k1] - windSpline[k0]) * frac;
        const sy = windSpline[k0 + 1] + (windSpline[k1 + 1] - windSpline[k0 + 1]) * frac;
        const sz = windSpline[k0 + 2] + (windSpline[k1 + 2] - windSpline[k0 + 2]) * frac;
        const dx = windSpline[k1] - windSpline[k0];
        const dy = windSpline[k1 + 1] - windSpline[k0 + 1];
        const dz = windSpline[k1 + 2] - windSpline[k0 + 2];
        const segLen = Math.hypot(dx, dy, dz);
        if (segLen > 0.001) tmpFwd.set(dx / segLen, dy / segLen, dz / segLen);
        else tmpFwd.set(0, 0, 1);
        const horizLen = Math.hypot(dx, dz);
        const rx = horizLen > 0.001 ? dz / horizLen : 1;
        const rz = horizLen > 0.001 ? -dx / horizLen : 0;
        const sway = Math.sin(clock * 1.45 + ws.phase + t * 5.2) * (0.45 + 0.35 * surge01);
        // Funnel gently narrower as ribbons approach the active Act Goal Arch
        const funnel = 1.0 - t * 0.42;
        const side = (ws.sideBase + sway) * funnel;
        const lift = ws.heightBase + Math.sin(t * Math.PI) * 0.65 + surge01 * 0.25;
        dummy.position.set(sx + rx * side, sy + lift, sz + rz * side);
        tmpQuat.setFromUnitVectors(xAxis, tmpFwd);
        dummy.quaternion.copy(tmpQuat);
        const endFade = Math.sin(clamp(t, 0, 1) * Math.PI);
        const lenSc = ws.lenScale * (0.85 + 0.40 * surge01) * (0.45 + 0.55 * endFade);
        const widSc = ws.widthScale * (1.0 + 0.62 * surge01) * (0.40 + 0.60 * endFade);
        dummy.scale.set(lenSc, widSc, widSc);
        dummy.updateMatrix();
        windRibbonMesh.setMatrixAt(i, dummy.matrix);
      }
      windRibbonMesh.instanceMatrix.needsUpdate = true;
    }

    // 3. Lhotse Face Subtle Crampon Footholds (close climbing range only, hidden from Act 3 spawn!)
    if (wallFooting && !wallHoldsBuilt) ensureWallHolds(wallFooting);
    if (wallHoldsMesh && wallHoldOrigin) {
      const distWall = Math.hypot(px - wallHoldOrigin[0], pz - wallHoldOrigin[2]);
      wallHoldsMesh.visible = walkMode && !flyoverActive && distWall < 16;
      if (wallHoldsMesh.visible) {
        wallHoldsMesh.material.opacity = 0.22 + 0.08 * Math.sin(clock * 2.4);
      }
    }

    // 3b. Piton Placement 16-Particle Metallic Spark & Ice-Chip Burst (0.65s)
    if (pitonBurstState.active) {
      pitonBurstState.elapsed += step;
      const dur = 0.65;
      const p = clamp(pitonBurstState.elapsed / dur, 0, 1);
      const t = pitonBurstState.elapsed;
      pitonBurstMat.opacity = (1.0 - p * p) * 0.98;
      for (let i = 0; i < PITON_BURST_POOL; i++) {
        const part = pitonBurstParts[i];
        const drag = 1.0 - p * 0.28;
        const bx = pitonBurstState.ox + part.vx * t * drag;
        const by = pitonBurstState.oy + part.vy * t - 4.9 * t * t;
        const bz = pitonBurstState.oz + part.vz * t * drag;
        const sc = part.scale0 * (1.0 - p * 0.78);
        dummy.position.set(bx, by, bz);
        dummy.rotation.set(t * part.spin, t * part.spin * 0.7, i);
        dummy.scale.set(sc, sc * 1.45, sc);
        dummy.updateMatrix();
        pitonBurstMesh.setMatrixAt(i, dummy.matrix);
      }
      pitonBurstMesh.instanceMatrix.needsUpdate = true;
      if (p >= 1) {
        pitonBurstState.active = false;
        pitonBurstMesh.visible = false;
      }
    }

    // 3c. Climber Sub-Zero Breath Vapor Puffs (16 soft frost condensation wisps drifting downwind!)
    const showBreath = walkMode && !flyoverActive && zoom >= 0.85 && Boolean(camera);
    if (showBreath) {
      const effTempC = Number.isFinite(tempC) ? tempC : (-16.0 - clamp((py - 5250) / 3600, 0, 1) * 24.0);
      const coldFactor = clamp((-effTempC - 6.0) / 30.0, 0.26, 1.18);
      const warmTea = ascentState?.supplies?.warmGlow ? 1.0 : 0.0;
      const steepBoost = clamp(climbSlope * 2.2, 0, 0.55) + (py > 7400 ? 0.28 : 0);
      const cadencePeriod = effMoving ? Math.max(1.22, 1.95 - steepBoost * 0.65) : Math.max(1.85, 2.55 - steepBoost * 0.5);
      breathPhaseClock += step / cadencePeriod;
      const phase = Number.isFinite(ascentState?.cadence?.beatPhase) && effMoving
        ? ascentState.cadence.beatPhase
        : (breathPhaseClock % 1.0);
      const inExhale = phase > 0.52 && phase < 0.84;
      breathEmitTimer -= step;
      if (inExhale && breathEmitTimer <= 0 && step > 0) {
        breathEmitTimer = effMoving ? 0.12 : 0.16;
        const puff = breathPuffs[breathCursor];
        breathCursor = (breathCursor + 1) % BREATH_POOL;
        const bracing = Boolean(ascentState?.supplies?.bracing);
        const headH = bracing ? 1.12 : 1.54;
        const fx = Math.sin(effYaw);
        const fz = Math.cos(effYaw);
        const jitter = (breathCursor % 5 - 2) * 0.025;
        puff.active = true;
        puff.age = 0;
        puff.life = 1.18 + (breathCursor % 4) * 0.11 + warmTea * 0.22;
        puff.x = px + fx * 0.24 + jitter;
        puff.y = py + headH;
        puff.z = pz + fz * 0.24 - jitter;
        // Exhale forward push + ESE alpine downwind drift + warm thermal rise
        const windDrift = 0.22 + clamp(effWind * 0.042, 0.12, 1.15);
        puff.vx = fx * 0.34 + 0.92 * windDrift + jitter * 2.4;
        puff.vy = 0.32 + warmTea * 0.16 + (breathCursor % 3) * 0.05;
        puff.vz = fz * 0.34 + 0.32 * windDrift - jitter * 2.0;
        puff.rot = breathCursor * 0.9;
        puff.rotSpd = ((breathCursor % 2 === 0) ? 1 : -1) * (0.45 + (breathCursor % 3) * 0.22);
        puff.baseAlpha = clamp((0.18 + 0.14 * coldFactor + steepBoost * 0.10 + warmTea * 0.14), 0.15, 0.40);
        puff.warmth = warmTea * 0.72;
      }

      let activeCount = 0;
      for (let i = 0; i < BREATH_POOL; i++) {
        const puff = breathPuffs[i];
        const aIdx = i * 2;
        if (!puff.active) {
          breathAttrArr[aIdx] = 0;
          breathAttrArr[aIdx + 1] = 0;
          dummy.scale.copy(zeroScale);
          dummy.updateMatrix();
          breathMesh.setMatrixAt(i, dummy.matrix);
          continue;
        }
        puff.age += step;
        if (puff.age >= puff.life) {
          puff.active = false;
          breathAttrArr[aIdx] = 0;
          breathAttrArr[aIdx + 1] = 0;
          dummy.scale.copy(zeroScale);
          dummy.updateMatrix();
          breathMesh.setMatrixAt(i, dummy.matrix);
          continue;
        }
        activeCount++;
        const u = puff.age / puff.life;
        const drag = Math.max(0.25, 1.0 - u * 0.55);
        puff.x += puff.vx * step * drag;
        puff.y += puff.vy * step;
        puff.z += puff.vz * step * drag;
        puff.rot += puff.rotSpd * step;
        const fadeIn = clamp(u / 0.14, 0, 1);
        const fadeOut = 1.0 - clamp((u - 0.24) / 0.76, 0, 1);
        const alpha = puff.baseAlpha * fadeIn * fadeOut * fadeOut;
        const sc = 0.095 + Math.pow(u, 0.72) * (0.46 + puff.warmth * 0.14);
        breathAttrArr[aIdx] = alpha;
        breathAttrArr[aIdx + 1] = puff.warmth;
        dummy.position.set(puff.x, puff.y, puff.z);
        tmpRotQuat.setFromAxisAngle(zAxis, puff.rot);
        dummy.quaternion.copy(camera.quaternion).multiply(tmpRotQuat);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        breathMesh.setMatrixAt(i, dummy.matrix);
      }
      breathMesh.visible = activeCount > 0;
      if (breathMesh.visible) {
        breathMesh.instanceMatrix.needsUpdate = true;
        breathAttr.needsUpdate = true;
      }
    } else {
      breathMesh.visible = false;
    }

    // 4. Markers (distance-culled, grounded, GPU cloth-waved) + Organic Amber Shelter Auras + Opt-In Goal Beacon
    markersGroup.visible = walkMode || flyoverActive;
    shelterAuraUniforms.uTime.value = clock;
    shelterAuraUniforms.uIntensity.value = gustActive ? 0.96 : (isNight ? 0.42 : 0.0);
    if (markersGroup.visible) {
      for (const c of cairnNodes.values()) {
        const d = Math.hypot(c.x - px, c.z - pz);
        c.group.visible = d < 220;
        if (c.group.visible) {
          c.emberMat.opacity = (c.liked ? 0.62 : 0.30) * (0.85 + 0.15 * Math.sin(clock * 2.6 + c.x * 0.1));
          if (camera) c.ember.quaternion.copy(camera.quaternion);
        }
      }
      for (const w of wonderNodes) {
        const d = Math.hypot(w.x - px, w.z - pz);
        const nearGlow = clamp(1.0 - (d - 4) / 14, 0, 1);
        const scanGlow = scanWindWeight * 0.42;
        const pulse = 0.86 + 0.14 * Math.sin(clock * 2.4 + w.x * 0.13);
        const wantOp = clamp((0.36 * nearGlow + scanGlow) * pulse, 0, 0.44);
        w.group.visible = walkMode && d < 165 && wantOp > 0.015;
        if (w.group.visible) {
          w.haloMat.opacity = wantOp;
          const hs = 0.72 + 0.24 * nearGlow + 0.18 * scanGlow;
          w.halo.scale.set(hs, hs, hs);
          if (camera) w.halo.quaternion.copy(camera.quaternion);
        }
      }
      const showShelters = walkMode && (gustActive || isNight);
      for (const sh of shelterNodes) {
        const d = Math.hypot(sh.x - px, sh.z - pz);
        sh.mesh.visible = showShelters && d < 145;
      }
      for (const a of archNodes) {
        const d = Math.hypot(a.x - px, a.z - pz);
        a.group.visible = d < 460;
      }
    }
    // Subtle pole gust sway only — GPU cloth-wave vertex shader drives organic pennant ripples!
    for (const f of customFlagNodes) {
      f.clothPivot.rotation.y = Math.sin(clock * 2.8 + f.phase) * 0.032;
    }

    // 4b. Active Act Goal Dawn Light-Shaft Beacon — OPT-IN ON SCAN ONLY (no permanent arcade skybeam during free roaming!)
    let activeArch = null;
    const activeActId = ascentState?.act?.id || null;
    if (activeActId) {
      for (let i = 0; i < archNodes.length; i++) {
        if (archNodes[i].id === activeActId) {
          activeArch = archNodes[i];
          break;
        }
      }
    }
    if (!activeArch && archNodes.length) {
      let bestAhead = Infinity;
      for (let i = 0; i < archNodes.length; i++) {
        const a = archNodes[i];
        const delta = a.stationM - curStationM;
        if (delta >= -8 && delta < bestAhead) {
          bestAhead = delta;
          activeArch = a;
        }
      }
    }
    if (activeArch && walkMode && !flyoverActive && !ascentState?.summitReached && scanWindWeight > 0.02) {
      const distArch = Math.hypot(activeArch.x - px, activeArch.z - pz);
      const nearFade = clamp((distArch - 7.5) / 14.5, 0, 1);
      const farFade = 1.0 - clamp((distArch - 520) / 180, 0, 1);
      const beaconAlpha = nearFade * nearFade * (3.0 - 2.0 * nearFade) * farFade * scanWindWeight * (isNight ? 0.95 : 0.72);
      goalBeaconMesh.visible = beaconAlpha > 0.01;
      if (goalBeaconMesh.visible) {
        goalBeaconMesh.position.set(activeArch.x, activeArch.y + activeArch.topY - 0.6, activeArch.z);
        goalBeaconUniforms.uTime.value = clock;
        goalBeaconUniforms.uAlpha.value = beaconAlpha;
      }
    } else {
      goalBeaconMesh.visible = false;
    }

    // 5. Act 4 Pre-Dawn Headlamp Star-River (36 glowing headlamps hugging Southeast Ridge!)
    const wantStarOp = isNight ? 0.96 : 0;
    if (isNight && step <= 0.0001) {
      starMat.opacity = wantStarOp;
    } else {
      const starBlend = Math.min(1, step * 5.5 + (isNight && starMat.opacity < 0.3 ? 0.65 : 0.12));
      starMat.opacity += (wantStarOp - starMat.opacity) * starBlend;
    }
    starRiverMesh.visible = starMat.opacity > 0.02 && Boolean(trip?.g);
    if (starRiverMesh.visible && camera) {
      for (let i = 0; i < STAR_COUNT; i++) {
        const st = starOffsets[i];
        st.s += st.speed * step;
        if (st.s > STAR_END_M) st.s = STAR_START_M;
        const pt = trip.g.at(st.s);
        const sx = pt.x + Math.cos(pt.yaw || 0) * st.side;
        const sz = pt.z - Math.sin(pt.yaw || 0) * st.side;
        const baseY = Math.max(safeY(sx, sz, pt.y), pt.y);
        const distCam = Math.hypot(sx - camera.position.x, baseY + 1.8 - camera.position.y, sz - camera.position.z);
        const elevBoost = distCam < 200 ? 1.6 : clamp(1.6 + (distCam - 200) * 0.0025, 1.6, 2.8);
        const sy = baseY + elevBoost + Math.sin(clock * 3.0 + st.phase) * 0.10;
        const twinkle = 0.92 + 0.08 * Math.sin(clock * 4.8 + st.phase);
        const scale = clamp(0.95 + distCam * 0.0085, 1.05, 9.5) * twinkle;
        dummy.position.set(sx, sy, sz);
        dummy.quaternion.copy(camera.quaternion);
        dummy.scale.set(scale, scale, scale);
        dummy.updateMatrix();
        starRiverMesh.setMatrixAt(i, dummy.matrix);
      }
      starRiverMesh.instanceMatrix.needsUpdate = true;
    }

    // 6. Distant Avalanche Powder Plume
    if (avalState.active && camera) {
      avalState.elapsed += step;
      const p = clamp(avalState.elapsed / 6.5, 0, 1);
      avalMat.opacity = p < 0.2 ? (p / 0.2) * 0.72 : (1 - (p - 0.2) / 0.8) * 0.72;
      for (let i = 0; i < AVAL_COUNT; i++) {
        const s = avalSeeds[i];
        const age = Math.max(0, avalState.elapsed - s.delay);
        const fall = age * s.fallSpeed;
        const sc = s.size0 * (0.7 + age * 0.65);
        dummy.position.set(avalState.ox + s.dx + age * 8.5, avalState.oy - fall, avalState.oz + s.dz + age * 11.0);
        dummy.quaternion.copy(camera.quaternion);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        avalMesh.setMatrixAt(i, dummy.matrix);
      }
      avalMesh.instanceMatrix.needsUpdate = true;
      if (p >= 1) {
        avalState.active = false;
        avalMesh.visible = false;
      }
    }
  }

  function clearScan() {
    scanState.active = false;
    scanState.elapsed = 0;
    scanState.count = 0;
    scanState.hasPath = false;
    lastScanRingUpdate = -1;
    windSurgeTimer = 0;
    scanRingMesh.visible = false;
    scanPathMesh.visible = false;
    scanPillarMesh.visible = false;
    windRibbonMesh.visible = false;
    goalBeaconMesh.visible = false;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    clearScan();
    clearMarkers();
    root.traverse((o) => { if (o.isInstancedMesh) o.dispose?.(); });
    root.removeFromParent();
    for (const g of ownedGeos) g.dispose?.();
    for (const m of ownedMats) m.dispose?.();
    for (const t of ownedTexs) t.dispose?.();
  }

  signal?.addEventListener?.('abort', dispose, { once: true });

  return {
    syncMarkers,
    triggerScanWave,
    clearScan,
    addPlacedPiton,
    setCairnLiked,
    addCustomFlag,
    triggerAvalanche,
    update,
    dispose,
  };
}
