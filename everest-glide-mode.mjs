// 60 Hz Barometric High-Altitude Paragliding Flight Controller for 1:1 Metric Everest (8,848m -> 5,256m)
// Uses exact barometric air density exp(-y / 8300), orographic ridge lift, sunlit thermals,
// coordinated pendulum roll, and precision landing flare back onto foot traversal.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

// High-altitude thermal lift columns & scenic flight waypoints (real Khumbu metric XYZ)
const THERMALS = Object.freeze([
  { x: 3560, z: 2200, radius: 520, peakLift: 2.6, topAlt: 8650, label: '东南脊动力上升气流' },
  { x: 3320, z: 3120, radius: 640, peakLift: 3.2, topAlt: 8250, label: '洛子壁山风热气流' },
  { x: 1450, z: 2350, radius: 780, peakLift: 3.4, topAlt: 7600, label: '西冰斗向阳热气流' },
  { x: -650, z: 1380, radius: 700, peakLift: 2.8, topAlt: 6850, label: '努子峰北壁动力气流' },
  { x: -2450, z: 420, radius: 620, peakLift: 2.2, topAlt: 6250, label: '昆布冰川谷风' },
]);

export const GLIDE_WAYPOINTS = Object.freeze([
  { id: 'south-col-air', label: '飞越四号营地南坳', x: 3941, z: 2952, targetAlt: 7980 },
  { id: 'cwm-air', label: '俯瞰西冰斗与二号营地', x: 892, z: 2070, targetAlt: 6580 },
  { id: 'icefall-air', label: '飞越昆布冰瀑', x: -1814, z: 260, targetAlt: 5880 },
  { id: 'base-lz', label: '大本营降落场', x: -3954, z: 66, targetAlt: 5256 },
]);

export function createEverestGlideMode({ ground, valid, onEvent = () => {}, config = null }) {
  const thermals = (config?.thermals && config.thermals.length) ? config.thermals : THERMALS;
  const waypoints = (config?.waypoints && config.waypoints.length) ? config.waypoints : GLIDE_WAYPOINTS;
  const summitOrigin = config?.summitOrigin || [3457, 1328];
  const summitLaunch = config?.summitLaunch || [3462, 1338];
  const summitLaunchYaw = Number.isFinite(config?.summitLaunchYaw) ? config.summitLaunchYaw : -0.58;
  const baseTarget = config?.baseTarget || [-3954, 66];
  const baseLzRadiusM = Number.isFinite(config?.baseLzRadiusM) ? config.baseLzRadiusM : 380;
  const midCampTarget = config?.midCampTarget || [892, 2070];
  const cloudDeckRange = config?.cloudDeckRange || [6350, 7050];
  const ridgeCushionMinAltM = Number.isFinite(config?.ridgeCushionMinAltM) ? config.ridgeCushionMinAltM : 6200;
  const windDir = config?.windDir || [0.92, 0.38];
  const initAlt = Number.isFinite(config?.startAltM) ? config.startAltM : 8849;

  const state = {
    active: false,
    phase: 'launch', // 'launch' -> 'glide' -> 'flare' -> 'landed'
    x: summitOrigin[0],
    y: initAlt,
    z: summitOrigin[1],
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: Number.isFinite(config?.defaultYaw) ? config.defaultYaw : -0.34,
    roll: 0,           // pilot bank radians (+ = right)
    wingRoll: 0,       // canopy leading roll radians (pendulum lag)
    pitch: 0,
    airspeed: 0,       // true airspeed m/s
    sinkMps: 0,        // net vertical speed (+ up, - down)
    liftMps: 0,        // ridge + thermal updraft m/s
    aglM: 0,           // height above real terrain directly below
    inflation: 0.25,   // 0..1 canopy inflation
    leftBrake: 0,
    rightBrake: 0,
    speedBar: 0,
    diveHold: 0,
    diveEnergy: 0,
    flareHold: 0,
    proximityFrac: 0,
    proxEventCooldown: 0,
    boostTimer: 0,
    launchClock: 0,
    flightSeconds: 0,
    distanceM: 0,
    startAltM: initAlt,
    thermalName: '',
    inCloudDeck: false,
    waypointIdx: 0,
    landedAtBase: false,
  };

  function sampleTerrainSlope(x, z) {
    const d = 12;
    const hL = ground(x - d, z), hR = ground(x + d, z);
    const hN = ground(x, z - d), hS = ground(x, z + d);
    if (!Number.isFinite(hL) || !Number.isFinite(hR) || !Number.isFinite(hN) || !Number.isFinite(hS)) {
      return { nx: 0, ny: 1, nz: 0, slopeDeg: 0 };
    }
    const dhdx = (hR - hL) / (2 * d);
    const dhdz = (hS - hN) / (2 * d);
    const inv = 1 / Math.hypot(dhdx, 1, dhdz);
    return {
      nx: -dhdx * inv,
      ny: inv,
      nz: -dhdz * inv,
      slopeDeg: Math.acos(clamp(inv, 0, 1)) * (180 / Math.PI),
    };
  }

  function computeLift(x, y, z, agl, windMps, invSqrtRho = 1) {
    let lift = 0;
    let label = '';

    // 1. Orographic ridge lift when soaring near windward mountain slopes
    if (agl > 4 && agl < 360) {
      const slope = sampleTerrainSlope(x, z);
      const windDot = (-slope.nx * windDir[0] + -slope.nz * windDir[1]);
      if (windDot > 0.12) {
        const proximity = Math.exp(-agl / 190);
        const ridgeLift = windDot * Math.min(14, Math.max(5, windMps)) * 0.52 * invSqrtRho * proximity;
        lift += ridgeLift;
        if (ridgeLift > 1.1) label = '山脊动力抬升气流';
      }
    }

    // 2. Sunlit alpine thermals
    for (const th of thermals) {
      if (y > th.topAlt) continue;
      const dist = Math.hypot(x - th.x, z - th.z);
      if (dist >= th.radius) continue;
      const bell = Math.cos((dist / th.radius) * Math.PI * 0.5);
      const capFade = clamp((th.topAlt - y) / 450, 0, 1);
      const tLift = th.peakLift * bell * bell * capFade * 1.22 * invSqrtRho;
      if (tLift > 0.45) {
        lift += tLift;
        if (tLift > 1.0) label = th.label;
      }
    }
    return { lift: clamp(lift, 0, 6.4), label };
  }

  function pickWaypoint(x, z) {
    let idx = waypoints.length - 1;
    for (let i = 0; i < waypoints.length; i++) {
      const wp = waypoints[i];
      if (Math.hypot(wp.x - x, wp.z - z) > 480) {
        idx = i;
        break;
      }
    }
    return idx;
  }

  function start(originPos, initialYaw, opts = {}) {
    let sx = originPos[0], sz = originPos[2];
    const distSummit = Math.hypot(sx - summitOrigin[0], sz - summitOrigin[1]);
    const nearSummit = !opts?.exactPos && distSummit < 80;
    if (nearSummit) {
      sx = summitLaunch[0];
      sz = summitLaunch[1];
    }
    const toBaseYaw = Math.atan2(baseTarget[0] - sx, baseTarget[1] - sz);
    const sy = ground(sx, sz);
    const y = Number.isFinite(sy) ? sy : originPos[1];
    let launchYaw = opts?.exactPos
      ? (Number.isFinite(initialYaw) ? initialYaw : toBaseYaw)
      : (nearSummit ? summitLaunchYaw : toBaseYaw);
    if (!opts?.exactPos && !nearSummit && Number.isFinite(initialYaw)) {
      const aheadH = ground(sx + Math.sin(initialYaw) * 90, sz + Math.cos(initialYaw) * 90);
      if (Number.isFinite(aheadH) && aheadH < y - 6) launchYaw = initialYaw;
    }

    const isMidAir = Boolean(opts?.midAir);
    const startY = isMidAir ? Math.max(originPos[1], y + 4.0) : (y + 0.15);
    const startAgl = isMidAir ? Math.max(4.0, startY - y) : 0.15;
    const initSpeed = isMidAir
      ? clamp(Math.max(15.5, (Number.isFinite(opts?.initialSpeedMps) ? opts.initialSpeedMps : 18.0) * 0.94), 15.5, 36.0)
      : 9.5;

    state.active = true;
    state.phase = isMidAir ? 'glide' : 'launch';
    state.x = sx;
    state.y = startY;
    state.z = sz;
    state.yaw = launchYaw;
    state.roll = 0;
    state.wingRoll = 0;
    state.pitch = isMidAir ? 0.06 : 0;
    state.airspeed = initSpeed;
    state.vx = Math.sin(launchYaw) * initSpeed;
    state.vz = Math.cos(launchYaw) * initSpeed;
    state.vy = isMidAir ? 2.2 : 0;
    state.sinkMps = state.vy;
    state.liftMps = 0;
    state.aglM = startAgl;
    state.inflation = isMidAir ? 1.0 : 0.35;
    state.leftBrake = 0;
    state.rightBrake = 0;
    state.speedBar = 0;
    state.diveHold = 0;
    state.diveEnergy = isMidAir ? 0.25 : 0;
    state.flareHold = 0;
    state.proximityFrac = 0;
    state.proxEventCooldown = 0;
    state.boostTimer = isMidAir ? 0.65 : 0;
    state.launchClock = isMidAir ? 1.05 : 0;
    state.flightSeconds = isMidAir ? 1.2 : 0;
    state.distanceM = 0;
    state.startAltM = startY;
    state.thermalName = '';
    state.inCloudDeck = false;
    state.waypointIdx = pickWaypoint(sx, sz);
    state.landedAtBase = false;
    onEvent(isMidAir ? 'glide-airborne' : 'glide-launch', state);
    return [state.x, state.y, state.z];
  }

  function stop() {
    state.active = false;
    state.diveHold = 0;
    state.flareHold = 0;
    state.boostTimer = 0;
    state.diveEnergy = 0;
    state.proximityFrac = 0;
  }

  function setFlare(on) {
    state.flareHold = on ? 1 : 0;
  }

  function setDive(on) {
    state.diveHold = on ? 1 : 0;
  }

  function applyExternalBoost(dvFwd = 0, dvUp = 0, reason = '') {
    if (!state.active) return false;
    if (dvFwd) {
      state.airspeed = clamp(state.airspeed + dvFwd, 8.0, 48.0);
      state.vx = Math.sin(state.yaw) * state.airspeed;
      state.vz = Math.cos(state.yaw) * state.airspeed;
    }
    if (dvUp) {
      state.vy = clamp(state.vy + dvUp, -24.0, 16.0);
      state.sinkMps = state.vy;
    }
    state.boostTimer = Math.max(state.boostTimer, 0.7);
    onEvent('glide-boost', { ...state, dvFwd, dvUp, reason });
    return true;
  }

  function step(input, dt, windMps = 8) {
    if (!state.active || dt <= 0) return [state.x, state.y, state.z];
    const subSteps = Math.max(1, Math.min(4, Math.ceil(dt / (1 / 60))));
    const h = dt / subSteps;

    for (let s = 0; s < subSteps; s++) {
      if (state.boostTimer > 0) state.boostTimer = Math.max(0, state.boostTimer - h);
      if (state.proxEventCooldown > 0) state.proxEventCooldown = Math.max(0, state.proxEventCooldown - h);

      const steer = clamp(input?.x || 0, -1, 1); // +1 Right (D), -1 Left (A)
      const fwdIn = clamp(input?.y || 0, -1, 1); // +1 Speed-Dive (W), -1 Brake/Flare (S)
      const flare = Math.max(state.flareHold, fwdIn < -0.1 ? clamp((-fwdIn - 0.1) / 0.9, 0, 1) : 0);
      const rawSpeedBar = Math.max(state.diveHold, fwdIn > 0.1 ? clamp((fwdIn - 0.1) / 0.9, 0, 1) : 0);
      const speedBar = flare > 0.25 ? 0 : rawSpeedBar;

      state.speedBar = damp(state.speedBar, speedBar, speedBar < state.speedBar ? 11.5 : 5.5, h);
      const leftTarget = clamp(flare * 0.92 + Math.max(0, -steer) * 0.82, 0, 1);
      const rightTarget = clamp(flare * 0.92 + Math.max(0, steer) * 0.82, 0, 1);
      state.leftBrake = damp(state.leftBrake, leftTarget, 8.5, h);
      state.rightBrake = damp(state.rightBrake, rightTarget, 8.5, h);

      // Barometric air density ratio rho(y) = exp(-y / 8300) (matches reverse-engineered 8848 model!)
      const rhoRel = Math.exp(-state.y / 8300);
      const invSqrtRho = 1 / Math.sqrt(Math.max(0.22, rhoRel));

      if (state.phase === 'launch') {
        state.launchClock += h;
        const launchT = clamp(state.launchClock / 0.95, 0, 1);
        state.inflation = clamp(0.35 + launchT * 0.65, 0.35, 1.0);
        // Energetic foot-launch sprint off the snow cornice edge (9.5 -> 21 m/s in 0.95s)
        const runAccel = 12.2 + Math.max(0, fwdIn) * 3.5 + state.diveHold * 3.0;
        state.airspeed = clamp(state.airspeed + runAccel * h, 9.5, 22.0);
        state.yaw -= steer * 0.65 * h;
        state.vx = Math.sin(state.yaw) * state.airspeed;
        state.vz = Math.cos(state.yaw) * state.airspeed;
        const prevX = state.x, prevY = state.y, prevZ = state.z;
        const nextX = state.x + state.vx * h;
        const nextZ = state.z + state.vz * h;
        const gH = ground(nextX, nextZ);
        state.x = nextX;
        state.z = nextZ;
        const targetFootClear = 0.15 + 1.65 * launchT * launchT; // 0.15m -> 1.80m above snow
        if (state.launchClock < 0.95) {
          if (Number.isFinite(gH)) {
            const snowTargetY = gH + targetFootClear;
            // Keep pilot feet near cornice snow, lifting smoothly off when the ridge drops away steeply
            state.y = Math.max(snowTargetY, state.y - 2.2 * h);
          } else {
            state.y += 1.5 * h;
          }
          state.vy = (state.y - prevY) / Math.max(h, 1e-4);
          state.sinkMps = state.vy;
          state.pitch = damp(state.pitch, 0.08 * launchT, 6, h);
        } else {
          const minClearY = Number.isFinite(gH) ? gH + 2.8 : state.y;
          state.y = Math.max(minClearY, state.y + 3.2 * h);
          state.vy = Math.max(2.6, state.vy);
          state.sinkMps = state.vy;
          state.phase = 'glide';
          state.inflation = 1.0;
          onEvent('glide-airborne', state);
        }
        state.distanceM += Math.hypot(state.x - prevX, state.y - prevY, state.z - prevZ);
        state.aglM = Number.isFinite(gH) ? Math.max(0, state.y - gH) : 18;
        state.proximityFrac = 0;
        continue;
      }

      // === FREE FLIGHT ('glide' or 'flare') ===
      state.flightSeconds += h;
      state.inflation = 1.0;

      // Responsive barrel-bank wing-lead pendulum roll (up to ±48 deg)
      const targetWingRoll = steer * 0.84;
      state.wingRoll = damp(state.wingRoll, targetWingRoll, 6.4, h);
      state.roll = damp(state.roll, state.wingRoll, 4.8, h);

      // Dynamic turn rate governed by bank angle & speed-dive
      const turnRate = Math.sin(state.wingRoll) * (1.22 - 0.14 * state.speedBar);
      state.yaw -= turnRate * h;

      // High-octane speedriding airspeed: ~26 m/s (94 km/h) trim at 8,800m -> 21 m/s (76 km/h) at EBC,
      // surging up to 37-46 m/s (135-168 km/h) on speed-dive!
      const baseTrim = 15.5 * invSqrtRho;
      const boostExtra = clamp(state.boostTimer / 0.7, 0, 1) * 5.5;
      const targetAirspeed = clamp(
        baseTrim * (1 + 0.62 * state.speedBar - 0.34 * flare) + boostExtra,
        9.0,
        48.0,
      );
      state.airspeed = damp(state.airspeed, targetAirspeed, state.airspeed > targetAirspeed ? 1.8 : 3.2, h);

      // Polar sink + aggressive speed-dive sink (-11 to -22 m/s) + stored dive-energy swoop zoom-climb!
      const bankPenalty = (1 / Math.max(0.55, Math.cos(state.wingRoll))) - 1;
      const diveSink = (8.8 * state.speedBar * state.speedBar + 1.8 * state.speedBar) * invSqrtRho;
      const polarSink = clamp((1.85 + 1.8 * bankPenalty - 0.55 * flare) * invSqrtRho + diveSink, 0.8, 22.5);

      let zoomClimb = 0;
      if (state.speedBar > 0.35 && flare < 0.15) {
        state.diveEnergy = clamp(state.diveEnergy + h * 0.52 * state.speedBar, 0, 1);
      } else if (state.diveEnergy > 0.015 && state.speedBar < 0.30) {
        const zoomFactor = flare > 0.15 ? 1.0 : 0.76;
        zoomClimb = state.diveEnergy * (6.5 * zoomFactor + 1.9 * invSqrtRho);
        state.diveEnergy = Math.max(0, state.diveEnergy - h * (flare > 0.15 ? 0.44 : 0.34));
      }

      const gHere = ground(state.x, state.z);
      const agl = Number.isFinite(gHere) ? Math.max(0, state.y - gHere) : 200;
      state.aglM = agl;
      state.phase = (state.flightSeconds > 5.0 && agl < 42) ? 'flare' : 'glide';

      // Proximity rush (< 36m AGL at speed > 18 m/s)
      state.proximityFrac = (agl > 1.5 && agl < 36 && state.airspeed > 18)
        ? clamp(1 - (agl - 5) / 31, 0, 1)
        : 0;
      if (state.proximityFrac > 0.35 && state.proxEventCooldown <= 0) {
        state.proxEventCooldown = 1.6;
        onEvent('glide-proximity', { ...state, proximityFrac: state.proximityFrac });
      }

      // Real orographic ridge lift & sunlit thermals
      const { lift, label } = computeLift(state.x, state.y, state.z, agl, windMps, invSqrtRho);
      state.liftMps = damp(state.liftMps, lift, 2.2, h);

      // Flare temporary aerodynamic ballooning when pulling brakes cleanly near ground
      const flareLift = flare > 0.45 && state.airspeed > 9.5 && agl < 28 ? flare * 1.9 : 0;
      const targetVy = -polarSink + state.liftMps + flareLift + zoomClimb;
      const vyRate = (zoomClimb > 0.5 && targetVy > state.vy) ? 5.6 : 3.4;
      state.vy = damp(state.vy, targetVy, vyRate, h);
      state.sinkMps = state.vy;
      state.thermalName = (state.vy > 0.15 && state.liftMps > 1.0) ? label : '';
      state.pitch = damp(
        state.pitch,
        clamp(-state.speedBar * 0.38 + flare * 0.28 + (zoomClimb / 6.5) * 0.22, -0.42, 0.38),
        4.5,
        h,
      );

      // Subtle high-altitude crosswind drift (kept gentle so player retains crisp navigation control)
      const driftX = 1.6 * clamp((state.y - 5200) / 3600, 0.15, 1.0);
      const driftZ = 0.45 * clamp((state.y - 5200) / 3600, 0.15, 1.0);
      state.vx = Math.sin(state.yaw) * state.airspeed + driftX;
      state.vz = Math.cos(state.yaw) * state.airspeed + driftZ;

      const prevX = state.x, prevY = state.y, prevZ = state.z;
      const nextX = state.x + state.vx * h;
      const nextZ = state.z + state.vz * h;
      let nextY = state.y + state.vy * h;

      // Soft boundary turn-in if flying 18km away from Everest massif
      if (valid && !valid(nextX, nextZ)) {
        const backYaw = Math.atan2(892 - state.x, 2070 - state.z);
        state.yaw = backYaw;
        continue;
      }

      const nextGround = ground(nextX, nextZ);
      state.x = nextX;
      state.z = nextZ;
      state.y = nextY;
      state.distanceM += Math.hypot(state.x - prevX, state.y - prevY, state.z - prevZ);
      state.inCloudDeck = state.y > cloudDeckRange[0] && state.y < cloudDeckRange[1];
      state.waypointIdx = pickWaypoint(state.x, state.z);

      // Terrain contact & landing / wall-impact check!
      if (Number.isFinite(nextGround) && state.y <= nextGround + 0.65) {
        const slope = sampleTerrainSlope(state.x, state.z);
        const distBase = Math.hypot(state.x - baseTarget[0], state.z - baseTarget[1]);
        const distC2 = Math.hypot(state.x - midCampTarget[0], state.z - midCampTarget[1]);
        const highSpeedImpact = state.sinkMps < -8.5 || (state.airspeed > 26 && flare < 0.25 && slope.slopeDeg > 34);
        if (highSpeedImpact && state.flightSeconds > 1.5) {
          // Real mountain wall impact: dramatic speed scrub + ridge rebound + event toast (no silent invisible float!)
          state.y = nextGround + 3.6;
          state.airspeed = clamp(state.airspeed * 0.52, 11.0, 20.0);
          state.vy = 2.4;
          state.sinkMps = 2.4;
          state.diveEnergy = 0;
          state.yaw = Math.atan2(slope.nx, slope.nz);
          state.aglM = 3.6;
          onEvent('glide-ridge-cushion', { ...state, impact: true, slopeDeg: Math.round(slope.slopeDeg) });
        } else if (slope.slopeDeg > 48 && state.y > ridgeCushionMinAltM && flare < 0.30) {
          state.y = nextGround + 3.2;
          state.vy = Math.max(1.8, state.vy + 2.8);
          state.yaw = Math.atan2(slope.nx, slope.nz);
          state.aglM = 3.2;
          onEvent('glide-ridge-cushion', { ...state, slopeDeg: Math.round(slope.slopeDeg) });
        } else {
          // Clean flared or valley landing touchdown!
          state.y = nextGround;
          state.aglM = 0;
          state.vy = 0;
          state.proximityFrac = 0;
          state.phase = 'landed';
          state.active = false;
          state.landedAtBase = distBase < baseLzRadiusM;
          onEvent('glide-landed', {
            ...state,
            atBase: state.landedAtBase,
            atCamp2: distC2 < 320,
            soft: Math.abs(state.sinkMps) < 4.5 || flare > 0.3,
          });
          break;
        }
      }
    }

    return [state.x, state.y, state.z];
  }

  function telemetry() {
    const wp = waypoints[state.waypointIdx] || waypoints.at(-1);
    const distToWp = Math.hypot(wp.x - state.x, wp.z - state.z);
    const bearingToWp = Math.atan2(wp.x - state.x, wp.z - state.z);
    const distToBase = Math.hypot(baseTarget[0] - state.x, baseTarget[1] - state.z);
    const groundSpeed = Math.hypot(state.vx, state.vz);
    return {
      mode: 'glide',
      active: state.active,
      phase: state.phase,
      airspeedMps: state.airspeed,
      speedKmh: Math.round(groundSpeed * 3.6),
      airspeedKmh: Math.round(state.airspeed * 3.6),
      altM: state.y,
      aglM: Math.round(state.aglM),
      varioMps: +state.sinkMps.toFixed(1),
      liftMps: +state.liftMps.toFixed(1),
      thermalName: state.thermalName,
      inCloudDeck: state.inCloudDeck,
      yaw: state.yaw,
      roll: state.roll,
      wingRoll: state.wingRoll,
      pitch: state.pitch,
      leftBrake: state.leftBrake,
      rightBrake: state.rightBrake,
      inflation: state.inflation,
      speedBar: state.speedBar,
      flightSeconds: Math.round(state.flightSeconds),
      distanceM: Math.round(state.distanceM),
      verticalDropM: Math.max(0, Math.round(state.startAltM - state.y)),
      waypointLabel: wp.label,
      waypointDistM: Math.round(distToWp),
      bearing: bearingToWp,
      distToBaseM: Math.round(distToBase),
      landedAtBase: state.landedAtBase,
      proximityFrac: +state.proximityFrac.toFixed(3),
      diveEnergy: +state.diveEnergy.toFixed(2),
      boostFrac: +clamp(state.boostTimer / 0.7, 0, 1).toFixed(3),
      diving: state.speedBar > 0.35,
    };
  }

  return {
    start,
    stop,
    step,
    setFlare,
    setDive,
    applyExternalBoost,
    telemetry,
    get active() { return state.active; },
    get position() { return [state.x, state.y, state.z]; },
    get yaw() { return state.yaw; },
  };
}
