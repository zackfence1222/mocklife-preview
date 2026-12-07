// Range is metres along one picked ray. Positive log deltas zoom out.
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export function wheelZoomDelta(cesiumDelta) {
  return Number.isFinite(cesiumDelta) ? clamp(-cesiumDelta * Math.LN2 / 360, -Math.LN2 * 2, Math.LN2 * 2) : 0;
}
export function pinchZoomDelta(previousSpan, nextSpan) {
  return previousSpan > 0 && nextSpan > 0 && Number.isFinite(previousSpan + nextSpan)
    ? clamp(Math.log(previousSpan / nextSpan), -Math.LN2 * 2, Math.LN2 * 2) : 0;
}
// Commit once per gesture. Parallel two-finger motion retains Cesium tilt;
// separating fingers owns zoom, so the two controllers never write one gesture.
export function pinchMode({ startSpan, span, centerTravel }) {
  if (!(startSpan > 0 && span > 0) || !Number.isFinite(centerTravel)) return null;
  const separation = Math.abs(span - startSpan), travel = Math.abs(centerTravel);
  if (travel > 7 && travel > separation * 1.4) return 'tilt';
  if (separation > 3 && Math.abs(Math.log(span / startSpan)) > .015) return 'zoom';
  return null;
}

export function createZoomTarget(range, { minimum = 1, maximum = 50000000 } = {}) {
  if (!(Number.isFinite(range) && range > 0 && minimum > 0 && maximum >= minimum)) throw new RangeError('Zoom ranges must be positive metres');
  const lo = Math.log(minimum), hi = Math.log(maximum);
  let value = clamp(Math.log(range), lo, hi), target = value, clipped = false;
  return {
    add(delta) {
      if (!Number.isFinite(delta)) return;
      const requested = target + delta;
      target = clamp(requested, lo, hi);
      clipped = target !== requested;
    },
    advance(seconds) {
      const dt = clamp(Number.isFinite(seconds) ? seconds : 0, 0, .1);
      const delta = (target - value) * -Math.expm1(-dt / .095);
      value += clamp(delta, -.09, .09);
      if (Math.abs(target - value) < .00001) value = target;
      return Math.exp(value);
    },
    constrain(safeRange) {
      if (!(Number.isFinite(safeRange) && safeRange > 0)) return;
      value = target = clamp(Math.log(safeRange), lo, hi);
      clipped = true; // Discard excess intent: reversing at a wall responds now.
    },
    snapshot() { return { range: Math.exp(value), target: Math.exp(target), moving: value !== target, clipped }; },
  };
}
