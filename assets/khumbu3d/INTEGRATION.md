# Original Khumbu controlled-route runtime

`../../khumbu-walk3d.mjs` exports synchronous `mountKhumbuJourney(container, options)` returning `{ ready: Promise<boolean>, update(frame), pause(), resume(), stats, destroy() }`. `ready` resolves after the first rendered frame, or `false` on missing assets, cancellation or render failure. `onState` reports `loading`, `ready`, `error`, `destroyed`.

Frame fields are `{ progress: 0..1, activeSeconds, paused, daylight: 0..1, moving }`. Route position and the original walk clip are absolute functions of rule progress/distance. No local progression, input-driven movement, Rapier simulation or autonomous animation clock is started. Drag/pinch changes only the camera. This is the explicitly scoped controlled-route mode, not free collision-controlled walking.

The source is MockLife branch `codex/map-3d-everest-khumbu`, `Map3D/khumbu-walk-50m/dist`. The original 67 waypoints produce 47.76667235121791 metres of horizontal route arc. `journey-character.mjs` retains the original approved GLB animation and sampled boot/leg correction; direct track interpolation replaces `AnimationMixer.update` so unchanged frames and restored progress produce identical contacts. `journey-environment.mjs` retains the complete R7 ice/snow geometry and selected R8 PBR shader, using real surface maps as 3D materials. The former overlapping R4 visual surface and the unused alternate material modes are omitted.

Required assets, relative to this directory:

```
scene.json
terrain.positions.bin
terrain.indices.bin
collider.offsets.bin
collider.faces.bin
physical-r7/physical-scene.json
physical-r7/physical-ice.positions.bin
physical-r7/physical-ice.indices.bin
physical-r7/physical-ice.uv.bin
physical-r7/physical-ice.collider.positions.bin
physical-r7/physical-ice.collider.indices.bin
physical-r7/physical-snow.positions.bin
physical-r7/physical-snow.indices.bin
physical-r7/physical-snow.uv.bin
physical-r7/physical-ice-albedo.webp
physical-r7/physical-ice-indirect.webp
physical-r7/physical-snow-albedo.webp
physical-r7/physical-snow-indirect.webp
snow-color.jpg
khumbu-seamless-ice.jpg
comfyui-r8/ice-surface.webp
comfyui-r8/physical-ice.normals.bin
mountains.positions.bin
mountains.indices.bin
mountains.uv.bin
mountains.jpg
context.positions.bin
context.indices.bin
alpine-light-web.hdr
vendor/loaders/HDRLoader.js
```

`HDRLoader.js` must import the same Three.js module as these helpers (`assets/map3d/vendor/three.module.js`); from that loader directory the relative import is `../../../map3d/vendor/three.module.js`. The shared GLB is `assets/map3d/assets/climber-web.glb`, loaded with the existing matching `map3d/vendor/loaders/GLTFLoader.js`. It is not copied into this folder. Optional BVH acceleration is not yet wired; current camera queries reject per-piece AABBs before actual geometry raycasts.

All fetches have an AbortController. Partial-load resources, shader-only textures, per-piece camera geometry, embedded GLB textures, bitmaps, PMREM targets, shadow targets and renderer objects have explicit ownership. Destruction removes listeners/observers/RAF and invalidates async completion. `stats.resourceCounts` exposes resident registry counts for lifecycle QA. Main scene DPR is capped at 1.5 (low 1.25), demand rendering at 30fps (low 24), shadows at 1024 near the character (disabled on low).

The approved photo-patch `climber-refined.webp` / `climber-orm.png` finish is applied through `journey-materials.mjs` with the same matte-fabric parameters. Those shared images use abortable managed decoding with `imageOrientation: 'none'` for glTF UVs; geometry material atlases use `'flipY'`. Replaced original materials and unreferenced embedded textures/bitmaps are retired immediately. The original mountain snow/rock shader is restored from the complete scene's `app.js:84–90`.

Coarse-pointer, viewport ≤700px or scene container ≤520px defaults to balanced even on high-core devices; `lowPower: false` explicitly opts into detailed for QA. Balanced texture dimensions are capped at 2048 (detailed 4096), with one decoded material per selected appearance. `stats.estimatedTextureBytes` estimates unique decoded RGBA texture storage including mipmaps and active targets; it excludes driver overhead and is not a measured device memory claim. `?low` / `?detailed` explicitly exercise the two fixture quality levels; without either flag the normal device/container heuristic applies.

Run `node tests/khumbu-journey-check.mjs` from `Prototypes/everest-web-v12/`. It checks actual source waypoints and the real approved skinned GLB for exact paused-frame and restore-phase/contact repeatability. It excludes GPU/image decoding and does not certify mobile visuals/performance. Serve the site parent directory and open `tests/fixtures/khumbu-journey.html` for component QA; `?missing` exercises the real missing-asset path and `?low` the lower-power settings. The fixture alone advances an external test frame; the runtime never advances itself.

The complete asset package has now been retrieved and the parent agent has observed a real desktop component ready/move path. The approved finish, mountain treatment, narrow-viewport rendering and destroy/missing-asset paths were subsequently inspected in the desktop browser component. This is not a phone performance acceptance or a formal journey integration; see `../../../qa/scene-reuse/` for the recorded scope. Existing source/licence records, including photo-derived CC BY-SA materials and private character boundaries, accompany the retrieved asset package.
