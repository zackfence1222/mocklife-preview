import {campFabric,fitCases} from './camp-detail.js';
import * as THREE from "three";
import { GLTFLoader } from "../trail/vendor/loaders/GLTFLoader.js";
import { groundHeight, canStand, route } from "./scene-math.js";
import { connectJourneyScene } from "../shared/journey-scene.js";
import {
  followOnGround,
  moveGrounded,
  turnTowardHeading,
  walkKeys,
  walkingInput,
} from "../shared/ground-walk.js";
import {
  groundMaterial,
  rockMaterial,
  farMaterial,
} from "./scene-materials.js";
const $ = (id) => document.getElementById(id),
  base = new URL("./assets/v05/", import.meta.url).href;
const isStreamMode = new URLSearchParams(location.search).get("stream") === "1";
let streamPauseUntil = 0,
  streamBaseYaw = 0,
  streamClock = 0,
  streamDisposed = false;
if (isStreamMode && typeof document !== "undefined") {
  const st = document.createElement("style");
  st.textContent =
    "header,#direction,.top-actions,#loading,#stick,.bottom{display:none!important}";
  document.head.appendChild(st);
}
const journey = connectJourneyScene("camp");
const canvas = $("scene"),
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
  });
if (journey.embedded) {
  canvas.tabIndex = 0;
  canvas.setAttribute("aria-label", "珠峰大本营。使用 WASD 或方向键控制登山者，拖动观察。");
  $("objective").textContent = "拖动观察，使用摇杆或方向键行走";
  $("loading").textContent = "正在进入大本营…";
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(50, 1, 0.08, 60000),
  groundFusion = { value: 1 };
const farGroup = new THREE.Group();
scene.add(farGroup);
let manifest,
  height,
  ready = false,
  yaw = 0,
  pitch = 0,
  auto = false,
  routeIndex = 1,
  paused = false,
  walking = true,
  last = performance.now(),
  frame = 0;
const keys = new Set(),
  stick = { x: 0, y: 0 },
  look = { id: null, x: 0, y: 0 };
const materials = [],
  workers = [],
  boxes = [];
let fitting = false, fittingYaw = 0, fieldFov = 52;
let campClimber,
  campPose,
  pinocOverlay = null,
  following = false,
  followRange = 4.8,
  moved = 0,
  departed = false;
function syncPinocCamp(dt = 0, overridePose = null) {
  const pose = overridePose || campPose;
  const wantPinoc = Boolean(pinocOverlay?.ready && pose && !fitting && (following || overridePose));
  if (campClimber?.root) {
    campClimber.root.visible = Boolean(pose) && !wantPinoc;
  }
  if (!pinocOverlay?.ready) return;
  pinocOverlay.sync({
    visible: wantPinoc,
    camera,
    playerPos: pose?.position,
    playerYawRad: pose?.facing ?? 0,
    speedMps: pose?.speed ?? 0,
    dt,
  });
}
const terrainY = (x, z) => groundHeight(height, x, z);
const walkable = (x, z) => canStand(x, z, boxes);
const status = (message) => {
  $("loading").textContent = journey.embedded ? "正在进入大本营…" : message;
};
const worker = new Worker(new URL("./scene-worker.js", import.meta.url), {
  type: "module",
});
workers.push(worker);
let seq = 0;
const jobs = new Map();
worker.onmessage = ({ data }) => {
  const job = jobs.get(data.id);
  if (!job) return;
  jobs.delete(data.id);
  data.error ? job.reject(Error(data.error)) : job.resolve(data);
};
worker.onerror = (event) => {
  for (const job of jobs.values()) job.reject(Error(event.message));
  jobs.clear();
};
function work(data) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    jobs.set(id, { resolve, reject });
    worker.postMessage({ id, base, ...data });
  });
}
async function json(file) {
  const r = await fetch(base + file);
  if (!r.ok) throw Error(`${file} ${r.status}`);
  return r.json();
}
async function gz(file) {
  const r = await fetch(base + file);
  if (!r.ok) throw Error(`${file} ${r.status}`);
  return new Response(
    r.body.pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
}
function geometry(entry, buffer, micro) {
  const g = new THREE.BufferGeometry(),
    types = { float32: Float32Array, uint32: Uint32Array, int16: Int16Array };
  const names = {
    "Spherical source UV": "photoUV",
    FarFace0: "face0",
    FarFace1: "face1",
    FarFace2: "face2",
    FarFace3: "face3",
    SnowCover: "snowCover",
    BlendWeight: "blendWeight",
  };
  for (const [name, a] of Object.entries(entry.attributes)) {
    const attr = new THREE.BufferAttribute(
      new types[a.type](buffer, a.byteOffset, a.count * a.itemSize),
      a.itemSize,
      a.normalized || name === "normal",
    );
    if (name === "index") g.setIndex(attr);
    else g.setAttribute(names[name] || name, attr);
  }
  if (entry.kind === "ground")
    g.setAttribute(
      "microHeight",
      new THREE.BufferAttribute(
        micro || new Float32Array(entry.vertexCount),
        1,
      ),
    );
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}
async function load() {
  manifest = await json("scene.json");
  boxes.push(...manifest.tentInstances.map((t) => t.collision));
  status("载入共享材质与地表细节…");
  const loader = new THREE.TextureLoader(),
    tex = {};
  await Promise.all(
    Object.entries({
      completeFar: manifest.sky.photoAtlas,
      rubble: "materials/rubble.webp",
      icebed: "materials/icebed.webp",
      rock: "materials/rock.webp",
      fusion: "materials/fusion.png",
    }).map(async ([key, file]) => {
      const t = await loader.loadAsync(base + file);
      t.colorSpace =
        key === "fusion" ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      t.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
      if (["rubble", "icebed", "rock", "completeFar"].includes(key))
        t.wrapS = THREE.RepeatWrapping;
      if (["rubble", "icebed", "rock"].includes(key))
        t.wrapT = THREE.RepeatWrapping;
      if (key === "fusion") {
        t.flipY = false;
        t.generateMipmaps = false;
        t.minFilter = THREE.LinearFilter;
      }
      tex[key] = t;
    }),
  );
  const ha = await Promise.all(
    ["rubble", "icebed"].map(
      async (k) => new Uint16Array(await gz(`materials/${k}-height.u16.gz`)),
    ),
  );
  ["heightA", "heightB"].forEach((key, i) => {
    const f = new Float32Array(ha[i].length);
    for (let k = 0; k < f.length; k++) f[k] = (ha[i][k] / 65535) * 0.4 - 0.15;
    const t = new THREE.DataTexture(
      f,
      1536,
      1536,
      THREE.RedFormat,
      THREE.FloatType,
    );
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    tex[key] = t;
  });
  await work({ init: ha });
  const gm = groundMaterial(tex, groundFusion),
    fm = farMaterial(tex),
    rm = rockMaterial(tex, groundFusion);
  materials.push(gm, fm, rm);
  // Source sun direction is Blender Z; the exported basis is conjugated to Three Y-up.
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.color.fromArray(manifest.lights[0].color);
  sun.position
    .fromArray(manifest.sky.sunDirection)
    .normalize()
    .multiplyScalar(80);
  sun.target.position.set(0, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -38,
    right: 38,
    top: 38,
    bottom: -38,
    near: 1,
    far: 150,
  });
  sun.shadow.normalBias = 0.025;
  sun.shadow.bias = -0.0001;
  scene.add(sun, sun.target);
  scene.add(
    new THREE.HemisphereLight(
      new THREE.Color(0.6, 0.68, 0.78),
      new THREE.Color(0.32, 0.3, 0.28),
      1.05,
    ),
  );
  height = new Float32Array(
    (await work({ entry: manifest.heightField })).buffer,
  );
  let done = 0;
  for (const entry of manifest.terrain) {
    const { buffer, micro } = await work({ entry });
    const mesh = new THREE.Mesh(
      geometry(entry, buffer, micro),
      entry.kind === "ground" ? gm : fm,
    );
    mesh.name = entry.name;
    mesh.receiveShadow = entry.kind === "ground";
    (entry.kind === "ground" ? scene : farGroup).add(mesh);
    status(`构建地形 ${++done}/${manifest.terrain.length} · 约 192 万顶点`);
  }
  const gltf = new GLTFLoader();
  status("布置帐篷、经幡与碎石…");
  const models = Object.fromEntries(
    await Promise.all(
      Object.entries(manifest.models).map(async ([key, m]) => [
        key,
        (await gltf.loadAsync(base + m.file)).scene,
      ]),
    ),
  );
  const tentShadowTex = (() => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 64;
    const c = cv.getContext("2d");
    const g = c.createRadialGradient(32, 32, 4, 32, 32, 31);
    g.addColorStop(0, "rgba(6, 10, 14, 0.62)");
    g.addColorStop(0.58, "rgba(6, 10, 14, 0.28)");
    g.addColorStop(1, "rgba(6, 10, 14, 0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(cv);
    t.needsUpdate = true;
    return t;
  })();
  const tentShadowMat = new THREE.MeshBasicMaterial({
    map: tentShadowTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const tentShadowGeo = new THREE.PlaneGeometry(1, 1);
  tentShadowGeo.rotateX(-Math.PI / 2);

  for (const [index,item] of manifest.tentInstances.entries()) {
    const root = models[item.prototype].clone(true);
    const mat4 = new THREE.Matrix4().fromArray(item.matrix);
    root.applyMatrix4(mat4);
    root.traverse((o) => {
      if (o.isMesh) {
        if(item.prototype==='dome')o.material=campFabric(o.material,index%4);
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    scene.add(root);
    // Subtle ground contact ambient occlusion pad under each tent
    const pos = new THREE.Vector3().setFromMatrixPosition(mat4);
    const quat = new THREE.Quaternion().setFromRotationMatrix(mat4);
    const aoMesh = new THREE.Mesh(tentShadowGeo, tentShadowMat);
    aoMesh.position.set(pos.x, pos.y + 0.035, pos.z);
    aoMesh.quaternion.copy(quat);
    const sx = item.prototype === "mess" ? 5.2 : 3.4;
    const sz = item.prototype === "mess" ? 3.5 : 3.4;
    aoMesh.scale.set(sx, 1, sz);
    aoMesh.renderOrder = 1;
    scene.add(aoMesh);
  }
  const props = (await gltf.loadAsync(base + manifest.props.file)).scene;
  props.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  await fitCases(props);
  scene.add(props);
  for (const entry of manifest.rocks.prototypes) {
    const { buffer } = await work({ entry });
    const instances = manifest.rocks.instances.filter(
        (i) => i.prototype === entry.id,
      ),
      mesh = new THREE.InstancedMesh(
        geometry(entry, buffer),
        rm,
        instances.length,
      );
    instances.forEach((item, i) => {
      mesh.setMatrixAt(i, new THREE.Matrix4().fromArray(item.matrix));
      mesh.setColorAt(
        i,
        new THREE.Color().setScalar(
          0.7 +
            ((((Math.sin(i * 127.1 + entry.id * 311.7) * 43758.5453) % 1) + 1) %
              1) *
              0.65,
        ),
      );
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
  }
  if (journey.embedded) {
    const option = document.createElement("option");
    option.value = "follow";
    option.textContent = "跟随登山者";
    $("views").append(option);
  }
  for (const [i] of manifest.cameras.entries()) {
    const option = document.createElement("option");
    option.value = i;
    option.textContent = [
      "入营主视角",
      "近看地表",
      "餐帐与山体",
      "回望营地",
      "营地全貌",
      "天空与山顶",
    ][i];
    $("views").append(option);
  }
  const requestedView =
    Math.trunc(Number(new URLSearchParams(location.search).get("view"))) || 0;
  const initialView = Math.max(
    0,
    Math.min(manifest.cameras.length - 1, requestedView),
  );
  if (journey.embedded) {
    const [{ loadClimber }, { equipClimber }] = await Promise.all([
      import("../trail/character.js"),
      import("../journey/gear.js"),
    ]);
    campClimber = await loadClimber(scene, terrainY);
    const [spawnX, spawnZ] = route[0];
    campPose = {
      position: new THREE.Vector3(spawnX, terrainY(spawnX, spawnZ), spawnZ),
      facing: Math.PI,
      speed: 0,
      grounded: true,
    };
    campClimber.update(campPose, 0.16);
    import("../../../assets/pinoc-avatar/pinoc-avatar-runtime.mjs").then(({ createPinocSceneOverlay, isPinocAvatarPreferred }) => {
      let allowAlpinePinoc = false;
      try { allowAlpinePinoc = window.localStorage?.getItem('mocklife.v3.everest_pinoc') === '1'; } catch {}
      if (!allowAlpinePinoc || !isPinocAvatarPreferred()) return;
      pinocOverlay = createPinocSceneOverlay(canvas.parentElement || document.body, {
        baseCanvas: canvas,
        tint: [0.9, 0.95, 1.0],
        tintStrength: 0.12,
        onReady: () => {
          syncPinocCamp(0);
          if (ready) renderer.render(scene, camera);
        },
        onFallback: () => {
          pinocOverlay = null;
          if (campClimber?.root) campClimber.root.visible = true;
          if (ready) renderer.render(scene, camera);
        },
      });
      window.addEventListener("pagehide", () => { pinocOverlay?.destroy(); pinocOverlay = null; }, { once: true });
    }).catch(() => {});
    journey.on("wardrobe", ({ open }) => {
      if (fitting === open) return;
      fitting = open;
      stop();
      auto = false;
      document.body.classList.toggle("fitting", open);
      if (open) {
        fittingYaw = campPose.facing + 0.2;
        fieldFov = camera.fov;
      }
      camera.fov = open ? 39 : fieldFov;
      camera.updateProjectionMatrix();
      updateCamera();
      syncPinocCamp(0);
      renderer.render(scene, camera);
    });
    journey.on("equip", (loadout) => {
      equipClimber(THREE, campClimber.root, loadout, { stowed: true });
      syncPinocCamp(0);
      renderer.render(scene, camera);
    });
  }
  setView(journey.embedded && !journey.cinema ? "follow" : initialView);
  resize();
  renderer.compile(scene, camera);
  syncPinocCamp(0);
  renderer.render(scene, camera);
  ready = true;
  if (new URLSearchParams(location.search).has("film-take")) {
    window.routeFilm = { scene, renderer, camera, ground: terrainY };
  }
  $("loading").hidden = true;
  $("guide").disabled = false;
  $("shot").disabled = false;
  updateStats();
  journey.emit("ready");
  if (isStreamMode) {
    streamBaseYaw = yaw;
    try {
      window.parent?.postMessage({ type: "ml-stream-ready", engine: "everest-camp" }, location.origin);
    } catch {}
  }
  requestAnimationFrame(tick);
}
if (isStreamMode) {
  window.addEventListener("message", (ev) => {
    if (ev.origin !== location.origin || ev.source !== window.parent) return;
    const d = ev.data;
    if (!d || typeof d !== "object") return;
    if (d.type === "ml-stream-orbit" && ready) {
      yaw -= (Number(d.dx) || 0) * 0.0044;
      pitch = THREE.MathUtils.clamp(pitch - (Number(d.dy) || 0) * 0.003, -0.68, 0.72);
      streamBaseYaw = yaw;
      streamPauseUntil = performance.now() + 4800;
    } else if (d.type === "ml-stream-anchor" && ready) {
      if (Number.isFinite(d.viewIndex) && manifest?.cameras?.[d.viewIndex]) {
        setView(d.viewIndex);
        streamBaseYaw = yaw;
        streamPauseUntil = performance.now() + 5600;
      }
    } else if (d.type === "ml-stream-dispose") {
      window.__mlStreamDispose?.();
    }
  });
  window.__mlStreamDispose = () => {
    streamDisposed = true;
    cancelAnimationFrame(frame);
    workers.forEach((w) => { try { w.terminate(); } catch {} });
    try { pinocOverlay?.destroy?.(); pinocOverlay = null; } catch {}
    try { renderer.dispose(); renderer.forceContextLoss?.(); } catch {}
  };
}
function setView(index) {
  following = index === "follow" && Boolean(campPose);
  $("views").value = following ? "follow" : String(index);
  if (following) {
    yaw = 0;
    pitch = 0.14;
    camera.fov = 52;
    walking = true;
    auto = false;
    $("guide").textContent = "沿路线行进";
    $("objective").textContent = "沿营地通道，走向冰川";
    camera.updateProjectionMatrix();
    updateCamera();
    syncPinocCamp(0);
    if (ready) renderer.render(scene, camera);
    return;
  }
  const c = manifest.cameras[index];
  camera.position.fromArray(c.position);
  const d = new THREE.Vector3()
    .fromArray(c.target)
    .sub(camera.position)
    .normalize();
  yaw = Math.atan2(-d.x, -d.z);
  pitch = Math.asin(d.y);
  camera.fov = c.fovYDegrees;
  camera.updateProjectionMatrix();
  walking = index !== 4;
  auto = false;
  routeIndex = 1;
  updateCamera();
  syncPinocCamp(0);
  $("guide").textContent = "沿路线行进";
  $("objective").textContent = "沿营地通道，走向冰川";
  if (ready) renderer.render(scene, camera);
}
function updateCamera() {
  if (fitting && campPose) {
    const { x, y, z } = campPose.position;
    const r = Math.max(3.0, 1.35 / camera.aspect);
    camera.position.set(x + Math.sin(fittingYaw) * r, y + 1.22, z + Math.cos(fittingYaw) * r);
    camera.lookAt(x, y + 0.92, z);
    return;
  }
  if (following)
    followOnGround(
      camera,
      campPose.position,
      yaw,
      pitch,
      followRange,
      terrainY,
      walkable,
    );
  else camera.rotation.set(pitch, yaw, 0, "YXZ");
  $("direction").textContent =
    `${Math.round(((((yaw * 180) / Math.PI) % 360) + 360) % 360)}°`;
}
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
function move(dx, dz, elapsed) {
  if (following) {
    const position = campPose.position;
    const oldX = position.x,
      oldZ = position.z;
    const distance = moveGrounded(position, dx, dz, terrainY, walkable, 0.28);
    moved += distance;
    campPose.speed = distance / Math.max(0.001, elapsed);
    if (distance > 0.001)
      campPose.facing = turnTowardHeading(
        campPose.facing,
        position.x - oldX,
        position.z - oldZ,
        elapsed,
      );
    return;
  }
  const p = camera.position;
  for (const axis of ["x", "z"]) {
    const x = p.x + (axis === "x" ? dx : 0),
      z = p.z + (axis === "z" ? dz : 0);
    if (
      walkable(x, z) &&
      Math.abs(groundHeight(height, x, z) - groundHeight(height, p.x, p.z)) <
        0.28
    ) {
      p.x = x;
      p.z = z;
    }
  }
  p.y = groundHeight(height, p.x, p.z) + 1.65;
}
let streamLastRenderAt = 0, streamLastRenderMs = 8;
function tick(now) {
  if (streamDisposed) return;
  frame = requestAnimationFrame(tick);
  if (!ready || paused || journey.paused || document.hidden || journey.cinema) return;
  if (isStreamMode && now > streamPauseUntil && !auto && !fitting) {
    const minGap = Math.min(900, Math.max(32, streamLastRenderMs * 3.2));
    if (now - streamLastRenderAt < minGap) return;
    streamLastRenderAt = now;
  }
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (isStreamMode && now > streamPauseUntil && !auto && !fitting) {
    streamClock += dt;
    yaw = streamBaseYaw + Math.sin(streamClock * 0.28) * 0.16;
  }
  const tRender = performance.now();
  if (fitting) {
    updateCamera();
    syncPinocCamp(dt);
    renderer.render(scene, camera);
    streamLastRenderMs = performance.now() - tRender;
    return;
  }
  const [side, forward] = walkingInput(keys, stick);
  if (campPose) campPose.speed = 0;
  if (forward || side) {
    auto = false;
    if (campPose && !following) {
      setView("follow");
    } else if (!walking) {
      setView(0);
      walking = true;
    }
    if ($("guide").textContent !== "沿路线行进")
      $("guide").textContent = "沿路线行进";
    move(
      (-Math.sin(yaw) * forward + Math.cos(yaw) * side) * dt * 1.7,
      (-Math.cos(yaw) * forward - Math.sin(yaw) * side) * dt * 1.7,
      dt,
    );
  }
  if (auto) {
    const position = following ? campPose.position : camera.position;
    const target = route[routeIndex],
      dx = target[0] - position.x,
      dz = target[1] - position.z,
      dist = Math.hypot(dx, dz);
    if (dist < 0.3) {
      routeIndex++;
      if (routeIndex === route.length) {
        auto = false;
        $("guide").textContent = "已到达 · 再走一次";
        $("objective").textContent = "到达营地出口，可以自由环视";
      }
    } else {
      move((dx / dist) * dt * 1.6, (dz / dist) * dt * 1.6, dt);
      yaw = turnTowardHeading(yaw, -dx, -dz, dt);
      pitch = THREE.MathUtils.lerp(pitch, following ? 0.14 : 0.02, dt * 2);
    }
  }
  if (following && !departed) {
    const [x, z] = route.at(-1);
    if (Math.hypot(campPose.position.x - x, campPose.position.z - z) < 1.1) {
      departed = true;
      journey.emit("complete", { reachedExit: true, distance: moved });
    }
  }
  if (following) {
    campClimber.update(campPose, dt);
    canvas.dataset.position = campPose.position
      .toArray()
      .map((v) => v.toFixed(3))
      .join(",");
  }
  updateCamera();
  syncPinocCamp(dt);
  renderer.render(scene, camera);
  streamLastRenderMs = performance.now() - tRender;
}
$("reset").onclick = () => {
  if (!ready) return;
  if (campPose) resetCampTraveler();
  else setView(0);
};
$("views").onchange = (event) =>
  setView(
    event.target.value === "follow" ? "follow" : Number(event.target.value),
  );
function resetCampTraveler() {
  const [x, z] = route[0];
  campPose.position.set(x, terrainY(x, z), z);
  campPose.facing = Math.PI;
  campPose.speed = 0;
  routeIndex = 1;
  moved = 0;
  campClimber.update(campPose, 0.4);
  setView("follow");
}
$("guide").onclick = () => {
  if (auto) {
    auto = false;
    $("guide").textContent = "继续行进";
    return;
  }
  if (campPose) {
    if (routeIndex >= route.length) resetCampTraveler();
    if (!following) setView("follow");
  } else if (routeIndex >= route.length || !walking) {
    setView(0);
    routeIndex = 1;
  }
  auto = true;
  $("guide").textContent = "暂停行进";
};
journey.on("guide", () => {
  if (ready && !auto) $("guide").click();
});
journey.on("play", () => {
  if (ready) resetCampTraveler();
});
journey.on("shot", ({ id, progress }) => {
  if (!ready || !campClimber || id !== "leave-camp") return;
  const x = 0.32;
  const z = 15.8 - 3.6 * progress;
  const y = groundHeight(height, x, z);
  const shotPose = {
    position: new THREE.Vector3(x, y, z),
    facing: Math.PI,
    speed: 1.15,
    grounded: true,
  };
  campClimber.update(shotPose, 1 / 30);
  camera.fov = 53;
  camera.updateProjectionMatrix();
  camera.position.set(x + 2.4 - 0.7 * progress, y + 2.0, z + 3.9);
  camera.lookAt(x, y + 1, z - 0.55);
  syncPinocCamp(1 / 30, shotPose);
  renderer.render(scene, camera);
});
function updateStats() {
  $("stats").textContent =
    `地形 ${(manifest.terrainVertexCount / 10000).toFixed(1)} 万顶点 · 29 顶帐篷`;
  if (ready) renderer.render(scene, camera);
}
function stop() {
  keys.clear();
  stick.x = stick.y = 0;
  look.id = null;
  $("stick").firstElementChild.style.transform = "";
  auto = false;
  $("guide").textContent = "沿路线行进";
}
addEventListener("keydown", (e) => {
  if (["INPUT", "SELECT", "BUTTON"].includes(document.activeElement.tagName))
    return;
  if (fitting) {
    if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
      e.preventDefault();
      fittingYaw += e.code === "ArrowLeft" ? -0.12 : 0.12;
    }
    return;
  }
  if (Object.hasOwn(walkKeys, e.code)) {
    e.preventDefault();
    keys.add(e.code);
  }
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", stop);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop();
  last = performance.now();
});
canvas.addEventListener("pointerdown", (e) => {
  look.id = e.pointerId;
  look.x = e.clientX;
  look.y = e.clientY;
  canvas.setPointerCapture(e.pointerId);
  document.activeElement.blur();
});
canvas.addEventListener("pointermove", (e) => {
  if (look.id !== e.pointerId || !ready) return;
  if (fitting) {
    fittingYaw -= (e.clientX - look.x) * 0.012;
    look.x = e.clientX;
    return;
  }
  yaw -= (e.clientX - look.x) * 0.003;
  pitch = THREE.MathUtils.clamp(
    pitch - (e.clientY - look.y) * 0.003,
    following ? -0.06 : -1.2,
    following ? 0.95 : 1.15,
  );
  look.x = e.clientX;
  look.y = e.clientY;
});
canvas.addEventListener(
  "wheel",
  (event) => {
    if (!following || fitting) return;
    event.preventDefault();
    followRange = THREE.MathUtils.clamp(
      followRange * Math.exp(event.deltaY * 0.001),
      2.5,
      9,
    );
  },
  { passive: false },
);
for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
  canvas.addEventListener(type, () => (look.id = null));
let stickId = null;
const joystick = $("stick");
function stickMove(e) {
  if (e.pointerId !== stickId) return;
  const b = joystick.getBoundingClientRect(),
    x = (e.clientX - b.left - b.width / 2) / (b.width * 0.35),
    y = (e.clientY - b.top - b.height / 2) / (b.height * 0.35),
    l = Math.max(1, Math.hypot(x, y));
  stick.x = x / l;
  stick.y = y / l;
  joystick.firstElementChild.style.transform = `translate(${stick.x * b.width * 0.29}px,${stick.y * b.width * 0.29}px)`;
}
joystick.onpointerdown = (e) => {
  stickId = e.pointerId;
  joystick.setPointerCapture(stickId);
  stickMove(e);
};
joystick.onpointermove = stickMove;
for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
  joystick.addEventListener(type, () => {
    stickId = null;
    stick.x = stick.y = 0;
    joystick.firstElementChild.style.transform = "";
  });
$("about").onclick = () => {
  stop();
  paused = true;
  $("credits").showModal();
};
$("close").onclick = () => $("credits").close();
$("credits").onclose = () => {
  paused = false;
  last = performance.now();
};
$("shot").onclick = () => {
  renderer.render(scene, camera);
  canvas.toBlob((blob) => {
    const a = document.createElement("a"),
      url = URL.createObjectURL(blob);
    a.href = url;
    a.download = `basecamp-scene-view-${$("views").value}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
};
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  stop();
  ready = false;
  $("loading").hidden = false;
  $("loading").textContent = "画面已暂停，请重新载入。";
  journey.emit("error", { message: "大本营画面已暂停，请重试。" });
});
addEventListener("pagehide", () => {
  cancelAnimationFrame(frame);
  workers.forEach((w) => w.terminate());
  scene.traverse((o) => {
    o.geometry?.dispose();
  });
  renderer.dispose();
});
load().catch((error) => {
  console.error(error);
  $("loading").textContent = journey.embedded
    ? "大本营暂时无法进入，请重试。"
    : `载入失败：${error.message}。请刷新重试。`;
  journey.emit("error", { message: "大本营加载失败，请重试。" });
});
