import { createZoomTarget, wheelZoomDelta, pinchZoomDelta, pinchMode } from './globe-zoom.mjs?build=v21.2-20261105-route-stories';

/** Input adapter for the existing Camera. Owns listeners/handler and a transient
 * range target; update is called by the scene's existing scheduler, never a RAF.
 * All Cesium calls are public. Distances/clearance are metres, pixels CSS px. */
export function createContinuousZoom({ Cesium: C, scene, canvas, enabled, onInput, fallbackAnchor, groundHeight, minimumClearance, now = () => performance.now() }) {
  const camera = scene.camera, input = scene.screenSpaceCameraController;
  const originalZoom = input.zoomEventTypes, originalTilt = input.tiltEventTypes;
  const originalSpin = input.inertiaSpin, originalTranslate = input.inertiaTranslate;
  const tiltEvents = Array.isArray(originalTilt) ? originalTilt : [originalTilt];
  const withoutPinch = tiltEvents.filter(value => (value?.eventType ?? value) !== C.CameraEventType.PINCH);
  input.zoomEventTypes = [C.CameraEventType.RIGHT_DRAG];
  input.inertiaZoom = 0;
  let gesture = null, pinch = null, wheelPixel = null, clock = now(), destroyed = false;
  const trace = []; let serial = 0, lastReason = 'idle';
  const handler = new C.ScreenSpaceEventHandler(canvas);
  const record = (kind, delta, raw) => {
    trace.push({ serial: ++serial, time: now(), kind, delta, raw, target: gesture?.target.snapshot().target });
    if (trace.length > 64) trace.shift();
  };
  function clear(reason = 'cancelled') {
    gesture = pinch = null; input.tiltEventTypes = originalTilt; input.inertiaSpin = originalSpin; input.inertiaTranslate = originalTranslate; clock = now(); lastReason = reason;
  }
  function begin(kind, pixel) {
    if (!pixel || !enabled() || destroyed) return false;
    if (gesture && gesture.kind === kind && Math.hypot(pixel.x - gesture.pixel.x, pixel.y - gesture.pixel.y) <= 4) return true;
    const ray = camera.getPickRay(pixel);
    let picked = ray && scene.globe.pick(ray, scene);
    // While a very coarse parent mesh refines, its triangle chord may intersect
    // kilometres below sea level. That is not a reliable zoom focus. Fall back
    // to the public ellipsoid ray, never carry that transient depth into a dolly.
    if (picked && C.Ellipsoid.WGS84.cartesianToCartographic(picked).height < -50) picked = null;
    picked ||= camera.pickEllipsoid(pixel, C.Ellipsoid.WGS84) || fallbackAnchor();
    if (!picked) return false;
    const anchor = C.Cartesian3.clone(picked), range = C.Cartesian3.distance(camera.positionWC, anchor);
    if (!(range > 0)) return false;
    gesture = { kind, pixel: { x: pixel.x, y: pixel.y }, anchor, target: createZoomTarget(range), blocked: false };
    clock = now(); lastReason = kind; return true;
  }
  function add(delta, raw) {
    if (!gesture || !Number.isFinite(delta)) return;
    input.inertiaSpin = input.inertiaTranslate = 0;
    gesture.target.add(delta); record(gesture.kind, delta, raw); scene.requestRender();
  }
  const wheel = event => {
    if (!enabled() || destroyed) return;
    const rect = canvas.getBoundingClientRect(); wheelPixel = new C.Cartesian2(event.clientX - rect.left, event.clientY - rect.top);
    onInput();
  };
  canvas.addEventListener('wheel', wheel, { capture: true, passive: true });
  const onWheel = delta => { if (begin('wheel', wheelPixel)) add(wheelZoomDelta(delta), delta); };
  handler.setInputAction(onWheel, C.ScreenSpaceEventType.WHEEL);
  handler.setInputAction(onWheel, C.ScreenSpaceEventType.WHEEL, C.KeyboardEventModifier.CTRL);
  handler.setInputAction(event => {
    if (!enabled() || destroyed) return;
    onInput(); clear('pinch-start'); input.tiltEventTypes = withoutPinch;
    const a = event.position1, b = event.position2;
    pinch = { span: Math.hypot(a.x - b.x, a.y - b.y), consumed: null, y: (a.y + b.y) / 2, pixel: new C.Cartesian2((a.x + b.x) / 2, (a.y + b.y) / 2), mode: null };
  }, C.ScreenSpaceEventType.PINCH_START);
  handler.setInputAction(event => {
    if (!pinch || !enabled() || destroyed) return;
    // Cesium encodes span/4 and (touch1.y+touch2.y)/8, so the latter
    // needs *4 to recover the midpoint, not the sum of the touch positions.
    const span = event.distance.endPosition.y * 4, centerTravel = event.angleAndHeight.endPosition.y * 4 - pinch.y;
    pinch.mode ??= pinchMode({ startSpan: pinch.span, span, centerTravel });
    if (pinch.mode === 'tilt') { input.tiltEventTypes = originalTilt; return; }
    if (pinch.mode === 'zoom' && begin('pinch', pinch.pixel)) {
      add(pinchZoomDelta(pinch.consumed ?? pinch.span, span), { span, centerTravel }); pinch.consumed = span;
    }
  }, C.ScreenSpaceEventType.PINCH_MOVE);
  handler.setInputAction(() => { pinch = null; input.tiltEventTypes = originalTilt; }, C.ScreenSpaceEventType.PINCH_END);

  function update() {
    const time = now(), dt = (time - clock) / 1000; clock = time;
    if (!gesture || !enabled() || destroyed || !gesture.target.snapshot().moving) return;
    const { anchor, target } = gesture, actual = C.Cartesian3.distance(camera.positionWC, anchor);
    const away = C.Cartesian3.normalize(C.Cartesian3.subtract(camera.positionWC, anchor, new C.Cartesian3()), new C.Cartesian3());
    let next = target.advance(dt);
    const positionAt = range => C.Cartesian3.add(anchor, C.Cartesian3.multiplyByScalar(away, range, new C.Cartesian3()), new C.Cartesian3());
    const safe = range => {
      const cart = C.Ellipsoid.WGS84.cartesianToCartographic(positionAt(range)), ground = groundHeight(cart);
      return cart.height >= (Number.isFinite(ground) ? Math.max(0, ground) + minimumClearance() : 15000);
    };
    if (next < actual && [1, .75, .5, .25].some(t => !safe(actual + (next - actual) * t))) {
      let lo = next, hi = actual;
      for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (safe(mid)) hi = mid; else lo = mid; }
      next = hi; target.constrain(next); gesture.blocked = true; lastReason = 'collision-limit';
    }
    const direction = camera.worldToCameraCoordinatesVector(away, new C.Cartesian3());
    camera.move(direction, next - actual);
    if (!target.snapshot().moving) { input.inertiaSpin = originalSpin; input.inertiaTranslate = originalTranslate; }
    scene.requestRender();
  }
  return {
    update, clear,
    isMoving: () => gesture?.target.snapshot().moving === true,
    getSnapshot() {
      const value = gesture?.target.snapshot(), cart = gesture && C.Ellipsoid.WGS84.cartesianToCartographic(gesture.anchor);
      const pixel = gesture && C.SceneTransforms.worldToWindowCoordinates(scene, gesture.anchor);
      return { phase: value?.moving ? 'moving' : 'idle', reason: lastReason, kind: gesture?.kind ?? null, range: value?.range ?? null, target: value?.target ?? null, clipped: value?.clipped ?? false, pinchMode: pinch?.mode ?? null, anchor: cart ? { lon: C.Math.toDegrees(cart.longitude), lat: C.Math.toDegrees(cart.latitude), height: cart.height } : null, anchorError: pixel ? Math.hypot(pixel.x - gesture.pixel.x, pixel.y - gesture.pixel.y) : null, trace: [...trace] };
    },
    destroy() { if (destroyed) return; destroyed = true; clear('destroyed'); canvas.removeEventListener('wheel', wheel, { capture: true }); handler.destroy(); input.zoomEventTypes = originalZoom; },
  };
}
