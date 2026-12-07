// Unified 1:1 Real-Scale Mountain Expedition Scene Runtime (mountain-scene.mjs)
// Connects any declarative MountainPack into:
//   - Multi-ring real DEM + dynamic 2m detail patch + zero-pop biome PBR shader (<= 5 terrain samplers)
//   - NOAA solar astronomy + starry night + Sea of Clouds + Lenticular Cap Cloud + 4 weather regimes
//   - Living Mountain (real CC0 PBR GLB wildlife & 20+ NPCs + custom cultural landmarks + obstacle collisions)
//   - 5-Act Grandeur Ascent Director + smooth 4.3s live 3D ridge flyovers + >= 26 Wonders + Summit Ceremony
//   - 60Hz Alpine Skiing + Barometric Paragliding + 4 Curated Freeride Drop-Ins (reusing verified Everest physics/gear/FX/audio!)
//   - 10-Track Regional Pure Web Audio Random-Shuffle Soundtrack + live Pause/N track skip
//   - MockLife V3 Optical Ink & Carbon Cinema HUD + 3P/1P/Panorama/Photo cameras + zero-error WebGL2 audit hook

import { openMountainSurvey, buildMountainTerrain } from './mountain-terrain.mjs?build=mountain-forge-13';
import { createMountainAtmosphere, MOUNTAIN_WEATHER_PRESETS } from './mountain-atmosphere.mjs?build=mountain-forge-13';
import { createMountainAscentDirector } from './mountain-ascent-director.mjs?build=mountain-forge-13';
import { createMountainWorldFx } from './mountain-ascent-world-fx.mjs?build=mountain-forge-13';
import { createMountainLivingWorld } from './mountain-living-world.mjs?build=mountain-forge-13';
import { createMountainSoundtrack } from './mountain-soundtrack.mjs?build=mountain-forge-13';
import { createMountainHud } from './mountain-hud.mjs?build=mountain-forge-13';
import { createEverestSkiMode } from '../../../everest-ski-mode.mjs?build=everest-ascent-116';
import { createEverestGlideMode } from '../../../everest-glide-mode.mjs?build=everest-ascent-116';
import { createEverestFreerideCourse } from '../../../everest-freeride-course.mjs';
import { createEverestDescentGear } from '../../../everest-descent-gear.mjs?build=everest-ascent-116';
import { createEverestDescentFx } from '../../../everest-descent-fx.mjs?build=everest-ascent-116';
import { createEverestDescentAudio } from '../../../everest-descent-audio.mjs';
import { createEverestCinemaPost } from '../../../everest-cinema-post.mjs';
import { installBootFetchGuard } from '../../../everest-net.mjs';
import { fieldPixelBudget } from '../../../field-pixel-budget.mjs?build=khumbu-field-30';
import { createJourneyClimberLoader } from '../../../alpine-expedition-climber.mjs?build=khumbu-stride-31';
import { createSnowFootprints } from '../../../alpine-session-footprints.mjs?build=everest-interaction-20261109-f4';
import { syncFieldHeadlamp } from '../../../alpine-safety-kit.mjs?build=khumbu-field-30';

const clamp = (v, lo, hi) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo);
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

const DEFAULT_LIGHTING_MOODS = Object.freeze([
  { id: 'dawn', label: '日出御来光', hour: 5.30, grade: { exposure: 1.24, bloom: 0.34, shafts: 0.42, clarity: 0.34, shadowBlue: 1.04, warmth: 1.32 } },
  { id: 'morning', label: '晨曦澄明', hour: 6.55, grade: { exposure: 1.18, bloom: 0.24, shafts: 0.32, clarity: 0.36, shadowBlue: 0.96, warmth: 1.12 } },
  { id: 'alpenglow', label: '赤富士晨辉', hour: 5.55, grade: { exposure: 1.28, bloom: 0.36, shafts: 0.44, clarity: 0.34, shadowBlue: 1.04, warmth: 1.48 } },
  { id: 'night', label: '星夜火龙', hour: 2.75, grade: { exposure: 1.22, bloom: 0.46, shafts: 0.10, clarity: 0.30, shadowBlue: 1.38, warmth: 0.80 } },
]);

export function mountMountainExpedition(host, {
  pack,
  storage = null,
  embeddedShell = false,
  initialStop = null,
  initialMuted = false,
  loadout = null,
  returnLabel = '返回寰行首页',
  qa = false,
  onStatus = () => {},
  onReady = () => {},
  onTelemetry = () => {},
  onComplete = () => {},
  onExit = () => {},
} = {}) {
  const root = document.createElement('section');
  host.replaceChildren(root);

  const ctl = new AbortController();
  const signal = ctl.signal;
  const lightingMoods = pack.lightingMoods || DEFAULT_LIGHTING_MOODS;

  let disposed = false;
  let paused = false;
  let muted = Boolean(initialMuted);
  let audioCtx = null;
  let rafId = 0;
  let lastFrameTs = 0;
  let elapsedSec = 0;

  let hud = null;
  let soundtrack = null;
  let descentAudio = null;
  let renderer = null;
  let cinemaPost = null;
  let scene = null;
  let camera = null;
  let survey = null;
  let terrain = null;
  let sky = null;
  let director = null;
  let worldFx = null;
  let livingWorld = null;
  let climber = null;
  let printOwner = null;
  let headLamp = null;
  let descentGear = null;
  let descentFx = null;
  let skiMode = null;
  let glideMode = null;
  let freerideCourse = null;
  let descentCfg = null;
  let hostRO = null;
  let uninstallNet = null;
  let hostW = host.clientWidth || 1280;
  let hostH = host.clientHeight || 720;

  // Player & Camera State
  const playerPos = [0, pack.baseAltM || 2300, 0];
  let faceYaw = 0;
  let walkSpeed = 0;
  let descentMode = 'walk'; // 'walk' | 'ski' | 'glide'
  let activeLineId = null;
  let fpv = false;
  let gazeMode = false;
  let gazeFov = 50;
  let gazeHideClimber = false;
  let panoramaMode = false;
  let lightingMoodIdx = 0;
  let userMoodOverride = false;
  let userWeatherOverride = false;
  let liveSolarHour = pack.acts?.[0]?.solarHour ?? 6.4;
  let lastAscentState = null;
  let lastLightInfo = null;
  let shadowCounter = 0;
  let footstepTimer = 0;
  let pixelBudget = null;
  let qualityMode = 'auto';
  let maxDprCap = 2.0;

  // Camera Orbit State
  const camState = {
    yaw: 0,
    pitch: 0.24,
    zoom: 6.2,
    curPos: null,
    curLook: null,
    orbitDrag: false,
    manualCooldown: 0,
  };

  // Skill v11.0 Full-Massif Free 360° Orbitable Helicopter Panorama (drag yaw/pitch + wheel zoom 1400..11500m!)
  const panoState = {
    yaw: 0,
    pitch: 0.24,
    dist: 5200,
    manualCooldown: 0,
  };

  // Skill v14.0 Guided 3D Wonder Focus Camera State (live non-blocking landmark framing + screen reticle pin!)
  const wonderFocus = {
    active: false,
    wonder: null,
    isFarVista: false,
    target: [0, 0, 0],
    pinWorld: [0, 0, 0],
    camAnchor: [0, 0, 0],
    orbitYaw: 0,
    orbitPitch: 0.16,
    dist: 9.0,
    fov: 48,
    label: '',
    distLabel: '',
    prevFov: 62,
    relocatedPatch: false,
  };

  function formatFocusDist(m) {
    if (!Number.isFinite(m) || m < 1) return '';
    if (m >= 1000) return `${(m / 1000).toFixed(1)} km`;
    return `${Math.round(m)} m`;
  }

  function resolveWonderFocusSpec(w) {
    const f = w.focus || {};
    const distLms = [...(pack.distantLandmarks || []), ...(pack.panoramaLandmarks || [])];
    const wPos = [w.x, Number.isFinite(w.y) ? w.y : currentGround(w.x, w.z), w.z];

    // 1. Far landmark / peak / summit / compass vista target
    if (f.lookAtPeakId || f.lookAtSummit || Number.isFinite(f.lookAtAzimuthDeg)) {
      let tx = wPos[0], ty = wPos[1] + 80, tz = wPos[2];
      let pinLabel = f.pinLabel || w.title;
      if (f.lookAtPeakId) {
        const lm = distLms.find((p) => p.id === f.lookAtPeakId || (p.name && p.name.includes(f.lookAtPeakId)));
        if (lm) {
          tx = lm.x;
          ty = lm.y;
          tz = lm.z;
          pinLabel = f.pinLabel || lm.name || w.title;
        }
      } else if (f.lookAtSummit && survey) {
        const sPt = survey.routeAt(survey.totalLengthM);
        tx = sPt.x;
        ty = (Number.isFinite(sPt.y) ? sPt.y : pack.summitAltM) + (f.lookAtHeightM ?? 18);
        tz = sPt.z;
      } else if (Number.isFinite(f.lookAtAzimuthDeg)) {
        const az = (f.lookAtAzimuthDeg * Math.PI) / 180;
        const el = ((f.lookAtElevDeg ?? 4) * Math.PI) / 180;
        const d = f.lookAtDistM ?? 2200;
        tx = wPos[0] + Math.sin(az) * Math.cos(el) * d;
        tz = wPos[2] - Math.cos(az) * Math.cos(el) * d;
        ty = wPos[1] + Math.sin(el) * d;
      }
      // Vantage sits at player (if within 60m of wonder) or at the wonder station overlook
      const playerNear = Math.hypot(playerPos[0] - wPos[0], playerPos[2] - wPos[2]) < 75;
      const vx = playerNear ? playerPos[0] : wPos[0];
      const vz = playerNear ? playerPos[2] : wPos[2];
      const vg = currentGround(vx, vz);
      const vy = (Number.isFinite(vg) ? vg : wPos[1]) + (f.camElevM ?? 4.2);
      const dx = tx - vx, dy = ty - vy, dz = tz - vz;
      const hDist = Math.hypot(dx, dz);
      const fullDist = Math.hypot(dx, dy, dz);
      const yaw = Math.atan2(dx, dz);
      const pitch = Math.atan2(dy, Math.max(1, hDist));
      return {
        isFarVista: true,
        target: [tx, ty, tz],
        pinWorld: [tx, ty, tz],
        camAnchor: [vx, vy, vz],
        orbitYaw: yaw,
        orbitPitch: clamp(pitch, -0.45, 0.72),
        dist: fullDist,
        fov: f.fovDeg ?? 44,
        label: pinLabel,
        distLabel: f.distLabel || formatFocusDist(hDist),
      };
    }

    // 2. Near-field 3D landmark / wildlife / prop showcase
    let tx = wPos[0], tz = wPos[2];
    let explicitY = null;
    if (Array.isArray(f.lookAtWorld) && f.lookAtWorld.length >= 3) {
      tx = f.lookAtWorld[0];
      explicitY = f.lookAtWorld[1];
      tz = f.lookAtWorld[2];
    } else if (Array.isArray(f.lookAtWorldXZ) && f.lookAtWorldXZ.length >= 2) {
      tx = f.lookAtWorldXZ[0];
      tz = f.lookAtWorldXZ[1];
    } else if (f.lookAtRouteEnd && survey) {
      const rp = survey.routeAt(survey.totalLengthM);
      tx = rp.x;
      tz = rp.z;
    } else if (Number.isFinite(f.lookAtStationM) && survey) {
      const rp = survey.routeAt(f.lookAtStationM);
      const rx = -rp.tangent[2], rz = rp.tangent[0];
      const side = f.lookAtSideM ?? w.sideM ?? 0;
      tx = rp.x + rx * side;
      tz = rp.z + rz * side;
    }
    if (Array.isArray(f.lookAtWorldDelta) && f.lookAtWorldDelta.length >= 2) {
      tx += f.lookAtWorldDelta[0];
      tz += f.lookAtWorldDelta[1];
    }
    const tg = currentGround(tx, tz);
    const baseY = Number.isFinite(explicitY) ? explicitY : (Number.isFinite(tg) ? tg : wPos[1]);
    const ty = baseY + (f.lookAtHeightM ?? (w.category === 'ecology' ? 1.15 : 2.1));
    const camDist = f.camDistM ?? (w.category === 'ecology' ? 7.2 : 10.5);

    // Choose 3/4 approach angle from player side (or route approach tangent if inspecting remotely from Journal)
    const pDist = Math.hypot(playerPos[0] - tx, playerPos[2] - tz);
    let approachYaw;
    if (Number.isFinite(f.camAzimuthDeg)) {
      approachYaw = (f.camAzimuthDeg * Math.PI) / 180;
    } else if (pDist > 2.0 && pDist < 85) {
      approachYaw = Math.atan2(playerPos[0] - tx, playerPos[2] - tz) + ((f.camAzimuthOffsetDeg ?? 20) * Math.PI) / 180;
    } else if (survey && Number.isFinite(w.stationM)) {
      const rp = survey.routeAt(w.stationM);
      approachYaw = Math.atan2(-rp.tangent[0], -rp.tangent[2]) + ((f.camAzimuthOffsetDeg ?? 28) * Math.PI) / 180;
    } else {
      approachYaw = camState.yaw + Math.PI + 0.35;
    }
    return {
      isFarVista: false,
      target: [tx, ty, tz],
      pinWorld: [tx, ty + (f.pinLiftM ?? 0.9), tz],
      camAnchor: [tx, ty, tz],
      orbitYaw: approachYaw,
      orbitPitch: clamp(f.camPitchRad ?? 0.22, -0.1, 0.72),
      dist: camDist,
      fov: f.fovDeg ?? 48,
      label: f.pinLabel || w.title,
      distLabel: pDist < 900 ? formatFocusDist(Math.max(2, pDist)) : `${Math.round(baseY)} m`,
    };
  }

  function enterWonderFocus(w) {
    if (!w || !survey || !hud) return;
    if (panoramaMode) panoramaMode = false;
    if (gazeMode) gazeMode = false;
    hud.closeModal();
    paused = false;
    const spec = resolveWonderFocusSpec(w);
    wonderFocus.active = true;
    wonderFocus.wonder = w;
    wonderFocus.isFarVista = spec.isFarVista;
    wonderFocus.target = spec.target;
    wonderFocus.pinWorld = spec.pinWorld;
    wonderFocus.camAnchor = spec.camAnchor;
    wonderFocus.orbitYaw = spec.orbitYaw;
    wonderFocus.orbitPitch = spec.orbitPitch;
    wonderFocus.dist = spec.dist;
    wonderFocus.fov = spec.fov;
    wonderFocus.label = spec.label;
    wonderFocus.distLabel = spec.distLabel;
    wonderFocus.prevFov = camera?.fov ?? 62;
    // If inspecting a distant discovered wonder from the Journal, shift near terrain patch & living-world culling temporarily so high-res ground, buildings & wildlife render cleanly!
    const focusCullPos = spec.isFarVista ? spec.camAnchor : spec.target;
    const focusGroundX = focusCullPos[0];
    const focusGroundZ = focusCullPos[2];
    wonderFocus.relocatedPatch = Math.hypot(focusGroundX - playerPos[0], focusGroundZ - playerPos[2]) > 90;
    if (wonderFocus.relocatedPatch) {
      terrain?.updateNearPatch?.(focusGroundX, focusGroundZ);
    }
    livingWorld?.update?.(0, { playerPos: focusCullPos, nightFactor: lastLightInfo?.nightFactor ?? 0 });
    worldFx?.update?.(0, {
      ascState: lastAscentState,
      nightFactor: lastLightInfo?.nightFactor ?? 0,
      panoramaActive: false,
      playerPos: focusCullPos,
    });
    // Snap camera nicely toward the focus target so even first frame after click is oriented toward subject
    camState.curPos = null;
    hud.updateHorizonLabels([], { hidden: true });
    hud.openWonderCard(w, {
      isFarVista: spec.isFarVista,
      distLabel: spec.distLabel,
    });
    syncAscentHud();
  }

  function exitWonderFocus({ silent = false } = {}) {
    if (!wonderFocus.active) {
      hud?.closeWonderSheet?.();
      return;
    }
    const wasRelocated = wonderFocus.relocatedPatch;
    wonderFocus.active = false;
    wonderFocus.wonder = null;
    wonderFocus.relocatedPatch = false;
    hud?.closeWonderSheet?.();
    hud?.updateFocusPin?.({ visible: false });
    if (wasRelocated) {
      terrain?.updateNearPatch?.(playerPos[0], playerPos[2]);
    }
    livingWorld?.update?.(0, { playerPos, nightFactor: lastLightInfo?.nightFactor ?? 0 });
    camState.curPos = null;
    if (!silent) syncAscentHud();
  }

  function setPanoramaMode(on) {
    const next = Boolean(on);
    if (next && wonderFocus.active) exitWonderFocus({ silent: true });
    if (next && !panoramaMode) {
      const radDist = Math.hypot(playerPos[0], playerPos[2]);
      const baseAlt = pack.biome?.valleyAltM ?? 1400;
      const relief = Math.max(1200, (pack.summitAltM || 3776) - baseAlt);
      const defaultDist = pack.panorama?.initialDistM ?? clamp(relief * 2.15, 3600, 6200);
      // Offset azimuth slightly (+0.34 rad) from climber's radial axis for dramatic 3/4 diagonal composition showing full cone, route & Five Lakes!
      panoState.yaw = radDist > 120 ? Math.atan2(playerPos[0], playerPos[2]) + 0.34 : Math.PI * 0.22;
      panoState.pitch = pack.panorama?.initialPitch ?? 0.24;
      panoState.dist = defaultDist;
      panoState.manualCooldown = 0;
    }
    panoramaMode = next;
    syncAscentHud();
  }

  function isTouchUi() {
    return typeof matchMedia === 'function' && (matchMedia('(pointer:coarse)').matches || matchMedia('(max-width:760px)').matches);
  }

  // Input State
  const keys = new Set();
  const stickAxis = { x: 0, y: 0, run: false };
  let stickPointerId = null;
  let dragPointerId = null;
  let lastDragX = 0;
  let lastDragY = 0;

  function getSharedAudioContext() {
    if (audioCtx) return audioCtx;
    const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioCtx) return null;
    try { audioCtx = new AudioCtx({ latencyHint: 'interactive' }); } catch { audioCtx = null; }
    return audioCtx;
  }

  function unlockAudio() {
    soundtrack?.unlock();
    const c = getSharedAudioContext();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }

  function currentGround(x, z) {
    return survey ? survey.sample(x, z) : (pack.baseAltM || 2300);
  }

  function updateStatus(msg) {
    hud?.setLoading(true, msg);
    onStatus?.(msg);
  }

  function syncAscentHud() {
    if (!director || !hud) return;
    lastAscentState = director.getState(playerPos);
    if (worldFx) {
      worldFx.update(0.016, {
        ascState: lastAscentState,
        nightFactor: lastLightInfo?.nightFactor ?? 0,
        panoramaActive: panoramaMode,
        playerPos,
      });
    }
    hud.updateHud({
      ascState: lastAscentState,
      descentMode,
      descentTel: descentMode === 'ski' ? skiMode?.telemetry() : descentMode === 'glide' ? glideMode?.telemetry() : null,
      freerideState: freerideCourse?.state?.(),
      altM: playerPos[1],
      gazeMode,
      panoramaMode,
      solarHour: liveSolarHour,
      gazeFov,
      weatherLabel: sky?.getWeather()?.label,
      currentTrack: soundtrack?.getCurrentTrack(),
    });
  }

  function handleHudCommand(cmd, payload = {}) {
    unlockAudio();
    if (cmd === 'panorama-exit') {
      panoramaMode = false;
      syncAscentHud();
      return;
    }
    if (cmd === 'resume') {
      hud.closeModal();
      paused = false;
      syncAscentHud();
      return;
    }
    if (cmd === 'pause') {
      paused = true;
      const qualityLabels = { auto: '自动适配', fast: '流畅省电', sharp: '超清画质' };
      hud.openPauseMenu({
        altM: playerPos[1],
        currentTrack: soundtrack?.getCurrentTrack(),
        muted,
        lightingLabel: lightingMoods[lightingMoodIdx]?.label,
        weatherLabel: sky?.getWeather()?.label,
        qualityLabel: qualityLabels[qualityMode] || '自动适配',
        panoramaMode,
        ascentMode: director?.getState(playerPos)?.mode,
        fpv,
        thermosCharges: lastAscentState?.thermosCharges ?? 3,
        descentMode,
        returnLabel,
      });
      return;
    }
    if (cmd === 'next-track') {
      const tr = soundtrack?.nextTrack(descentMode);
      if (tr) {
        hud.syncBgmLabel(tr);
        hud.showToast(`♪ 随机配乐 · ${tr.title}`, 2800);
      }
      return;
    }
    if (cmd === 'toggle-mute') {
      muted = !muted;
      soundtrack?.setMuted(muted);
      descentAudio?.setMuted(muted);
      if (hud.getActiveModal() === 'pause') handleHudCommand('pause');
      return;
    }
    if (cmd === 'scan') {
      if (hud.getActiveModal()) {
        hud.closeModal();
        paused = false;
      }
      if (descentMode === 'walk' && director?.triggerScan(playerPos)) {
        soundtrack?.playUiCue('scan');
        const st = director.getState(playerPos);
        hud.showToast(st.scan.nearbyCount > 0 ? `地形扫描 · 附近发现 ${st.scan.nearbyCount} 处风物坐标` : '地形扫描 · 沿山道前行探索新风物', 2600);
      }
      return;
    }
    if (cmd === 'chapters' || cmd === 'chapters-tab') {
      paused = true;
      hud.openChaptersModal({
        acts: director?.acts || pack.acts || [],
        freerideLines: freerideCourse?.lines || pack.freeride?.lines || [],
        currentActId: lastAscentState?.act?.id,
        tab: payload.tab || 'acts',
      });
      return;
    }
    if (cmd === 'journal' || cmd === 'journal-tab') {
      paused = true;
      hud.openJournalModal(director?.wonders || [], payload.tab || 'all');
      return;
    }
    if (cmd === 'jump-act') {
      exitWonderFocus({ silent: true });
      const isPortraitJump = hostW / Math.max(1, hostH) < 0.85;
      const res = director?.jumpToAct(payload.actId, { portrait: isPortraitJump });
      if (res) {
        exitDescentToWalk({ silent: true, syncAct: false });
        playerPos[0] = res.pos[0];
        playerPos[1] = res.pos[1];
        playerPos[2] = res.pos[2];
        const yawOff = isPortraitJump
          ? (res.act?.initialCamYawOffsetPortrait ?? res.act?.initialCamYawOffset ?? 0)
          : (res.act?.initialCamYawOffset || 0);
        camState.yaw = res.act?.initialCamYaw ?? (res.yaw + yawOff);
        faceYaw = (isPortraitJump && Math.abs(yawOff) > 0.25) ? camState.yaw : res.yaw;
        const jumpPitch = isPortraitJump
          ? (res.act?.initialCamPitchPortrait ?? res.act?.initialCamPitch)
          : res.act?.initialCamPitch;
        if (Number.isFinite(jumpPitch)) camState.pitch = jumpPitch;
        else camState.pitch = 0.20;
        camState.curPos = null;
        userMoodOverride = false;
        liveSolarHour = res.act.solarHour;
        if (!userWeatherOverride && res.act.weatherPreset) sky?.setWeather(res.act.weatherPreset);
        terrain?.updateNearPatch(playerPos[0], playerPos[2]);
        hud.closeModal();
        paused = false;
        syncAscentHud();
        hud.showToast(`已抵达 · ${payload.actId === 'summit' ? `${pack.shortName}顶峰` : res.act.title}`, 2800);
      }
      return;
    }
    if (cmd === 'start-descent') {
      exitWonderFocus({ silent: true });
      hud.closeModal();
      paused = false;
      startDescentMode(payload.mode, null);
      return;
    }
    if (cmd === 'start-line') {
      exitWonderFocus({ silent: true });
      hud.closeModal();
      paused = false;
      const found = (freerideCourse?.lines || []).find((l) => l.id === payload.lineId);
      if (found) startDescentMode(found.mode, found.id);
      return;
    }
    if (cmd === 'exit-descent') {
      exitDescentToWalk();
      hud.closeModal();
      paused = false;
      syncAscentHud();
      return;
    }
    if (cmd === 'cycle-lighting') {
      userMoodOverride = true;
      lightingMoodIdx = (lightingMoodIdx + 1) % lightingMoods.length;
      liveSolarHour = lightingMoods[lightingMoodIdx].hour;
      hud.showToast(`光影切换 · ${lightingMoods[lightingMoodIdx].label}`, 2200);
      if (hud.getActiveModal() === 'pause') handleHudCommand('pause');
      return;
    }
    if (cmd === 'cycle-weather') {
      userWeatherOverride = true;
      const w = sky?.cycleWeather();
      if (w) hud.showToast(`天气切换 · ${w.label}`, 2200);
      if (hud.getActiveModal() === 'pause') handleHudCommand('pause');
      return;
    }
    if (cmd === 'toggle-mode') {
      const next = lastAscentState?.mode === 'realistic' ? 'curated' : 'realistic';
      director?.setMode(next);
      hud.showToast(next === 'realistic' ? '已切换 · 1:1 全程实走模式' : '已切换 · 5幕精选飞越模式', 2600);
      if (hud.getActiveModal() === 'pause') handleHudCommand('pause');
      return;
    }
    if (cmd === 'toggle-fpv') {
      fpv = !fpv;
      hud.showToast(fpv ? '已切换 · 第一人称沉浸视角' : '已切换 · 第三人称视角', 2000);
      if (hud.getActiveModal() === 'pause') handleHudCommand('pause');
      return;
    }
    if (cmd === 'toggle-panorama') {
      hud.closeModal();
      paused = false;
      setPanoramaMode(!panoramaMode);
      if (!panoramaMode) hud.showToast('已恢复跟随视角', 1800);
      return;
    }
    if (cmd === 'cycle-quality') {
      const order = ['auto', 'fast', 'sharp'];
      qualityMode = order[(order.indexOf(qualityMode) + 1) % order.length];
      const labels = { auto: '自动适配', fast: '流畅省电', sharp: '超清画质' };
      if (pixelBudget && renderer) {
        pixelBudget.setMode(qualityMode === 'sharp' ? 'auto' : qualityMode);
        const cap = qualityMode === 'fast' ? 1.15 : (qualityMode === 'sharp' ? Math.min(2.0, devicePixelRatio || 1.5) : maxDprCap);
        renderer.setPixelRatio(Math.min(cap, pixelBudget.value()));
      }
      cinemaPost?.setTier?.(qualityMode === 'fast' ? 'fast' : 'cinema');
      hud.showToast(`画质档位 · ${labels[qualityMode]}`, 2000);
      if (hud.getActiveModal() === 'pause') handleHudCommand('pause');
      return;
    }
    if (cmd === 'brace-toggle') {
      if (descentMode === 'walk') {
        const nextBrace = !lastAscentState?.bracing;
        director?.setBrace(nextBrace);
        syncAscentHud();
        hud.showToast(nextBrace ? '已伏低稳姿 · 抵御强阵风' : '已恢复直立行进', 1600);
      }
      return;
    }
    if (cmd === 'use-thermos') {
      if (director?.useThermos()) {
        hud.showToast('饮用热茶补给 · 体力与体温回升!', 2400);
      } else {
        hud.showToast('热茶已用完 · 前往山小屋可免费补满', 2400);
      }
      if (hud.getActiveModal() === 'pause') handleHudCommand('pause');
      return;
    }
    if (cmd === 'gaze-enter') {
      hud.closeModal();
      paused = false;
      panoramaMode = false;
      gazeMode = true;
      hud.updateHorizonLabels([], { hidden: true });
      syncAscentHud();
      return;
    }
    if (cmd === 'gaze-exit') {
      gazeMode = false;
      gazeHideClimber = false;
      if (camera) { camera.fov = 62; camera.updateProjectionMatrix(); }
      syncAscentHud();
      return;
    }
    if (cmd === 'gaze-wide') { gazeFov = 68; syncAscentHud(); return; }
    if (cmd === 'gaze-std') { gazeFov = 50; syncAscentHud(); return; }
    if (cmd === 'gaze-tele') { gazeFov = 32; syncAscentHud(); return; }
    if (cmd === 'gaze-fov' && Number.isFinite(payload.fov)) {
      gazeFov = clamp(payload.fov, 24, 82);
      if (camera) { camera.fov = gazeFov; camera.updateProjectionMatrix(); }
      return;
    }
    if (cmd === 'gaze-solar' && Number.isFinite(payload.hour)) {
      userMoodOverride = true;
      liveSolarHour = clamp(payload.hour, 0, 23.95);
      return;
    }
    if (cmd === 'gaze-weather') {
      userWeatherOverride = true;
      const w = sky?.cycleWeather();
      if (w) hud.showToast(`天气切换 · ${w.label}`, 2000);
      syncAscentHud();
      return;
    }
    if (cmd === 'gaze-hide') { gazeHideClimber = !gazeHideClimber; return; }
    if (cmd === 'poster') {
      syncAscentHud();
      paused = true;
      let snap = '';
      try {
        renderSceneFrame(0.016);
        snap = renderer?.domElement?.toDataURL('image/jpeg', 0.90) || '';
      } catch {}
      hud.openPosterModal({ snapshotUrl: snap, ascState: lastAscentState, liveAltM: playerPos[1] });
      return;
    }
    if (cmd === 'open-flag') {
      syncAscentHud();
      paused = true;
      hud.openSummitFlagModal(lastAscentState?.summitFlag);
      return;
    }
    if (cmd === 'wonder-close') {
      exitWonderFocus();
      return;
    }
    if (cmd === 'focus-wonder') {
      const w = director?.inspectWonderById?.(payload.wonderId);
      if (w) {
        soundtrack?.playUiCue('discover');
        enterWonderFocus(w);
      }
      return;
    }
    if (cmd === 'whisper-action') {
      const a = payload.action;
      if (a === 'rest') {
        if (director?.restAtShelter()) {
          soundtrack?.playUiCue('discover');
          syncAscentHud();
          hud.showToast('山小屋休整完毕 · 体力体温与热茶已补满!', 3000);
        }
      } else if (a === 'inspect') {
        const w = director?.inspectNearestWonder(playerPos);
        if (w) {
          soundtrack?.playUiCue('discover');
          enterWonderFocus(w);
        }
      } else if (a === 'flag') {
        exitWonderFocus({ silent: true });
        syncAscentHud();
        paused = true;
        hud.openSummitFlagModal(lastAscentState?.summitFlag);
      } else if (a === 'ski-air-glide' && descentMode === 'ski') {
        const sk = skiMode?.telemetry();
        if (sk && (!sk.grounded || sk.airTime > 0.04 || sk.aglM >= 0.9)) {
          freerideCourse?.notifyEvent('base-pop');
          startDescentMode('glide', null, { exactPos: true, midAir: true, initialSpeedMps: Math.max(18, sk.speedMps || 20) });
          hud.showToast('极限跳伞连携 · 空中展翼成功！×2 FLOW', 3200);
        }
      }
      return;
    }
    if (cmd === 'submit-flag') {
      const fl = director?.plantSummitFlag(payload.inscription);
      soundtrack?.playUiCue('summit');
      hud.closeModal();
      paused = false;
      syncAscentHud();
      hud.showToast(`登顶纪念旗已立起 · 「${fl.inscription}」`, 3800);
      onComplete?.({
        title: `登顶${pack.name} ${Math.round(pack.summitAltM)}m`,
        summary: fl.inscription,
        elevationM: pack.summitAltM,
      });
      return;
    }
    if (cmd === 'descent-btn') {
      if (payload.act === 'jump') {
        if (descentMode === 'ski') {
          skiMode?.requestJump();
          descentFx?.breakTrack?.();
        } else if (descentMode === 'glide') {
          glideMode?.setFlare(true);
        }
      } else if (payload.act === 'switch-glide') {
        if (descentMode === 'ski') {
          const sk = skiMode?.telemetry();
          startDescentMode('glide', null, { exactPos: true, midAir: !sk?.grounded, initialSpeedMps: sk?.speedMps || 18 });
        } else if (descentMode === 'glide') {
          startDescentMode('ski', null, { exactPos: true });
        }
      } else if (payload.act === 'restart') {
        startDescentMode(descentMode, activeLineId);
      }
      return;
    }
    if (cmd === 'descent-tuck') {
      if (descentMode === 'ski') skiMode?.setTuck(Boolean(payload.active));
      if (descentMode === 'glide') glideMode?.setDive(Boolean(payload.active));
      return;
    }
    if (cmd === 'exit-scene') {
      destroy();
      onExit?.();
    }
  }

  function startDescentMode(mode, lineId = null, opts = {}) {
    if (!skiMode || !glideMode || !survey) return;
    director?.cancelFlyover?.();
    director?.clearRadio?.();
    descentFx?.resetTracks?.();
    activeLineId = lineId || null;
    const courseDrop = lineId ? freerideCourse?.startLine(lineId) : (freerideCourse?.stopLine(), null);

    let origin = [playerPos[0], playerPos[1], playerPos[2]];
    let yaw = faceYaw;
    if (courseDrop) {
      origin = [courseDrop.startX, courseDrop.startY, courseDrop.startZ];
      yaw = courseDrop.startYaw;
      opts = { ...opts, exactPos: true };
    } else if (!opts.exactPos) {
      if (mode === 'ski' && descentCfg?.ski?.summitOrigin) {
        const [sx, sz] = descentCfg.ski.summitOrigin;
        origin = [sx, currentGround(sx, sz), sz];
        yaw = descentCfg.ski.defaultYaw ?? descentCfg.defaultYaw ?? 0;
      } else if (mode === 'glide' && descentCfg?.glide?.summitLaunch) {
        const [gx, gz] = descentCfg.glide.summitLaunch;
        origin = [gx, currentGround(gx, gz), gz];
        yaw = descentCfg.glide.summitLaunchYaw ?? descentCfg.glide.defaultYaw ?? descentCfg.defaultYaw ?? 0;
      } else {
        const sumAct = (pack.acts || []).at(-1);
        const sumPt = survey.routeAt(sumAct ? sumAct.goalM : survey.totalLengthM);
        origin = [sumPt.x, sumPt.y, sumPt.z];
        yaw = descentCfg?.defaultYaw ?? pack.descent?.defaultYaw ?? 0;
      }
    }

    if (mode === 'ski') {
      glideMode.stop();
      descentMode = 'ski';
      descentGear?.setMode?.('ski');
      const p = skiMode.start(origin, yaw, opts);
      playerPos[0] = p[0]; playerPos[1] = p[1]; playerPos[2] = p[2];
      faceYaw = skiMode.yaw;
      camState.yaw = faceYaw;
      camState.curPos = null;
      if (liveSolarHour < 5.2 || liveSolarHour > 19.0) liveSolarHour = 7.4;
      const primarySkiLine = descentCfg?.freeride?.lines?.find((l) => l.mode === 'ski');
      const skiBanner = primarySkiLine?.name || `${pack.shortName}粉雪速降`;
      hud.showToast(
        courseDrop
          ? `自由式挑战 · ${courseDrop.name}`
          : (isTouchUi()
            ? `${skiBanner} · 摇杆刻滑 / 右键起跳 / 腾空点开伞`
            : `${skiBanner} · WASD刻滑 / 空格起跳 / E空中开伞`),
        3600
      );
    } else if (mode === 'glide') {
      skiMode.stop();
      descentMode = 'glide';
      descentGear?.setMode?.('glide');
      const gHere = currentGround(origin[0], origin[2]);
      const baseFloor = Number.isFinite(gHere) ? gHere : origin[1];
      const launchY = opts.midAir
        ? Math.max(origin[1] + 5.5, baseFloor + 10.5)
        : Math.max(origin[1], baseFloor) + 12.0;
      const glideOrigin = [origin[0], launchY, origin[2]];
      const glideOpts = { ...opts, midAir: true, initialSpeedMps: opts.initialSpeedMps || 17.5 };
      const p = glideMode.start(glideOrigin, yaw, glideOpts);
      playerPos[0] = p[0]; playerPos[1] = p[1]; playerPos[2] = p[2];
      faceYaw = glideMode.yaw;
      camState.yaw = faceYaw;
      camState.curPos = null;
      if (liveSolarHour < 5.2 || liveSolarHour > 19.0) liveSolarHour = 7.4;
      hud.showToast(
        courseDrop
          ? `翼伞挑战 · ${courseDrop.name}`
          : (isTouchUi()
            ? `${pack.shortName}顶峰翼伞飞降 · 摇杆盘旋 / 右键俯冲与拉刹`
            : `${pack.shortName}顶峰翼伞飞降 · A/D盘旋 / W俯冲 / S拉刹`),
        3600
      );
    }
    terrain?.updateNearPatch(playerPos[0], playerPos[2]);
    hud.updateHorizonLabels([], { hidden: true });
    syncAscentHud();
  }

  function exitDescentToWalk({ silent = false, syncAct = true } = {}) {
    skiMode?.stop();
    glideMode?.stop();
    freerideCourse?.stopLine();
    descentFx?.resetTracks?.();
    descentGear?.setMode?.('walk');
    descentMode = 'walk';
    activeLineId = null;
    const g = currentGround(playerPos[0], playerPos[2]);
    if (Number.isFinite(g)) playerPos[1] = g;
    if (syncAct) {
      const synced = director?.syncActToPosition?.(playerPos);
      const syncedAct = synced?.act || director?.getState?.(playerPos)?.act;
      if (syncedAct && !userMoodOverride && Number.isFinite(syncedAct.solarHour)) {
        liveSolarHour = syncedAct.solarHour;
      }
      if (syncedAct && !userWeatherOverride && syncedAct.weatherPreset) {
        sky?.setWeather?.(syncedAct.weatherPreset);
      }
      camState.curPos = null;
      camState.pitch = 0.14;
      camState.yaw = faceYaw;
      terrain?.updateNearPatch?.(playerPos[0], playerPos[2]);
      syncAscentHud();
    }
    if (!silent) hud.showToast('已收起速降装备 · 恢复徒步探索', 2400);
  }

  // Keyboard & Pointer Input Wiring
  function bindInputs() {
    window.addEventListener('keydown', (e) => {
      if (disposed) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      unlockAudio();
      const k = e.key.toLowerCase();
      keys.add(k);

      if (e.key === 'Escape') {
        if (wonderFocus.active) { e.preventDefault(); exitWonderFocus(); return; }
        if (gazeMode) { e.preventDefault(); handleHudCommand('gaze-exit'); return; }
        if (panoramaMode) { e.preventDefault(); setPanoramaMode(false); return; }
        if (hud.getActiveModal()) { e.preventDefault(); handleHudCommand('resume'); return; }
        // In MockLife V3 embedded shell, V3 owns Escape -> Pause exclusively (prevents stacked double Pause modals!)
        if (embeddedShell) return;
        e.preventDefault();
        handleHudCommand('pause');
        return;
      }
      if (wonderFocus.active && (k === 'w' || k === 'a' || k === 's' || k === 'd' || k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright')) {
        exitWonderFocus();
      }
      const openModalKind = hud.getActiveModal();
      if (openModalKind) {
        if (((k === 'm' || e.code === 'KeyM') && openModalKind === 'chapters') || ((k === 'j' || e.code === 'KeyJ') && openModalKind === 'journal')) {
          e.preventDefault();
          handleHudCommand('resume');
        }
        return;
      }

      if (k === 'n' || e.code === 'KeyN') { handleHudCommand('next-track'); return; }
      if (k === 'q' || e.code === 'KeyQ') { handleHudCommand('scan'); return; }
      if (k === 'j' || e.code === 'KeyJ') { e.preventDefault(); handleHudCommand('journal'); return; }
      if (k === 'm' || e.code === 'KeyM') {
        e.preventDefault();
        handleHudCommand('chapters', { tab: descentMode !== 'walk' ? 'descent' : 'acts' });
        return;
      }
      if (k === 'v' || e.code === 'KeyV') { handleHudCommand('toggle-fpv'); return; }
      if (k === 'o' || e.code === 'KeyO') { handleHudCommand(gazeMode ? 'gaze-exit' : 'gaze-enter'); return; }
      if (k === 'p' || e.code === 'KeyP') {
        setPanoramaMode(!panoramaMode);
        if (!panoramaMode) hud.showToast('已恢复跟随视角', 1800);
        return;
      }
      if ((k === 'b' || e.code === 'KeyB') && descentMode === 'walk') {
        director?.placeCairn(playerPos);
        soundtrack?.playUiCue('cairn');
        hud.showToast(`已在此处垒起一座${pack.cairnLabel || '祈愿石堆'}`, 2600);
        return;
      }
      if (k === 'c' && descentMode === 'walk') {
        director?.setBrace(true);
        return;
      }
      if (k === 'e' || e.code === 'KeyE') {
        if (wonderFocus.active) {
          exitWonderFocus();
          return;
        }
        if (descentMode === 'ski') {
          const sk = skiMode?.telemetry();
          if (sk && (!sk.grounded || sk.airTime > 0.04 || sk.aglM >= 0.9)) {
            freerideCourse?.notifyEvent('base-pop');
            startDescentMode('glide', null, { exactPos: true, midAir: true, initialSpeedMps: Math.max(18, sk.speedMps || 20) });
            hud.showToast('极限跳伞连携 · 空中展翼成功！×2 FLOW', 3200);
          } else {
            hud.showToast(isTouchUi() ? '跳起腾空后轻触「空中开伞」即可切换滑翔!' : '跳起腾空后按 E 即可空中开伞切换滑翔!', 2400);
          }
          return;
        }
        if (descentMode === 'walk' && lastAscentState?.whisper) {
          handleHudCommand('whisper-action', { action: lastAscentState.whisper.action });
        }
        return;
      }
      if (k === 'r' && descentMode !== 'walk') {
        startDescentMode(descentMode, activeLineId);
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        if (descentMode === 'ski') {
          skiMode?.requestJump();
          skiMode?.setJumpHold(true);
          descentFx?.breakTrack?.();
        } else if (descentMode === 'glide') {
          glideMode?.setFlare(true);
        }
      }
      if (k === 'shift' && descentMode === 'ski') skiMode?.setTuck(true);
    }, { signal });

    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      keys.delete(k);
      if (k === 'c') director?.setBrace(false);
      if (e.code === 'Space') {
        skiMode?.setJumpHold(false);
        glideMode?.setFlare(false);
      }
      if (k === 'shift') skiMode?.setTuck(false);
    }, { signal });

    // Virtual Touch Thumbstick
    const stickEl = hud.stickEl;
    const knob = stickEl.firstElementChild;
    function updateStick(clientX, clientY) {
      const r = stickEl.getBoundingClientRect();
      const cx = r.left + r.width * 0.5;
      const cy = r.top + r.height * 0.5;
      const maxR = r.width * 0.42;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const len = Math.hypot(dx, dy);
      if (len > maxR) {
        dx = (dx / len) * maxR;
        dy = (dy / len) * maxR;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      stickAxis.x = dx / maxR;
      stickAxis.y = -dy / maxR;
      stickAxis.run = len > maxR * 0.85 && stickAxis.y > 0.5;
    }
    stickEl.addEventListener('pointerdown', (e) => {
      unlockAudio();
      stickPointerId = e.pointerId;
      stickEl.setPointerCapture(e.pointerId);
      updateStick(e.clientX, e.clientY);
    }, { signal });
    stickEl.addEventListener('pointermove', (e) => {
      if (e.pointerId !== stickPointerId) return;
      updateStick(e.clientX, e.clientY);
    }, { signal });
    const resetStick = (e) => {
      if (e.pointerId !== stickPointerId) return;
      stickPointerId = null;
      stickAxis.x = 0; stickAxis.y = 0; stickAxis.run = false;
      knob.style.transform = '';
    };
    stickEl.addEventListener('pointerup', resetStick, { signal });
    stickEl.addEventListener('pointercancel', resetStick, { signal });

    // Camera Orbit Drag & Wheel Zoom on Canvas Host (supports 3P/1P walking, Wonder Focus Showcase, and full 360° Aerial Panorama!)
    const ch = hud.canvasHost;
    ch.addEventListener('pointerdown', (e) => {
      unlockAudio();
      dragPointerId = e.pointerId;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
      camState.orbitDrag = true;
    }, { signal });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerId !== dragPointerId) return;
      const dx = e.clientX - lastDragX;
      const dy = e.clientY - lastDragY;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
      if (wonderFocus.active) {
        wonderFocus.orbitYaw -= dx * 0.0052;
        wonderFocus.orbitPitch = clamp(wonderFocus.orbitPitch + dy * 0.0040, wonderFocus.isFarVista ? -0.45 : -0.05, 0.85);
        return;
      }
      if (panoramaMode) {
        panoState.yaw -= dx * 0.0056;
        panoState.pitch = clamp(panoState.pitch + dy * 0.0044, -0.06, 1.24);
        panoState.manualCooldown = 14.0;
        return;
      }
      camState.yaw -= dx * 0.0052;
      camState.pitch = clamp(camState.pitch + dy * 0.0042, -0.32, 1.12);
      camState.manualCooldown = 2.4;
    }, { signal });
    const endDrag = (e) => {
      if (e.pointerId !== dragPointerId) return;
      dragPointerId = null;
      camState.orbitDrag = false;
    };
    window.addEventListener('pointerup', endDrag, { signal });
    window.addEventListener('pointercancel', endDrag, { signal });
    ch.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (wonderFocus.active) {
        if (wonderFocus.isFarVista) {
          wonderFocus.fov = clamp(wonderFocus.fov + Math.sign(e.deltaY) * 3.5, 22, 68);
        } else {
          wonderFocus.dist = clamp(wonderFocus.dist * (1 + Math.sign(e.deltaY) * 0.12), 4.2, 32);
        }
        return;
      }
      if (panoramaMode) {
        panoState.dist = clamp(panoState.dist * (1 + Math.sign(e.deltaY) * 0.14), 1400, 11500);
        panoState.manualCooldown = 14.0;
        return;
      }
      camState.zoom = clamp(camState.zoom * (1 + Math.sign(e.deltaY) * 0.12), 2.4, 28);
    }, { passive: false, signal });
  }

  let tmpTipL = null;
  let tmpTipR = null;
  let leftToggleV = null;
  let rightToggleV = null;
  let avatarPosV = null;
  let desiredCamV = null;
  let desiredLookV = null;
  let tmpProjV = null;

  const OCCLUSION_LOG_DISTS = [8, 16, 30, 55, 95, 160, 270, 450, 750, 1250, 2100, 3600, 6200, 10500, 18000, 29500];

  function isHorizonLineClear(lm) {
    if (!camera || !survey) return true;
    // Lowland valley/lake/bay badges (hundreds of metres below climber) only reveal above treeline or in Panorama!
    if (!panoramaMode && lm.y < playerPos[1] - 320 && playerPos[1] < (pack.biome?.treeLineM ?? 2440) + 260) {
      return false;
    }
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    // Block distant badges whenever a foreground mountain building/hut stands along the camera sightline!
    if (!panoramaMode && livingWorld?.rayHitsBuilding?.(cx, cz, lm.x, lm.z, 150)) {
      return false;
    }
    const dx = lm.x - cx, dz = lm.z - cz;
    const horizDist = Math.hypot(dx, dz);
    const curvDrop = horizDist > 28000 ? (0.87 * horizDist * horizDist) / (2 * 6371008.8) : 0;
    const dy = (lm.y - curvDrop) - cy;
    if (horizDist < 90) return true;
    const invH = 1 / horizDist;
    const ux = dx * invH;
    const uz = dz * invH;
    const clearMargin = panoramaMode ? 72 : 2.2;
    // Explicit 16-distance near-to-far logarithmic raymarch (8m..29.5km): catches nearby snow/rock crests blocking 60-100km landmarks!
    for (let s = 0; s < OCCLUSION_LOG_DISTS.length; s++) {
      const distM = OCCLUSION_LOG_DISTS[s];
      if (distM >= horizDist * 0.94) break;
      const rx = cx + ux * distM;
      const rz = cz + uz * distM;
      if (Math.abs(rx) > 31200 || Math.abs(rz) > 31200) break;
      const ry = cy + dy * (distM * invH);
      const ty = survey.sample(rx, rz);
      if (Number.isFinite(ty) && ty > ry + clearMargin) return false;
    }
    return true;
  }

  function updateHorizonProjection() {
    const baseLms = pack.distantLandmarks || [];
    const panoLms = panoramaMode ? (pack.panoramaLandmarks || []) : [];
    const panoIds = new Set(panoLms.map((p) => p.id));
    const filteredBase = panoLms.length
      ? baseLms.filter((lm) => !panoLms.some((p) => Math.hypot((p.x || 0) - (lm.x || 0), (p.z || 0) - (lm.z || 0)) < 160))
      : baseLms;
    const lms = panoLms.length ? [...panoLms, ...filteredBase] : baseLms;
    if (!lms.length || !camera || !tmpProjV || !hud) return;
    const hideLabels = Boolean(
      wonderFocus.active ||
      gazeMode ||
      descentMode !== 'walk' ||
      lastAscentState?.flyover?.active ||
      lastAscentState?.crest?.active
    );
    if (hideLabels) {
      hud.updateHorizonLabels([], { hidden: true });
      return;
    }
    camera.updateMatrixWorld();
    const refX = panoramaMode ? camera.position.x : playerPos[0];
    const refZ = panoramaMode ? camera.position.z : playerPos[2];
    const out = [];
    const flagPlanted = Boolean(!panoramaMode && lastAscentState?.atSummit && lastAscentState?.summitFlag);
    for (let i = 0; i < lms.length; i++) {
      const lm = lms[i];
      const isPanoPin = panoIds.has(lm.id);
      const dist = Math.hypot(lm.x - refX, lm.z - refZ);
      const minD = isPanoPin ? 60 : (lm.minDistM ?? 240);
      if (dist < minD) continue;
      if (!isPanoPin && !isHorizonLineClear(lm)) continue;
      // Match horizon-vista.webp standard-refracted Earth curvature & keep ultra-far landmarks (>45km) inside camera.far!
      const dx = lm.x - camera.position.x;
      const dz = lm.z - camera.position.z;
      const hDist = Math.hypot(dx, dz);
      const curvDrop = !isPanoPin && hDist > 28000 ? (0.87 * hDist * hDist) / (2 * 6371008.8) : 0;
      const dy = (lm.y - curvDrop) - camera.position.y;
      const fullDist = Math.hypot(dx, dy, dz);
      if (fullDist > 42000) {
        const sc = 42000 / fullDist;
        tmpProjV.set(camera.position.x + dx * sc, camera.position.y + dy * sc, camera.position.z + dz * sc).project(camera);
      } else {
        tmpProjV.set(lm.x, lm.y - curvDrop, lm.z).project(camera);
      }
      const yMin = panoramaMode ? -0.84 : -0.45;
      const yMax = panoramaMode ? 0.88 : 0.82;
      const visible = tmpProjV.z > -1 && tmpProjV.z < 1 && tmpProjV.x > -0.92 && tmpProjV.x < 0.92 && tmpProjV.y > yMin && tmpProjV.y < yMax;
      if (visible) {
        const rawSx = (tmpProjV.x * 0.5 + 0.5) * hostW;
        const padX = Math.min(92, hostW * 0.24);
        const sx = clamp(rawSx, padX, Math.max(padX, hostW - padX));
        let sy = (-tmpProjV.y * 0.5 + 0.5) * hostH;
        // Keep planted 3D summit flag inscription 100% legible without distant valley labels sitting on top of it!
        if (flagPlanted && sx > hostW * 0.54 && sy > hostH * 0.28 && sy < hostH * 0.78) continue;
        // Keep panorama landmark pins cleanly below the top-center exit pill ("退出高空全景") so they never collide!
        if (panoramaMode && sy < 114 && Math.abs(sx - hostW * 0.5) < 250) {
          sy = 118;
        }
        // Keep floating landmark pins strictly clear of top-left HUD title/stats, top-right action pills & top-center summit prompt!
        // Note: .mf-horizon-label uses transform:translate(-50%,-100%) (~54px tall above sy), so bottom stem sy must stay >= 158px!
        const rightHudClearW = hostW < 520 ? 210 : 380;
        const leftHudClearW = hostW < 520 ? 280 : 460;
        const inLeftHud = sx < leftHudClearW && sy < 158;
        const inRightHud = sx > hostW - rightHudClearW && sy < 138;
        const inSummitPrompt = flagPlanted && Math.abs(sx - hostW * 0.5) < 250 && sy < 134;
        if (inLeftHud || inRightHud || inSummitPrompt) {
          if (sy < 110) continue; // Off-horizon near top bar: hide cleanly rather than pushing far away from its mountain!
          sy = inLeftHud ? 162 : 142;
        }
        out.push({
          id: lm.id,
          visible: true,
          x: sx,
          y: sy,
        });
      }
    }
    // 2-pass screen-space de-overlap so adjacent station / horizon pills NEVER kiss or clip on desktop or 390px mobile
    if (out.length > 1) {
      out.sort((a, b) => a.y - b.y);
      const minDx = hostW < 520 ? 156 : 168;
      const minDy = 46;
      const maxY = hostH - 58;
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < out.length; i++) {
          for (let j = 0; j < i; j++) {
            if (Math.abs(out[i].x - out[j].x) < minDx && Math.abs(out[i].y - out[j].y) < minDy) {
              out[i].y = out[j].y + minDy;
            }
          }
          if (out[i].y > maxY) out[i].y = maxY;
        }
      }
    }
    hud.updateHorizonLabels(out, { hidden: false });
  }

  function stepSimulation(dt) {
    if (paused || disposed || !survey) return;
    const step = clamp(dt, 0.001, 0.08);
    elapsedSec += step;

    // 1. Gather player movement input (WASD + Arrow Keys + Touch Stick)
    let moveX = stickAxis.x;
    let moveY = stickAxis.y;
    if (keys.has('a') || keys.has('arrowleft')) moveX -= 1;
    if (keys.has('d') || keys.has('arrowright')) moveX += 1;
    if (keys.has('w') || keys.has('arrowup')) moveY += 1;
    if (keys.has('s') || keys.has('arrowdown')) moveY -= 1;
    const mag = Math.hypot(moveX, moveY);
    if (mag > 1) { moveX /= mag; moveY /= mag; }
    const sprinting = keys.has('shift') || stickAxis.run;

    // 2. Step Active Locomotion Mode
    let activeSkiTel = null;
    let activeGlideTel = null;
    let moving = false;

    if (lastAscentState?.flyover?.active) {
      // Locked gracefully during 4.3s smooth aerial ridge flyover
      walkSpeed = 0;
    } else if (descentMode === 'ski' && skiMode?.active) {
      skiMode.setTuck(sprinting || moveY > 0.45);
      const p = skiMode.step({ x: moveX, y: moveY }, step);
      playerPos[0] = p[0]; playerPos[1] = p[1]; playerPos[2] = p[2];
      faceYaw = skiMode.yaw;
      activeSkiTel = skiMode.telemetry();
      walkSpeed = activeSkiTel.speedMps;
      moving = walkSpeed > 0.5;
    } else if (descentMode === 'glide' && glideMode?.active) {
      const windMps = sky?.getWeather()?.windMps ?? 10;
      const p = glideMode.step({ x: moveX, y: moveY }, step, windMps);
      playerPos[0] = p[0]; playerPos[1] = p[1]; playerPos[2] = p[2];
      faceYaw = glideMode.yaw;
      activeGlideTel = glideMode.telemetry();
      walkSpeed = activeGlideTel.airspeedMps;
      moving = true;
    } else {
      // Smooth 1:1 Ground Walking with Bulletproof 4-Iteration OBB & Circle Collision Solver!
      if (mag > 0.05 && !gazeMode) {
        const fwdX = Math.sin(camState.yaw);
        const fwdZ = Math.cos(camState.yaw);
        const rightX = -fwdZ;
        const rightZ = fwdX;
        const dirX = fwdX * moveY + rightX * moveX;
        const dirZ = fwdZ * moveY + rightZ * moveX;
        const dirLen = Math.hypot(dirX, dirZ) || 1;
        const ux = dirX / dirLen;
        const uz = dirZ / dirLen;

        // Smooth climbability: generous speed on steep volcanic slopes (never traps player like early Everest Act 5!)
        const curG = currentGround(playerPos[0], playerPos[2]);
        const aheadG = currentGround(playerPos[0] + ux * 2.0, playerPos[2] + uz * 2.0);
        const grade = Number.isFinite(curG) && Number.isFinite(aheadG) ? (aheadG - curG) / 2.0 : 0;
        const slopeFactor = grade > 0 ? clamp(1 - Math.max(0, grade - 0.18) * 0.55, 0.52, 1.0) : 1.06;
        const braceFactor = lastAscentState?.bracing ? 0.35 : 1.0;
        const baseSpd = (sprinting ? 5.6 : 3.4) * slopeFactor * braceFactor;

        let nx = playerPos[0] + ux * baseSpd * step;
        let nz = playerPos[2] + uz * baseSpd * step;

        // Resolve solid living-world obstacles (2D OBB buildings/huts/monuments + circular boulders/pillars/barriers)
        let blockedHard = false;
        for (let iter = 0; iter < 4; iter++) {
          const hit = livingWorld?.obstacleAt(nx, nz, 0.68);
          if (!hit) break;
          nx += hit.nx * (hit.penetration + 0.02);
          nz += hit.nz * (hit.penetration + 0.02);
          // Walking head-on into a flat building OBB wall stops cleanly right against the wall (no weird corner slip!)
          if (hit.isBox && (ux * hit.nx + uz * hit.nz) < -0.72) {
            blockedHard = true;
          }
        }
        if (blockedHard || livingWorld?.isInsideBox?.(nx, nz, 0.42)) {
          // Keep any non-penetrating slide only if outside box; otherwise halt cleanly at previous position
          if (livingWorld?.isInsideBox?.(nx, nz, 0.42)) {
            nx = playerPos[0];
            nz = playerPos[2];
          }
        }
        const movedDist = Math.hypot(nx - playerPos[0], nz - playerPos[2]);
        if (survey.valid(nx, nz)) {
          const ny = currentGround(nx, nz);
          if (Number.isFinite(ny)) {
            playerPos[0] = nx;
            playerPos[1] = ny;
            playerPos[2] = nz;
          }
        }
        const targetYaw = Math.atan2(ux, uz);
        const yawDiff = ((targetYaw - faceYaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        faceYaw += yawDiff * Math.min(1, step * 11);
        walkSpeed = movedDist / Math.max(0.001, step);
        moving = walkSpeed > 0.25;

        // Stride-synced physical footstep Foley (gravel / pine humus / crisp snow)
        footstepTimer -= step;
        if (footstepTimer <= 0) {
          footstepTimer = sprinting ? 0.34 : 0.48;
          soundtrack?.playFootstep?.(terrain?.surfaceAt(playerPos[0], playerPos[2])?.id || 'scoria', sprinting);
        }
      } else {
        walkSpeed = damp(walkSpeed, 0, 10, step);
        footstepTimer = 0.08;
      }
    }

    // 3. Update Dynamic 2m Near-Field Terrain Patch around Player (keep remote wonder patch steady while inspecting from Journal)
    if (!wonderFocus.active || !wonderFocus.relocatedPatch) {
      terrain?.updateNearPatch(playerPos[0], playerPos[2]);
    }

    // 4. Update Ascent Director & Atmosphere
    lastAscentState = director?.update(step, {
      playerPos,
      speedMps: walkSpeed,
      sprinting,
      descentMode,
    });
    if (lastAscentState?.flyover?.active) {
      liveSolarHour = lastAscentState.flyover.solarHour;
    }

    const visualFocusPos = wonderFocus.active
      ? (wonderFocus.isFarVista ? wonderFocus.camAnchor : wonderFocus.target)
      : playerPos;

    lastLightInfo = sky?.update(step, {
      dateStr: pack.geo?.date || pack.geo?.dateStr || '2026-07-24',
      solarHour: liveSolarHour,
      anchorPos: visualFocusPos,
    });

    // 5. Update Freeride Course, World FX & Living Mountain
    freerideCourse?.update(step, {
      mode: descentMode,
      pos: playerPos,
      telemetry: descentMode === 'ski' ? activeSkiTel : activeGlideTel,
      campCover: 0,
      applyBoost: (dvFwd, dvUp, reason) => {
        if (descentMode === 'ski') skiMode?.applyExternalBoost(dvFwd, dvUp, reason);
        if (descentMode === 'glide') glideMode?.applyExternalBoost(dvFwd, dvUp, reason);
      },
      onEvent: (ev, data) => {
        if (ev === 'course-finish') {
          soundtrack?.playUiCue('summit');
          hud.showToast(`${data.medal}牌冲线 · ${data.score} 分 (${data.runTimeSec}s)`, 4200);
        }
      },
    });

    worldFx?.update(step, {
      ascState: lastAscentState,
      nightFactor: lastLightInfo?.nightFactor ?? 0,
      panoramaActive: panoramaMode,
      playerPos: visualFocusPos,
    });

    livingWorld?.update(step, {
      playerPos: visualFocusPos,
      nightFactor: lastLightInfo?.nightFactor ?? 0,
    });

    // 6. Update Camera Rig (Flyover / WonderFocus / Panorama / FPV / Ski / Paraglide / 3P Walk with Terrain Anti-Clip!)
    updateCamera(step, activeSkiTel, activeGlideTel);
    updateHorizonProjection();

    // 7. Update Rigged 3D Player Climber, Skis/Paraglider Gear, Headlamp & Powder VFX
    updatePlayerVisuals(step, moving, activeSkiTel, activeGlideTel);

    // 8. Update Soundtrack & Descent Foley Audio
    soundtrack?.update({
      active: !paused,
      mode: descentMode,
      airTime: activeSkiTel?.airTime || 0,
    });
    descentAudio?.update({
      active: !paused,
      mode: descentMode,
      ski: activeSkiTel,
      glide: activeGlideTel,
      stormLevel: lastLightInfo?.weather?.stormAudio ?? 0,
      altM: playerPos[1],
    });

    // 9. Update Cinema Post-Processing Grade & HUD
    const mood = lightingMoods[lightingMoodIdx] || lightingMoods[0];
    cinemaPost?.setGrade({
      exposure: mood.grade.exposure,
      bloom: mood.grade.bloom,
      shafts: mood.grade.shafts,
      clarity: mood.grade.clarity,
      shadowBlue: mood.grade.shadowBlue,
      warmth: mood.grade.warmth,
      speedBlur: descentMode !== 'walk' ? clamp(((activeSkiTel?.speedKmh || activeGlideTel?.speedKmh || 0) - 85) / 70, 0, 1) : 0,
      frost: 0,
    });

    hud.updateHud({
      ascState: lastAscentState,
      descentMode,
      descentTel: descentMode === 'ski' ? activeSkiTel : activeGlideTel,
      freerideState: freerideCourse?.state?.(),
      altM: playerPos[1],
      gazeMode,
      panoramaMode,
      solarHour: liveSolarHour,
      gazeFov,
      weatherLabel: sky?.getWeather()?.label,
      currentTrack: soundtrack?.getCurrentTrack(),
    });
  }

  function updateWonderFocusPin() {
    if (!wonderFocus.active || !camera || !tmpProjV || !hud) return;
    camera.updateMatrixWorld();
    const [px, py, pz] = wonderFocus.pinWorld;
    const dx = px - camera.position.x;
    const dy = py - camera.position.y;
    const dz = pz - camera.position.z;
    const fullDist = Math.hypot(dx, dy, dz);
    if (fullDist > 40000) {
      const sc = 40000 / fullDist;
      tmpProjV.set(camera.position.x + dx * sc, camera.position.y + dy * sc, camera.position.z + dz * sc).project(camera);
    } else {
      tmpProjV.set(px, py, pz).project(camera);
    }
    const inFront = tmpProjV.z > -1 && tmpProjV.z < 1;
    if (!inFront) {
      hud.updateFocusPin({ visible: false });
      wonderFocus.lastPin = { visible: false };
      return;
    }
    const isMobile = hostW <= 760;
    const rawSx = (tmpProjV.x * 0.5 + 0.5) * hostW;
    const rawSy = (-tmpProjV.y * 0.5 + 0.5) * hostH;
    // Clamp strictly inside unobstructed 3D viewport (clear of right desktop sheet or bottom mobile sheet!)
    const maxSx = isMobile ? (hostW - 44) : Math.max(120, hostW - Math.min(410, hostW * 0.37));
    const maxSy = isMobile ? Math.max(120, hostH * 0.50) : (hostH - 42);
    const sx = clamp(rawSx, 44, maxSx);
    const sy = clamp(rawSy, 94, maxSy);
    wonderFocus.lastPin = { visible: true, sx: Math.round(sx), sy: Math.round(sy), rawSx: Math.round(rawSx), rawSy: Math.round(rawSy) };
    hud.updateFocusPin({
      visible: true,
      sx,
      sy,
      label: wonderFocus.label,
      distLabel: wonderFocus.distLabel,
    });
  }

  function updateCamera(dt, skiTel, glideTel) {
    if (!camera || !desiredCamV) return;

    if (lastAscentState?.flyover?.active) {
      const f = lastAscentState.flyover;
      camera.position.set(f.camPos[0], f.camPos[1], f.camPos[2]);
      camera.lookAt(f.camTarget[0], f.camTarget[1], f.camTarget[2]);
      if (camera.fov !== 60) { camera.fov = 60; camera.updateProjectionMatrix(); }
      return;
    }

    if (wonderFocus.active) {
      // Skill v14.0 Guided 3D Wonder Focus Camera: aims straight at subject with Rule-of-Thirds sheet-clear framing!
      const isMobile = hostW <= 760;
      const aspect = Math.max(0.45, hostW / Math.max(1, hostH));
      const targetFov = wonderFocus.fov || (wonderFocus.isFarVista ? 44 : 48);
      if (Math.abs(camera.fov - targetFov) > 0.12) {
        camera.fov = damp(camera.fov, targetFov, 7, dt);
        camera.updateProjectionMatrix();
      }
      const tanHalfFov = Math.tan((camera.fov * Math.PI) / 360);
      let camX, camY, camZ, lookX, lookY, lookZ;
      if (wonderFocus.isFarVista) {
        camX = wonderFocus.camAnchor[0];
        camZ = wonderFocus.camAnchor[2];
        const gCam = currentGround(camX, camZ);
        camY = Math.max(wonderFocus.camAnchor[1], (Number.isFinite(gCam) ? gCam : wonderFocus.camAnchor[1]) + 2.4);
        const cp = Math.cos(wonderFocus.orbitPitch);
        const sp = Math.sin(wonderFocus.orbitPitch);
        const fx = Math.sin(wonderFocus.orbitYaw) * cp;
        const fy = sp;
        const fz = Math.cos(wonderFocus.orbitYaw) * cp;
        const lookDist = 1800;
        // Right vector R = normalize(F x Up) = (-fz, 0, fx) / |..|, True Up V = R x F
        const rLen = Math.hypot(fx, fz) || 1;
        const rx = -fz / rLen, rz = fx / rLen;
        const vx = -fx * fy / rLen, vy = rLen, vz = -fz * fy / rLen;
        const hHalf = lookDist * tanHalfFov;
        const wHalf = hHalf * aspect;
        const rightShift = isMobile ? 0 : (0.28 * wHalf);
        const downShift = isMobile ? (-0.28 * hHalf) : 0;
        lookX = camX + fx * lookDist + rx * rightShift + vx * downShift;
        lookY = camY + fy * lookDist + vy * downShift;
        lookZ = camZ + fz * lookDist + rz * rightShift + vz * downShift;
      } else {
        const [tx, ty, tz] = wonderFocus.target;
        const portraitPull = isMobile && aspect < 0.9 ? clamp(0.92 / Math.max(0.45, aspect), 1.0, 1.8) : 1.0;
        const dist = clamp(wonderFocus.dist * portraitPull, 4.2, 42);
        const cp = Math.cos(wonderFocus.orbitPitch);
        const sp = Math.sin(wonderFocus.orbitPitch);
        camX = tx + Math.sin(wonderFocus.orbitYaw) * cp * dist;
        camZ = tz + Math.cos(wonderFocus.orbitYaw) * cp * dist;
        camY = ty + sp * dist;
        // 3-point terrain clearance along camera->target so steep rock/slopes never block the landmark!
        for (const frac of [1.0, 0.72, 0.45]) {
          const sx = tx + (camX - tx) * frac;
          const sz = tz + (camZ - tz) * frac;
          const g = currentGround(sx, sz);
          if (Number.isFinite(g)) {
            const minAtFrac = g + (frac > 0.85 ? 1.65 : 0.95);
            const yAtFrac = ty + (camY - ty) * frac;
            if (yAtFrac < minAtFrac) {
              camY += (minAtFrac - yAtFrac) / Math.max(0.35, frac);
            }
          }
        }
        const dx = tx - camX, dy = ty - camY, dz = tz - camZ;
        const d = Math.hypot(dx, dy, dz) || 1;
        const fx = dx / d, fy = dy / d, fz = dz / d;
        const rLen = Math.hypot(fx, fz) || 1;
        const rx = -fz / rLen, rz = fx / rLen;
        const vx = -fx * fy / rLen, vy = rLen, vz = -fz * fy / rLen;
        const hHalf = d * tanHalfFov;
        const wHalf = hHalf * aspect;
        const rightShift = isMobile ? 0 : (0.29 * wHalf);
        const downShift = isMobile ? (-0.28 * hHalf) : 0;
        lookX = tx + rx * rightShift + vx * downShift;
        lookY = ty + vy * downShift;
        lookZ = tz + rz * rightShift + vz * downShift;
      }
      desiredCamV.set(camX, camY, camZ);
      desiredLookV.set(lookX, lookY, lookZ);
      if (!camState.curPos) {
        camState.curPos = desiredCamV.clone();
        camState.curLook = desiredLookV.clone();
      } else {
        const a = 1 - Math.exp(-7.5 * dt);
        camState.curPos.lerp(desiredCamV, a);
        camState.curLook.lerp(desiredLookV, a);
      }
      camera.position.copy(camState.curPos);
      camera.lookAt(camState.curLook);
      updateWonderFocusPin();
      return;
    }

    if (panoramaMode) {
      // Skill v11.0 Full-Massif Helicopter Aerial Panorama (360 deg drag yaw+pitch + wheel zoom 1400..11500m!)
      if (panoState.manualCooldown > 0) {
        panoState.manualCooldown = Math.max(0, panoState.manualCooldown - dt);
      } else if (!camState.orbitDrag) {
        panoState.yaw += dt * 0.068;
      }
      const panoFov = 56;
      if (Math.abs(camera.fov - panoFov) > 0.15) {
        camera.fov = damp(camera.fov, panoFov, 6, dt);
        camera.updateProjectionMatrix();
      }
      const dist = clamp(panoState.dist, 1400, 11500);
      const pitch = clamp(panoState.pitch, 0.04, 1.18);
      const horizR = Math.cos(pitch) * dist;
      const vertH = Math.sin(pitch) * dist;
      // Anchor wide aerial overlook squarely on the mountain massif center; blend toward climber ridge only when zoomed close (<2400m)
      const baseAlt = pack.biome?.valleyAltM ?? 1050;
      const summitAlt = pack.summitAltM || 3776;
      const massCenterY = baseAlt + (summitAlt - baseAlt) * 0.56;
      const massFrac = clamp((dist - 1200) / 1800, 0.38, 1.0);
      const pivotX = playerPos[0] * (1 - massFrac);
      const pivotZ = playerPos[2] * (1 - massFrac);
      const pivotY = playerPos[1] * (1 - massFrac) + massCenterY * massFrac;
      const cx = pivotX + Math.sin(panoState.yaw) * horizR;
      const cz = pivotZ + Math.cos(panoState.yaw) * horizR;
      const g = currentGround(cx, cz);
      const minClearance = 180 + massFrac * 180;
      const cy = Math.max(pivotY + vertH, (Number.isFinite(g) ? g : baseAlt) + minClearance);
      camera.position.set(cx, cy, cz);
      const lookX = playerPos[0] * (1 - massFrac) * 0.55;
      const lookZ = playerPos[2] * (1 - massFrac) * 0.55;
      const lookY = playerPos[1] * (1 - massFrac) + (massCenterY + (summitAlt - baseAlt) * 0.14) * massFrac;
      camera.lookAt(lookX, lookY, lookZ);
      return;
    }

    if (camState.manualCooldown > 0) camState.manualCooldown = Math.max(0, camState.manualCooldown - dt);

    // Smooth yaw chase during ski & paraglide when user isn't dragging manually
    if (descentMode !== 'walk' && !camState.orbitDrag && camState.manualCooldown <= 0) {
      const targetYaw = faceYaw;
      const diff = ((targetYaw - camState.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      camState.yaw += diff * Math.min(1, dt * 4.5);
    }

    const isPortrait = hostW / Math.max(1, hostH) < 0.85;
    const targetFov = gazeMode
      ? gazeFov
      : descentMode === 'ski'
        ? clamp((isPortrait ? 74 : 64) + ((skiTel?.speedKmh || 0) - 45) * 0.18, 64, 84)
        : descentMode === 'glide'
          ? clamp((isPortrait ? 78 : 68) + ((glideTel?.speedKmh || 0) - 40) * 0.12, 68, 86)
          : fpv ? 66 : (isPortrait ? 84 : 62);
    if (Math.abs(camera.fov - targetFov) > 0.15) {
      camera.fov = damp(camera.fov, targetFov, 7, dt);
      camera.updateProjectionMatrix();
    }

    if (fpv && !gazeMode) {
      const eyeY = playerPos[1] + (descentMode === 'glide' ? 1.55 : 1.62);
      camera.position.set(playerPos[0], eyeY, playerPos[2]);
      const lookDist = 24;
      const cp = Math.cos(clamp(camState.pitch - 0.15, -0.75, 0.75));
      const sp = Math.sin(clamp(camState.pitch - 0.15, -0.75, 0.75));
      camera.lookAt(
        playerPos[0] + Math.sin(camState.yaw) * lookDist * cp,
        eyeY - sp * lookDist,
        playerPos[2] + Math.cos(camState.yaw) * lookDist * cp
      );
      return;
    }

    const dist = descentMode === 'glide'
      ? (isPortrait ? 15.4 : 11.4)
      : descentMode === 'ski'
        ? (isPortrait ? 8.6 : 7.8)
        : camState.zoom;
    let pitch = descentMode === 'glide' ? (isPortrait ? 0.19 : 0.22) : descentMode === 'ski' ? 0.24 : camState.pitch;
    // Slope-aware heroic uphill framing: keep FULL climber + uphill ridge crest + sky cleanly visible even on 35°-45° alpine faces!
    let uphillRise = 0;
    let gAtLook = NaN;
    if (descentMode === 'walk') {
      const gAhead = currentGround(
        playerPos[0] + Math.sin(camState.yaw) * 18,
        playerPos[2] + Math.cos(camState.yaw) * 18,
      );
      if (Number.isFinite(gAhead)) {
        uphillRise = clamp(gAhead - playerPos[1], -5, 16);
      }
      if (uphillRise > 0.6 && camState.manualCooldown <= 0) {
        pitch = clamp(pitch - uphillRise * 0.026, -0.14, 0.38);
      }
    }
    const backX = -Math.sin(camState.yaw) * Math.cos(pitch) * dist;
    const backZ = -Math.cos(camState.yaw) * Math.cos(pitch) * dist;
    const upY = Math.sin(pitch) * dist + (descentMode === 'glide' ? (isPortrait ? 3.55 : 3.2) : 1.72 + Math.max(0, uphillRise) * 0.06);

    desiredCamV.set(playerPos[0] + backX, playerPos[1] + upY, playerPos[2] + backZ);
    // Strict Terrain Anti-Clip Clearance (never clips through steep volcanic or alpine slopes!)
    const gAtCam = currentGround(desiredCamV.x, desiredCamV.z);
    if (Number.isFinite(gAtCam) && desiredCamV.y < gAtCam + 1.35) {
      desiredCamV.y = gAtCam + 1.35;
    }
    const lookAheadM = descentMode === 'walk' ? 11.5 : 8.0;
    const lookX = playerPos[0] + Math.sin(camState.yaw) * lookAheadM;
    const lookZ = playerPos[2] + Math.cos(camState.yaw) * lookAheadM;
    if (descentMode === 'walk') gAtLook = currentGround(lookX, lookZ);
    const baseLookY = playerPos[1] + (descentMode === 'glide' ? 2.1 : 1.75 + Math.max(0, uphillRise) * 0.36);
    const lookY = (descentMode === 'walk' && Number.isFinite(gAtLook))
      ? Math.max(baseLookY, gAtLook + 1.65)
      : baseLookY;
    desiredLookV.set(lookX, lookY, lookZ);

    if (!camState.curPos) {
      camState.curPos = desiredCamV.clone();
      camState.curLook = desiredLookV.clone();
    } else {
      const rate = descentMode === 'walk' ? 9.5 : 12.0;
      const a = 1 - Math.exp(-rate * dt);
      camState.curPos.lerp(desiredCamV, a);
      camState.curLook.lerp(desiredLookV, a);
      const gCur = currentGround(camState.curPos.x, camState.curPos.z);
      if (Number.isFinite(gCur) && camState.curPos.y < gCur + 1.15) {
        camState.curPos.y = gCur + 1.15;
      }
    }
    camera.position.copy(camState.curPos);
    camera.lookAt(camState.curLook);
  }

  function updatePlayerVisuals(dt, moving, skiTel, glideTel) {
    if (!climber) return;
    const hidePlayer = Boolean(lastAscentState?.flyover?.active || (gazeMode && gazeHideClimber) || (fpv && descentMode === 'walk'));
    climber.setVisible(!hidePlayer);
    avatarPosV.set(playerPos[0], playerPos[1], playerPos[2]);

    const localSun = lastLightInfo?.daylight ?? 0.7;
    if (descentMode === 'glide' && glideTel) {
      descentGear?.update({
        mode: 'glide',
        position: playerPos,
        facing: glideTel.yaw,
        glideState: glideTel,
        sky,
        time: elapsedSec,
        visible: !hidePlayer,
        isFpv: fpv,
        fpvEyeLift: 0,
      });
      descentGear?.getBrakeToggleWorldPositions?.(leftToggleV, rightToggleV);
      climber.update({
        position: avatarPosV,
        facing: glideTel.yaw,
        speed: 0,
        grade: 0,
        grounded: false,
        windMs: lastLightInfo?.weather?.windMps ?? 10,
        packKg: 10,
        resetSerial: 1,
        settled: true,
        movementMode: 'glide',
        posture: 'upright',
        contactLight: localSun,
        glidePose: {
          roll: glideTel.roll,
          pitch: glideTel.pitch,
          leftBrake: glideTel.leftBrake,
          rightBrake: glideTel.rightBrake,
          leftToggle: leftToggleV.toArray(),
          rightToggle: rightToggleV.toArray(),
        },
      }, dt);
    } else if (descentMode === 'ski' && skiTel) {
      const skiPos = [playerPos[0], playerPos[1] + 0.04, playerPos[2]];
      climber.update({
        position: avatarPosV,
        facing: skiTel.yaw,
        speed: 0,
        grade: 0,
        grounded: skiTel.grounded,
        windMs: lastLightInfo?.weather?.windMps ?? 10,
        packKg: 10,
        resetSerial: 1,
        settled: true,
        movementMode: 'ski',
        posture: 'upright',
        contactLight: localSun,
        skiPose: {
          edge: skiTel.edge,
          tuck: skiTel.tuck,
          grounded: skiTel.grounded,
          speed: skiTel.speedMps,
          airGrab: skiTel.airGrab,
          airSpinDeg: skiTel.airSpinDeg,
          stompRecoil: skiTel.stompRecoil,
          tumbleFrac: skiTel.tumbleFrac,
          tumbleRoll: skiTel.tumbleRoll,
          vy: skiTel.vy,
          groundAt: currentGround,
        },
      }, dt);
      descentGear?.update({
        mode: 'ski',
        position: skiPos,
        facing: skiTel.yaw,
        skiState: skiTel,
        bones: climber.getBones?.(),
        sky,
        time: elapsedSec,
        visible: !hidePlayer,
        isFpv: fpv,
        groundAt: currentGround,
      });
    } else {
      descentGear?.update({ mode: 'walk', position: playerPos, facing: faceYaw, visible: false, sky, time: elapsedSec });
      climber.update({
        position: avatarPosV,
        facing: faceYaw,
        speed: walkSpeed,
        grade: 0,
        grounded: true,
        windMs: lastLightInfo?.weather?.windMps ?? 8,
        packKg: 10,
        resetSerial: 1,
        settled: !moving,
        movementMode: walkSpeed > 4.2 ? 'run' : 'walk',
        posture: lastAscentState?.bracing ? 'low' : 'upright',
        contactLight: localSun,
      }, dt);
    }

    let wingtips = null;
    if (descentMode === 'glide' && descentGear?.getWingtipWorldPositions) {
      if (descentGear.getWingtipWorldPositions(tmpTipL, tmpTipR) !== false) {
        wingtips = [tmpTipL, tmpTipR];
      }
    }
    descentFx?.update({
      dt,
      mode: descentMode,
      position: playerPos,
      facing: faceYaw,
      skiState: skiTel,
      glideState: glideTel,
      camera,
      light: { localSun },
      skipStep: false,
      wingtips,
    });
    printOwner?.setVisible(descentMode === 'walk' && !hidePlayer);
    terrain?.setSkiSnowBoost?.(descentMode === 'ski' ? 1.0 : 0.0);
    if (headLamp) {
      const lampOn = hidePlayer ? 0 : clamp((lastLightInfo?.nightFactor ?? 0) * 0.42, 0, 0.42);
      syncFieldHeadlamp(headLamp, climber, lampOn, playerPos, faceYaw);
    }
  }

  function renderSceneFrame(dt) {
    if (!renderer || !scene || !camera) return;
    if (hostW > 0 && hostH > 0) {
      const wantAspect = hostW / hostH;
      if (Math.abs(camera.aspect - wantAspect) > 0.002) {
        camera.aspect = wantAspect;
        camera.updateProjectionMatrix();
        renderer.setSize(hostW, hostH, false);
      }
    }
    shadowCounter++;
    if (shadowCounter % 2 === 0) renderer.shadowMap.needsUpdate = true;
    if (cinemaPost && sky) {
      cinemaPost.render(scene, camera, sky);
    } else {
      renderer.render(scene, camera);
    }
  }

  function frameLoop(ts) {
    if (disposed) return;
    rafId = requestAnimationFrame(frameLoop);
    const dt = lastFrameTs ? Math.min(0.06, (ts - lastFrameTs) / 1000) : 0.016;
    lastFrameTs = ts;
    stepSimulation(dt);
    renderSceneFrame(dt);
  }

  // Telemetry emitter for V3 Experience Shell top bar
  let telemetryTimer = 0;

  async function boot() {
    hud = createMountainHud({ root, pack, embeddedShell, onCommand: handleHudCommand });
    bindInputs();
    updateStatus('1/3 正在载入三维引擎与实测 DEM 地形…');

    uninstallNet = installBootFetchGuard(signal, (net) => {
      const mb = net.mb >= 0.1 ? ` · 已载入 ${net.mb.toFixed(1)} MB` : '';
      updateStatus(`正在载入${pack.shortName}实景数据${mb}`);
    });

    async function importRetry(spec, attempts = 3) {
      let lastErr;
      for (let i = 0; i < attempts; i++) {
        try { return await import(spec); }
        catch (err) {
          lastErr = err;
          if (i < attempts - 1) await new Promise((r) => setTimeout(r, 300 * (i + 1)));
        }
      }
      throw lastErr;
    }

    const [
      T,
      { GLTFLoader },
      { createClimberEquipment },
      { applyClimberFinish },
      { createTrekkingArmRig },
      loadedSurvey,
    ] = await Promise.all([
      importRetry('../../../assets/snow-trek-pr7/vendor/three.module.js'),
      importRetry('../../../assets/snow-trek-pr7/vendor/loaders/GLTFLoader.js'),
      importRetry('../../../assets/snow-trek-pr7/photo-patch/climber-equipment.js'),
      importRetry('../../../assets/snow-trek-pr7/photo-patch/climber-finish.js'),
      importRetry('../../../assets/snow-trek-pr7/photo-patch/trekking-arm-rig.js'),
      openMountainSurvey(pack.surveyUrl, { signal, microReliefSpecs: pack.microRelief || [] }),
    ]);
    if (disposed || signal.aborted) return;

    survey = loadedSurvey;
    tmpTipL = new T.Vector3();
    tmpTipR = new T.Vector3();
    leftToggleV = new T.Vector3();
    rightToggleV = new T.Vector3();
    avatarPosV = new T.Vector3();
    desiredCamV = new T.Vector3();
    desiredLookV = new T.Vector3();
    tmpProjV = new T.Vector3();

    const low = matchMedia('(pointer:coarse)').matches || host.clientWidth <= 700;
    const slimEmbedInit = Boolean(embeddedShell && low);
    renderer = new T.WebGLRenderer({
      antialias: !low && (devicePixelRatio || 1) < 1.5,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: !slimEmbedInit,
    });
    let isSoftware = false;
    try {
      const gl = renderer.getContext();
      const dbg = gl?.getExtension?.('WEBGL_debug_renderer_info');
      const rStr = (dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '') + ' ' + String(gl?.getParameter?.(gl.RENDERER) || '');
      if (/llvmpipe|swiftshader|software|mesa/i.test(rStr)) isSoftware = true;
    } catch {}
    const slimDualCanvas = Boolean(embeddedShell && (low || isSoftware));

    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.type = (low || isSoftware) ? T.PCFShadowMap : T.PCFSoftShadowMap;
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.AgXToneMapping ?? T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = slimDualCanvas ? 1.18 : 1.12;

    const pixels = fieldPixelBudget(devicePixelRatio || 1, low);
    pixelBudget = pixels;
    // In dual-canvas V3 shell on mobile/software WebGL, bypass multi-FBO post-processing (saves ~50MB VRAM -> 0 crashes at dpr=2!)
    cinemaPost = slimDualCanvas
      ? null
      : createEverestCinemaPost({ T, renderer, low, initialTier: isSoftware ? 'fast' : 'cinema' });
    pixels.setMode(isSoftware ? 'fast' : 'auto');
    qualityMode = isSoftware ? 'fast' : 'auto';
    hostW = host.clientWidth || 1280;
    hostH = host.clientHeight || 720;
    pixels.resize(hostW, hostH);
    const maxDpr = slimDualCanvas ? 1.15 : (isSoftware ? 1.5 : 2.0);
    maxDprCap = maxDpr;
    renderer.setPixelRatio(Math.min(maxDpr, pixels.value()));
    renderer.setSize(hostW, hostH, false);

    const canvas = renderer.domElement;
    canvas.style.cssText = 'width:100%;height:100%;display:block;';
    hud.canvasHost.append(canvas);

    hostRO = typeof ResizeObserver !== 'undefined' ? new ResizeObserver((entries) => {
      const r = entries[entries.length - 1]?.contentRect;
      if (r && r.width > 0 && r.height > 0) {
        hostW = Math.round(r.width);
        hostH = Math.round(r.height);
      }
    }) : null;
    hostRO?.observe(host);

    scene = new T.Scene();
    camera = new T.PerspectiveCamera(62, hostW / Math.max(1, hostH), 0.12, 85000);

    sky = createMountainAtmosphere({ T, scene, geo: pack.geo, atmosphere: pack.atmosphere, survey });
    if (survey?.meta?.horizonVista?.url) {
      const surveySearch = (() => {
        try { return new URL(pack.surveyUrl, window.location.href).search || ''; } catch { return ''; }
      })();
      const mainVistaHref = new URL(survey.meta.horizonVista.url, survey.baseUrl).href + surveySearch;
      const metaVistaHref = survey.meta.horizonVista.metaUrl
        ? new URL(survey.meta.horizonVista.metaUrl, survey.baseUrl).href + surveySearch
        : null;
      sky.loadHorizonVista(
        mainVistaHref,
        { ...survey.meta.horizonVista, metaHref: metaVistaHref },
        signal,
      );
    }
    sky.terrainUniforms.uAlpFastMode.value = isSoftware ? 1 : 0;
    const shadowRes = slimDualCanvas ? 512 : ((low || isSoftware) ? 1024 : 1536);
    sky.sun.castShadow = true;
    sky.sun.shadow.mapSize.set(shadowRes, shadowRes);
    Object.assign(sky.sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 20, far: 320 });
    sky.sun.shadow.camera.updateProjectionMatrix();
    sky.sun.shadow.bias = -0.00018;
    sky.sun.shadow.normalBias = 0.024;

    headLamp = new T.SpotLight(0xffe9c2, 0, 74, Math.PI * 0.42, 0.99, 1.35);
    scene.add(headLamp, headLamp.target);

    updateStatus(`2/3 正在构建${pack.shortName}多环地形、云海与 PBR 人物…`);

    const climberLoader = createJourneyClimberLoader(T, {
      GLTFLoader,
      createClimberEquipment,
      applyClimberFinish,
      createTrekkingArmRig,
      createSnowFootprints(sc, support, opt) {
        printOwner = createSnowFootprints(sc, support, { ...opt, capacity: 260, lightAt: () => lastLightInfo?.daylight ?? 0.7 });
        return printOwner;
      },
    });

    // Regional gear parity: non-8000m trekking peaks (< 6000m) use lightweight alpine hiking shell without O2 cylinder or ice axe!
    const isSub6000 = (pack.summitAltM || 8848) < 6000;
    const effectiveLoadout = isSub6000 && (!loadout || loadout === 'warm' || loadout?.presetId === 'warm')
      ? 'light'
      : (loadout || (isSub6000 ? 'light' : 'warm'));

    async function loadClimberWithRetry(attempts = 3) {
      let lastErr;
      for (let i = 0; i < attempts; i++) {
        try {
          return await climberLoader(scene, (x, z) => currentGround(x, z), {
            posture: 'loaded-walk',
            loadout: effectiveLoadout,
            snowAt: (x, z) => terrain?.surfaceAt(x, z)?.snow ?? false,
            isCancelled: () => disposed || signal.aborted,
          });
        } catch (err) {
          if (err?.name === 'AbortError' || disposed || signal.aborted) throw err;
          lastErr = err;
          if (i < attempts - 1) await new Promise((r) => setTimeout(r, 320 * (i + 1)));
        }
      }
      throw lastErr;
    }

    const [loadedTerrain, loadedClimber] = await Promise.all([
      buildMountainTerrain({ T, scene, survey, sky, biome: pack.biome || {}, signal }),
      loadClimberWithRetry(3),
    ]);
    if (disposed || signal.aborted) return;

    terrain = loadedTerrain;
    climber = loadedClimber;
    if (isSub6000 && climber?.root) {
      // Regional gear parity (<6000m trekking peaks): hide 8000m O2 & ice axe AND dye red down trousers to charcoal alpine trekking pants!
      climber.root.traverse((obj) => {
        const slot = obj.userData?.appearanceSlot;
        if (slot === 'oxygen' || slot === 'iceTool') {
          obj.visible = false;
        }
        if (obj.isSkinnedMesh && !obj.userData?.portraitSurface && obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (!m || m.userData?.__mfSub6000PantsPatched) continue;
            m.userData = { ...(m.userData || {}), __mfSub6000PantsPatched: true };
            const prevCompile = m.onBeforeCompile;
            const prevKey = m.customProgramCacheKey;
            m.onBeforeCompile = (shader, r) => {
              prevCompile?.call(m, shader, r);
              if (shader.fragmentShader.includes('vWearP') && shader.fragmentShader.includes('regionFocus*equipmentEnabled;')) {
                shader.fragmentShader = shader.fragmentShader.replace(
                  'diffuseColor.rgb+=vec3(.068,.052,.024)*regionFocus*equipmentEnabled;',
                  `diffuseColor.rgb+=vec3(.068,.052,.024)*regionFocus*equipmentEnabled;
                   float mfRedPants = smoothstep(0.42, 0.58, diffuseColor.r / (diffuseColor.r + diffuseColor.g + diffuseColor.b + 0.001)) * (1.0 - smoothstep(0.86, 0.99, vWearP.y)) * (1.0 - vWearMask.y);
                   float mfPantsLum = clamp(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) * 2.1 + 0.16, 0.22, 1.05);
                   diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.11, 0.125, 0.145) * mfPantsLum, mfRedPants);`
                );
              }
            };
            m.customProgramCacheKey = () => `${prevKey?.call(m) || ''}|sub6000-pants-v5`;
            m.needsUpdate = true;
          }
        }
      });
    }

    updateStatus(`3/3 正在布置${pack.shortName}生态动物、山屋地标与 10 首随机配乐…`);

    director = createMountainAscentDirector({
      pack,
      survey,
      storage,
      onEvent(ev, data) {
        if (ev === 'flyover-complete' && data.arrivePos) {
          playerPos[0] = data.arrivePos[0];
          playerPos[1] = data.arrivePos[1];
          playerPos[2] = data.arrivePos[2];
          faceYaw = data.arrivePos[3];
          camState.yaw = faceYaw;
          camState.curPos = null;
          if (!userMoodOverride) liveSolarHour = data.act.solarHour;
          if (!userWeatherOverride && data.act.weatherPreset) sky.setWeather(data.act.weatherPreset);
          hud.showToast(`已抵达 · ${data.act.title}`, 2800);
        } else if (ev === 'summit-reached') {
          soundtrack?.playUiCue('summit');
          hud.showToast(`恭喜登顶 ${pack.name} ${Math.round(pack.summitAltM).toLocaleString()}m！可立即刻下旗语、留存明信片或开启顶峰速降`, 4800);
        } else if (ev === 'radio') {
          soundtrack?.playUiCue('radio');
        } else if (ev === 'crest-reveal') {
          soundtrack?.playUiCue('discover');
        }
      },
    });

    worldFx = createMountainWorldFx({ T, scene, survey, terrain, director, pack });
    livingWorld = createMountainLivingWorld({
      T,
      scene,
      survey,
      terrain,
      sky,
      pack,
      GLTFLoader,
      signal,
      onAmbientCue: (txt) => hud.showToast(txt, 3200),
    });

    // Wire Shared 60Hz Ski, Paraglide & 4-Line Freeride Course parameterized for this mountain!
    descentCfg = pack.buildDescentConfig ? pack.buildDescentConfig(survey) : null;
    skiMode = createEverestSkiMode({
      ground: currentGround,
      valid: survey.valid,
      obstacleAt: (x, _y, z) => {
        const hit = livingWorld?.obstacleAt(x, z, 0.72);
        return hit ? { nx: hit.nx, nz: hit.nz, pen: hit.penetration, label: hit.label } : null;
      },
      config: descentCfg?.ski || null,
      onEvent(ev, st) {
        if (ev === 'ski-tumble') {
          freerideCourse?.notifyEvent('ski-tumble');
          hud.showToast(st.reason === 'obstacle' ? '撞击岩石翻滚 · 稳住雪板继续滑行!' : '雪坡重摔 · 正在快速稳姿!', 2400);
        } else if (ev === 'ski-stomp' || ev === 'ski-land') {
          descentFx?.triggerLandingBurst?.([st.x, st.y, st.z], 1.15);
          freerideCourse?.notifyEvent(ev, st);
        } else if (ev === 'ski-carve-boost') {
          freerideCourse?.notifyEvent('ski-carve-boost', st);
        } else if (ev === 'ski-finish-base') {
          freerideCourse?.notifyEvent('ski-finish-base', st);
          hud.showToast(`冲线抵达${pack.baseLabel || '五合目终点'}！垂直落差 ${st.verticalDropM}m`, 4000);
        }
      },
    });
    glideMode = createEverestGlideMode({
      ground: currentGround,
      valid: survey.valid,
      config: descentCfg?.glide || null,
      onEvent(ev, st) {
        if (ev === 'glide-landed') {
          freerideCourse?.notifyEvent('glide-landed', st);
          exitDescentToWalk({ silent: true });
          hud.showToast(st.atBase ? `完美降落${pack.baseLabel || '五合目'}！` : '翼伞安全着陆，已恢复徒步', 3600);
        } else if (ev === 'glide-ridge-cushion') {
          hud.showToast('贴壁气流缓冲 · 拉偏伞翼远离陡崖!', 2200);
        }
      },
    });
    freerideCourse = createEverestFreerideCourse({
      T,
      scene,
      ground: currentGround,
      sky,
      storage,
      config: descentCfg?.freeride || null,
    });
    descentGear = createEverestDescentGear(T, scene);
    descentFx = createEverestDescentFx(T, scene, { ground: currentGround, sky });

    soundtrack = createMountainSoundtrack({
      scorePack: pack.soundtrack,
      getContext: getSharedAudioContext,
      storage,
      onTrackChange: (tr) => hud.syncBgmLabel(tr),
    });
    soundtrack.setMuted(muted);

    descentAudio = createEverestDescentAudio({
      getContext: getSharedAudioContext,
      getSharedBus: () => soundtrack.getSharedBus(),
    });
    descentAudio.setMuted(muted);

    // Spawn at initial point (Act 1A start, or direct Act / Summit / Ski / Paraglide / Freeride Line)
    const startAct = pack.acts?.[0];
    const isPortraitSpawn = hostW / Math.max(1, hostH) < 0.85;
    const initStation = (isPortraitSpawn && Number.isFinite(startAct?.startStationMPortrait))
      ? startAct.startStationMPortrait
      : (startAct?.startM || 0);
    const initSide = (isPortraitSpawn && Number.isFinite(startAct?.startSideMPortrait))
      ? startAct.startSideMPortrait
      : (startAct?.startSideM || 0);
    const startPt = survey.routeAt(initStation);
    const sRx = -startPt.tangent[2];
    const sRz = startPt.tangent[0];
    const spawnX = startPt.x + sRx * initSide;
    const spawnZ = startPt.z + sRz * initSide;
    const spawnY = survey.sample(spawnX, spawnZ);
    playerPos[0] = spawnX;
    playerPos[1] = Number.isFinite(spawnY) ? spawnY : startPt.y;
    playerPos[2] = spawnZ;
    const initYawOff = isPortraitSpawn
      ? (startAct?.initialCamYawOffsetPortrait ?? startAct?.initialCamYawOffset ?? 0)
      : (startAct?.initialCamYawOffset || 0);
    camState.yaw = startAct?.initialCamYaw ?? (startPt.yaw + initYawOff);
    faceYaw = (isPortraitSpawn && Math.abs(initYawOff) > 0.25) ? camState.yaw : startPt.yaw;
    const initPitch = isPortraitSpawn
      ? (startAct?.initialCamPitchPortrait ?? startAct?.initialCamPitch)
      : startAct?.initialCamPitch;
    if (Number.isFinite(initPitch)) camState.pitch = initPitch;
    camState.zoom = isPortraitSpawn ? 7.6 : 6.2;
    liveSolarHour = startAct?.solarHour ?? 6.4;
    if (startAct?.weatherPreset) sky.setWeather(startAct.weatherPreset);
    terrain.updateNearPatch(playerPos[0], playerPos[2]);

    if (initialStop === 'ski' || initialStop === 'glide') {
      startDescentMode(initialStop, null);
    } else if (initialStop === 'summit') {
      handleHudCommand('jump-act', { actId: 'summit' });
    } else if (initialStop && (freerideCourse.lines || []).some((l) => l.id === initialStop)) {
      const found = freerideCourse.lines.find((l) => l.id === initialStop);
      startDescentMode(found.mode, found.id);
    } else if (initialStop && (director.acts || []).some((a) => a.id === initialStop)) {
      handleHudCommand('jump-act', { actId: initialStop });
    }

    const isStreamPreview = (() => {
      try { return new URLSearchParams(globalThis.location?.search || '').get('stream') === '1'; } catch { return false; }
    })();

    uninstallNet?.();
    uninstallNet = null;
    hud.setLoading(false);
    syncAscentHud();
    if (isStreamPreview) {
      muted = true;
      soundtrack?.setMuted(true);
      descentAudio?.setMuted(true);
      const mfRoot = root.querySelector('.mf-root');
      if (mfRoot) mfRoot.style.display = 'none';
      const streamActs = ['act1a', 'act3', 'summit'];
      window.addEventListener('message', (ev) => {
        if (disposed || ev.origin !== globalThis.location?.origin) return;
        const msg = ev.data;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'ml-stream-orbit') {
          camYawOffset -= (Number(msg.dx) || 0) * 0.006;
          camPitchOffset = Math.max(-0.24, Math.min(0.45, camPitchOffset + (Number(msg.dy) || 0) * 0.004));
        } else if (msg.type === 'ml-stream-anchor' && Number.isFinite(msg.viewIndex)) {
          const targetAct = streamActs[Math.max(0, Math.min(streamActs.length - 1, Math.round(msg.viewIndex)))];
          if (targetAct) handleHudCommand('jump-act', { actId: targetAct });
        }
      }, { signal: ctl.signal });
    } else if (!initialStop) {
      hud.playOpeningTitle();
    }
    onReady?.();

    // Expose unified QA & Blind Audit API (both mountainAudit & cwmAudit!)
    const auditApi = {
      mountainId: pack.id,
      status: () => {
        const fr = freerideCourse?.state?.() || null;
        const rawDesc = descentMode === 'ski' ? skiMode?.telemetry() : descentMode === 'glide' ? glideMode?.telemetry() : null;
        let descent = rawDesc;
        if (rawDesc && fr?.activeLineId) {
          const gateKind = descentMode === 'glide' ? '风环' : '旗门';
          const prog = fr.gatesTotal > 0 ? ` · ${gateKind} ${fr.gatesPassed}/${fr.gatesTotal}` : '';
          descent = {
            ...rawDesc,
            waypointLabel: `${fr.activeLineName}${prog}`,
            waypointDistM: Math.round(fr.nextTargetDistM || 0),
          };
        }
        return {
          mountainId: pack.id,
          pos: playerPos.slice(),
          altM: playerPos[1],
          yaw: faceYaw,
          descentMode,
          descent,
          freeride: fr,
          ascent: director ? director.getState(playerPos) : lastAscentState,
          weather: sky?.getWeather(),
          solarHour: liveSolarHour,
          fpv,
          gazeMode,
          bgm: soundtrack?.getCurrentTrack(),
          playlist: soundtrack?.getPlaylistInfo(),
        };
      },
      jumpToAct: (id) => handleHudCommand('jump-act', { actId: id }),
      startSki: (lineId = null) => startDescentMode('ski', lineId),
      startGlide: (lineId = null) => startDescentMode('glide', lineId),
      exitDescent: () => exitDescentToWalk(),
      nextTrack: () => soundtrack?.nextTrack(descentMode),
      getCurrentTrack: () => soundtrack?.getCurrentTrack(),
      openPause: () => handleHudCommand('pause'),
      closeModal: () => handleHudCommand('resume'),
      triggerScan: () => handleHudCommand('scan'),
      inspectWonder: () => {
        const w = director?.inspectNearestWonder(playerPos);
        if (w) enterWonderFocus(w);
        return w || null;
      },
      inspectWonderById: (id) => {
        const w = director?.inspectWonderById?.(id);
        if (w) enterWonderFocus(w);
        return w || null;
      },
      closeWonderFocus: () => {
        exitWonderFocus();
        return true;
      },
      getWonderFocusState: () => ({
        active: wonderFocus.active,
        wonderId: wonderFocus.wonder?.id || null,
        title: wonderFocus.wonder?.title || null,
        isFarVista: wonderFocus.isFarVista,
        label: wonderFocus.label,
        distLabel: wonderFocus.distLabel,
        pin: wonderFocus.lastPin || { visible: false },
        sheetOpen: Boolean(hud?.isWonderSheetOpen?.()),
      }),
      listWonders: () => (director?.wonders || []).map((w) => ({
        id: w.id,
        title: w.title,
        category: w.category,
        stationM: w.stationM,
        y: Math.round(w.y),
        discovered: Boolean(w.discovered),
        focus: w.focus || null,
        photoCaption: w.photoCaption || '',
      })),
      listActs: () => (pack.acts || []).map((a) => ({ id: a.id, title: a.title, shortTitle: a.shortTitle })),
      plantFlag: (txt) => {
        const curSt = director?.getState(playerPos);
        if (!curSt?.atSummit) {
          handleHudCommand('jump-act', { actId: 'summit' });
        }
        const fl = director?.plantSummitFlag(txt);
        syncAscentHud();
        return fl;
      },
      plantSummitFlag: (txt) => auditApi.plantFlag(txt),
      setWeather: (id) => {
        userWeatherOverride = true;
        return sky?.setWeather(id);
      },
      setLighting: (idx) => {
        userMoodOverride = true;
        lightingMoodIdx = clamp(idx, 0, lightingMoods.length - 1);
        liveSolarHour = lightingMoods[lightingMoodIdx].hour;
      },
      setLightingMood: (idOrIdx) => {
        if (typeof idOrIdx === 'number') return auditApi.setLighting(idOrIdx);
        const idx = lightingMoods.findIndex((m) => m.id === idOrIdx);
        if (idx >= 0) auditApi.setLighting(idx);
      },
      setCameraAngles: (yaw, pitch, zoom) => {
        if (Number.isFinite(yaw)) camState.yaw = yaw;
        if (Number.isFinite(pitch)) camState.pitch = pitch;
        if (Number.isFinite(zoom)) camState.zoom = zoom;
        camState.curPos = null;
        camState.manualCooldown = 5;
      },
      setCameraOrbit: (yaw, pitch, zoom) => auditApi.setCameraAngles(yaw, pitch, zoom),
      togglePanorama: (on) => setPanoramaMode(typeof on === 'boolean' ? on : !panoramaMode),
      webglAudit: () => {
        const gl = renderer?.getContext?.();
        const progs = renderer?.info?.programs || [];
        let maxFragSamplers = 0;
        let failedLinks = 0;
        let over16 = 0;
        for (const p of progs) {
          const prog = p.program;
          if (!prog || !gl) continue;
          if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) failedLinks++;
          const numUni = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
          let samplers = 0;
          for (let i = 0; i < numUni; i++) {
            const info = gl.getActiveUniform(prog, i);
            if (!info) continue;
            if (
              info.type === gl.SAMPLER_2D ||
              info.type === gl.SAMPLER_CUBE ||
              info.type === gl.SAMPLER_2D_ARRAY ||
              info.type === gl.SAMPLER_3D
            ) {
              samplers += info.size || 1;
            }
          }
          if (samplers > maxFragSamplers) maxFragSamplers = samplers;
          if (samplers > 16) over16++;
        }
        return {
          programs: progs.length,
          webgl2Programs: progs.length,
          maxFragmentSamplers: maxFragSamplers,
          failedLinks,
          programsOver16Frag: over16,
          drawCalls: renderer?.info?.render?.calls ?? 0,
          triangles: renderer?.info?.render?.triangles ?? 0,
        };
      },
    };
    window.mountainAudit = auditApi;
    window.cwmAudit = auditApi;

    function emitTelemetrySnapshot() {
      if (disposed || !lastAscentState) return;
      const frSt = freerideCourse?.state?.();
      const shortParts = String(lastAscentState.act?.shortTitle || pack.shortName).split('·').map((s) => s.trim());
      const shortStage = descentMode === 'ski'
        ? (frSt?.activeLineId ? String(frSt.activeLineName).split('·')[0].trim() : '粉雪速降')
        : descentMode === 'glide'
          ? '翼伞飞降'
          : (shortParts[0] || pack.shortName);
      const altStr = `${Math.round(playerPos[1]).toLocaleString('en-US')} m`;
      const compact = hostW < 540;
      const wDisc = lastAscentState.wondersDiscovered ?? lastAscentState.discoveredCount ?? 0;
      const wTot = lastAscentState.wondersTotal ?? lastAscentState.totalWonders ?? 0;
      const actNum = (lastAscentState.actIdx ?? 0) + 1;
      const subZone = shortParts[1] || lastAscentState.act?.zone || '';
      const elevLabel = descentMode !== 'walk'
        ? altStr
        : (wTot > 0
          ? (compact ? `${altStr} · ${wDisc}/${wTot} 风物` : `${altStr} · 第${actNum}幕·${subZone} · ${wDisc}/${wTot} 风物`)
          : altStr);
      onTelemetry?.({
        stageLabel: shortStage,
        elevationLabel: elevLabel,
        elevationM: Math.round(playerPos[1]),
      });
    }
    emitTelemetrySnapshot();
    telemetryTimer = setInterval(emitTelemetrySnapshot, 550);

    rafId = requestAnimationFrame(frameLoop);
  }

  function formatBootError(err) {
    if (!err) return '未知初始化异常';
    if (err instanceof Error) return err.message || String(err);
    if (typeof Event !== 'undefined' && err instanceof Event) {
      const tgt = err.target;
      const src = tgt?.src || tgt?.href || tgt?.responseURL || '';
      return `资源事件异常 (${err.type}${src ? `: ${src}` : ''})`;
    }
    return String(err);
  }

  function destroy() {
    if (disposed) return;
    disposed = true;
    ctl.abort();
    clearInterval(telemetryTimer);
    cancelAnimationFrame(rafId);
    uninstallNet?.();
    hostRO?.disconnect();
    soundtrack?.dispose();
    descentAudio?.silence?.();
    freerideCourse?.dispose?.();
    descentGear?.dispose?.();
    descentFx?.dispose?.();
    livingWorld?.dispose?.();
    worldFx?.dispose?.();
    terrain?.dispose?.();
    sky?.dispose?.();
    climber?.destroy?.();
    cinemaPost?.dispose?.();
    renderer?.dispose?.();
    renderer?.forceContextLoss?.();
    if (window.mountainAudit?.mountainId === pack.id) {
      delete window.mountainAudit;
      delete window.cwmAudit;
    }
    root.remove();
  }

  boot().catch((err) => {
    if (err?.name === 'AbortError' || disposed) return;
    const msg = formatBootError(err);
    console.error(`[MountainScene:${pack.id}] boot failed:`, msg, err);
    hud?.setLoading(true, `载入失败：${msg}`);
  });

  return {
    destroy,
    pause: () => { paused = true; },
    openMenu: () => handleHudCommand('pause'),
    resume: () => handleHudCommand('resume'),
    closeInnerModal: () => {
      if (wonderFocus.active) { exitWonderFocus(); return true; }
      if (gazeMode) { handleHudCommand('gaze-exit'); return true; }
      if (panoramaMode) { setPanoramaMode(false); return true; }
      if (hud?.getActiveModal?.()) { handleHudCommand('resume'); return true; }
      return false;
    },
    jumpToAct: (id) => handleHudCommand('jump-act', { actId: id }),
    setMuted: (m) => {
      muted = Boolean(m);
      soundtrack?.setMuted(muted);
      descentAudio?.setMuted(muted);
    },
    toggleViewMode: () => {
      handleHudCommand('toggle-fpv');
      return fpv ? 'first' : 'third';
    },
    openChapters: () => handleHudCommand('chapters'),
    openJournal: () => handleHudCommand('journal'),
    enterGaze: () => handleHudCommand('gaze-enter'),
    togglePanorama: () => { setPanoramaMode(!panoramaMode); },
    setLightingPreset: (presetId) => {
      let idx = lightingMoods.findIndex((m) => m.id === presetId);
      if (idx < 0 && (presetId === 'alpenglow' || presetId === 'sunset')) {
        idx = lightingMoods.findIndex((m) => m.id === 'akafuji' || m.id === 'alpenglow' || m.hour >= 16.5);
      }
      if (idx < 0 && presetId === 'dawn') idx = 0;
      if (idx >= 0) {
        userMoodOverride = true;
        lightingMoodIdx = idx;
        liveSolarHour = lightingMoods[idx].hour;
      }
    },
    captureCanvas: () => {
      try {
        renderSceneFrame(0.016);
        return renderer?.domElement?.toDataURL('image/png') || null;
      } catch {
        return null;
      }
    },
  };
}
