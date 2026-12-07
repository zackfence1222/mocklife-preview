import {mergeGeometries} from './assets/snow-trek-pr7/vendor/utils/BufferGeometryUtils.js';
import {challengeWorld} from './passage-everest-journey-challenges.mjs?build=everest-required-passages-v1';

// Authored seasonal rigging on the exercise bridge. The measured input is the
// game handline and its landing support, not a survey of a present-day anchor.
export function createBridgeRigging(T, bridge, handline, ground, ropeMaterial, metalMaterial) {
  if (bridge.ramps?.length !== 2) return null;
  const seats = bridge.ramps.map((ramp, index) => {
    const along = index === 0 ? ramp.lengthM - .18 : .18;
    const [x,,z] = challengeWorld(ramp, -.57, 0, along);
    const height = ground(x, z);
    return Number.isFinite(height) ? new T.Vector3(x, height - .12, z) : null;
  });
  if (seats.some(seat => !seat)) return null;

  const right = new T.Vector3(...bridge.localFrame.right);
  const forward = new T.Vector3(...bridge.localFrame.forward);
  const cordParts = [], metalParts = [];
  const ends = handline.map(p => new T.Vector3(...p));
  const hankColor = new T.Color(0x96533b);
  const offset = (base, across, rise, along) => {
    const p = base.clone().addScaledVector(right, across).addScaledVector(forward, along);
    p.y += rise;
    return p;
  };
  function cord(points, radius, segments, color = ropeMaterial.color) {
    const curve = points.length === 2
      ? new T.LineCurve3(points[0], points[1]) : new T.CatmullRomCurve3(points);
    const geometry = new T.TubeGeometry(curve, segments, radius, 6, false);
    const count = geometry.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
    geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
    cordParts.push(geometry);
  }
  function picket(base, end) {
    const axis = end.clone().sub(base);
    const geometry = new T.BoxGeometry(.043, axis.length(), .030);
    geometry.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()));
    const center = base.clone().lerp(end, .5);
    geometry.translate(center.x, center.y, center.z);
    metalParts.push(geometry);
  }
  cord(ends, .014, 2);
  for (const [i, end] of ends.entries()) {
    // Lean each upright from its own bank into the existing handline.
    const tip = end.clone().addScaledVector(end.clone().sub(seats[i]).normalize(), .07);
    picket(seats[i], tip);
    const wrap = [];
    for (let step = 0; step <= 20; step++) {
      const t = step / 20, angle = 4 * Math.PI * t;
      wrap.push(offset(end, .031 * Math.cos(angle), .015 - .040 * t, .031 * Math.sin(angle)));
    }
    cord(wrap, .010, 22);
  }

  // The surplus is hanked at the uphill approach, outside the boots' path.
  // Successive bights vary in length and hang from one tied neck.
  const end = ends[0], neck = offset(end, -.11, -.11, -.10);
  cord([offset(end, -.02, .015, .02), offset(end, .02, .045, -.015), neck], .008, 7, hankColor);
  const loops = [];
  for (let i = 0; i < 5; i++) {
    const length = .40 + Math.sin(i * .9) * .046;
    const center = offset(neck, -.013 * i, -.006 * i, -.012 * i);
    if (i === 0) loops.push(center);
    loops.push(offset(center, .008, -.08, .09), offset(center, .035, -length * .74, .145),
      offset(center, 0, -length, .02), offset(center, -.035, -length + .035, -.115),
      offset(center, -.05, -length * .52, -.135), offset(center, -.02, -.08, -.055),
      offset(center, -.01, 0, 0));
  }
  cord(loops, .007, 100, hankColor);
  const tie = [];
  for (let step = 0; step <= 22; step++) {
    const t = step / 22, angle = 4 * Math.PI * t;
    tie.push(offset(neck, -.035 + .062 * Math.cos(angle), -.055 - t * .026, -.02 + .10 * Math.sin(angle)));
  }
  cord(tie, .006, 22, hankColor);

  // One batch per material. Only the merged geometries are scene-owned.
  const coloredRope = ropeMaterial.clone();
  coloredRope.color.set(0xffffff);
  coloredRope.vertexColors = true;
  const group = new T.Group();
  for (const [parts, material] of [[cordParts, coloredRope], [metalParts, metalMaterial]]) {
    const geometry = mergeGeometries(parts);
    parts.forEach(part => part.dispose());
    const mesh = new T.Mesh(geometry, material);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
