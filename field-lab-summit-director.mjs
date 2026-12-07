// Angles are in the existing local DEM frame, X east and Z south. The camera
// remains on the collision-tested orbit about the same player throughout.
const valleyHeading = 4.60844;
export const SUMMIT_SHOT_SECONDS = 7.2;
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const blend = (a, b, t) => a + (b - a) * t;
function ease(t, start, end) {
  const u = clamp((t - start) / (end - start), 0, 1);
  return u * u * (3 - 2 * u);
}
export function beginSummitShot(camera, currentHeading, activeSeconds, clock) {
  const angle = valleyHeading - currentHeading;
  return {
    version: 1, arrivedAt: activeSeconds, manual: false, time: clock.time, light: clock.lightLabel,
    yaw: camera.lookYaw, pitch: camera.lookPitch, arm: camera.cameraDistance,
    turn: Math.atan2(Math.sin(angle), Math.cos(angle)),
  };
}
export function restoreSummitShot(saved, elapsed) {
  if (saved?.version !== 1 || typeof saved.manual !== 'boolean') return null;
  if (![saved.arrivedAt,saved.yaw,saved.pitch,saved.arm,saved.turn].every(Number.isFinite)) return null;
  if (saved.arrivedAt < 0 || saved.arrivedAt > elapsed || saved.arm < 4 || saved.arm > 24 ||
      Math.abs(saved.turn) > Math.PI || Math.abs(saved.pitch) > Math.PI / 2) return null;
  return {...saved};
}
export function summitFrame(shot, seconds) {
  const pan = ease(seconds, .18, 3.55), reveal = ease(seconds, .45, 4.7);
  const late = ease(seconds, 3.4, SUMMIT_SHOT_SECONDS);
  return {
    lookYaw: shot.yaw + shot.turn * pan - .085 * late,
    lookPitch: blend(shot.pitch, .49, reveal) - .04 * late,
    cameraDistance: blend(shot.arm, 13.1, reveal) + 2.0 * late,
    summitFraming: {
      x: .16 * reveal, y: -.095 * reveal,
      fov: 70 - 9 * reveal - 3 * late,
    },
  };
}
export function summitBeatAt(seconds) {
  if (seconds < 1.8) return 'arrival';
  return seconds < 5.5 ? 'reveal' : 'settled';
}
