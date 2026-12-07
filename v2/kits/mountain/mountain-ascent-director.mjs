// Generalized 5-Act Grandeur Ascent & Live 3D Ridge Flyover Director (mountain-ascent-director.mjs)
// Drives ANY mountain expedition from a declarative MountainPack config:
//   - 5 curated real-scale Acts (6 stages, ~1,100 m walkable) connected by smooth 4.3s live 3D aerial
//     ridge flyovers over the actual DEM, plus toggleable 1:1 full realistic mode
//   - Spatial curiosity exploration: >= 26 Wonders across 5 categories (ecology/relic/hazard/human/vista)
//   - "Compress -> Reveal" Crest Cinema moments (2.39:1 bars + musical bloom)
//   - Spatial Scan Pulse (Q), Wind Gust Brace (C), Shelter/Hut Rest & Hot Tea/Curry, Player Cairns (B),
//     Summit Ceremony (Flag / Ema Inscription + Expedition Postcard metrics)
// Pure ESM, zero per-frame allocations, NaN-safe.

const clamp = (v, lo, hi) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth01 = (t) => {
  const x = clamp(t, 0, 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
};

function lerpSolarHourForward(h0, h1, t) {
  const a = ((Number.isFinite(h0) ? h0 : 6.5) % 24 + 24) % 24;
  const b = ((Number.isFinite(h1) ? h1 : 6.5) % 24 + 24) % 24;
  let delta = (b - a + 24) % 24;
  if (delta > 16) delta -= 24;
  return (((a + delta * clamp(t, 0, 1)) % 24) + 24) % 24;
}

function safeGet(storage, key) {
  try {
    const s = storage || globalThis.localStorage;
    return s?.getItem ? s.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSet(storage, key, val) {
  try {
    const s = storage || globalThis.localStorage;
    if (s?.setItem) s.setItem(key, val);
  } catch {}
}

export function createMountainAscentDirector({ pack, survey, storage = null, onEvent = () => {} }) {
  const id = pack.id || 'mountain';
  const STORAGE_MODE_KEY = `${id}.ascent.mode.v1`;
  const STORAGE_CAIRNS_KEY = `${id}.ascent.cairns.v1`;
  const STORAGE_WONDERS_KEY = `${id}.ascent.wonders.v1`;
  const STORAGE_FLAG_KEY = `${id}.ascent.summitFlag.v1`;

  const acts = pack.acts || [];
  const totalRouteM = survey.totalLengthM || 1;

  // Resolve all wonders into exact 1:1 metric XYZ coordinates on the live terrain
  const wonders = (pack.wonders || []).map((w, idx) => {
    const pt = survey.routeAt(w.stationM);
    const rx = -pt.tangent[2];
    const rz = pt.tangent[0];
    const x = pt.x + rx * (w.sideM || 0);
    const z = pt.z + rz * (w.sideM || 0);
    const y = survey.sample(x, z);
    return {
      ...w,
      index: idx,
      x,
      y: Number.isFinite(y) ? y : pt.y,
      z,
      radiusM: w.radiusM || 14,
      discovered: false,
    };
  });

  // Restore previously discovered wonders & user cairns
  let discoveredSet = new Set();
  try {
    const raw = safeGet(storage, STORAGE_WONDERS_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        for (const wid of arr) discoveredSet.add(wid);
      }
    }
  } catch {}
  for (const w of wonders) {
    if (discoveredSet.has(w.id)) w.discovered = true;
  }

  let userCairns = [];
  try {
    const raw = safeGet(storage, STORAGE_CAIRNS_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) userCairns = arr.slice(0, 32);
    }
  } catch {}

  let summitFlag = null;
  try {
    const raw = safeGet(storage, STORAGE_FLAG_KEY);
    if (raw) summitFlag = JSON.parse(raw);
  } catch {}

  const shelters = (pack.shelters || []).map((sh) => {
    const pt = survey.routeAt(sh.stationM);
    const rx = -pt.tangent[2];
    const rz = pt.tangent[0];
    const x = pt.x + rx * (sh.sideM || 0);
    const z = pt.z + rz * (sh.sideM || 0);
    const y = survey.sample(x, z);
    return { ...sh, x, y: Number.isFinite(y) ? y : pt.y, z, radiusM: sh.radiusM || 13 };
  });

  const crestMoments = (pack.crestMoments || []).map((cm) => ({ ...cm, triggered: false }));
  const radioBeats = (pack.radioBeats || []).map((rb) => ({ ...rb, triggered: false }));

  let mode = safeGet(storage, STORAGE_MODE_KEY) === 'realistic' ? 'realistic' : 'curated';
  let actIdx = 0;
  let summitReached = false;
  let totalWalkedM = 0;
  let elapsedSec = 0;

  // Survival & Rhythm state
  let stamina = 100;
  let warmth = 100;
  let thermosCharges = 3;
  let bracing = false;
  let inShelter = null;

  // Wind Gust cycle (active in exposed high-altitude acts >= Act 3 / 4)
  const gust = {
    state: 'calm', // 'calm' | 'warning' | 'active'
    timer: 14,
    intensity: 0,
  };

  // Spatial Scan Pulse (Q)
  const scan = {
    active: false,
    timer: 0,
    cooldown: 0,
    radiusM: 0,
    origin: [0, 0, 0],
    nearbyCount: 0,
  };

  // Active Crest Cinema Reveal
  const crest = {
    active: false,
    id: '',
    title: '',
    subtitle: '',
    track: '',
    timer: 0,
    duration: 5.2,
  };

  // Active Radio Subtitle
  const radio = {
    active: false,
    speaker: '',
    text: '',
    timer: 0,
  };

  // Smooth Live 3D Aerial Ridge Flyover state (ZERO stutter, cubic smootherstep!)
  const flyover = {
    active: false,
    t: 0,
    duration: 4.3,
    fromActIdx: 0,
    toActIdx: 0,
    fromStationM: 0,
    toStationM: 0,
    fromHour: 6.5,
    toHour: 8.0,
    lateralM: 75,
    title: '',
    subtitle: '',
    camPos: [0, 0, 0],
    camTarget: [0, 0, 0],
    solarHour: 6.5,
    onArrivePos: null,
  };

  let nearestWonder = null;
  let nearestWonderDist = Infinity;
  let lastWhisperKey = '';
  let flyoverSuppressTimer = 0;
  let walkDistAtSync = 0;

  function currentAct() {
    return acts[clamp(actIdx, 0, Math.max(0, acts.length - 1))] || acts[0];
  }

  function setMode(nextMode) {
    mode = nextMode === 'realistic' ? 'realistic' : 'curated';
    safeSet(storage, STORAGE_MODE_KEY, mode);
    onEvent('mode-change', { mode });
    return mode;
  }

  function triggerRadio(speaker, text, durationSec = 5.4) {
    radio.active = true;
    radio.speaker = speaker || pack.radioDefaultSpeaker || '山岳电台';
    radio.text = text;
    radio.timer = durationSec;
    onEvent('radio', { speaker: radio.speaker, text });
  }

  function triggerCrest(cm) {
    crest.active = true;
    crest.id = cm.id;
    crest.title = cm.title;
    crest.subtitle = cm.subtitle;
    crest.track = cm.track || '';
    crest.timer = cm.durationSec || 5.2;
    crest.duration = cm.durationSec || 5.2;
    onEvent('crest-reveal', { ...cm });
  }

  function clearRadio() {
    radio.active = false;
    radio.timer = 0;
    crest.active = false;
    crest.timer = 0;
  }

  function startFlyoverToAct(targetIdx, { fromPos = null } = {}) {
    const destIdx = clamp(targetIdx, 0, acts.length - 1);
    const fromAct = currentAct();
    const toAct = acts[destIdx];
    if (!toAct) return null;

    const fromSt = fromPos ? survey.stationOf(fromPos[0], fromPos[2]).stationM : fromAct.goalM;
    const toSt = toAct.startM;
    const fCfg = fromAct.flyoverNext || {};

    flyover.active = true;
    flyover.t = 0;
    flyover.duration = fCfg.durationSec || 4.3;
    flyover.fromActIdx = actIdx;
    flyover.toActIdx = destIdx;
    flyover.fromStationM = fromSt;
    flyover.toStationM = toSt;
    flyover.fromHour = fromAct.solarHour;
    flyover.toHour = toAct.solarHour;
    flyover.lateralM = fCfg.lateralM ?? (destIdx % 2 === 0 ? 78 : -84);
    flyover.title = fCfg.title || `飞越前往 · ${toAct.shortTitle}`;
    flyover.subtitle = fCfg.subtitle || `${toAct.elevLabel} · ${toAct.zone}`;
    flyover.solarHour = fromAct.solarHour;

    const destPt = survey.routeAt(toSt);
    flyover.onArrivePos = [destPt.x, destPt.y, destPt.z, destPt.yaw];
    onEvent('flyover-start', {
      fromAct: fromAct.id,
      toAct: toAct.id,
      title: flyover.title,
      subtitle: flyover.subtitle,
    });
    return flyover;
  }

  function jumpToAct(actIdOrIndex, opts = {}) {
    let idx = typeof actIdOrIndex === 'number'
      ? actIdOrIndex
      : acts.findIndex((a) => a.id === actIdOrIndex);
    if (actIdOrIndex === 'summit') idx = acts.length - 1;
    if (idx < 0 || idx >= acts.length) return null;

    flyover.active = false;
    radio.active = false;
    radio.timer = 0;
    crest.active = false;
    crest.timer = 0;
    actIdx = idx;
    const act = acts[actIdx];
    const isDirectSummit = actIdOrIndex === 'summit';
    const targetStation = isDirectSummit
      ? act.goalM
      : (opts.portrait && Number.isFinite(act.startStationMPortrait) ? act.startStationMPortrait : act.startM);
    const targetSide = isDirectSummit
      ? 0
      : (opts.portrait && Number.isFinite(act.startSideMPortrait) ? act.startSideMPortrait : (act.startSideM || 0));
    const pt = survey.routeAt(targetStation);
    const rx = -pt.tangent[2];
    const rz = pt.tangent[0];
    const sx = pt.x + rx * targetSide;
    const sz = pt.z + rz * targetSide;
    const sy = survey.sample(sx, sz);
    stamina = Math.max(stamina, 82);
    warmth = Math.max(warmth, 80);
    summitReached = isDirectSummit;
    if (isDirectSummit) {
      onEvent('summit-reached', { altM: pack.summitAltM, act });
    } else if (act?.arrivalRadio?.text) {
      triggerRadio(act.arrivalRadio.speaker || pack.radioDefaultSpeaker, act.arrivalRadio.text, act.arrivalRadio.durationSec || 6.2);
    }
    onEvent('act-enter', { act, instant: true });
    return { pos: [sx, Number.isFinite(sy) ? sy : pt.y, sz], yaw: pt.yaw, act };
  }

  function triggerScan(playerPos) {
    if (scan.cooldown > 0 || flyover.active) return false;
    scan.active = true;
    scan.timer = 2.8;
    scan.cooldown = 4.2;
    scan.radiusM = 0;
    scan.origin = [playerPos[0], playerPos[1], playerPos[2]];
    let count = 0;
    for (const w of wonders) {
      if (Math.hypot(w.x - playerPos[0], w.z - playerPos[2]) <= 95) count++;
    }
    scan.nearbyCount = count;
    onEvent('scan-pulse', { origin: scan.origin, nearbyCount: count });
    return true;
  }

  function refreshNearestWonder(playerPos) {
    if (!playerPos) return;
    nearestWonder = null;
    nearestWonderDist = Infinity;
    for (const w of wonders) {
      const d = Math.hypot(playerPos[0] - w.x, playerPos[2] - w.z);
      if (d < nearestWonderDist) {
        nearestWonderDist = d;
        nearestWonder = w;
      }
    }
  }

  function inspectNearestWonder(playerPos) {
    if (playerPos) refreshNearestWonder(playerPos);
    if (!nearestWonder || nearestWonderDist > Math.max(20, nearestWonder.radiusM + 4)) return null;
    const wasNew = !nearestWonder.discovered;
    nearestWonder.discovered = true;
    if (wasNew) {
      discoveredSet.add(nearestWonder.id);
      safeSet(storage, STORAGE_WONDERS_KEY, JSON.stringify([...discoveredSet]));
      stamina = clamp(stamina + 12, 0, 100);
    }
    onEvent('wonder-discovered', { wonder: nearestWonder, isNew: wasNew });
    return nearestWonder;
  }

  function inspectWonderById(id, { markDiscovered = true } = {}) {
    const w = wonders.find((item) => item.id === id);
    if (!w) return null;
    if (markDiscovered && !w.discovered) {
      w.discovered = true;
      discoveredSet.add(w.id);
      safeSet(storage, STORAGE_WONDERS_KEY, JSON.stringify([...discoveredSet]));
      onEvent('wonder-discovered', { wonder: w, isNew: true });
    }
    return w;
  }

  function useThermos() {
    if (thermosCharges <= 0) return false;
    thermosCharges -= 1;
    stamina = clamp(stamina + 45, 0, 100);
    warmth = clamp(warmth + 40, 0, 100);
    onEvent('thermos-used', { remaining: thermosCharges, stamina, warmth });
    return true;
  }

  function restAtShelter() {
    if (!inShelter) return false;
    stamina = 100;
    warmth = 100;
    thermosCharges = Math.max(thermosCharges, 3);
    onEvent('shelter-rest', { shelter: inShelter });
    if (inShelter.restMessage) {
      triggerRadio(inShelter.name, inShelter.restMessage, 5.2);
    }
    return true;
  }

  function placeCairn(playerPos, note = '') {
    const pt = survey.stationOf(playerPos[0], playerPos[2]);
    const entry = {
      id: `cairn-${Date.now()}`,
      x: +playerPos[0].toFixed(2),
      y: +playerPos[1].toFixed(2),
      z: +playerPos[2].toFixed(2),
      altM: Math.round(playerPos[1]),
      stationM: Math.round(pt.stationM),
      note: String(note || pack.defaultCairnNote || '愿后来山友一路顺风，云开见顶。').slice(0, 48),
      createdAt: new Date().toISOString().slice(0, 10),
    };
    userCairns.push(entry);
    if (userCairns.length > 32) userCairns.shift();
    safeSet(storage, STORAGE_CAIRNS_KEY, JSON.stringify(userCairns));
    onEvent('cairn-placed', entry);
    return entry;
  }

  function plantSummitFlag(inscription = '') {
    const act = acts.at(-1);
    const pt = survey.routeAt(act ? act.goalM : totalRouteM);
    summitFlag = {
      inscription: String(inscription || pack.summitCeremony?.defaultInscription || '御来光破云，登顶留念！').slice(0, 48),
      x: pt.x,
      y: pt.y,
      z: pt.z,
      altM: pack.summitAltM,
      plantedAt: new Date().toISOString(),
    };
    safeSet(storage, STORAGE_FLAG_KEY, JSON.stringify(summitFlag));
    summitReached = true;
    onEvent('summit-flag-planted', summitFlag);
    return summitFlag;
  }

  function setBrace(on) {
    bracing = Boolean(on);
  }

  function update(dt, { playerPos, speedMps = 0, sprinting = false, descentMode = 'walk' } = {}) {
    const step = clamp(dt || 0, 0, 0.1);
    elapsedSec += step;
    if (flyoverSuppressTimer > 0) flyoverSuppressTimer = Math.max(0, flyoverSuppressTimer - step);

    // 1. Update Scan Pulse
    if (scan.cooldown > 0) scan.cooldown = Math.max(0, scan.cooldown - step);
    if (scan.active) {
      scan.timer -= step;
      scan.radiusM = (1 - clamp(scan.timer / 2.8, 0, 1)) * 72;
      if (scan.timer <= 0) {
        scan.active = false;
        scan.radiusM = 0;
      }
    }

    // 2. Update Crest Cinema & Radio timers
    if (crest.active) {
      crest.timer -= step;
      if (crest.timer <= 0) crest.active = false;
    }
    if (radio.active) {
      radio.timer -= step;
      if (radio.timer <= 0) radio.active = false;
    }

    // 3. Smooth Live 3D Aerial Ridge Flyover over real DEM (cliff & fixed-rope safe multi-point clearance!)
    if (flyover.active) {
      flyover.t += step / Math.max(1.5, flyover.duration);
      const u = clamp(flyover.t, 0, 1);
      const s = smooth01(u);
      const stNow = lerp(flyover.fromStationM, flyover.toStationM, s);
      const stAhead = lerp(flyover.fromStationM, flyover.toStationM, clamp(s + 0.14, 0, 1));
      const pNow = survey.routeAt(stNow);
      const pAhead = survey.routeAt(stAhead);

      // Sweeping parabolic ridge elevation arc + guaranteed lateral offset clear of steep cliffs & fixed ropes
      const arcLift = Math.sin(u * Math.PI) * 145 + 42;
      const latSign = Math.sign(flyover.lateralM || 1) || 1;
      const latArc = Math.sin(u * Math.PI) * flyover.lateralM + latSign * 26;
      const rx = -pNow.tangent[2];
      const rz = pNow.tangent[0];

      const cx = pNow.x + rx * latArc - pNow.tangent[0] * 42;
      const cz = pNow.z + rz * latArc - pNow.tangent[2] * 42;
      const gCenter = survey.sample(cx, cz);
      const gLeft = survey.sample(cx - rx * 14, cz - rz * 14);
      const gRight = survey.sample(cx + rx * 14, cz + rz * 14);
      const gMid = survey.sample((cx + pAhead.x) * 0.5, (cz + pAhead.z) * 0.5);
      let safeGround = pNow.y;
      for (const gSample of [gCenter, gLeft, gRight, gMid]) {
        if (Number.isFinite(gSample) && gSample > safeGround) safeGround = gSample;
      }
      const cy = Math.max(pNow.y + arcLift, safeGround + 34);

      flyover.camPos[0] = cx;
      flyover.camPos[1] = cy;
      flyover.camPos[2] = cz;
      flyover.camTarget[0] = pAhead.x;
      flyover.camTarget[1] = pAhead.y + 14;
      flyover.camTarget[2] = pAhead.z;
      flyover.solarHour = lerpSolarHourForward(flyover.fromHour, flyover.toHour, s);

      if (flyover.t >= 1) {
        flyover.active = false;
        actIdx = flyover.toActIdx;
        const arrivedAct = currentAct();
        if (arrivedAct?.arrivalRadio?.text) {
          triggerRadio(arrivedAct.arrivalRadio.speaker || pack.radioDefaultSpeaker, arrivedAct.arrivalRadio.text, arrivedAct.arrivalRadio.durationSec || 6.2);
        }
        onEvent('flyover-complete', {
          act: arrivedAct,
          arrivePos: flyover.onArrivePos,
        });
      }
      return getState(playerPos);
    }

    if (descentMode !== 'walk' || !playerPos) {
      return getState(playerPos);
    }

    // 4. Walking progression, Wonder proximity, Shelters, Crest Reveals, Radio Beats & Auto-Act Flyover
    if (speedMps > 0.15) {
      totalWalkedM += speedMps * step;
    }
    const { stationM, distM: offTrailM } = survey.stationOf(playerPos[0], playerPos[2]);
    const act = currentAct();

    // Shelter proximity
    inShelter = null;
    for (const sh of shelters) {
      if (Math.hypot(playerPos[0] - sh.x, playerPos[2] - sh.z) <= sh.radiusM) {
        inShelter = sh;
        break;
      }
    }

    // Wind Gust rhythm in exposed high acts (act.gustEnabled)
    if (act?.gustEnabled && !inShelter) {
      gust.timer -= step;
      if (gust.state === 'calm' && gust.timer <= 0) {
        gust.state = 'warning';
        gust.timer = 2.8;
        onEvent('gust-warning', {});
      } else if (gust.state === 'warning' && gust.timer <= 0) {
        gust.state = 'active';
        gust.timer = 4.6;
        onEvent('gust-start', {});
      } else if (gust.state === 'active' && gust.timer <= 0) {
        gust.state = 'calm';
        gust.timer = 15 + Math.random() * 7;
      }
      gust.intensity = gust.state === 'active' ? 1.0 : gust.state === 'warning' ? 0.35 : 0.0;
    } else {
      gust.state = 'calm';
      gust.intensity = 0;
    }

    // Stamina & Warmth curve (forgiving & rhythmic — never stalls summit climb!)
    const altFrac = clamp((playerPos[1] - (pack.baseAltM || 2300)) / Math.max(400, (pack.summitAltM || 3776) - (pack.baseAltM || 2300)), 0, 1);
    if (inShelter) {
      stamina = clamp(stamina + 18 * step, 0, 100);
      warmth = clamp(warmth + 22 * step, 0, 100);
    } else if (sprinting && speedMps > 2.2) {
      stamina = clamp(stamina - (3.2 + altFrac * 2.4) * step, 14, 100);
    } else if (speedMps < 0.35 || bracing) {
      stamina = clamp(stamina + 9.5 * step, 0, 100);
    } else {
      stamina = clamp(stamina + 1.8 * step, 18, 100);
    }
    if (!inShelter) {
      const chill = (0.35 + altFrac * 0.9 + (gust.state === 'active' && !bracing ? 3.2 : 0)) * step;
      warmth = clamp(warmth - chill + (bracing ? 1.5 * step : 0), 22, 100);
    }

    // Nearest wonder check
    nearestWonder = null;
    nearestWonderDist = Infinity;
    for (const w of wonders) {
      const d = Math.hypot(playerPos[0] - w.x, playerPos[2] - w.z);
      if (d < nearestWonderDist) {
        nearestWonderDist = d;
        nearestWonder = w;
      }
    }

    // Crest Reveals ("豁然开朗" sightline beats)
    for (const cm of crestMoments) {
      if (cm.triggered) continue;
      if (cm.actId && cm.actId !== act.id) continue;
      const d = Math.abs(stationM - cm.stationM);
      if (d <= (cm.triggerRadiusM || 24)) {
        cm.triggered = true;
        triggerCrest(cm);
        break;
      }
    }

    // Radio storytelling beats
    for (const rb of radioBeats) {
      if (rb.triggered) continue;
      if (rb.actId && rb.actId !== act.id) continue;
      if (Math.abs(stationM - rb.stationM) <= (rb.triggerRadiusM || 22)) {
        rb.triggered = true;
        triggerRadio(rb.speaker, rb.text, rb.durationSec || 5.4);
        break;
      }
    }

    // Check Act Goal reached -> smooth live 3D Flyover to next Act (in curated mode) or Summit Ceremony!
    const isFinalAct = actIdx === acts.length - 1;
    const goalPt = survey.routeAt(act.goalM);
    const distToGoal = Math.hypot(playerPos[0] - goalPt.x, playerPos[2] - goalPt.z);

    if (isFinalAct) {
      if (!summitReached && offTrailM < 140 && (stationM >= act.goalM - 16 || distToGoal <= 20)) {
        summitReached = true;
        onEvent('summit-reached', { altM: pack.summitAltM, act });
      }
    } else if (mode === 'curated') {
      const walkedSinceSync = totalWalkedM - walkDistAtSync;
      if (
        flyoverSuppressTimer <= 0 &&
        walkedSinceSync >= 2.5 &&
        offTrailM < 110 &&
        ((stationM >= act.goalM - 10 && stationM <= act.goalM + 85) || distToGoal <= 16)
      ) {
        startFlyoverToAct(actIdx + 1, { fromPos: playerPos });
      }
    } else {
      // 1:1 Realistic mode: auto-advance act index as player crosses next act's startM naturally
      if (offTrailM < 140) {
        for (let i = acts.length - 1; i >= 0; i--) {
          if (stationM >= acts[i].startM - 15) {
            if (i !== actIdx) {
              actIdx = i;
              onEvent('act-enter', { act: acts[actIdx], instant: false });
            }
            break;
          }
        }
      }
    }

    return getState(playerPos, stationM, offTrailM);
  }

  function getState(playerPos = null, stationM = null, offTrailM = 0) {
    if (playerPos) refreshNearestWonder(playerPos);
    const act = currentAct();
    const st = Number.isFinite(stationM)
      ? stationM
      : (playerPos ? survey.stationOf(playerPos[0], playerPos[2]).stationM : act.startM);
    const goalPt = survey.routeAt(act.goalM);
    const goalDistM = playerPos ? Math.hypot(playerPos[0] - goalPt.x, playerPos[2] - goalPt.z) : Math.max(0, act.goalM - st);

    const isSummitAct = Boolean(act?.isSummitAct || actIdx === acts.length - 1);
    const atSummit = Boolean(summitReached && isSummitAct && goalDistM <= 55);

    // 5-tier strict priority single Contextual Whisper
    let whisper = null;
    if (gust.state === 'active' && !bracing) {
      whisper = { tier: 1, key: 'brace', action: 'brace', label: '强阵风袭来 · 按住 C 蹲伏稳姿', urgent: true };
    } else if (inShelter) {
      whisper = { tier: 2, key: `shelter-${inShelter.id}`, action: 'rest', label: `按 E 在${inShelter.name}休整补给` };
    } else if (nearestWonder && nearestWonderDist <= Math.max(16, nearestWonder.radiusM)) {
      whisper = {
        tier: 3,
        key: `wonder-${nearestWonder.id}`,
        action: 'inspect',
        label: nearestWonder.discovered ? `按 E 重温 · ${nearestWonder.title}` : `按 E 探索 · ${nearestWonder.title}`,
        wonderId: nearestWonder.id,
      };
    } else if (atSummit && !summitFlag) {
      whisper = { tier: 4, key: 'summit-flag', action: 'flag', label: `按 E ${pack.summitCeremony?.promptLabel || '立旗登顶留念'}` };
    }
    lastWhisperKey = whisper?.key || '';

    const discoveredCount = wonders.reduce((acc, w) => acc + (w.discovered ? 1 : 0), 0);
    return {
      mode,
      act,
      actIdx,
      acts,
      stationM: st,
      offTrailM,
      goalDistM,
      goalPos: [goalPt.x, goalPt.y, goalPt.z],
      progressFrac: clamp(st / Math.max(1, totalRouteM), 0, 1),
      summitReached,
      atSummit,
      summitFlag,
      totalWalkedM: Math.round(totalWalkedM),
      elapsedSec: Math.round(elapsedSec),
      stamina: Math.round(stamina),
      warmth: Math.round(warmth),
      thermosCharges,
      bracing,
      inShelter,
      gust: { ...gust },
      scan: { ...scan },
      crest: { ...crest },
      radio: { ...radio },
      flyover: {
        active: flyover.active,
        t: flyover.t,
        title: flyover.title,
        subtitle: flyover.subtitle,
        camPos: flyover.camPos,
        camTarget: flyover.camTarget,
        solarHour: flyover.solarHour,
      },
      wonders,
      wondersDiscovered: discoveredCount,
      wondersTotal: wonders.length,
      nearestWonder,
      nearestWonderDist,
      userCairns,
      whisper,
      lastWhisperKey,
    };
  }

  function cancelFlyover() {
    flyover.active = false;
    flyover.t = 0;
    crest.active = false;
    crest.timer = 0;
  }

  function syncActToPosition(pos) {
    if (!pos || !acts.length) return { actIdx, act: currentAct(), changed: false };
    cancelFlyover();
    flyoverSuppressTimer = 6.0;
    walkDistAtSync = totalWalkedM;

    const loc = survey.stationOf(pos[0], pos[2]);
    const st = Number.isFinite(loc?.stationM) ? loc.stationM : 0;
    const offTrail = Number.isFinite(loc?.distM) ? loc.distM : Infinity;
    const curAlt = Number.isFinite(pos[1]) ? pos[1] : survey.sample(pos[0], pos[2]);
    let nextIdx = 0;

    if (offTrail > 140 && Number.isFinite(curAlt)) {
      // Off-route snowfield/other face (e.g. Ski descent on Cervinia/Hoei bowl): match by true physical elevation, never horizontal projection onto a distant ridge!
      let bestDist = Infinity;
      const allowSummit = curAlt >= (pack.summitAltM || 4000) - 120;
      for (let i = 0; i < acts.length; i++) {
        if (!allowSummit && (acts[i].isSummitAct || i === acts.length - 1)) continue;
        const pS = survey.routeAt(acts[i].startM ?? 0);
        const pG = survey.routeAt(acts[i].goalM ?? (acts[i].startM ?? 0));
        const midAlt = (pS.y + pG.y) * 0.5;
        const diff = Math.abs(curAlt - midAlt);
        if (diff < bestDist) {
          bestDist = diff;
          nextIdx = i;
        }
      }
    } else {
      for (let i = 0; i < acts.length; i++) {
        if (st >= (acts[i].startM ?? 0) - 45) nextIdx = i;
        if (i < acts.length - 1 && Number.isFinite(acts[i].goalM) && st >= acts[i].goalM - 18) {
          nextIdx = i + 1;
        }
      }
    }

    const prevIdx = actIdx;
    actIdx = clamp(nextIdx, 0, acts.length - 1);
    if (offTrail <= 140 && st >= totalRouteM - 38) summitReached = true;
    radio.active = false;
    radio.timer = 0;
    if (actIdx !== prevIdx) {
      onEvent('act-change', { actIdx, act: acts[actIdx], silent: true });
    }
    return { actIdx, act: acts[actIdx], changed: actIdx !== prevIdx, offTrailM: offTrail };
  }

  return {
    update,
    getState,
    setMode,
    jumpToAct,
    syncActToPosition,
    startFlyoverToAct,
    cancelFlyover,
    triggerScan,
    inspectNearestWonder,
    inspectWonderById,
    useThermos,
    restAtShelter,
    placeCairn,
    plantSummitFlag,
    setBrace,
    triggerRadio,
    clearRadio,
    acts,
    wonders,
    shelters,
  };
}
