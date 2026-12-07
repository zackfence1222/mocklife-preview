// Authored contact ribs for the existing, explicitly simulated local ice wall.
// Pure data uses the same world/game metres as its rendered and Rapier meshes.
// This module owns no journey state, input, clock, force rule or render loop.
const EPSILON_M = 1e-5;
const vector = p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const subtract = (a, b) => a.map((v, i) => v - b[i]);
const distance = (a, b) => Math.hypot(...subtract(a, b));
const interpolate = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function settings({nearRiseM = .25, farRiseM = .45} = {}) {
  if (!(Number.isFinite(nearRiseM) && nearRiseM > 0 &&
      Number.isFinite(farRiseM) && farRiseM > nearRiseM && farRiseM < 2 * nearRiseM)) {
    throw new Error('脚点抬升必须为有限米数，且近点 < 远点 < 两倍近点');
  }
  return {nearRiseM, farRiseM};
}

function climbSegment(challenge) {
  if (challenge?.kind !== 'wall' || !challenge.id || !challenge.localFrame ||
      !Array.isArray(challenge.pathPoints) || !Array.isArray(challenge.pathModes) ||
      !Number.isFinite(challenge.exitHeightM)) {
    throw new Error('脚点需要具名冰壁、局部坐标系及显式攀爬路径');
  }
  const {origin, forward, right} = challenge.localFrame;
  if (![origin, forward, right].every(vector) ||
      Math.abs(Math.hypot(...forward) - 1) > .001 ||
      Math.abs(Math.hypot(...right) - 1) > .001 || Math.abs(dot(forward, right)) > .001) {
    throw new Error('冰壁坐标系必须为同世界的正交单位坐标');
  }
  let best = null, pathDistanceM = 0;
  for (let i = 0; i < challenge.pathPoints.length - 1; i++) {
    const a = challenge.pathPoints[i], b = challenge.pathPoints[i + 1];
    if (![a, b].every(vector)) throw new Error('冰壁路径必须使用有限世界XYZ');
    const lengthM = distance(a, b), riseM = b[1] - a[1];
    if (challenge.pathModes[i] === 'climb' && riseM > .1 && (!best || riseM > best.riseM)) {
      best = {index: i, a: a.slice(), b: b.slice(), riseM, lengthM, pathDistanceM};
    }
    pathDistanceM += lengthM;
  }
  if (!best) throw new Error('冰壁缺少已注册的上升攀爬段');
  return best;
}

function localPoint(challenge, point) {
  const f = challenge.localFrame, delta = subtract(point, f.origin);
  return [dot(delta, f.right), point[1], dot(delta, f.forward)];
}

function worldPoint(challenge, u, y, v) {
  const f = challenge.localFrame;
  return [f.origin[0] + f.right[0] * u + f.forward[0] * v, y,
    f.origin[2] + f.right[2] * u + f.forward[2] * v];
}

// Intersect in the wall's (u,y) plane, retaining actual triangle v and normal.
// A narrow candidate list is built once; it never samples a heightfield proxy.
function wallSampler(challenge, segment, collisionSurface) {
  const positions = collisionSurface?.vertices || collisionSurface?.positions;
  const indices = collisionSurface?.indices;
  if (!positions || !indices || positions.length % 3 || indices.length % 3) {
    throw new Error('脚点注册需要实际绘制/碰撞网格的vertices与indices');
  }
  const local = new Float64Array(positions.length), f = challenge.localFrame;
  for (let i = 0; i < positions.length; i += 3) {
    if (![positions[i], positions[i + 1], positions[i + 2]].every(Number.isFinite)) {
      throw new Error('脚点源碰撞网格含非有限坐标');
    }
    const x = positions[i] - f.origin[0], z = positions[i + 2] - f.origin[2];
    local[i] = x * f.right[0] + z * f.right[2];
    local[i + 1] = positions[i + 1];
    local[i + 2] = x * f.forward[0] + z * f.forward[2];
  }
  const frontV = Math.min(localPoint(challenge, segment.a)[2], localPoint(challenge, segment.b)[2]);
  const candidates = [];
  for (let i = 0; i < indices.length; i += 3) {
    const ids = [indices[i], indices[i + 1], indices[i + 2]];
    if (ids.some(k => !Number.isInteger(k) || k < 0 || k * 3 + 2 >= positions.length)) {
      throw new Error('脚点源碰撞网格含无效顶点索引');
    }
    const p = ids.map(k => [local[k * 3], local[k * 3 + 1], local[k * 3 + 2]]);
    if (Math.min(...p.map(a => a[0])) > .6 || Math.max(...p.map(a => a[0])) < -.6 ||
        Math.min(...p.map(a => a[1])) > segment.b[1] + .2 ||
        Math.max(...p.map(a => a[1])) < segment.a[1] - .2 ||
        Math.min(...p.map(a => a[2])) > frontV + 2 ||
        Math.max(...p.map(a => a[2])) < frontV + .15) continue;
    candidates.push({points: p, ids, triangleIndex: i / 3});
  }
  return (u, y) => {
    let hit = null;
    for (const triangle of candidates) {
      const [a, b, c] = triangle.points, bx = b[0] - a[0], by = b[1] - a[1];
      const cx = c[0] - a[0], cy = c[1] - a[1], determinant = bx * cy - by * cx;
      if (Math.abs(determinant) < 1e-10) continue;
      const dx = u - a[0], dy = y - a[1];
      const s = (dx * cy - dy * cx) / determinant, t = (bx * dy - by * dx) / determinant;
      if (s < -EPSILON_M || t < -EPSILON_M || s + t > 1 + EPSILON_M) continue;
      const v = a[2] + s * (b[2] - a[2]) + t * (c[2] - a[2]);
      if (v < frontV + .15 || v > frontV + 2 || hit && v >= hit.v) continue;
      const vertices = triangle.ids.map(k => [positions[k * 3], positions[k * 3 + 1], positions[k * 3 + 2]]);
      const ab = subtract(vertices[1], vertices[0]), ac = subtract(vertices[2], vertices[0]);
      let normal = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
      const length = Math.hypot(...normal);
      if (!length) continue;
      normal = normal.map(n => n / length);
      if (dot(normal, f.forward) > 0) normal = normal.map(n => -n);
      hit = {v, position: worldPoint(challenge, u, y, v), normal, triangleIndex: triangle.triangleIndex};
    }
    return hit;
  };
}

// Alternate .25/.20 m rises: every node has a near rise <= .25 and a .45 m
// two-node alternative in both directions. No render-only moving target exists.
function rowRises(riseM, {nearRiseM, farRiseM}) {
  const rises = [0];
  for (let n = 1; rises.at(-1) < riseM - EPSILON_M; n++) {
    const increment = n % 2 ? nearRiseM : farRiseM - nearRiseM;
    rises.push(Math.min(riseM, rises.at(-1) + increment));
    if (n > 10000) throw new Error('脚点数量超出局部样段预算');
  }
  return rises;
}

function appendRib(challenge, support, vertices, indices) {
  if(!vector(support.local))throw new TypeError('冰脚点需要世界变换前的三个有限局部坐标');
  const [u, y, v] = support.local, start = vertices.length / 3;
  // A tapered ice lip grows out of the sampled wall. A small flat top carries the
  // actual boot at v-.16; its shoulders and lower face run back into the ice.
  const grain=.5+.5*Math.sin(y*11.21+u*7.17),width=.075+.023*grain,root=.10+.03*grain;
  const local=[
    [u-width,y,v-.188],[u+width,y,v-.193],[u+root,y,v+.055],[u-root,y,v+.061],
    [u-.036,y-.052,v-.182],[u+.041,y-.063,v-.178],
    [u+root*.65,y-.16-grain*.04,v+.065],[u-root*.72,y-.14-grain*.04,v+.061]
  ];
  const points = local.map(([x,h,z]) => worldPoint(challenge,x,h,z));
  support.topFace = points.slice(0,4);
  for (const point of points) vertices.push(...point);
  // Wind for the same right/up/forward frame as the old collider. The roof has a
  // horizontal bearing plane through each documented contact point.
  const triangles=[0,3,1,1,3,2,4,5,7,5,6,7,0,1,4,1,5,4,1,2,5,2,6,5,2,3,6,3,7,6,3,0,7,0,4,7];
  for(let i=0;i<triangles.length;i+=3)indices.push(start+triangles[i],start+triangles[i+1],start+triangles[i+2]);
}

// Minimum horizontal distance from a foot centre to the real convex rib roof,
// including its interior. Its bearing height is constant across these corners.
function capsuleOnRibRoof(point, roof, radiusM) {
  let minDistanceSquared = Infinity, positive = false, negative = false;
  for (let i = 0; i < roof.length; i++) {
    const a = roof[i], b = roof[(i + 1) % roof.length];
    const dx = b[0] - a[0], dz = b[2] - a[2], px = point[0] - a[0], pz = point[2] - a[2];
    const side = dx * pz - dz * px;
    positive ||= side > 0;
    negative ||= side < 0;
    const t = clamp((px*dx + pz*dz) / (dx*dx + dz*dz), 0, 1);
    minDistanceSquared = Math.min(minDistanceSquared, (px-t*dx)**2 + (pz-t*dz)**2);
  }
  if (!(positive && negative)) minDistanceSquared = 0;
  if (minDistanceSquared > radiusM**2) return -Infinity;
  return roof[0][1] - radiusM + Math.sqrt(radiusM**2 - minDistanceSquared);
}

function registerRopeContacts(challenge, rows) {
  const topAnchor = challenge.riggingLine?.at(-1);
  if (!vector(topAnchor) || !rows.length) throw new Error('冰壁缺少可保留身份的有效固定绳顶锚');
  const f = challenge.localFrame, minimumY = rows[0].targetPosition[1] + .15;
  const maximumGripY = topAnchor[1] - .22;
  const ropePoint = y => {
    let i = 1;
    while (i < rows.length - 1 && rows[i].targetPosition[1] < y) i++;
    const a = rows[i - 1].targetPosition, b = rows[i].targetPosition;
    const p = interpolate(a, b, clamp((y - a[1]) / (b[1] - a[1]), 0, 1));
    return p.map((n, k) => k === 1 ? y : n + f.forward[k] * .10);
  };
  const points = rows.map(row => ropePoint(clamp(row.targetPosition[1] + .15, minimumY, maximumGripY)));
  for (const row of rows) {
    const handY = [1.49, 1.34].map(lift => Math.min(row.targetPosition[1] + lift, maximumGripY));
    if (Math.min(...handY) - row.targetPosition[1] < 1.25) {
      row.handSupport = 'released-at-upper-landing';
      row.requiresUpperLandingPose = true;
      continue;
    }
    row.handSupport = 'same-registered-fixed-rope';
    row.requiresUpperLandingPose = false;
    for (const [side, index] of [['LeftHand', 0], ['RightHand', 1]]) {
      const point = ropePoint(handY[index]);
      row.contacts[side] = point;
      points.push(point);
    }
  }
  points.sort((a, b) => a[1] - b[1]);
  const line = points.filter((point, i) => i === 0 || distance(point, points[i - 1]) > 1e-5);
  line.push(topAnchor.slice());
  for (const row of rows) row.ropeContactIndices = Object.fromEntries(['LeftHand', 'RightHand']
    .filter(side => row.contacts[side]).map(side => [side, line.findIndex(point => distance(point, row.contacts[side]) < 1e-8)]));
  return line;
}

/**
 * Build once before createJourneyWalker. collisionSurface is the exact source
 * {vertices|positions,indices}, in game/world metres, before these ribs are added.
 * Merge returned collider with the walker collider and render returned geometry.
 * fields[id] is explicit serializable derived data; no hidden module cache.
 * The .152 m ankle offset is calibrated to the retained PR7 GLB, not a human
 * ability rule. surfaceContacts remain the unshifted real bearing positions.
 */
export function createWallFootholdGeometry(challenges, {collisionSurface, footAnkleOffsetM = .152, ...options} = {}) {
  if (!Number.isFinite(footAnkleOffsetM) || footAnkleOffsetM < 0 || footAnkleOffsetM > .3) throw new Error('足部接触需要明确的踝骨离鞋底偏移/米');
  const spacing = settings(options), vertices = [], indices = [], fields = {};
  for (const challenge of Array.isArray(challenges) ? challenges : [challenges]) {
    if (challenge?.kind !== 'wall') continue;
    if (fields[challenge.id]) throw new Error('冰壁脚点身份重复');
    const segment = climbSegment(challenge), sample = wallSampler(challenge, segment, collisionSurface);
    const rows = [], unsupportedRows = [], right = challenge.localFrame.right.slice();
    for (const [rowIndex, riseM] of rowRises(segment.riseM, spacing).entries()) {
      const pathPosition = interpolate(segment.a, segment.b, riseM / segment.riseM);
      const pathLocal = localPoint(challenge, pathPosition);
      const topY = Math.min(pathPosition[1] + .10, challenge.exitHeightM - .03);
      const supports = [['LeftFoot', .16], ['RightFoot', -.16]].map(([side, u]) => {
        const hit = sample(pathLocal[0] + u, topY);
        return hit && {side, ...hit, local: [pathLocal[0] + u, topY, hit.v],
          contactPosition: worldPoint(challenge, pathLocal[0] + u, topY, hit.v - .16),
          supportNormal: [0, 1, 0], material: 'ice', sourceStatus: 'authored-rib-on-simulated-wall'};
      });
      if (supports.some(p => !p)) { unsupportedRows.push(rowIndex); continue; }
      const frontV = Math.min(...supports.map(p => p.v));
      const targetPosition = worldPoint(challenge, pathLocal[0], Math.min(pathPosition[1], topY - .065), frontV - .45);
      const surfaceContacts = Object.fromEntries(supports.map(p => [p.side, p.contactPosition]));
      const contacts = Object.fromEntries(supports.map(p => [p.side, p.contactPosition.map((n, k) => n + (k === 1 ? footAnkleOffsetM : 0))]));
      const row = {id: `${challenge.id}/ice-rib/${rowIndex}`, rowIndex, riseM: targetPosition[1] - segment.a[1],
        segmentIndex: segment.index, pathPointIndex: segment.index + rowIndex,
        pathDistanceM: segment.pathDistanceM + segment.lengthM * riseM / segment.riseM,
        targetPosition, pathPosition, contactPosition: supports[0].contactPosition.slice(), contacts, surfaceContacts,
        supports, right, forward: challenge.localFrame.forward.slice(),
        registrationOffsetM: distance(pathPosition, targetPosition)};
      rows.push(row);
      for (const support of supports) appendRib(challenge, support, vertices, indices);
    }
    // Match the replacement runtime polyline, including its adjusted approach.
    let registeredDistanceM = 0;
    for (let k = 1; k < segment.index; k++) registeredDistanceM += distance(challenge.pathPoints[k - 1], challenge.pathPoints[k]);
    let previous = segment.index ? challenge.pathPoints[segment.index - 1] : rows[0]?.targetPosition;
    for (const row of rows) {
      registeredDistanceM += distance(previous, row.targetPosition);
      row.pathDistanceM = registeredDistanceM;
      previous = row.targetPosition;
    }
    const riggingLine = rows.length ? registerRopeContacts(challenge, rows) : (challenge.riggingLine || []).map(p => p.slice());
    fields[challenge.id] = {id: `${challenge.id}/contact-ribs`, challengeId: challenge.id,
      schemaVersion: 1, coordinateSpace: 'existing-journey-world-game-metres',
      sourceStatus: 'authored-local-contact-geometry-not-surveyed-Lhotse', spacing, segment,
      rows, riggingLine, fixtureId: `${challenge.id}/fixed-rope`,
      footAnkleOffsetM, contactsReference: 'PR7-foot-ankle-and-calibrated-palm-target', surfaceContactsReference: 'actual-rib-top',
      riggingTubeSegments: Math.max(12, (riggingLine.length - 1) * 2),
      retainedTopAnchor: challenge.riggingLine?.at(-1)?.slice() || null,
      unsupportedRows, status: rows.length ? 'ready' : 'unsupported',
      maxRegistrationOffsetM: rows.length ? Math.max(...rows.map(r => r.registrationOffsetM)) : null};
  }
  const geometry = {vertices: new Float32Array(vertices), indices: new Uint32Array(indices)};
  return {geometry, collider: geometry, fields, sourceStatus: 'simulated-local-wall-foot-contact'};
}

/**
 * Return a runtime challenge copy for the new content version. Replace only the
 * main ascent with the registered body polyline; retain both original walking
 * endpoints and the original top crossing to the upper walking approach.
 * Never apply this copy to old content-version saves.
 */
export function registerWallFootholdPath(challenge, field, {ground = null, capsuleRadiusM = challenge?.capsuleRadiusM} = {}) {
  if (!field || field.challengeId !== challenge?.id || !field.rows?.length || field.unsupportedRows.length) {
    throw new Error('有缺面或身份不符的脚点不能注册为连续攀爬路径');
  }
  const i = field.segment.index;
  const pathPoints = [...challenge.pathPoints.slice(0, i), ...field.rows.map(row => row.targetPosition),
    ...challenge.pathPoints.slice(i + 2)].map(p => p.slice());
  const pathModes = [...challenge.pathModes.slice(0, i), ...Array(field.rows.length - 1).fill('climb'),
    ...challenge.pathModes.slice(i + 1)];
  const walkingCorrections = [];
  if (ground !== null && typeof ground !== 'function') throw new Error('步行落点校正需要同源支持面查询');
  if (ground && !(Number.isFinite(capsuleRadiusM) && capsuleRadiusM > 0)) throw new Error('步行落点校正需要实际胶囊半径/米');
  if (ground) for (let k = 0; k < pathPoints.length; k++) {
    if (k >= i && k < i + field.rows.length) continue;
    if (pathModes[k] !== 'walk' && pathModes[k - 1] !== 'walk') continue;
    const point = pathPoints[k], height = ground(point[0], point[2]);
    if (!Number.isFinite(height)) throw new Error('冰壁步行接坡没有可验证支撑面');
    // A capsule's rounded sole stands higher than the centre ray on a slope.
    // Register its geometric envelope; the original controller still owns Y.
    let capsuleHeightM = height;
    for (const ratio of [.25, .5, .75, .9, .975, 1]) for (let n = 0; n < 64; n++) {
      const radius = capsuleRadiusM * ratio, angle = n / 64 * Math.PI * 2;
      const sample = ground(point[0] + Math.cos(angle) * radius, point[2] + Math.sin(angle) * radius);
      if (!Number.isFinite(sample)) throw new Error('接坡胶囊范围缺少支撑几何');
      capsuleHeightM = Math.max(capsuleHeightM,
        sample - capsuleRadiusM + Math.sqrt(Math.max(0, capsuleRadiusM ** 2 - radius ** 2)));
    }
    // The top transfer's capsule overlaps the last two authored ice lips.
    // The terrain-only query excludes them; Rapier resolves both closed meshes.
    for (const row of field.rows) for (const support of row.supports) {
      capsuleHeightM = Math.max(capsuleHeightM, capsuleOnRibRoof(point, support.topFace, capsuleRadiusM));
    }
    walkingCorrections.push({pathPointIndex: k, previousHeightM: point[1], supportHeightM: height,
      capsuleSupportHeightM: capsuleHeightM, capsuleRadiusM, method: 'terrain-and-rib-rounded-sole-envelope'});
    point[1] = capsuleHeightM;
  }
  const pathDistancesM = [0];
  for (let k = 1; k < pathPoints.length; k++) pathDistancesM.push(pathDistancesM.at(-1) + distance(pathPoints[k - 1], pathPoints[k]));
  const half = pathDistancesM.at(-1) / 2;
  let middle = 1;
  while (pathDistancesM[middle] < half) middle++;
  const position = interpolate(pathPoints[middle - 1], pathPoints[middle],
    (half - pathDistancesM[middle - 1]) / (pathDistancesM[middle] - pathDistancesM[middle - 1]));
  const entryPose = {...challenge.entryPose, position: pathPoints[0].slice()};
  const exitPose = {...challenge.exitPose, position: pathPoints.at(-1).slice()};
  return {...challenge, pathPoints, pathModes, pathDistancesM, pathLengthM: pathDistancesM.at(-1), position, entryPose, exitPose,
    riggingLine: field.riggingLine.map(p => p.slice()), riggingTubeSegments: field.riggingTubeSegments,
    safeRetreatPoses: {...challenge.safeRetreatPoses, outbound: entryPose, returning: exitPose},
    footholdPath: {fieldId: field.id, mainSegmentRange: [i, i + field.rows.length - 2],
      firstHoldPathPointIndex: i, lastHoldPathPointIndex: i + field.rows.length - 1,
      sourceStatus: field.sourceStatus, walkingCorrections, newContentVersionRequired: true}};
}

function directionSign(direction) {
  if (direction === 'outbound' || direction === 'up') return 1;
  if (direction === 'returning' || direction === 'down') return -1;
  throw new Error('脚点方向必须为outbound/up或returning/down');
}

/**
 * Query only. Caller supplies current physical motor position and the derived
 * field. targetPosition moves the motor; contacts moves the actual PR7 feet.
 * Ability, rope attachment, input ownership and action completion stay in host.
 */
export function deriveWallFootholdOptions(challenge, {position, direction = 'outbound', field,
    nearRiseM = .25, farRiseM = .45, settledToleranceM = .045} = {}) {
  if (!vector(position)) throw new Error('脚点查询需要当前物理世界XYZ');
  const sign = directionSign(direction), spacing = settings({nearRiseM, farRiseM});
  if (!Number.isFinite(settledToleranceM) || settledToleranceM < 0 || settledToleranceM > .08) {
    throw new Error('落稳容差必须为0至0.08游戏米');
  }
  if (!field || field.challengeId !== challenge?.id || !field.rows?.length) {
    return {status: 'unsupported', reason: '缺少与当前冰壁同源的支撑几何', options: []};
  }
  if (spacing.nearRiseM !== field.spacing.nearRiseM || spacing.farRiseM !== field.spacing.farRiseM) {
    throw new Error('脚点查询与已安装碰撞几何的步距版本不同');
  }
  const riseM = clamp(position[1] - field.segment.a[1], 0, field.segment.riseM);
  const ordered = field.rows.filter(r => sign * (r.riseM - riseM) > settledToleranceM)
    .sort((a, b) => sign * (a.riseM - b.riseM));
  const nearestRow = field.rows.reduce((best, row) => Math.abs(row.riseM - riseM) < Math.abs(best.riseM - riseM) ? row : best);
  const options = [];
  for (const row of ordered) {
    // A source mesh gap is a broken connection, never a silently skipped step.
    if (Math.abs(row.rowIndex - nearestRow.rowIndex) > options.length + 1) break;
    if (options.length === 2) break;
    const verticalRiseM = Math.abs(row.riseM - riseM);
    if (verticalRiseM > spacing.farRiseM + settledToleranceM) break;
    options.push({id: row.id, kind: options.length ? 'far' : 'near', challengeId: field.challengeId,
      targetPosition: row.targetPosition.slice(), contactPosition: row.contactPosition.slice(),
      markerPosition: row.contactPosition.slice(), contacts: Object.fromEntries(Object.entries(row.contacts).map(([k, p]) => [k, p.slice()])),
      surfaceContacts: Object.fromEntries(Object.entries(row.surfaceContacts).map(([k, p]) => [k, p.slice()])),
      segmentIndex: row.segmentIndex, pathPointIndex: row.pathPointIndex,
      registeredSegmentIndex: sign > 0 ? Math.max(field.segment.index, row.pathPointIndex - 1) : row.pathPointIndex,
      pathDistanceM: row.pathDistanceM, rowIndex: row.rowIndex,
      verticalRiseM, travelDistanceM: distance(position, row.targetPosition), direction,
      right: row.right.slice(), forward: row.forward.slice(), sourceStatus: field.sourceStatus});
    Object.assign(options.at(-1), {handSupport: row.handSupport, requiresUpperLandingPose: row.requiresUpperLandingPose,
      fixtureId: field.fixtureId, ropeContactIndices: {...row.ropeContactIndices}, contactsReference: field.contactsReference,
      footAnkleOffsetM: field.footAnkleOffsetM});
  }
  return {status: options.length ? 'ready' : ordered.length ? 'unsupported' : 'end',
    reason: options.length || !ordered.length ? null : '相邻脚点缺少实际支撑连接', options};
}

export function validateWallFootholdSelection(challenge, query, targetId) {
  const result = deriveWallFootholdOptions(challenge, query);
  const option = result.options.find(p => p.id === targetId);
  return {valid: !!option, reason: option ? null : result.reason || '目标不是当前方向的相邻已注册脚点', option: option || null};
}

/**
 * Passive Three adapter. It borrows an optional existing ice material, owns its
 * geometry/outlines, adds no input/RAF and never changes collision or journey.
 */
export function createFootholdDisplay(T, parent, data, {material = null} = {}) {
  if (!T?.BufferGeometry || !parent?.add || !data?.geometry) throw new Error('脚点显示需要现有Three场景和已注册几何');
  const group = new T.Group(); group.name = 'WallContactRibs';
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(data.geometry.vertices, 3));
  geometry.setIndex(new T.BufferAttribute(data.geometry.indices, 1));
  geometry.setAttribute('cavity', new T.BufferAttribute(new Float32Array(data.geometry.vertices.length / 3).fill(1), 1));
  geometry.computeVertexNormals();
  const ownsMaterial = !material;
  const iceMaterial = material || new T.MeshStandardMaterial({color: 0x9aaeb4, roughness: .84});
  const mesh = new T.Mesh(geometry, iceMaterial); mesh.receiveShadow = true; group.add(mesh);
  const outlineGeometry = new T.BufferGeometry();
  const outlinePositions = new Float32Array(2 * 8 * 3);
  outlineGeometry.setAttribute('position', new T.BufferAttribute(outlinePositions, 3));
  outlineGeometry.setAttribute('color', new T.BufferAttribute(new Float32Array(outlinePositions.length), 3));
  outlineGeometry.setDrawRange(0, 0);
  const outlineMaterial = new T.LineBasicMaterial({vertexColors: true, transparent: true, opacity: .88, depthTest: true, depthWrite: false});
  const outlines = new T.LineSegments(outlineGeometry, outlineMaterial); outlines.frustumCulled = false; group.add(outlines);
  parent.add(group);
  let destroyed = false;
  return {group, mesh,
    setCandidates(options = [], {selectedId = null, visible = true} = {}) {
      if (destroyed) return;
      outlines.visible = visible;
      const colors = outlineGeometry.attributes.color.array;
      let offset = 0;
      for (const option of options.slice(0, 2)) {
        if (!vector(option.markerPosition) || !vector(option.right) || !vector(option.forward)) continue;
        const color = new T.Color(option.id === selectedId ? 0xd2bc87 : 0xc4d1d4);
        const points = [[-.095,-.035],[.095,-.035],[.095,.16],[-.095,.16]].map(([u,v]) =>
          option.markerPosition.map((n, i) => n + option.right[i] * u + option.forward[i] * v + (i === 1 ? .007 : 0)));
        for (let edge = 0; edge < 4; edge++) for (const point of [points[edge], points[(edge + 1) % 4]]) {
          outlinePositions.set(point, offset); colors.set([color.r, color.g, color.b], offset); offset += 3;
        }
      }
      outlineGeometry.attributes.position.needsUpdate = true;
      outlineGeometry.attributes.color.needsUpdate = true;
      outlineGeometry.setDrawRange(0, offset / 3);
    },
    destroy() {
      if (destroyed) return; destroyed = true;
      group.removeFromParent(); geometry.dispose(); outlineGeometry.dispose(); outlineMaterial.dispose();
      if (ownsMaterial) iceMaterial.dispose();
    },
  };
}
