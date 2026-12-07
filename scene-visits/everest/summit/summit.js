import * as T from "three";
import { GLTFLoader } from "../trail/vendor/loaders/GLTFLoader.js";
import { atmosphere } from "./air.js";
import { braidedSheath } from "./contact-materials.js";
import { createSummitCharacterLight } from "./character-light.js";
import { photoSector } from "./photo-sector.js";
import * as summitSnow from "./rock-snow.js?v=crown-shape-1";
import { createSnowImprints } from "./snow-imprints.js";
import { placeSummitClimber } from "./party.js?v=crown-snow-1";
import { connectJourneyScene } from "../shared/journey-scene.js?v=crown-controls";
import {
  followOnGround,
  walkKeys,
  walkingInput,
} from "../shared/ground-walk.js";
import { createCrownTraverse, summitTracks } from "./traverse.js?v=crown-snow-1";
import { createCrownExploration } from "./crown-ground.js";

const journey = connectJourneyScene("summit");
const query = new URLSearchParams(location.search);
const filmTake = query.has("film-take");
const playable = journey.embedded || !["review", "view", "light"].some((key) => query.has(key));
if (playable) document.body.classList.add("journey-scene");
const canvas = document.querySelector("#view"),
  status = document.querySelector("#status");
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(34, 1, 0.3, 128000);
const air = atmosphere(scene),
  sun = new T.DirectionalLight(),
  ambient = new T.HemisphereLight();
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {
  left: -420,
  right: 420,
  top: 420,
  bottom: -420,
  near: 2,
  far: 3400,
});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.normalBias = 0.42;
sun.shadow.bias = -0.00013;
scene.add(sun, sun.target, ambient);
scene.fog = new T.FogExp2(0x9eb7d2, 0.000021);
const modes = {
  alpenglow: [
    [0.23, 0.065, -0.91],
    0xff8770,
    2.25,
    0xadc0ed,
    0x685e77,
    0.95,
    0xcca8b6,
  ],
  veil: [
    [-0.46, 0.52, 0.58],
    0xfff0d0,
    1.03,
    0xc8daec,
    0x98a6ba,
    1.6,
    0xcbd3d8,
  ],
  clearing: [
    [0.59, 0.38, -0.77],
    0xffe8b9,
    3.12,
    0x92adce,
    0x707785,
    0.82,
    0x8facc1,
  ],
  twilight: [
    [0.2, 0.05, -0.91],
    0xa0b6e4,
    0.2,
    0x94a0de,
    0x665b82,
    0.73,
    0xa497b8,
  ],
  noon: [[0.12, 1, -0.21], 0xfff9e7, 2.8, 0xb1d4ff, 0x8a91a0, 1.04, 0xb1cce3],
  overcast: [
    [-0.2, 0.86, 0.36],
    0xe5ecf9,
    0.49,
    0xe1e7ea,
    0xa8b5c6,
    1.72,
    0xbecbd4,
  ],
  dusk: [
    [-0.8, 0.12, -0.46],
    0xffb58b,
    1.92,
    0x9faeda,
    0x656779,
    0.85,
    0xbbaec7,
  ],
  blue: [[0.43, 0.14, 0.6], 0xc9dbff, 0.48, 0x8aabed, 0x626e8e, 0.9, 0x8097bd],
  day: [
    [-0.91, 0.58, 0.24],
    0xfff2dd,
    2.65,
    0xa8c9fb,
    0x727c92,
    1.02,
    0xa4c1da,
  ],
  dawn: [[0.93, 0.18, 0.12], 0xffb59d, 2.6, 0xa6b8ed, 0x555570, 0.86, 0xacb4d6],
  reverse: [
    [0.94, 0.46, -0.22],
    0xffeed7,
    2.65,
    0xa8c9fb,
    0x737c91,
    1.02,
    0xa4c1da,
  ],
};
const snowImprints = playable ? createSnowImprints() : null;
let redrawPending = false;
let pinocOverlay = null;
let summitParty = null;
let lastSummitPos = null;
let lastSummitSyncAt = 0;
function syncPinocSummit(dt = 0) {
  const details = crown?.details?.();
  const inFreeFollow = Boolean(following() && crown && summitParty?.character?.root && details?.phase !== "rope");
  const wantPinoc = Boolean(pinocOverlay?.ready && inFreeFollow);
  if (summitParty?.character?.root) {
    summitParty.character.root.visible = following() && !wantPinoc;
  }
  if (!pinocOverlay?.ready) return;
  let speedMps = 0;
  const pos = crown?.position;
  if (pos && wantPinoc) {
    const now = performance.now();
    const stepDt = dt > 0 ? dt : Math.max(0.016, (now - lastSummitSyncAt) / 1000);
    if (lastSummitPos && stepDt < 0.25) {
      speedMps = Math.hypot(pos.x - lastSummitPos.x, pos.z - lastSummitPos.z) / Math.max(0.01, stepDt);
    }
    lastSummitPos = { x: pos.x, y: pos.y, z: pos.z };
    lastSummitSyncAt = now;
  }
  const yawRad = summitParty?.character?.root?.rotation?.y ?? Math.PI;
  pinocOverlay.sync({
    visible: wantPinoc,
    camera,
    playerPos: pos,
    playerYawRad: yawRad,
    speedMps,
    dt: dt || 0.016,
  });
}
function draw() {
  if (!redrawPending) {
    redrawPending = true;
    requestAnimationFrame(() => {
      redrawPending = false;
      syncPinocSummit(0);
      renderer.render(scene, camera);
    });
  }
}
window.addEventListener("summit-redraw", draw);
const photographs = photoSector(scene, draw),
  finish = summitSnow.surfaceFinish(draw, photographs);
air.occludeClouds(photographs);
const pick = document.querySelector("#photo");
pick.onchange = () => {
  photographs.setMode(pick.value);
  if (standing) preset("eye");
};
function light(mode) {
  const [dir, color, strength, upper, lower, fill, haze] = modes[mode];
  air.uniforms.sunDir.value.fromArray(dir).normalize();
  sun.target.position.set(
    0,
    ["rope", "anchor", "eye", "follow"].includes(viewName) ? -1 : -105,
    ["rope", "anchor"].includes(viewName) ? 3 : 0,
  );
  sun.position
    .copy(air.uniforms.sunDir.value)
    .multiplyScalar(1550)
    .add(sun.target.position);
  sun.color.set(color);
  sun.intensity = strength;
  ambient.color.set(upper);
  ambient.groundColor.set(lower);
  ambient.intensity = fill;
  scene.fog.color.set(haze);
  air.uniforms.haze.value.set(haze);
  air.uniforms.warm.value =
    { dawn: 1, dusk: 1, alpenglow: 0.93, twilight: 0.55, clearing: 0.2 }[
      mode
    ] ?? 0;
  air.uniforms.cloudCover.value =
    { overcast: 1, veil: 0.72, clearing: 0.3 }[mode] ?? 0;
  air.uniforms.skyGain.value =
    { blue: 0.43, dusk: 0.81, twilight: 0.31, alpenglow: 0.85, clearing: 0.88 }[
      mode
    ] ?? 1;
  const visibility =
    { overcast: 0, blue: 0, twilight: 0, veil: 0.48 }[mode] ?? 1;
  air.uniforms.solarVisibility.value = visibility;
  air.uniforms.solarRadius.value = T.MathUtils.degToRad(
    { alpenglow: 1.65, dawn: 1.52, dusk: 1.52 }[mode] ?? 1.4,
  );
  air.uniforms.solarColor.value.setHex(color);
  document.querySelector("#face-sun").disabled =
    !visibility || !air.sky.visible;
  photographs.uniforms.grade.value.fromArray(
    {
      dawn: [1.06, 0.77, 0.74],
      dusk: [0.98, 0.68, 0.6],
      blue: [0.34, 0.47, 0.73],
      overcast: [0.89, 0.94, 1.01],
      noon: [1.08, 1.06, 1.01],
      alpenglow: [1.14, 0.73, 0.72],
      veil: [0.95, 0.98, 1.02],
      clearing: [1.1, 1.02, 0.91],
      twilight: [0.39, 0.36, 0.58],
    }[mode] ?? [1, 1, 1],
  );
  draw();
}
const presets = {
  anchor: [[0.21, 0.76, 0.84], [-0.755, 0.07, 1.68], 44],
  rope: [[-1.7, 1.42, 1.72], [-0.41, -0.43, 3.36], 48],
  ridge: [[30, 18, 344], [0, -25, 0], 38],
  massif: [[4730, 610, -5740], [80, -480, 900], 36],
  detail: [[10, 10, 23], [0, -2, 0], 48],
  route: [[930, 530, 1150], [75, -178, 450], 46],
};
let focus = new T.Vector3(),
  orbit = new T.Spherical(),
  standing = false,
  viewName = "ridge",
  routeOverlay = null,
  crown,
  peakHeading = null,
  stepFrame = 0;
const crownKeys = new Set();
const crownStick = { x: 0, y: 0 };
const followOrbit = new T.Spherical(3.8, 1.25, 0.2);
const crownControls = document.querySelector("#crown-controls");
const followButton = document.querySelector('[data-view="follow"]');
const viewControls = document.querySelector(".views");
const handButtons = Array.from(document.querySelectorAll("[data-rope-hand]"));
const crownProgress = document.querySelector("#crown-progress");
const crownLabels = {
  anchor: "到达雪桩 · 正在松绳",
  crown: "走向峰顶",
  done: "WASD / 摇杆",
};
function updateCrownControls() {
  if (!crown) return;
  const state = crown.details();
  for (const button of handButtons) {
    button.hidden = state.phase !== "rope";
    button.disabled = state.busy || state.nextHand !== button.dataset.ropeHand;
  }
  const label = crownLabels[state.phase] ?? `固定绳 ${state.pulls} / ${state.total}`;
  if (crownProgress.textContent !== label) crownProgress.textContent = label;
  document.querySelector("#crown-stick").hidden = !crown.reached;
  if (playable) {
    viewControls.hidden = !crown.reached;
    followButton.hidden = !crown.reached;
  }
}
function following() {
  return viewName === "follow" && Boolean(crown);
}
function update() {
  if (following()) {
    sun.target.position.set(
      crown.position.x,
      crown.position.y,
      crown.position.z,
    );
    sun.position
      .copy(air.uniforms.sunDir.value)
      .multiplyScalar(1550)
      .add(sun.target.position);
    followOnGround(
      camera,
      crown.cameraAnchor,
      orbit.theta,
      Math.PI / 2 - orbit.phi,
      orbit.radius,
      crown.surface,
    );
  } else if (standing) {
    camera.position.set(-0.25, 1.64, -0.65);
    camera.lookAt(new T.Vector3().setFromSpherical(orbit).add(camera.position));
  } else {
    camera.position.setFromSpherical(orbit).add(focus);
    camera.lookAt(focus);
  }
  camera.updateProjectionMatrix();
  photographs.positionForView(camera);
  draw();
}
function preset(name) {
  if (following()) followOrbit.copy(orbit);
  const close = name === "rope" || name === "anchor";
  const upper = name === "follow" || name === "eye";
  const shadowRange = close ? 4 : upper ? 12 : 420;
  const localShadow = close || upper;
  Object.assign(sun.shadow.camera, {
    left: -shadowRange,
    right: shadowRange,
    top: shadowRange,
    bottom: -shadowRange,
    near: localShadow ? 1525 : 2,
    far: localShadow ? 1575 : 3400,
  });
  sun.shadow.normalBias = localShadow ? 0.0015 : 0.42;
  sun.shadow.bias = localShadow ? -0.00004 : -0.00013;
  sun.shadow.camera.updateProjectionMatrix();
  sun.target.position.set(0, close || upper ? -1 : -105, close ? 4 : 0);
  sun.position
    .copy(air.uniforms.sunDir.value)
    .multiplyScalar(1550)
    .add(sun.target.position);
  viewName = name;
  standing = name === "eye";
  crownControls.hidden = !following() && !crown?.reached;
  crown?.show(following());
  if (!following()) {
    releaseCrownKeys();
  }
  photographs.setEnabled(true);
  if (following()) {
    orbit.copy(followOrbit);
    camera.fov = 51;
  } else if (standing) {
    orbit.set(
      1,
      Math.PI / 2 + 0.14,
      pick.value === "video" ? Math.PI - 0.36 : 0.04,
    );
    camera.fov = 45;
  } else {
    const [pos, target, fov] = presets[name];
    focus.fromArray(target);
    orbit.setFromVector3(new T.Vector3(...pos).sub(focus));
    camera.fov = fov;
  }
  if (routeOverlay) routeOverlay.visible = name === "route";
  document.querySelector("#caption").textContent = {
    follow: "",
    anchor: "雪桩固定点 · 连接环、绳眼与雪槽",
    rope: "绳索与雪面 · 拎起后松手",
    eye:
      playable
        ? "拖动环望群山"
        : pick.value === "banner"
        ? "Tim Mosedale · 峰顶摄影局部环景"
        : pick.value === "video"
          ? "峰顶实拍 · 拖动可环看 360°"
          : "峰顶回望南侧来路 · 三维地形",
    route: "橙线：南侧 OSM 路线 · 非实测足迹",
    ridge: "东南脊 · 航拍视角",
    massif: "从东北侧远眺珠峰与洛子峰",
    detail: "峰顶雪冠 · 近距离环绕",
  }[name];
  update();
  document
    .querySelectorAll("[data-view]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.view === name)),
    );
}
if (playable) {
  viewControls.hidden = true;
  followButton.textContent = "自由走动";
  document.querySelector('[data-view="eye"]').textContent = "环望群山";
  canvas.setAttribute("aria-label", "珠峰雪脊。用 WASD 或方向键移动，拖动环视。");
}
document
  .querySelectorAll("[data-view]")
  .forEach((b) => (b.onclick = () => {
    preset(b.dataset.view);
    if (following()) canvas.focus({ preventScroll: true });
  }));
document.querySelector("#lighting").onchange = (e) => light(e.target.value);
function faceSun() {
  if (journey.embedded && !crown?.reached) return;
  preset("eye");
  orbit.setFromVector3(air.uniforms.sunDir.value);
  orbit.phi += 0.085;
  update();
  document.querySelector("#caption").textContent = "峰顶望日 · 拖动可环视";
}
document.querySelector("#face-sun").onclick = faceSun;
document.querySelector("#sky").onchange = (e) => {
  air.sky.visible = e.target.checked;
  document.querySelector("#face-sun").disabled =
    !e.target.checked || !air.uniforms.solarVisibility.value;
  draw();
};
document.querySelector("#clouds").onchange = (e) => {
  air.clouds.visible = e.target.checked;
  draw();
};
document.querySelectorAll("[data-layer]").forEach(
  (input) =>
    (input.onchange = () => {
      const group = scene.getObjectByName(input.dataset.layer);
      if (group) group.visible = input.checked;
      draw();
    }),
);
new GLTFLoader().load(
  new URL("./everest-summit.glb", import.meta.url).href,
  ({ scene: model }) => {
    const tracks = playable || summitSnow.shapeSummitCrown ? summitTracks(model) : null;
    summitSnow.shapeSummitCrown?.(model.getObjectByName("Summit_Crown").geometry, tracks);
    model.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = !["Horizon", "Regional_Terrain"].includes(obj.name);
      obj.receiveShadow = true;
      const boundaries = {
        Summit_Crown: ["Everest_Massif", 240, 1600],
        Everest_Massif: ["Regional_Terrain", 1600, 7400],
        Regional_Terrain: ["Horizon", 7400, 82000],
        Horizon: ["Horizon", 82000, 82000],
      };
      if (boundaries[obj.name]) {
        const [next, r, q] = boundaries[obj.name];
        finish(
          obj.material,
          model.getObjectByName(next).material.map,
          r,
          q,
          obj.name === "Summit_Crown" ? snowImprints : null,
        );
      }
      if (obj.material.map)
        obj.material.map.anisotropy = Math.min(
          8,
          renderer.capabilities.getMaxAnisotropy(),
        );
    });
    scene.add(model);
    placeSummitClimber(model, draw, { traverse: playable })
      .then(async (party) => {
        summitParty = party;
        if (playable) {
          const { equipClimber } = await import("../journey/gear.js");
          const characterLight = createSummitCharacterLight(renderer, air.uniforms.sunDir.value);
          characterLight.apply(party.character.root);
          import("../../../assets/pinoc-avatar/pinoc-avatar-runtime.mjs").then(({ createPinocSceneOverlay, isPinocAvatarPreferred }) => {
            let allowAlpinePinoc = false;
            try { allowAlpinePinoc = window.localStorage?.getItem('mocklife.v3.everest_pinoc') === '1'; } catch {}
            if (!allowAlpinePinoc || !isPinocAvatarPreferred()) return;
            pinocOverlay = createPinocSceneOverlay(canvas.parentElement || document.body, {
              baseCanvas: canvas,
              tint: [0.92, 0.96, 1.0],
              tintStrength: 0.14,
              onReady: () => draw(),
              onFallback: () => {
                pinocOverlay = null;
                if (summitParty?.character?.root) summitParty.character.root.visible = following();
                draw();
              },
            });
          }).catch(() => {});
          window.addEventListener("pagehide", (event) => {
            if (!event.persisted) {
              pinocOverlay?.destroy();
              pinocOverlay = null;
              characterLight.dispose();
              snowImprints.dispose();
            }
          });
          crown = createCrownTraverse(
            {
              ...party,
              canExplore: createCrownExploration(party.surface),
              onFootstep(step) {
                snowImprints.stamp(step);
                journey.emit("contact", { kind: "snow-step", side: step.side });
              },
              onRegrip(side) {
                journey.emit("contact", { kind: "rope", side });
              },
            },
            scene,
            tracks,
            (progress) => {
              if (progress.phase === "crown") peakHeading = crown.headingToSummit;
              updateCrownControls();
              journey.emit("progress", progress);
            },
            (result) => {
              updateCrownControls();
              journey.emit("complete", result);
            },
            !filmTake && (!journey.embedded || query.get("arrived") === "1"),
          );
          journey.on("equip", (loadout) => {
            equipClimber(T, party.character.root, loadout, { stowed: true });
            characterLight.apply(party.character.root);
            draw();
          });
          updateCrownControls();
          if (!journey.cinema) preset("follow");
        }
        if (filmTake) window.routeFilm = { scene, renderer, camera, photographs, crown, actor: party.character, clouds: air.clouds };
        status.textContent = "";
        renderer.render(scene, camera);
        journey.emit("ready");
        if (crown) journey.emit("progress", crown.details());
      })
      .catch((error) => {
        console.error(error);
        status.textContent = "人物未加载，请刷新重试。";
        journey.emit("error", { message: status.textContent });
      });
    if (playable) {
      const ropes = model.getObjectByName("Summit_Details");
      braidedSheath(ropes, ropes.geometry.attributes.position.count / 16);
    } else {
      import("./rope-contact.js")
        .then((m) => m.summitRopes(model, draw))
        .then((sim) => {
          const button = document.querySelector("#pluck");
          button.disabled = false;
          button.onclick = () => {
            preset("rope");
            sim.pluck();
          };
          window.addEventListener("pagehide", () => sim.dispose(), {
            once: true,
          });
        })
        .catch((error) => {
          console.error("绳索模拟加载失败", error);
          document.querySelector("#pluck").textContent = "绳索模拟不可用";
        });
      document.querySelectorAll("[data-layer]").forEach((input) => input.onchange());
    }
    status.textContent = "正在安置登山者…";
    draw();
  },
  undefined,
  () => {
    status.textContent = "模型加载失败，请检查网络后刷新。";
    journey.emit("error", { message: status.textContent });
  },
);
function marker(text, point) {
  const label = document.createElement("canvas");
  label.width = 280;
  label.height = 72;
  const ctx = label.getContext("2d");
  ctx.fillStyle = "#152b3a";
  ctx.fillRect(1, 1, 278, 70);
  ctx.fillStyle = "white";
  ctx.font = "30px system-ui";
  ctx.textAlign = "center";
  ctx.fillText(text, 140, 47);
  const texture = new T.CanvasTexture(label);
  texture.colorSpace = T.SRGBColorSpace;
  const tag = new T.Sprite(
    new T.SpriteMaterial({ map: texture, depthTest: false }),
  );
  tag.scale.set(170, 44, 1);
  tag.position.set(point[0], point[1] + 65, point[2]);
  tag.renderOrder = 6;
  return tag;
}
if (!playable) fetch("./approach.json")
  .then((res) => {
    if (!res.ok) throw Error(res.status);
    return res.json();
  })
  .then(({ path, landmarks }) => {
    routeOverlay = new T.Group();
    const curve = new T.CurvePath();
    for (let i = 1; i < path.length; i++) {
      const point = (idx) =>
        new T.Vector3(...path[idx]).add(new T.Vector3(0, 2, 0));
      curve.add(new T.LineCurve3(point(i - 1), point(i)));
    }
    const tube = new T.Mesh(
      new T.TubeGeometry(curve, path.length, 2.1, 5, false),
      new T.MeshBasicMaterial({ color: 0xff983c }),
    );
    routeOverlay.add(
      tube,
      marker("珠峰 · 8849 m", landmarks["Mount Everest"]),
      marker("南峰 · 8749 m", landmarks["Everest South Peak"]),
      marker("洛子峰 · 8516 m", landmarks.Lhotse),
    );
    routeOverlay.visible = viewName === "route";
    scene.add(routeOverlay);
    draw();
  })
  .catch(() => (document.querySelector('[data-view="route"]').disabled = true));
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  update();
}
const pointers = new Map();
function turn(dx, dy) {
  peakHeading = null;
  orbit.theta -= dx * 0.0045;
  orbit.phi = T.MathUtils.clamp(
    orbit.phi - dy * 0.0045,
    0.06,
    standing ? 3.08 : 1.48,
  );
  update();
}
function zoom(scale) {
  if (standing) camera.fov = T.MathUtils.clamp(camera.fov * scale, 35, 92);
  else if (following())
    orbit.radius = T.MathUtils.clamp(orbit.radius * scale, 2, 7);
  else orbit.radius = T.MathUtils.clamp(orbit.radius * scale, 6, 13000);
  update();
}
canvas.onpointerdown = (e) => {
  canvas.focus();
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
};
canvas.onpointermove = (e) => {
  const old = pointers.get(e.pointerId);
  if (!old) return;
  const pair = [...pointers].find(([id]) => id !== e.pointerId)?.[1];
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (!pair) turn(e.clientX - old[0], e.clientY - old[1]);
  else
    zoom(
      Math.max(1, Math.hypot(old[0] - pair[0], old[1] - pair[1])) /
        Math.max(1, Math.hypot(e.clientX - pair[0], e.clientY - pair[1])),
    );
};
canvas.onlostpointercapture = (e) => pointers.delete(e.pointerId);
canvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    zoom(Math.exp(T.MathUtils.clamp(e.deltaY, -120, 120) * 0.0013));
  },
  { passive: false },
);
canvas.onkeydown = (e) => {
  if (crown && Object.hasOwn(walkKeys, e.code)) return;
  const action = {
    ArrowLeft: () => turn(12, 0),
    ArrowRight: () => turn(-12, 0),
    ArrowUp: () => turn(0, 12),
    ArrowDown: () => turn(0, -12),
    "+": () => zoom(0.85),
    "=": () => zoom(0.85),
    "-": () => zoom(1.17),
  }[e.key];
  if (action) {
    e.preventDefault();
    action();
  }
};
const stick = document.querySelector("#crown-stick");
function releaseStick() {
  crownStick.x = crownStick.y = 0;
  stick.firstElementChild.style.transform = "";
}
function releaseCrownKeys() {
  crownKeys.clear();
  releaseStick();
}
function walkKey(code, down, repeat) {
  if (!Object.hasOwn(walkKeys, code)) return false;
  if (!down) return crownKeys.delete(code);
  if (!crown || journey.cinema) return false;
  if (!following()) {
    if (!crown.reached) return false;
    preset("follow");
  }
  if (crown.details().phase === "rope") {
    if (!repeat && ["KeyA", "ArrowLeft"].includes(code)) pullRope("Left");
    if (!repeat && ["KeyD", "ArrowRight"].includes(code)) pullRope("Right");
  } else {
    crownKeys.add(code);
    startCrownFrames();
  }
  return true;
}
window.addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (document.activeElement?.matches("input, select, textarea, [contenteditable=true]")) return;
  if (walkKey(event.code, true, event.repeat)) {
    event.preventDefault();
    if (document.activeElement !== canvas) canvas.focus({ preventScroll: true });
  }
});
window.addEventListener("keyup", (event) => walkKey(event.code, false));
window.addEventListener("blur", releaseCrownKeys);
let stickPointer = null;
function moveStick(event) {
  if (event.pointerId !== stickPointer) return;
  const bounds = stick.getBoundingClientRect();
  const x =
    (event.clientX - bounds.left - bounds.width / 2) / (bounds.width * 0.32);
  const y =
    (event.clientY - bounds.top - bounds.height / 2) / (bounds.height * 0.32);
  const magnitude = Math.max(1, Math.hypot(x, y));
  crownStick.x = x / magnitude;
  crownStick.y = y / magnitude;
  stick.firstElementChild.style.transform = `translate(${crownStick.x * 22}px,${crownStick.y * 22}px)`;
  startCrownFrames();
}
stick.onpointerdown = (event) => {
  event.preventDefault();
  if (!following() && crown?.reached) preset("follow");
  stickPointer = event.pointerId;
  stick.setPointerCapture(stickPointer);
  moveStick(event);
};
stick.onpointermove = moveStick;
stick.onlostpointercapture = () => {
  stickPointer = null;
  releaseStick();
};
journey.on("resume", () => { if (crown?.active) startCrownFrames(); });
function startCrownFrames() {
  if (stepFrame) return;
  let previous = performance.now();
  function step(now) {
    stepFrame = 0;
    if (!following() || journey.cinema || journey.paused || document.hidden) return;
    const dt = Math.min(0.05, (now - previous) / 1000);
    previous = now;
    let cameraTurned = false;
    if (peakHeading !== null) {
      const delta = T.MathUtils.euclideanModulo(peakHeading - orbit.theta + Math.PI, 2 * Math.PI) - Math.PI;
      orbit.theta = T.MathUtils.damp(orbit.theta, orbit.theta + delta, 5, dt);
      cameraTurned = true;
      if (Math.abs(delta) < 0.02) peakHeading = null;
    }
    const [side, forward] = walkingInput(crownKeys, crownStick);
    const moved = crown.update(
      dt,
      -Math.sin(orbit.theta) * forward + Math.cos(orbit.theta) * side,
      -Math.cos(orbit.theta) * forward - Math.sin(orbit.theta) * side,
    );
    updateCrownControls();
    if (moved || cameraTurned) update();
    if (side || forward || crown.active || moved || cameraTurned)
      stepFrame = requestAnimationFrame(step);
  }
  stepFrame = requestAnimationFrame(step);
}
function pullRope(hand) {
  if (crown?.pull(hand)) {
    canvas.focus();
    startCrownFrames();
  }
}
for (const button of handButtons)
  button.onclick = () => pullRope(button.dataset.ropeHand);
document.querySelector("#snapshot").onclick = () => {
  renderer.render(scene, camera);
  canvas.toBlob(
    (blob) => {
      if (!blob) return;
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `everest-${viewName}.jpg`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    },
    "image/jpeg",
    0.94,
  );
};
const initial = query.get("view");
let shotProgress = 0;
journey.on("shot", ({ id, progress }) => {
  if (id === "summit-ridge" && crown) {
    const elapsed = T.MathUtils.clamp(
      (progress - shotProgress) * 4,
      0.001,
      0.06,
    );
    shotProgress = progress;
    const point = crown.poseOnRidge(progress, elapsed);
    camera.position.set(
      point.x + 2.6 - 0.76 * progress,
      point.y + 1.67,
      point.z + 2.9 - 0.75 * progress,
    );
    camera.fov = 53;
    camera.updateProjectionMatrix();
    camera.lookAt(point.x, point.y + 1.1, point.z - 0.92);
    photographs.positionForView(camera);
    draw();
    return;
  }
  if (id !== "summit-arrival") return;
  const angle = T.MathUtils.lerp(Math.PI - 0.67, Math.PI - 0.3, progress);
  camera.position.set(-0.48 + progress * 0.29, 1.37 + progress * 0.25, -0.6);
  const direction = new T.Vector3().setFromSpherical(
    new T.Spherical(1, Math.PI / 2 + 0.19 - 0.12 * progress, angle),
  );
  camera.fov = 49;
  camera.updateProjectionMatrix();
  camera.lookAt(direction.add(camera.position));
  photographs.positionForView(camera);
  draw();
});
journey.on("play", () => {
  crown?.restore();
  preset(crown ? "follow" : "eye");
  if (crown) journey.emit("progress", crown.details());
});
journey.on("walk-focus", () => {
  if (crown) canvas.focus({ preventScroll: true });
});
journey.on("walk-input", ({ code, down, repeat } = {}) => walkKey(code, down, repeat));
journey.on("walk-reset", releaseCrownKeys);
journey.on("cinema", () => {
  crown?.show(false);
  releaseCrownKeys();
  shotProgress = 0;
});
window.addEventListener("resize", resize);
preset(Object.hasOwn(presets, initial) ? initial : "eye");
const lighting = document.querySelector("#lighting");
const requestedLight = playable ? "day" : query.get("light");
lighting.value = Object.hasOwn(modes, requestedLight) ? requestedLight : "day";
light(lighting.value);
if (initial === "sun" && air.uniforms.solarVisibility.value > 0) faceSun();
resize();
