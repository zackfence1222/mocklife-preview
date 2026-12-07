// Process effects for the registered simulated 3D features. Existing body,
// equipment and leaf-skill queries remain the sources of capability values.
import {BODY_PROFILES, getCapabilities, clamp} from './rules.mjs?build=v21.2-20261105-route-stories';
import {SURFACE_REPORTS} from './model.mjs?build=khumbu-field-30';
import {getWallTechnique} from './participant.mjs?build=v21.2-20261105-route-stories';
import {challengeLocal, challengeWorld} from './passage-everest-journey-challenges.mjs?build=everest-required-passages-v1';

const freeze = value => {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
};
const reference = getCapabilities(BODY_PROFILES.endurance,
  {weightKg:0, bulk:0, rigidity:0, iceGripBonus:0},
  {stamina:100, fatigue:0, coldLoad:0});

export const CHALLENGE_LINKAGE_RULES = freeze({
  referenceCorrectionStrength: reference.correctionStrength,
  referenceIceGrip: SURFACE_REPORTS.clear.wall[0],
  responseRange: [.8, 1.2],
  wallSpeedRange: [.9, 1.1],
  windDriftFactor: .009,
  maximumWindDriftMps: .42,
  lowPostureWindFactor: .4,
  harnessHeightMetres: .95,
  maxGripSeconds: 1.5,
  strides: {
    short: {reachFactor:.42, speedMps:.55, effort:1},
    long: {reachFactor:.78, speedMps:.8, effort:1.65},
  },
});

export function wallMovementMode(site, challenge) {
  const next = challenge.index + (challenge.direction === 'outbound' ? 1 : -1);
  return site.pathModes[Math.min(challenge.index, next)] ?? 'climb';
}

export function getChallengeControl(state, site, environment=null) {
  const challenge = state.challenge;
  if (!challenge || !site) return null;
  const local = challengeLocal(site, state.pose.position[0], state.pose.position[2]);
  const onRidge = site.kind === 'ridge' && state.grounded &&
    local.v >= -.08 && local.v <= site.lengthM + .08 && Math.abs(local.u) <= site.widthM / 2;
  const onWall = site.kind === 'wall' && wallMovementMode(site, challenge) === 'climb';
  const iceGripApplies = !challenge.recovering && (onRidge || onWall);
  const surface = site.kind === 'bridge' ? 'aluminium-ladder' : onWall ? 'simulated-ice-wall' :
    onRidge ? 'simulated-ice-ridge' : 'approach-or-unsupported';
  const report = SURFACE_REPORTS[state.snapshot.surfaceReport];
  if (!report) throw new Error('冰雪表面报告不属于本局版本');
  const surfaceGrip = site.kind === 'wall' ? report.wall[0] : site.kind === 'ridge' ? report.patch : 65;
  const capability = getCapabilities(state.snapshot.body, state.snapshot.gear,
    state.resources, surfaceGrip, iceGripApplies);
  const range = CHALLENGE_LINKAGE_RULES.responseRange;
  const stabilityScale = clamp(CHALLENGE_LINKAGE_RULES.referenceCorrectionStrength /
    capability.correctionStrength, ...range);
  const gripSupportScale = iceGripApplies ? clamp(CHALLENGE_LINKAGE_RULES.referenceIceGrip /
    capability.grip, ...range) : 1;
  const wallSpeedScale = onWall ? clamp(capability.grip /
    CHALLENGE_LINKAGE_RULES.referenceIceGrip, ...CHALLENGE_LINKAGE_RULES.wallSpeedRange) : 1;
  // Read the two already-defined leaf effects; these are not new near/far paths.
  const iceTool = getWallTechnique(state.snapshot, 'near');
  const fixedRope = getWallTechnique(state.snapshot, 'far');
  const stride = CHALLENGE_LINKAGE_RULES.strides[challenge.stride] ?? CHALLENGE_LINKAGE_RULES.strides.short;
  // Wind on the ice wall extends the time to settle after a real stroke.
  // Older runs retain their original hold time; wind never advances a foothold.
  const windHoldFactor=onWall&&environment?.windSpeedMps!=null
    ? 1+.5*clamp((environment.windSpeedMps-6)/14,0,1) : 1;
  return {surface, iceGripApplies, effectiveBalance:capability.balance,
    effectiveGrip:capability.grip, correctionStrength:capability.correctionStrength,
    stabilityScale, gripSupportScale, wallSpeedScale, maxReach:capability.maxReach,
    alignmentThreshold:iceTool.aimThreshold, iceToolTier:iceTool.tier,
    fixedRopeTier:fixedRope.tier,
    gripSeconds:onWall ? Math.min(CHALLENGE_LINKAGE_RULES.maxGripSeconds,
      fixedRope.bearingSeconds * gripSupportScale * stride.effort * windHoldFactor) : 0};
}

export function getWeatherFlow(state, environment) {
  const sites = state.manifest.challenges.filter(site => site.localFrame?.right);
  const site = sites.find(site => site.id === state.challenge?.id) ??
    sites.reduce((nearest, candidate) => !nearest ||
      Math.abs(candidate.gameStationM - state.gameStationM) <
      Math.abs(nearest.gameStationM - state.gameStationM) ? candidate : nearest, null);
  let right = site?.localFrame.right ?? [1, 0, 0];
  // The original save uses the nearest feature. New journeys rotate the
  // background wind smoothly as the local valley axes meet, preserving the
  // registered transverse axis at each physical crossing.
  if (state.snapshot?.routeEnvironmentVersion && !state.challenge) {
    for (let j=1;j<sites.length;j++) {
      const a=sites[j-1],b=sites[j],mid=(a.gameStationM+b.gameStationM)/2;
      const half=Math.min(8,(b.gameStationM-a.gameStationM)/5);
      if (!half || Math.abs(state.gameStationM-mid)>=half) continue;
      const t=(state.gameStationM-mid+half)/(2*half),u=t*t*(3-2*t);
      const start=Math.atan2(a.localFrame.right[2],a.localFrame.right[0]);
      const end=Math.atan2(b.localFrame.right[2],b.localFrame.right[0]);
      const angle=start+u*Math.atan2(Math.sin(end-start),Math.cos(end-start));
      right=[Math.cos(angle),0,Math.sin(angle)]; break;
    }
  }
  const length = Math.hypot(right[0], right[2]);
  const wind = environment.wind;
  if (!Number.isFinite(wind) || !length) throw new Error('模拟风缺少有效的世界方向');
  const world = {x:wind * right[0] / length, z:wind * right[2] / length};
  return {kind:'simulated-crosswind', world, speedMps:Math.hypot(world.x, world.z),
    basisChallengeId:site?.id ?? null, gustPhase:environment.windGustPhase ?? null};
}

export function getChallengeDrift(state, site, flow) {
  const control = getChallengeControl(state, site);
  if (!control || state.challenge.recovering || site.kind === 'wall') return {x:0, z:0};
  const right = site.localFrame.right;
  const signedWind = flow.world.x * right[0] + flow.world.z * right[2];
  const side = clamp(signedWind * CHALLENGE_LINKAGE_RULES.windDriftFactor *
    control.stabilityScale * control.gripSupportScale,
    -CHALLENGE_LINKAGE_RULES.maximumWindDriftMps, CHALLENGE_LINKAGE_RULES.maximumWindDriftMps) *
    (state.posture === 'low' ? CHALLENGE_LINKAGE_RULES.lowPostureWindFactor : 1);
  return {x:side * right[0], z:side * right[2]};
}

export function getSafetyLine(state, site) {
  if (!state.challenge || !site) return null;
  const returning = state.challenge.direction === 'returning';
  let anchor;
  if (site.protectionAnchors) {
    anchor = site.protectionAnchors[state.challenge.direction];
  } else if (site.kind === 'wall') {
    anchor = challengeWorld(site, .23, site.exitHeightM + 1, site.wallFaceV - .22);
  } else if (site.kind === 'bridge') {
    anchor = challengeWorld(site, -.5, (returning ? site.exitHeightM : site.entryHeightM) + .9,
      returning ? site.lengthM : 0);
  } else {
    anchor = state.challenge.safePosition.map((value, i) => value + (i === 1 ? .9 : 0));
  }
  return {kind:'simulated-protection-line', challengeId:site.id,
    phase:state.challenge.recovering ? 'recovering' : state.challenge.grip ? 'gripping' : 'attached',
    anchor, attachment:state.pose.position.map((value, i) => value +
      (i === 1 ? CHALLENGE_LINKAGE_RULES.harnessHeightMetres : 0)),
    attachmentReference:'foot-plus-0.95m-harness', taut:!!state.challenge.recovering, simulated:true};
}
