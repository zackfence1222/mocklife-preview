import {surveyBuffer} from './survey-buffer.mjs';

const modelURL = new URL('./assets/world/paris-roofs.glb.gz', import.meta.url);
const roofPhotoURL = new URL('../national-trails/cygnes/photo.webp', modelURL);
const preparationMs = 2200;

// The GLB has one external image. Point its existing image record at the
// fetched orthophoto; Cesium must not begin a second, unbounded image request.
function withPreparedPhoto(source, photoURL) {
  const bytes = new Uint8Array(source), view = new DataView(source);
  const jsonLength = view.getUint32(12, true), tail = 20 + jsonLength;
  const document = JSON.parse(new TextDecoder().decode(bytes.subarray(20, tail)));
  const photo = document.images.find(image => image.uri);
  if (!photo || new URL(photo.uri, modelURL).href !== roofPhotoURL.href) throw new Error('Unknown roof photo');
  photo.uri = photoURL;
  const json = new TextEncoder().encode(JSON.stringify(document));
  const padded = (json.length + 3) & ~3;
  const result = new Uint8Array(20 + padded + bytes.length - tail);
  result.set(bytes.subarray(0, 20)); result.fill(32, 20, 20 + padded);
  result.set(json, 20); result.set(bytes.subarray(tail), 20 + padded);
  const header = new DataView(result.buffer);
  header.setUint32(8, result.length, true); header.setUint32(12, padded, true);
  return result;
}

// This surface uses the walking orthophoto, parcel footprints and IGN69 heights.
// Load it only for a Paris arrival. The globe owns the camera and its fallback.
export function parisRoofSurvey(C, scene, flightIsActive) {
  let active, model, stopFade, frameRequest, packed, photo, photoURL;
  function clear() {
    active?.abort();
    active = undefined;
    cancelAnimationFrame(frameRequest);
    stopFade?.();
    stopFade = undefined;
    if (model && !scene.isDestroyed()) scene.primitives.remove(model);
    model = undefined;
  }
  async function load(request) {
    const withinWindow = () => !request.signal.aborted && performance.now() < request.deadline && flightIsActive();
    async function retrieve(url) {
      const response = await fetch(url, {signal:request.signal});
      if (!response.ok) throw new Error('Paris roof survey unavailable');
      return response.blob();
    }
    // Successfully transferred bytes survive a later selection. Until both
    // requests are inside the flight window, do not decode or start GPU work.
    await Promise.all([
      packed || retrieve(modelURL).then(v => {if (!request.signal.aborted) packed = v;}),
      photo || retrieve(roofPhotoURL).then(v => {if (!request.signal.aborted) photo = v;}),
    ]);
    if (!withinWindow()) {request.deferred = true; return;}
    const source = await surveyBuffer(new Response(packed), true);
    if (!withinWindow()) {request.deferred = true; return;}
    photoURL ??= URL.createObjectURL(photo);
    const bytes = withPreparedPhoto(source, photoURL);
    const candidate = await C.Model.fromGltfAsync({
      gltf: bytes, basePath: modelURL.href,
      modelMatrix: C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(2.28359, 48.85282)),
      forwardAxis: C.Axis.X, upAxis: C.Axis.Y, incrementallyLoadTextures: false, allowPicking: false,
      shadows: C.ShadowMode.DISABLED, distanceDisplayCondition: new C.DistanceDisplayCondition(0, 19500),
    });
    if (!withinWindow()) {candidate.destroy(); request.deferred = true; return;}
    model = scene.primitives.add(candidate);
    model.color = C.Color.WHITE.withAlpha(.001);
    model.errorEvent.addEventListener(() => {
      queueMicrotask(() => {if (model === candidate) clear();});
    });
    model.readyEvent.addEventListener(() => {
      if (request.signal.aborted) return;
      let previous = performance.now(), opacity = .001;
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const wake = () => {frameRequest = requestAnimationFrame(() => scene.requestRender());};
      // Advance once per actually drawn frame. A shader compile or a sleeping
      // on-demand scene must not consume the whole transition between two images.
      stopFade = scene.postRender.addEventListener(() => {
        const now = performance.now();
        const dt = Math.min(40, Math.max(0, now - previous));
        previous = now;
        // From regional altitude the registered photo carries the city. Buildings
        // resolve on the final oblique approach, at their actual ground position.
        const zoom = Math.max(0, Math.min(1, (3100-scene.camera.positionCartographic.height)/1500));
        const target = Math.max(.001, zoom*zoom*(3-2*zoom));
        const next = reduced ? target : opacity + Math.sign(target-opacity)*Math.min(Math.abs(target-opacity),dt/380);
        if (Math.abs(next-opacity)>.00001) {
          opacity = next;
          model.color = C.Color.WHITE.withAlpha(opacity);
          wake();
        }
      });
      wake();
    });
    scene.requestRender();
  }
  return {
    select(id) {
      if (id !== 'paris') {if (active) clear(); return;}
      if (active && !active.deferred) return;
      if (active) clear();
      const request = active = new AbortController();
      request.deadline = performance.now() + preparationMs;
      load(request).catch(() => {if (active === request) clear();});
    },
    destroy() {clear(); if (photoURL) URL.revokeObjectURL(photoURL); packed = photo = photoURL = undefined;},
  };
}
