import * as T from 'three';

// Six surveyed coral & reef-life observation stations along the Tabuhan P1 Z-up corridor.
// Subtle optical caustic-shimmer anchors only (zero yellow arcade rings, zero countdown timers).
const STATIONS = [
  {
    id: 'acropora-damselfish',
    title: '鹿角珊瑚与雀鲷聚落',
    species: '分枝鹿角珊瑚 Acropora · 三带雀鲷',
    hint: '贴近珊瑚枝梢放慢游速，观察细枝与共生小鱼',
    center: [-6.55, -1.9, -5.0],
    radius: 2.1,
  },
  {
    id: 'brain-coral-dome',
    title: '脑珊瑚穹顶',
    species: '纹沟脑珊瑚 Diploria',
    hint: '盘状石灰骨骼呈脑回沟壑，表面可见细密珊瑚虫纹',
    center: [-5.6, 0.3, -4.5],
    radius: 2.1,
  },
  {
    id: 'table-coral-terrace',
    title: '桌状珊瑚平台',
    species: '层叠桌状珊瑚 · 盘下避光带',
    hint: '留意礁盘下方与侧面阴影带的雀鲷与幼鱼庇护所',
    center: [-3.5, 2.2, -3.9],
    radius: 2.2,
  },
  {
    id: 'reef-crest-chromis',
    title: '礁脊光鳃鱼栖地',
    species: '蓝绿光鳃鱼 Chromis viridis',
    hint: '深过 2.5 米请轻按 E 平衡耳压，鱼群会靠得更近',
    center: [-2.6, 5.5, -4.1],
    radius: 2.2,
  },
  {
    id: 'sponge-soft-coral-slope',
    title: '海绵与软珊瑚斜坡',
    species: '管状海绵 · 软珊瑚坡地',
    hint: '柔和滑翔穿过珊瑚斜坡，感受水流与光斑节律',
    center: [-0.2, 7.8, -3.5],
    radius: 2.3,
  },
  {
    id: 'sunlit-crest-lookback',
    title: '向阳礁缘与换气浮标',
    species: '浅礁冠层 · 表层日光折射区',
    hint: '可上浮至浅水区完成 4 秒吸气 / 6 秒呼气静息换气',
    center: [-0.5, 11.0, -3.7],
    radius: 2.3,
  },
].map((s) => ({
  ...s,
  centerVec: new T.Vector3(...s.center),
}));

function createShimmerAnchor(station, index) {
  const group = new T.Group();
  group.position.copy(station.centerVec);

  // Subtle 1px-feel alabaster/caustic-gold hairline diamond & ascending micro-motes
  const ringGeo = new T.RingGeometry(0.28, 0.305, 40);
  const innerGeo = new T.RingGeometry(0.11, 0.125, 32);
  const ringMat = new T.MeshBasicMaterial({
    color: 0xe5b776,
    transparent: true,
    opacity: 0.56,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const innerMat = new T.MeshBasicMaterial({
    color: 0xf5f1e8,
    transparent: true,
    opacity: 0.72,
    side: T.DoubleSide,
    depthWrite: false,
  });

  const ring = new T.Mesh(ringGeo, ringMat);
  const inner = new T.Mesh(innerGeo, innerMat);
  const stemGeo = new T.BufferGeometry().setFromPoints([
    new T.Vector3(0, 0, -0.05),
    new T.Vector3(0, 0, 0.95),
  ]);
  const stemMat = new T.LineBasicMaterial({
    color: 0xf5f1e8,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const stem = new T.Line(stemGeo, stemMat);

  // Tiny soft optical shimmer motes rising gently in Z-up space
  const motePositions = new Float32Array(18 * 3);
  for (let i = 0; i < 18; i++) {
    const ang = i * 2.39996 + index;
    const rad = 0.12 + 0.24 * ((i % 5) / 4);
    motePositions[i * 3] = Math.cos(ang) * rad;
    motePositions[i * 3 + 1] = Math.sin(ang) * rad;
    motePositions[i * 3 + 2] = 0.08 + (i / 18) * 0.92;
  }
  const moteGeo = new T.BufferGeometry();
  moteGeo.setAttribute('position', new T.BufferAttribute(motePositions, 3));
  const moteMat = new T.PointsMaterial({
    color: 0xf6ebd2,
    size: 0.036,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const motes = new T.Points(moteGeo, moteMat);

  group.add(ring, inner, stem, motes);
  return { group, ring, inner, ringMat, innerMat, stemMat, moteMat, motes, phase: index * 1.17 };
}

export function createReefEcology(scene, terrain, ui) {
  const group = new T.Group();
  group.name = 'tabuhan-ecology-anchors';
  const anchors = STATIONS.map((s, idx) => {
    const a = createShimmerAnchor(s, idx);
    group.add(a.group);
    return a;
  });
  scene.add(group);

  const observed = new Set();
  const speciesLog = [];
  const equalizedDepths = new Set();
  const dwellSeconds = new Float32Array(STATIONS.length);

  const start = new T.Vector3().fromArray(terrain.route[0]);
  const direction = new T.Vector3().fromArray(terrain.route[0], 3);
  start.addScaledVector(direction.setZ(0).normalize(), -1);
  start.z = Math.max(start.z, terrain.height(start.x, start.y) + 0.62);

  const local = new T.Vector3();
  const screen = new T.Vector3();
  const prevEye = new T.Vector3().copy(start);

  let mode = 'playing';
  let elapsedMs = 0;
  let startedAt = null;
  let breathReserve = 1.0;
  let calmness = 0.55;
  let pendingEqualizeDepth = null;
  let lastSpeed = 0;
  let activePromptStation = null;

  const course = STATIONS.map((s) => ({
    id: s.id,
    title: s.title,
    species: s.species,
    center: [...s.center],
    radius: s.radius,
  }));

  function nextStationIndex() {
    for (let i = 0; i < STATIONS.length; i++) {
      if (!observed.has(STATIONS[i].id)) return i;
    }
    return -1;
  }

  function recordStation(idx) {
    const st = STATIONS[idx];
    if (!st || observed.has(st.id)) return false;
    observed.add(st.id);
    speciesLog.push({
      id: st.id,
      title: st.title,
      species: st.species,
      recordedAtMs: Math.round(elapsedMs),
    });
    calmness = Math.min(1.0, calmness + 0.08);
    if (observed.size >= STATIONS.length) {
      mode = 'finished';
    }
    refreshUI();
    return true;
  }

  function equalize() {
    if (pendingEqualizeDepth === null) return false;
    equalizedDepths.add(pendingEqualizeDepth);
    pendingEqualizeDepth = null;
    calmness = Math.min(1.0, calmness + 0.16);
    breathReserve = Math.min(1.0, breathReserve + 0.08);
    refreshUI();
    return true;
  }

  function observeNearest() {
    if (activePromptStation !== null) {
      return recordStation(activePromptStation);
    }
    return false;
  }

  function refreshUI() {
    group.visible = mode !== 'off';
    const nextIdx = nextStationIndex();
    const nextSt = nextIdx >= 0 ? STATIONS[nextIdx] : null;

    if (ui.panel) ui.panel.hidden = mode === 'off';
    if (ui.progress) ui.progress.textContent = `${observed.size} / ${STATIONS.length} 生态位已记录`;
    if (ui.title) {
      ui.title.textContent = mode === 'finished'
        ? '自由潜生态寻访 · 已完成'
        : nextSt ? `寻访 · ${nextSt.title}` : '自由潜生态寻访';
    }
    if (ui.breathBar) {
      ui.breathBar.style.width = `${Math.round(breathReserve * 100)}%`;
    }
    if (ui.breathLabel) {
      if (breathReserve < 0.22) {
        ui.breathLabel.textContent = '轻缓上浮换气';
      } else if (pendingEqualizeDepth !== null) {
        ui.breathLabel.textContent = `水深 -${pendingEqualizeDepth.toFixed(1)}m · 轻按 E 平衡耳压`;
      } else {
        ui.breathLabel.textContent = `气息充裕 ${Math.round(breathReserve * 100)}% · 平静度 ${Math.round(calmness * 100)}%`;
      }
    }
    if (ui.equalizeBtn) {
      ui.equalizeBtn.hidden = pendingEqualizeDepth === null;
    }
    if (ui.finish) {
      ui.finish.hidden = mode !== 'finished';
    }
    if (ui.result && mode === 'finished') {
      ui.result.textContent = `已记录 ${observed.size} / ${STATIONS.length} 处 Tabuhan 珊瑚生态位 · 潜水平静度 ${Math.round(calmness * 100)}%`;
    }
    if (ui.returnBtn) {
      // Allow returning to water villa once >= 4 stations are observed (or all 6)
      ui.returnBtn.disabled = observed.size < 4;
    }
    if (ui.toggle) {
      ui.toggle.setAttribute('aria-pressed', String(mode !== 'off'));
      const span = ui.toggle.querySelector('span');
      if (span) span.textContent = mode === 'off' ? '生态寻访' : '寻访中';
    }
  }

  function begin() {
    mode = 'playing';
    observed.clear();
    speciesLog.length = 0;
    equalizedDepths.clear();
    dwellSeconds.fill(0);
    elapsedMs = 0;
    startedAt = null;
    breathReserve = 1.0;
    calmness = 0.55;
    pendingEqualizeDepth = null;
    prevEye.copy(start);
    refreshUI();
    return { position: start, lookAt: STATIONS[0].centerVec };
  }

  function stop() {
    mode = 'off';
    if (ui.marker) ui.marker.hidden = true;
    refreshUI();
  }

  function updateGuide(eye, camera, station) {
    if (!ui.marker || !station) {
      if (ui.marker) ui.marker.hidden = true;
      return;
    }
    local.copy(station.centerVec).applyMatrix4(camera.matrixWorldInverse);
    screen.copy(station.centerVec).project(camera);
    const inView = local.z < 0 && Math.abs(screen.x) < 0.78 && Math.abs(screen.y) < 0.64;
    ui.marker.hidden = inView;
    if (inView) return;
    const dx = local.x / Math.max(0.35, Math.abs(local.z) * camera.aspect);
    const dy = local.y / Math.max(0.35, Math.abs(local.z));
    const turn = local.z >= 0 && Math.abs(dx) < 0.12 ? (dx < 0 ? -1 : 1) : dx;
    const extent = Math.max(0.8, Math.abs(turn), Math.abs(dy));
    ui.marker.style.left = `${50 + 38 * turn / extent}%`;
    ui.marker.style.top = `${50 - 27 * dy / extent}%`;
    if (ui.pointer) ui.pointer.style.transform = `rotate(${Math.atan2(turn, dy)}rad)`;
    if (ui.range) ui.range.textContent = `${eye.distanceTo(station.centerVec).toFixed(1)} m`;
  }

  function update(eye, camera, nowMs, tSeconds, dtSeconds = 0.016) {
    if (mode === 'off') return { buoyancyAssist: 0, calmness };
    if (startedAt === null && eye.distanceToSquared(start) > 0.0004) startedAt = nowMs;
    if (startedAt !== null && mode === 'playing') elapsedMs = nowMs - startedAt;

    const dt = Math.max(0.001, Math.min(0.1, dtSeconds));
    const moveDist = eye.distanceTo(prevEye);
    lastSpeed = moveDist / dt;
    prevEye.copy(eye);

    const depth = Math.max(0, terrain.waterZ - eye.z);

    // 1. Calm breath-rhythm & surface recovery (4s inhale / 6s exhale 10s cycle)
    if (depth < 0.95) {
      const cycle = (tSeconds % 10) / 10;
      const inhale = cycle < 0.4;
      breathReserve = Math.min(1.0, breathReserve + dt * 0.22);
      calmness = Math.min(1.0, calmness + dt * 0.05);
      if (ui.breathCadence) {
        ui.breathCadence.textContent = inhale ? '表层换气 · 吸气 4s' : '表层换气 · 舒缓呼气 6s';
      }
    } else {
      const calmFactor = 1.0 - 0.35 * calmness;
      const sprintPenalty = lastSpeed > 1.35 ? 1.55 : 0.85;
      breathReserve = Math.max(0.08, breathReserve - dt * 0.012 * calmFactor * sprintPenalty);
      if (ui.breathCadence) {
        ui.breathCadence.textContent = lastSpeed < 0.65 ? '静谧滑翔' : '水中潜游';
      }
    }

    // 2. Depth equalization cues (-2.5 m and -5.0 m)
    for (const threshold of [2.5, 5.0]) {
      if (depth >= threshold && !equalizedDepths.has(threshold)) {
        pendingEqualizeDepth = threshold;
      }
    }

    // 3. Zero fail state: gentle upward buoyancy assist if breathReserve < 0.20
    const buoyancyAssist = breathReserve < 0.20 ? 0.32 : 0.0;
    if (ui.breathWarning) {
      ui.breathWarning.hidden = breathReserve >= 0.22;
    }

    // 4. Update subtle caustic shimmer anchors & check calm proximity observation
    activePromptStation = null;
    for (let i = 0; i < STATIONS.length; i++) {
      const st = STATIONS[i];
      const a = anchors[i];
      const isDone = observed.has(st.id);
      const pulse = 0.45 + 0.22 * Math.sin(tSeconds * 1.65 + a.phase);
      a.ringMat.opacity = isDone ? 0.14 : pulse;
      a.innerMat.opacity = isDone ? 0.18 : Math.min(0.84, pulse + 0.18);
      a.stemMat.opacity = isDone ? 0.08 : pulse * 0.52;
      a.moteMat.opacity = isDone ? 0.10 : pulse * 0.68;
      a.ring.rotation.z = tSeconds * 0.35 + a.phase;
      a.inner.rotation.z = -tSeconds * 0.5 + a.phase;

      if (!isDone && mode === 'playing') {
        const dist = eye.distanceTo(st.centerVec);
        if (dist <= st.radius) {
          activePromptStation = i;
          // Calm observation: staying within radius at slow swim speed records automatically
          const rate = lastSpeed < 0.85 ? 1.0 : 0.45;
          dwellSeconds[i] += dt * rate;
          if (dwellSeconds[i] >= 1.25) {
            recordStation(i);
          }
        }
      }
    }

    const nextIdx = nextStationIndex();
    if (mode === 'playing' && nextIdx >= 0) {
      updateGuide(eye, camera, STATIONS[nextIdx]);
    } else if (ui.marker) {
      ui.marker.hidden = true;
    }

    refreshUI();
    return { buoyancyAssist, calmness, breathReserve };
  }

  const status = () => {
    const nextIdx = nextStationIndex();
    return {
      mode,
      gameplay: 'ecology',
      passed: observed.size,
      total: STATIONS.length,
      elapsed: Math.round(elapsedMs),
      calmness: Number(calmness.toFixed(3)),
      breathReserve: Number(breathReserve.toFixed(3)),
      equalizedDepths: [...equalizedDepths],
      speciesLog: [...speciesLog],
      next: mode === 'playing' && nextIdx >= 0 ? course[nextIdx].center : null,
      stations: course,
      course,
    };
  };

  refreshUI();
  return {
    begin,
    stop,
    update,
    equalize,
    observeNearest,
    recordStation,
    status,
    course,
    get active() { return mode !== 'off'; },
    get passed() { return observed.size; },
  };
}
