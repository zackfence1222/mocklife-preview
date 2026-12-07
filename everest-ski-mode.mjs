// 60 Hz Physics-Based Alpine Freeride Skiing Controller for 1:1 Metric Everest (8,848m -> 5,256m)
// Uses the exact live terrain ground(x, z) and surface normals. Zero invisible rails.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

// Natural Everest South Col ski-descent corridor guidance waypoints (real metric world XYZ)
export const SKI_WAYPOINTS = Object.freeze([
  { id: 'summit-drop', label: '顶峰南脊起滑点', x: 3466, z: 1365, alt: 8832 },
  { id: 'south-summit', label: '珠峰南峰雪肩', x: 3504, z: 1620, alt: 8738 },
  { id: 'balcony', label: '东南脊阳台雪坡', x: 3720, z: 2290, alt: 8395 },
  { id: 'south-col', label: '南坳 · 四号营地', x: 3941, z: 2952, alt: 7892 },
  { id: 'lhotse-upper', label: '洛子壁上段粉雪碗', x: 3260, z: 3310, alt: 7420 },
  { id: 'c3', label: '三号营地雪台', x: 2725, z: 3453, alt: 7076 },
  { id: 'face-foot', label: '洛子壁脚大回转', x: 2398, z: 3189, alt: 6772 },
  { id: 'c2', label: '西冰斗 · 二号营地', x: 892, z: 2070, alt: 6390 },
  { id: 'c1', label: '一号营地冰川口', x: -1268, z: 1470, alt: 6042 },
  { id: 'khumbu-runout', label: '昆布冰川滑降道', x: -2450, z: 320, alt: 5590 },
  { id: 'base', label: '珠峰大本营终点', x: -3954, z: 66, alt: 5256 },
]);

export function createEverestSkiMode({ ground, valid, obstacleAt = null, onEvent = () => {}, config = null }) {
  const waypoints = (config?.waypoints && config.waypoints.length) ? config.waypoints : SKI_WAYPOINTS;
  const summitOrigin = config?.summitOrigin || [3457, 1328];
  const summitSnap = config?.summitSnap || [3464, 1346];
  const summitTarget = config?.summitTarget || [3941, 2952];
  const baseTarget = config?.baseTarget || [-3954, 66];
  const baseFinishRadiusM = Number.isFinite(config?.baseFinishRadiusM) ? config.baseFinishRadiusM : 160;
  const firstWp = waypoints[0] || { x: 3466, z: 1365, alt: 8832 };
  const safeInit = config?.safePos || [3635, 8436, 2005, 0.3125];
  const G = 9.81;
  const state = {
    active: false,
    x: firstWp.x,
    y: firstWp.alt ?? 8832,
    z: firstWp.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: Number.isFinite(config?.defaultYaw) ? config.defaultYaw : 0.14,
    edge: 0,       // [-1..+1], +1 = carving right, -1 = carving left
    tuck: 0,       // [0..1] aerodynamic speed tuck
    tuckHold: false,
    braking: false,
    grounded: true,
    airTime: 0,
    airPeakY: firstWp.alt ?? 8832,
    airHeightAGL: 0,
    maxAirAGL: 0,
    jumpedIntentionally: false,
    speed: 0,      // m/s
    maxSpeedMps: 0,
    slopeDeg: 0,
    normal: [0, 1, 0],
    verticalDropM: 0,
    distanceM: 0,
    startAltM: firstWp.alt ?? 8832,
    jumpBuffer: 0,
    jumpHold: false,
    jumpCharge: 0,
    coyoteTimer: 0,
    tumbleTimer: 0,
    crashReason: '',
    tumbleRoll: 1.25,
    scrapeCooldown: 0,
    impactShake: 0,
    carveLoad: 0,
    carveSign: 0,
    carveBoostCooldown: 0,
    boostTimer: 0,
    airSpinDeg: 0,
    airSpinVel: 0,
    visualSpinDeg: 0,
    airGrab: false,
    airGrabSec: 0,
    stompRecoil: 0,
    safePos: safeInit.slice(),
    safeTimer: 0,
    waypointIdx: 0,
    finishedBase: false,
  };

  function sampleNormal(x, z, out) {
    const d = 2.6;
    const hL = ground(x - d, z), hR = ground(x + d, z);
    const hN = ground(x, z - d), hS = ground(x, z + d);
    if (!Number.isFinite(hL) || !Number.isFinite(hR) || !Number.isFinite(hN) || !Number.isFinite(hS)) {
      out[0] = 0; out[1] = 1; out[2] = 0;
      return out;
    }
    const dhdx = (hR - hL) / (2 * d);
    const dhdz = (hS - hN) / (2 * d);
    const inv = 1 / Math.hypot(dhdx, 1, dhdz);
    out[0] = -dhdx * inv;
    out[1] = inv;
    out[2] = -dhdz * inv;
    return out;
  }

  function pickNextWaypoint(x, y, z) {
    // Advance along ski corridor based on altitude & proximity
    let bestIdx = waypoints.length - 1;
    for (let i = 0; i < waypoints.length; i++) {
      const wp = waypoints[i];
      const d = Math.hypot(wp.x - x, wp.z - z);
      if (wp.alt < y - 35 && d > 95) {
        bestIdx = i;
        break;
      }
      if (i === waypoints.length - 1) bestIdx = i;
    }
    return bestIdx;
  }

  function slopeTangentVy(x, y, z, vx, vz) {
    const spd = Math.hypot(vx, vz);
    if (spd < 0.2) return 0;
    const probe = 1.5;
    const gA = ground(x + (vx / spd) * probe, z + (vz / spd) * probe);
    return Number.isFinite(gA) ? clamp(((gA - y) / probe) * spd, -55, 18) : 0;
  }

  function triggerWipeout(reason, meta = {}) {
    state.tumbleTimer = 1.25;
    state.crashReason = reason || 'impact';
    state.tumbleRoll = (state.edge >= 0 ? 1 : -1) * 1.32;
    state.impactShake = 1.0;
    state.stompRecoil = 1.0;
    state.grounded = true;
    state.airTime = 0;
    state.airHeightAGL = 0;
    state.maxAirAGL = 0;
    state.jumpedIntentionally = false;
    state.carveLoad = 0;
    state.carveSign = 0;
    state.boostTimer = 0;
    state.jumpBuffer = 0;
    state.jumpHold = false;
    state.jumpCharge = 0;
    state.coyoteTimer = 0;
    state.airSpinDeg = 0;
    state.airSpinVel = 0;
    state.visualSpinDeg = 0;
    state.airGrab = false;
    state.airGrabSec = 0;
    state.vy = 0;
    const gNow = ground(state.x, state.z);
    if (Number.isFinite(gNow)) state.y = gNow;
    if (Number.isFinite(meta.nx) && Number.isFinite(meta.nz)) {
      const tx = -meta.nz, tz = meta.nx;
      const vt = clamp((state.vx * tx + state.vz * tz) * 0.42, -7.5, 7.5);
      const bounce = clamp((meta.impactMps || 8) * 0.32, 2.2, 5.5);
      state.vx = tx * vt + meta.nx * bounce;
      state.vz = tz * vt + meta.nz * bounce;
    } else {
      const spd = Math.hypot(state.vx, state.vz);
      const scale = spd > 0.1 ? Math.min(8.5, spd * 0.42) / spd : 0;
      state.vx *= scale;
      state.vz *= scale;
    }
    state.speed = Math.hypot(state.vx, state.vz);
    onEvent('ski-tumble', { ...state, reason: state.crashReason, ...meta });
  }

  function start(originPos, initialYaw, opts = {}) {
    let sx = originPos[0], sz = originPos[2];
    const distToSummit = Math.hypot(sx - summitOrigin[0], sz - summitOrigin[1]);
    const nearSummit = !opts?.exactPos && distToSummit < 65;
    // Drop directly from the true Summit Snow Crest so entry & R restart match 100%
    if (nearSummit) {
      sx = summitSnap[0];
      sz = summitSnap[1];
    }
    const sy = ground(sx, sz);
    const y = Number.isFinite(sy) ? sy : originPos[1];
    const wpIdx = pickNextWaypoint(sx, y, sz);
    const wp = waypoints[wpIdx];
    const summitDownYaw = Math.atan2(summitTarget[0] - sx, summitTarget[1] - sz);
    const autoYaw = nearSummit ? summitDownYaw : Math.atan2(wp.x - sx, wp.z - sz);
    const yaw = opts?.exactPos
      ? (Number.isFinite(initialYaw) ? initialYaw : autoYaw)
      : (Number.isFinite(initialYaw) && !nearSummit ? initialYaw : autoYaw);
    const pushSpeed = Number.isFinite(opts?.initialSpeed)
      ? opts.initialSpeed
      : (nearSummit ? 9.5 : 8.5);

    state.active = true;
    state.x = sx;
    state.y = y;
    state.z = sz;
    // Immediate energetic downhill push-off impulse down the summit snow face
    state.vx = Math.sin(yaw) * pushSpeed;
    state.vz = Math.cos(yaw) * pushSpeed;
    state.vy = slopeTangentVy(sx, y, sz, state.vx, state.vz);
    state.yaw = yaw;
    state.edge = 0;
    state.tuck = 0;
    state.tuckHold = false;
    state.braking = false;
    state.grounded = true;
    state.airTime = 0;
    state.airPeakY = y;
    state.airHeightAGL = 0;
    state.maxAirAGL = 0;
    state.jumpedIntentionally = false;
    state.speed = pushSpeed;
    state.maxSpeedMps = pushSpeed;
    state.verticalDropM = 0;
    state.distanceM = 0;
    state.startAltM = y;
    state.jumpBuffer = 0;
    state.jumpHold = false;
    state.jumpCharge = 0;
    state.coyoteTimer = 0.14;
    state.tumbleTimer = 0;
    state.crashReason = '';
    state.tumbleRoll = 1.25;
    state.scrapeCooldown = 0;
    state.impactShake = 0;
    state.carveLoad = 0;
    state.carveSign = 0;
    state.carveBoostCooldown = 0;
    state.boostTimer = 0;
    state.airSpinDeg = 0;
    state.airSpinVel = 0;
    state.visualSpinDeg = 0;
    state.airGrab = false;
    state.airGrabSec = 0;
    state.stompRecoil = 0;
    state.safePos = [sx, y, sz, yaw];
    state.safeTimer = 0;
    state.waypointIdx = wpIdx;
    state.finishedBase = false;
    sampleNormal(sx, sz, state.normal);
    state.slopeDeg = Math.acos(clamp(state.normal[1], -1, 1)) * (180 / Math.PI);
    onEvent('ski-start', state);
    return [state.x, state.y, state.z];
  }

  function stop() {
    state.active = false;
    state.tuckHold = false;
    state.jumpHold = false;
    state.jumpCharge = 0;
    state.coyoteTimer = 0;
    state.tumbleTimer = 0;
    state.crashReason = '';
    state.impactShake = 0;
    state.carveLoad = 0;
    state.carveSign = 0;
    state.boostTimer = 0;
    state.airHeightAGL = 0;
    state.maxAirAGL = 0;
    state.jumpedIntentionally = false;
    state.airSpinDeg = 0;
    state.airSpinVel = 0;
    state.visualSpinDeg = 0;
    state.airGrab = false;
    state.airGrabSec = 0;
    state.stompRecoil = 0;
  }

  function setTuck(pressed) {
    if (!pressed) {
      state.tuckHold = false;
      return state.active;
    }
    if (!state.active) return false;
    state.tuckHold = true;
    return true;
  }

  function requestJump(chargeBonus = 0) {
    if (!state.active) return false;
    state.jumpBuffer = 0.24;
    state.jumpCharge = Math.max(state.jumpCharge, clamp(chargeBonus || 0.14, 0, 1));
    return true;
  }

  function setJumpHold(pressed) {
    if (!state.active) return false;
    if (pressed) {
      state.jumpHold = true;
      state.jumpCharge = Math.max(state.jumpCharge, 0.08);
    } else if (state.jumpHold) {
      state.jumpHold = false;
      if (state.grounded || state.coyoteTimer > 0) {
        state.jumpBuffer = 0.24;
      }
    }
    return true;
  }

  function applyExternalBoost(dvFwd = 0, dvUp = 0, reason = '') {
    if (!state.active) return false;
    const sy = Math.sin(state.yaw);
    const cy = Math.cos(state.yaw);
    if (dvFwd) {
      const curFwd = state.vx * sy + state.vz * cy;
      const targetFwd = clamp(curFwd + dvFwd, -3.0, 46.5);
      const delta = targetFwd - curFwd;
      state.vx += sy * delta;
      state.vz += cy * delta;
      state.speed = Math.hypot(state.vx, state.vz);
      if (state.speed > state.maxSpeedMps) state.maxSpeedMps = state.speed;
    }
    if (dvUp > 0.5) {
      if (state.grounded) {
        state.airTime = 0;
        state.airPeakY = state.y;
        state.airHeightAGL = 0;
        state.maxAirAGL = 0;
        state.airSpinDeg = 0;
        state.airSpinVel = 0;
        state.visualSpinDeg = 0;
        state.airGrab = false;
        state.airGrabSec = 0;
      }
      state.jumpedIntentionally = true;
      state.grounded = false;
      const kickerBaseVy = slopeTangentVy(state.x, state.y, state.z, state.vx, state.vz);
      state.vy = Math.max(state.vy, clamp(kickerBaseVy + dvUp, -44, 11.5));
      state.coyoteTimer = 0;
    }
    state.boostTimer = Math.max(state.boostTimer, 0.65);
    onEvent('ski-boost', { ...state, dvFwd, dvUp, reason });
    return true;
  }

  function triggerJump(nSy, nCy, horizSpeed) {
    const charge = state.jumpCharge;
    state.jumpBuffer = 0;
    state.jumpCharge = 0;
    state.coyoteTimer = 0;
    state.grounded = false;
    state.jumpedIntentionally = true;
    state.airTime = 0;
    state.airPeakY = state.y;
    state.airHeightAGL = 0;
    state.maxAirAGL = 0;
    state.airSpinDeg = 0;
    state.airSpinVel = 0;
    state.visualSpinDeg = 0;
    state.airGrab = false;
    state.airGrabSec = 0;
    // True slope-relative ollie pop: arcs cleanly 2.5–6m above even 50° faces instead of launching into orbit!
    const tangentVy = slopeTangentVy(state.x, state.y, state.z, state.vx, state.vz);
    const popDelta = (4.9 + clamp(horizSpeed * 0.11, 0, 2.7)) * (1 + charge * 0.42);
    state.vy = clamp(tangentVy + popDelta, -48, 9.5);
    // Crisp forward pop impulse off the snow lip so jumping never feels stalled
    const curFwd = state.vx * nSy + state.vz * nCy;
    if (curFwd < 44.5) {
      const fwdPop = Math.min(1.2 + charge * 1.3, 44.5 - curFwd);
      state.vx += nSy * fwdPop;
      state.vz += nCy * fwdPop;
    }
    onEvent('ski-jump', { ...state, charge });
  }

  function step(input, dt) {
    if (!state.active || dt <= 0) return [state.x, state.y, state.z];
    const subSteps = Math.max(1, Math.min(4, Math.ceil(dt / (1 / 60))));
    const h = dt / subSteps;

    for (let s = 0; s < subSteps; s++) {
      if (state.boostTimer > 0) state.boostTimer = Math.max(0, state.boostTimer - h);
      if (state.carveBoostCooldown > 0) state.carveBoostCooldown = Math.max(0, state.carveBoostCooldown - h);
      if (state.scrapeCooldown > 0) state.scrapeCooldown = Math.max(0, state.scrapeCooldown - h);
      if (state.stompRecoil > 0) state.stompRecoil = Math.max(0, state.stompRecoil - 3.2 * h);
      if (state.impactShake > 0) state.impactShake = Math.max(0, state.impactShake - 2.6 * h);

      if (state.tumbleTimer > 0) {
        state.tumbleTimer -= h;
        state.vx *= Math.exp(-h * 3.8);
        state.vz *= Math.exp(-h * 3.8);
        state.edge = damp(state.edge, 0, 8, h);
        const tx = state.x + state.vx * h;
        const tz = state.z + state.vz * h;
        const tg = ground(tx, tz);
        const blocked = obstacleAt ? obstacleAt(tx, Number.isFinite(tg) ? tg : state.y, tz) : null;
        if ((!valid || valid(tx, tz)) && Number.isFinite(tg) && !blocked) {
          state.x = tx;
          state.z = tz;
          state.y = tg;
        } else if (blocked) {
          state.x = tx + blocked.nx * (blocked.pen + 0.14);
          state.z = tz + blocked.nz * (blocked.pen + 0.14);
          const bg = ground(state.x, state.z);
          if (Number.isFinite(bg)) state.y = bg;
          state.vx *= 0.25;
          state.vz *= 0.25;
        }
        state.speed = Math.hypot(state.vx, state.vz);
        if (state.tumbleTimer <= 0) {
          // Recover cleanly onto last safe snow shoulder with an energetic push
          const [rx, ry, rz, ryaw] = state.safePos;
          const rg = ground(rx, rz);
          state.x = rx; state.y = Number.isFinite(rg) ? rg : ry; state.z = rz; state.yaw = ryaw;
          state.vx = Math.sin(ryaw) * 6.5;
          state.vz = Math.cos(ryaw) * 6.5;
          state.vy = slopeTangentVy(state.x, state.y, state.z, state.vx, state.vz);
          state.speed = 6.5;
          state.grounded = true;
          state.crashReason = '';
          state.carveLoad = 0;
          state.carveSign = 0;
          state.boostTimer = 0;
          state.airSpinDeg = 0;
          state.airSpinVel = 0;
          state.visualSpinDeg = 0;
          state.airGrab = false;
          state.airGrabSec = 0;
          state.stompRecoil = 0;
          state.impactShake = 0;
          onEvent('ski-recovered', state);
        }
        continue;
      }

      const steer = clamp(input?.x || 0, -1, 1); // +1 Right (D), -1 Left (A)
      const fwdIn = state.tuckHold ? 1 : clamp(input?.y || 0, -1, 1); // +1 Tuck/Push (W / 按住俯冲), -1 Brake (S)
      const tuckTarget = fwdIn > 0.15 ? clamp((fwdIn - 0.15) / 0.85, 0, 1) : 0;
      const brakeTarget = fwdIn < -0.15 ? clamp((-fwdIn - 0.15) / 0.85, 0, 1) : 0;
      // Visually compress knees into an athletic ollie preload while holding Space
      const preloadTuck = state.jumpHold && state.grounded ? Math.max(tuckTarget, state.jumpCharge * 0.55) : tuckTarget;
      state.tuck = damp(state.tuck, preloadTuck, 10, h);
      state.braking = brakeTarget > 0.12;
      // Smooth ramp-in on key press so light taps feel silky & controlled; crisp release back to neutral
      const edgeRate = Math.abs(steer) > Math.abs(state.edge)
        ? (state.grounded ? 6.8 : 4.2)
        : (state.grounded ? 9.5 : 5.5);
      state.edge = damp(state.edge, steer, edgeRate, h);
      if (state.jumpBuffer > 0) state.jumpBuffer = Math.max(0, state.jumpBuffer - h);
      if (state.jumpHold && (state.grounded || state.coyoteTimer > 0)) {
        state.jumpCharge = clamp(state.jumpCharge + h * 3.8, 0, 1);
      } else if (!state.jumpHold && state.jumpBuffer <= 0) {
        state.jumpCharge = Math.max(0, state.jumpCharge - h * 4.2);
      }

      const n = sampleNormal(state.x, state.z, state.normal);
      const slopeCos = clamp(n[1], 0.15, 1);
      const slopeAngle = Math.acos(slopeCos);
      state.slopeDeg = slopeAngle * (180 / Math.PI);

      // Forward unit vector in XZ
      const sy = Math.sin(state.yaw);
      const cy = Math.cos(state.yaw);
      const horizSpeed = Math.hypot(state.vx, state.vz);

      if (state.grounded) {
        state.coyoteTimer = 0.14;
        state.airGrab = false;
        state.airHeightAGL = 0;
        // Smoothly unwind any residual touchdown spin angle so body never snaps in 1 frame
        if (Math.abs(state.visualSpinDeg) > 0.25) {
          state.visualSpinDeg = damp(state.visualSpinDeg, 0, 14, h);
        } else {
          state.visualSpinDeg = 0;
        }
        // Progressive carving curve: light taps produce fine 4-6 deg micro-adjustments, sustained hold carves deep!
        const absEdge = Math.abs(state.edge);
        const carvedInput = Math.sign(state.edge) * (0.50 * absEdge + 0.50 * absEdge * absEdge);
        // Physically authentic speed-tapered turn rate: nimble slow (67 deg/s), heroic & weighty fast (46 deg/s)
        const speedT = clamp((horizSpeed - 6) / 30, 0, 1);
        const turnRate = (1.18 - speedT * 0.38) * (1 - 0.24 * state.tuck);
        state.yaw -= carvedInput * turnRate * h;

        const nSy = Math.sin(state.yaw);
        const nCy = Math.cos(state.yaw);

        // Downhill slope acceleration: true gravity projection onto terrain tangent plane
        const gx = n[0] * G * slopeCos * 1.32;
        const gz = n[2] * G * slopeCos * 1.32;
        state.vx += gx * h;
        state.vz += gz * h;

        const slopeLen2D = Math.hypot(n[0], n[2]);
        const downhillAlign = slopeLen2D > 0.08 ? clamp((n[0] * nSy + n[2] * nCy) / slopeLen2D, -1, 1) : 1;
        const gAheadWall = ground(state.x + nSy * 2.6, state.z + nCy * 2.6);
        const riseAhead = Number.isFinite(gAheadWall) ? (gAheadWall - state.y) / 2.6 : 0;
        const hittingSteepWall = (riseAhead > 0.14 && state.slopeDeg > 42) || (downhillAlign < -0.10 && state.slopeDeg > 48);

        // Energetic ski pole skate/push when holding W / 按住俯冲 at low-to-mid speeds (disabled when skiing into a steep wall)
        if (fwdIn > 0.15 && horizSpeed < 21.0 && !hittingSteepWall && downhillAlign > -0.15) {
          const pushAccel = (1 - clamp(horizSpeed / 21.0, 0, 1)) * 5.2 * fwdIn * clamp(0.45 + downhillAlign * 0.55, 0.15, 1);
          state.vx += nSy * pushAccel * h;
          state.vz += nCy * pushAccel * h;
        }
        // Aerodynamic egg-tuck rockets briskly ONLY along downhill slopes (never accelerates straight into a steep side wall)
        if (state.tuck > 0.05 && !hittingSteepWall && downhillAlign > 0.15) {
          const tuckBoost = state.tuck * (0.9 + Math.sin(slopeAngle) * 4.4) * clamp((downhillAlign - 0.15) / 0.65, 0, 1);
          state.vx += nSy * tuckBoost * h;
          state.vz += nCy * tuckBoost * h;
        }
        // Real steep snow/rock wall collision scrub & fall-line deflection when carving directly into a 48°+ wall
        if (hittingSteepWall && horizSpeed > 4.0) {
          const wallScrub = Math.exp(-(3.4 + clamp((state.slopeDeg - 42) / 14, 0, 1.8) * 2.4) * h);
          state.vx *= wallScrub;
          state.vz *= wallScrub;
          if (slopeLen2D > 0.1) {
            const fallYaw = Math.atan2(n[0], n[2]);
            const yawDiff = Math.atan2(Math.sin(fallYaw - state.yaw), Math.cos(fallYaw - state.yaw));
            state.yaw += clamp(yawDiff, -0.9, 0.9) * clamp(2.8 * h, 0, 0.35);
          }
          if (state.obstacleCooldown <= 0 && horizSpeed > 7.5) {
            state.obstacleCooldown = 0.65;
            state.impactShake = Math.max(state.impactShake, 0.55);
            onEvent('ski-scrape', { ...state, kind: 'wall', slopeDeg: Math.round(state.slopeDeg) });
          }
        }

        // Carve-exit slingshot pump: holding a deep carve charges rebound energy, snapping edge back fires forward surge!
        if (state.braking) {
          state.carveLoad = Math.max(0, state.carveLoad - h * 2.5);
          if (state.carveLoad <= 0.01) state.carveSign = 0;
        } else {
          const edgeSign = Math.sign(state.edge);
          const reversedSign = state.carveSign !== 0 && edgeSign !== 0 && edgeSign !== state.carveSign && Math.abs(steer) > 0.2;
          const snappedBack = (absEdge < 0.25 || reversedSign) && state.carveLoad > 0.34 && state.carveBoostCooldown <= 0;
          if (snappedBack) {
            const load = state.carveLoad;
            const surge = 1.8 + clamp((load - 0.34) / 0.66, 0, 1) * 1.8; // +1.8..3.6 m/s snappy slingshot exit burst
            const curFwd = state.vx * nSy + state.vz * nCy;
            const add = Math.max(0, Math.min(surge, 46.5 - curFwd));
            state.vx += nSy * add;
            state.vz += nCy * add;
            state.boostTimer = Math.max(state.boostTimer, 0.52);
            state.carveLoad = 0;
            state.carveSign = 0;
            state.carveBoostCooldown = 0.26;
            onEvent('ski-carve-boost', { ...state, load, surge: add });
          } else if (absEdge > 0.42 && horizSpeed > 9) {
            const speedScale = clamp((horizSpeed - 9) / 17, 0.6, 1.35);
            state.carveLoad = clamp(state.carveLoad + h * 2.15 * speedScale * absEdge, 0, 1);
            state.carveSign = edgeSign;
          } else {
            state.carveLoad = Math.max(0, state.carveLoad - h * 0.9);
            if (state.carveLoad <= 0.01) state.carveSign = 0;
          }
        }

        // Decompose velocity along ski heading vs lateral skid axis
        const vFwd = state.vx * nSy + state.vz * nCy;
        const vLat = state.vx * nCy - state.vz * nSy;

        // Carving edge grip: skis bite cleanly along heading with minimal mushy drift
        const edgeGrip = state.braking ? 3.2 : (6.8 + absEdge * 6.2);
        const nextLat = vLat * Math.exp(-edgeGrip * h);

        // Snow gliding friction + carving bite drag + quadratic air drag (altitude-scaled!)
        const airDensity = Math.exp(-state.y / 8300);
        const cdArea = 0.42 - state.tuck * 0.18 + brakeTarget * 0.38;
        const airDrag = 0.0066 * airDensity * cdArea * Math.abs(vFwd) * vFwd;
        const snowFriction = 0.020 * G * slopeCos;
        const carveDrag = absEdge * Math.abs(vFwd) * 0.10;
        const brakeDrag = brakeTarget * (9.5 + Math.abs(vFwd) * 0.52);

        let nextFwd = vFwd;
        const totalDecel = (snowFriction + carveDrag + brakeDrag + Math.abs(airDrag)) * h;
        if (Math.abs(nextFwd) <= totalDecel && brakeTarget > 0.2) {
          nextFwd = 0;
        } else {
          nextFwd -= Math.sign(nextFwd || 1) * Math.min(Math.abs(nextFwd), totalDecel);
        }
        // True downhill rush up to 44.0 m/s (~158 km/h), with boost headroom to 46.5 m/s (~167 km/h)
        const maxGroundFwd = 44.0 + clamp(state.boostTimer / 0.65, 0, 1) * 2.5;
        nextFwd = clamp(nextFwd, -3.0, maxGroundFwd);

        state.vx = nSy * nextFwd + nCy * nextLat;
        state.vz = nCy * nextFwd - nSy * nextLat;

        // Jump / ollie pop (supports both quick tap and charged ollie preload!)
        if (state.jumpBuffer > 0) {
          triggerJump(nSy, nCy, horizSpeed);
        }
      } else {
        // Coyote-time jump grace window when popping right off a snow roller lip
        if (state.coyoteTimer > 0) {
          state.coyoteTimer = Math.max(0, state.coyoteTimer - h);
          if (state.jumpBuffer > 0) {
            triggerJump(sy, cy, horizSpeed);
          }
        }
        // Ballistic airborne flight + smooth controlled spins (NEVER triggers on tiny passive bump hops!)
        state.airTime += h;
        state.airPeakY = Math.max(state.airPeakY, state.y);
        state.carveLoad = Math.max(0, state.carveLoad - h * 1.4);
        state.yaw -= state.edge * 0.16 * h;

        const canSpin = state.jumpedIntentionally ? state.airTime > 0.08 : state.airTime > 0.32;
        if (canSpin && Math.abs(steer) > 0.18) {
          state.airSpinVel = damp(state.airSpinVel, -steer * 255, 6.5, h);
        } else {
          state.airSpinVel = damp(state.airSpinVel, 0, 9.0, h);
          // Gently spot/align skis back toward nearest clean landing angle when steer is released
          if (Math.abs(state.airSpinVel) < 42) {
            const nearest = Math.round(state.airSpinDeg / 360) * 360;
            const rem = nearest - state.airSpinDeg;
            if (Math.abs(rem) < 95) {
              state.airSpinDeg += rem * (1 - Math.exp(-5.0 * h));
            }
          }
        }
        state.airSpinDeg += state.airSpinVel * h;
        state.visualSpinDeg = state.airSpinDeg;

        const grabbing = (state.jumpedIntentionally || state.airTime > 0.25) && (fwdIn > 0.25 || state.jumpHold);
        state.airGrab = grabbing;
        if (grabbing) state.airGrabSec += h;
        const airDrag = Math.exp(-h * 0.075 * Math.exp(-state.y / 8300));
        state.vx *= airDrag;
        state.vz *= airDrag;
        state.vy -= G * h;
      }

      const prevX = state.x, prevY = state.y, prevZ = state.z;
      let nextX = state.x + state.vx * h;
      let nextZ = state.z + state.vz * h;

      // Stay inside valid surveyed Everest region
      if (valid && !valid(nextX, nextZ)) {
        state.vx *= -0.4;
        state.vz *= -0.4;
        continue;
      }

      // Solid 3D obstacle collision (granite boulders, Khumbu seracs, camp tents, moraine rocks!)
      // Respects obstacle topY so jumping cleanly OVER a low boulder clears it mid-air!
      const hit = obstacleAt ? obstacleAt(nextX, state.y, nextZ) : null;
      if (hit) {
        nextX += hit.nx * (hit.pen + 0.16);
        nextZ += hit.nz * (hit.pen + 0.16);
        const vn = -(state.vx * hit.nx + state.vz * hit.nz);
        const spdNow = Math.hypot(state.vx, state.vz);
        const directSlam = vn > 9.5 || (spdNow > 15.0 && vn > 0.50 * spdNow);
        if (directSlam) {
          state.x = nextX;
          state.z = nextZ;
          triggerWipeout(hit.kind || 'rock', {
            impactMps: +vn.toFixed(1),
            speedKmh: Math.round(spdNow * 3.6),
            nx: hit.nx,
            nz: hit.nz,
          });
          continue;
        }
        // Glancing rock/serac brush: solid deflection + speed scrub + sparks/snow burst + camera jolt!
        const tx = -hit.nz, tz = hit.nx;
        const vt = state.vx * tx + state.vz * tz;
        const nextVt = vt * 0.72;
        const pushOut = Math.max(1.8, Math.max(0, vn) * 0.30);
        state.vx = tx * nextVt + hit.nx * pushOut;
        state.vz = tz * nextVt + hit.nz * pushOut;
        const deflectedSpd = Math.hypot(state.vx, state.vz);
        if (deflectedSpd > 2.5) {
          const deflYaw = Math.atan2(state.vx, state.vz);
          const dyaw = Math.atan2(Math.sin(deflYaw - state.yaw), Math.cos(deflYaw - state.yaw));
          state.yaw += dyaw * 0.65;
        }
        state.stompRecoil = Math.max(state.stompRecoil, clamp(vn / 14, 0.25, 0.55));
        state.impactShake = Math.max(state.impactShake, clamp(vn / 12, 0.28, 0.72));
        if (state.scrapeCooldown <= 0 && (vn > 1.5 || spdNow > 5.0)) {
          state.scrapeCooldown = 0.35;
          onEvent('ski-scrape', { ...state, kind: hit.kind || 'rock', impactMps: +vn.toFixed(1) });
        }
      }

      const nextGround = ground(nextX, nextZ);
      if (!Number.isFinite(nextGround)) continue;

      if (state.grounded) {
        const slopeVy = (nextGround - prevY) / h;
        const dropRate = (prevY - nextGround) / h;
        // Genuine steep convex snow-lip launch (timestep-independent so 120Hz DEM seams never flicker airborne!)
        const lipDelta = 7.2 + state.tuck * 3.8;
        if (horizSpeed > 18.0 && slopeVy < state.vy - lipDelta && dropRate > Math.max(12.0, -state.vy + lipDelta)) {
          state.grounded = false;
          state.jumpedIntentionally = false;
          state.airTime = 0;
          state.airPeakY = prevY;
          state.airHeightAGL = 0;
          state.maxAirAGL = 0;
          state.airSpinDeg = 0;
          state.airSpinVel = 0;
          state.visualSpinDeg = 0;
          state.airGrab = false;
          state.airGrabSec = 0;
          state.x = nextX;
          state.z = nextZ;
          state.y = prevY + state.vy * h;
        } else {
          state.x = nextX;
          state.z = nextZ;
          state.y = nextGround;
          state.vy = clamp(slopeVy, -55, 18);
        }
      } else {
        state.x = nextX;
        state.z = nextZ;
        state.y += state.vy * h;
        state.airHeightAGL = Math.max(0, state.y - nextGround);
        if (state.airHeightAGL > state.maxAirAGL) state.maxAirAGL = state.airHeightAGL;
        if (state.y <= nextGround) {
          const impactVy = -state.vy;
          state.y = nextGround;
          state.airHeightAGL = 0;
          const landN = sampleNormal(nextX, nextZ, state.normal);
          // True perpendicular impact velocity into the landing slope + true peak height above snow (peakAGL):
          // Steep matching downhill landings convert drop into speed (low normalImpact & low peakAGL = stomp!),
          // whereas flat slams or 26m+ sheer cliff drops spike normalImpact/peakAGL -> REAL WIPEOUT!
          const normalImpact = Math.max(0, -(state.vx * landN[0] + state.vy * landN[1] + state.vz * landN[2]));
          const airDropM = Math.max(0, state.airPeakY - nextGround);
          const peakAGL = state.maxAirAGL;
          state.maxAirAGL = 0;
          const airDur = state.airTime;
          const spinCount = Math.floor((Math.abs(state.airSpinDeg) + 60) / 360);
          const wrappedSpin = Math.abs(((state.airSpinDeg % 360) + 540) % 360 - 180);
          const signedWrapped = ((state.airSpinDeg % 360) + 540) % 360 - 180;
          const grabSec = state.airGrabSec;

          // 1. Extreme cliff drop or flat-slam crash (no more invincible 200m cliff plunges!)
          if (normalImpact > 17.5 || peakAGL > 26 || (peakAGL > 16 && normalImpact > 13.5)) {
            triggerWipeout('drop', {
              dropM: Math.round(Math.max(peakAGL, airDropM)),
              aglM: Math.round(peakAGL),
              impactMps: +normalImpact.toFixed(1),
              impactVy: +impactVy.toFixed(1),
            });
            continue;
          }
          // 2. Sideways / backwards bad-spin landing crash
          if (wrappedSpin > 58 && (airDur > 0.45 || normalImpact > 9.5)) {
            triggerWipeout('spin', {
              spinMissDeg: Math.round(wrappedSpin),
              dropM: Math.round(Math.max(peakAGL, airDropM)),
              impactMps: +normalImpact.toFixed(1),
            });
            continue;
          }

          state.grounded = true;
          state.jumpedIntentionally = false;
          state.airTime = 0;
          state.vy = 0;
          state.airSpinDeg = 0;
          state.airSpinVel = 0;
          state.visualSpinDeg = clamp(signedWrapped, -55, 55);
          state.airGrab = false;
          state.airGrabSec = 0;

          // 3. Heavy G-force close-call survival landing (thrilling compression + speed scrub, no free boost)
          if (normalImpact > 11.5 || peakAGL > 12) {
            state.vx *= 0.76;
            state.vz *= 0.76;
            state.vy = slopeTangentVy(state.x, state.y, state.z, state.vx, state.vz);
            state.stompRecoil = clamp(0.72 + (normalImpact - 11.5) * 0.04, 0.72, 1.0);
            state.impactShake = clamp(0.45 + (normalImpact - 11.5) * 0.06, 0.45, 0.85);
            onEvent('ski-land', {
              ...state,
              impactVy,
              normalImpact: +normalImpact.toFixed(1),
              airDropM: Math.round(Math.max(peakAGL, airDropM)),
              aglM: Math.round(peakAGL),
              airDur,
              spinCount,
              grabSec,
              stomped: false,
              heavy: true,
            });
          } else {
            // 4. Clean skillful stomp -> rewards clean jumps & steep downhill transitions with forward surge!
            const stomped = (airDur > 0.42 || spinCount >= 1) && wrappedSpin <= 42;
            if (stomped) {
              const trickBonus = clamp(
                spinCount * 0.65 + (grabSec > 0.2 ? 0.50 : 0) + clamp((airDur - 0.42) * 0.8, 0, 0.55),
                0,
                1.7,
              );
              const surge = 3.4 + trickBonus;
              const hSy = Math.sin(state.yaw);
              const hCy = Math.cos(state.yaw);
              const curFwd = state.vx * hSy + state.vz * hCy;
              const add = Math.max(0, Math.min(surge, 46.5 - curFwd));
              state.vx += hSy * add;
              state.vz += hCy * add;
              state.vy = slopeTangentVy(state.x, state.y, state.z, state.vx, state.vz);
              state.stompRecoil = clamp(0.42 + normalImpact * 0.04, 0.42, 0.78);
              state.impactShake = clamp(normalImpact * 0.03, 0.12, 0.36);
              state.boostTimer = Math.max(state.boostTimer, 0.55);
              onEvent('ski-land', {
                ...state,
                impactVy,
                normalImpact: +normalImpact.toFixed(1),
                airDropM: Math.round(airDropM),
                airDur,
                spinCount,
                grabSec,
                stomped: true,
                heavy: false,
              });
            } else {
              state.vy = slopeTangentVy(state.x, state.y, state.z, state.vx, state.vz);
              if (airDur > 0.25 || normalImpact > 4.5) {
                state.stompRecoil = Math.max(state.stompRecoil, clamp(normalImpact * 0.035, 0.14, 0.36));
                onEvent('ski-land', {
                  ...state,
                  impactVy,
                  normalImpact: +normalImpact.toFixed(1),
                  airDropM: Math.round(airDropM),
                  airDur,
                  spinCount,
                  grabSec,
                  stomped: false,
                  heavy: false,
                });
              }
            }
          }
        }
      }

      const stepDist = Math.hypot(state.x - prevX, state.y - prevY, state.z - prevZ);
      state.distanceM += stepDist;
      if (prevY > state.y) state.verticalDropM += (prevY - state.y);
      state.speed = Math.hypot(state.vx, state.vz);
      if (state.speed > state.maxSpeedMps) state.maxSpeedMps = state.speed;

      // Record safe checkpoint every 1.0s when stable on skiable snow (< 42° slope) & clear of boulders
      state.safeTimer += h;
      if (
        state.grounded &&
        state.slopeDeg < 42 &&
        state.safeTimer > 1.0 &&
        (!obstacleAt || !obstacleAt(state.x, state.y, state.z))
      ) {
        state.safePos = [state.x, state.y, state.z, state.yaw];
        state.safeTimer = 0;
      }

      // Steep cliff-wall slam protection: slamming UPHILL into a >52° rock face or sliding sideways onto a >68° vertical wall
      // (Downhill launches off a cliff edge enter ballistic flight -> highDropRisk BASE-jump save or real impact crash on landing!)
      if (state.grounded && state.speed > 13) {
        const curSy = Math.sin(state.yaw);
        const curCy = Math.cos(state.yaw);
        const uphillDot = -(n[0] * curSy + n[2] * curCy);
        if ((uphillDot > 0.42 && state.slopeDeg > 52) || (uphillDot > -0.20 && state.slopeDeg > 68 && state.speed > 16)) {
          triggerWipeout('cliff', {
            slopeDeg: Math.round(state.slopeDeg),
            impactMps: +state.speed.toFixed(1),
            nx: n[0],
            nz: n[2],
          });
          continue;
        }
      }

      state.waypointIdx = pickNextWaypoint(state.x, state.y, state.z);
      const distBase = Math.hypot(state.x - baseTarget[0], state.z - baseTarget[1]);
      if (!state.finishedBase && distBase < baseFinishRadiusM) {
        state.finishedBase = true;
        onEvent('ski-finish-base', state);
      }
    }

    return [state.x, state.y, state.z];
  }

  function telemetry() {
    const wp = waypoints[state.waypointIdx] || waypoints.at(-1);
    const distToWp = Math.hypot(wp.x - state.x, wp.z - state.z);
    const bearingToWp = Math.atan2(wp.x - state.x, wp.z - state.z);
    const distToBase = Math.hypot(baseTarget[0] - state.x, baseTarget[1] - state.z);
    const liveDropM = state.grounded ? 0 : Math.max(0, state.airPeakY - state.y);
    return {
      mode: 'ski',
      active: state.active,
      speedMps: state.speed,
      speedKmh: Math.round(state.speed * 3.6),
      maxSpeedKmh: Math.round(state.maxSpeedMps * 3.6),
      altM: state.y,
      slopeDeg: Math.round(state.slopeDeg),
      edge: state.edge,
      tuck: state.tuck,
      braking: state.braking,
      grounded: state.grounded,
      airTime: state.airTime,
      aglM: Math.round(state.airHeightAGL),
      airDropM: Math.round(liveDropM),
      highDropRisk: Boolean(!state.grounded && (state.airHeightAGL > 16 || (state.airHeightAGL > 10 && state.vy < -28))),
      vy: state.vy,
      normal: state.normal.slice(),
      yaw: state.yaw,
      verticalDropM: Math.round(state.verticalDropM),
      distanceM: Math.round(state.distanceM),
      waypointLabel: wp.label,
      waypointDistM: Math.round(distToWp),
      bearing: bearingToWp,
      distToBaseM: Math.round(distToBase),
      tumbling: state.tumbleTimer > 0,
      tumbleFrac: +clamp(state.tumbleTimer / 1.25, 0, 1).toFixed(3),
      tumbleRoll: state.tumbleRoll,
      crashReason: state.crashReason,
      impactShake: +state.impactShake.toFixed(3),
      finishedBase: state.finishedBase,
      jumpCharge: +state.jumpCharge.toFixed(2),
      airSpinDeg: Math.round(state.grounded ? state.visualSpinDeg : state.airSpinDeg),
      airGrab: state.airGrab,
      stompRecoil: +state.stompRecoil.toFixed(3),
      boostFrac: +clamp(state.boostTimer / 0.6, 0, 1).toFixed(3),
      carveLoad: +state.carveLoad.toFixed(2),
    };
  }

  return {
    start,
    stop,
    step,
    requestJump,
    setJumpHold,
    setTuck,
    applyExternalBoost,
    telemetry,
    get active() { return state.active; },
    get position() { return [state.x, state.y, state.z]; },
    get yaw() { return state.yaw; },
  };
}
