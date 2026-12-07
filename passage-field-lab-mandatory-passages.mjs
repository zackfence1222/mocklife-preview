// The order describes this ascent and return. Surface geometry owns where a player can stand.
// A test shortcut has a separate in-memory starting point; it never contributes completion facts.
export const PASSAGE_CONTENT_VERSION = 'everest-south-col-landforms-v2';
export const UNROPED_DROP_METERS = 3;
const routes = new WeakMap();
const previews = new WeakMap();

function orderedSites(manifest) {
  if (!routes.has(manifest)) {
    const sites = [...manifest.challenges].sort((a, b) => a.gameRangeM[0] - b.gameRangeM[0]);
    routes.set(manifest, sites);
  }
  return routes.get(manifest);
}

export function startPassagePreview(state, stop) {
  const sites = orderedSites(state.manifest);
  const index = sites.findIndex(site => site.kind === stop);
  if (index < 0 && !['summit', 'return', 'finish'].includes(stop)) throw Error('未知的测试起点');
  const previous = index >= 0 ? sites.slice(0, index)
    : stop === 'return' ? sites.filter(site => site.gameRangeM[1] < state.manifest.camps.at(-2).gameStationM)
    : sites;
  previews.set(state, {stop, previous});
}

export function inPassagePreview(state) {
  return previews.has(state);
}

const crossed = (state, site, direction) => state.passedChallenges.includes(site.id + '/' + direction);

function pendingSites(state) {
  const route = orderedSites(state.manifest);
  const preview = previews.get(state);
  const wasBehindStart = site => preview?.previous.includes(site);
  if (state.direction === 'outbound') {
    return route.filter(site => !wasBehindStart(site) && !crossed(state, site, 'outbound'));
  }
  if (preview?.stop === 'finish') return [];
  return route.filter(site =>
    (wasBehindStart(site) || crossed(state, site, 'outbound')) && !crossed(state, site, 'returning')
  ).reverse();
}

export function nextPassage(state) {
  return pendingSites(state)[0] ?? null;
}

export function missingBeforeCamp(state, camp) {
  if (!camp) return null;
  return pendingSites(state).find(site => state.direction === 'returning'
    ? site.gameRangeM[0] > camp.gameStationM
    : site.gameRangeM[1] <= camp.gameStationM) ?? null;
}

export function navigationFacts(state) {
  const preview = previews.get(state);
  if (!preview) return state.passedChallenges;
  // Supply the planning interval of the test start to the existing planner only.
  // Results, history, the visible counter, and the domain state use measured crossings.
  return [...new Set([...preview.previous.map(site => site.id+'/outbound'), ...state.passedChallenges])];
}

export function withinRopehead(state,site) {
  if(!site||!state.grounded)return false;
  const sign=state.direction==='outbound'?1:-1;
  const anchor=(sign===1?site.entryPose:site.exitPose).position;
  const [fx,,fz]=site.localFrame.forward;
  const foot=state.pose.position,x=foot[0]-anchor[0],z=foot[2]-anchor[2];
  const along=sign*(x*fx+z*fz);
  const side=Math.abs(x*fz-z*fx);
  // This is a landing, not the much narrower balance band on the exposure.
  const ramp=site.ramps?.[sign===1?0:1];
  const landingHalfWidth=(ramp?.widthM ?? site.widthM)/2;
  return along>=-1.15 && along<=1 && side<=landingHalfWidth+.20 && Math.abs(foot[1]-anchor[1])<=.85;
}

export function shouldClipAtEntrance(state, site, oldPosition, input) {
  if (!site || state.phase !== 'active' || state.observing || state.postureChange || state.challenge ||
      Math.hypot(input.x || 0, input.y || 0) < .15) return false;
  const direction = state.direction === 'outbound' ? 1 : -1;
  const foot = state.pose.position;
  const anchor = direction === 1 ? site.entryPose.position : site.exitPose.position;
  const [fx,,fz] = site.localFrame.forward;
  const x = foot[0] - anchor[0], z = foot[2] - anchor[2];
  const approach = direction * (x * fx + z * fz);
  const stepTowards = direction * ((foot[0] - oldPosition[0]) * fx + (foot[2] - oldPosition[2]) * fz);
  return stepTowards > .002 && approach >= -.45 && withinRopehead(state,site);
}

// Only the motor can report a descent. Stable supported steps terminate the episode.
export function stepUnsecuredDescent(state, motion, previousFoot) {
  if(state.challenge || state.phase!=='active'){
    state.unsecuredDescentM=0;
    return false;
  }
  const foot = motion.position;
  const drop = previousFoot[1] - foot[1];
  const run = Math.hypot(foot[0] - previousFoot[0], foot[2] - previousFoot[2]);
  // Rapier can still report contact when a capsule slides down a sheer face.
  // Count only observed downward travel while airborne or steeper than 50°.
  if(drop > .0001 && (!motion.grounded || drop > 1.2 * run)){
    state.unsecuredDescentM += drop;
  } else if(motion.grounded) {
    state.unsecuredDescentM=0;
  }
  return state.unsecuredDescentM >= UNROPED_DROP_METERS;
}

export function validatePassageHistory(state, manifest) {
  const sites = orderedSites(manifest);
  const facts = state.passedChallenges;
  const outward = facts.filter(f => f.endsWith('/outbound'));
  const reverse = facts.filter(f => f.endsWith('/returning'));
  const expectedOut = sites.slice(0, outward.length).map(s => s.id+'/outbound');
  const expectedReturn = sites.slice(0, outward.length).reverse().slice(0, reverse.length).map(s => s.id+'/returning');
  const expected = [...expectedOut, ...expectedReturn];
  if (expected.length !== facts.length || expected.some((fact, i) => fact !== facts[i]) ||
      (state.direction === 'outbound' && reverse.length) ||
      (state.summit && outward.length !== sites.length) ||
      (['complete','retreated'].includes(state.outcome) && outward.length !== reverse.length)) {
    throw Error('旅程存档缺少本次攀登的连续通过记录。');
  }
  if (state.challenge && (state.challenge.direction !== state.direction ||
      state.challenge.id !== (state.direction === 'outbound' ? sites[outward.length] : sites[outward.length-1-reverse.length])?.id)) {
    throw Error('旅程存档的绳段与实际通过顺序不符。');
  }
  for (const id of state.visitedCamps) {
    const camp = manifest.camps.find(c => c.id === id);
    if (!camp || sites.some(site => site.gameRangeM[1] <= camp.gameStationM && !crossed(state, site, 'outbound'))) {
      throw Error('旅程存档的营地之前还缺少地形通过记录。');
    }
  }
}
