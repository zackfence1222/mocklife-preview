import { mountGlobe } from "./world/globe-viewer.mjs";
import { createEquipmentSnapshot, mountWardrobe } from "./gear.js";
import { chapters, sceneTitles, sceneUrl, stops } from "./route.js?v=expedition-portrait-2";
import { walkKeys } from "../shared/ground-walk.js";
import { createExpeditionAudio } from "./expedition-audio.js?v=web-audio";

const byId = (id) => document.getElementById(id);
const origin = location.origin;
const embedded = window.parent !== window && new URLSearchParams(location.search).get("embedded") === "1";
document.body.classList.toggle("from-atlas", embedded);
const storageKey = "mocklife-everest-journey-v3";
const defaults = createEquipmentSnapshot("warm");
let saved = null;
try {
  const checkpoint = JSON.parse(localStorage.getItem(storageKey));
  if (stops.includes(checkpoint?.stage)) {
    saved = {
      stage: checkpoint.stage,
      loadout: createEquipmentSnapshot(checkpoint.loadout),
      finished: checkpoint.finished === true,
    };
  }
} catch {}
let stage = "world";
let loadout = defaults;
let live = null;
let next = null;
let cinematic = null;
let globe = null;
let readyDeparture = false;
let trialDone = false;
let runtimeIssue = "";

function save(nextStage = stage) {
  if (!stops.includes(nextStage)) return;
  saved = { stage: nextStage, loadout, finished: trialDone };
  try {
    localStorage.setItem(storageKey, JSON.stringify(saved));
  } catch {}
}

function send(frame, event, detail = {}) {
  frame?.element.contentWindow?.postMessage(
    { type: "everest-journey", event, ...detail },
    origin,
  );
}

function mount(scene, finished = false, heldForMovie = false) {
  const element = document.createElement("iframe");
  const frame = { scene, element, ready: false };
  element.title = sceneTitles[scene];
  element.dataset.staged = "";
  element.inert = true;
  element.src = sceneUrl(scene, heldForMovie, finished);
  element.addEventListener("load", () => send(frame, "equip", { loadout }));
  byId("views").append(element);
  return frame;
}

function showFrame(frame) {
  for (const candidate of [live, next]) {
    if (!candidate) continue;
    candidate.element.toggleAttribute("data-staged", candidate !== frame);
    candidate.element.inert = Boolean(cinematic) || candidate !== frame;
  }
}

function remove(frame) {
  frame?.element.remove();
}
function enter(scene, finished = false) {
  releaseGlobe();
  stage = scene;
  sound.setScene(scene);
  runtimeIssue = "";
  readyDeparture = false;
  trialDone = finished;
  byId("globe").hidden = true;
  byId("arrival").hidden = true;
  if (!live || live.scene !== scene) {
    remove(live);
    live = mount(scene, finished);
  }
  showFrame(live);
  save();
  setGear(false);
  if (scene === "camp") wardrobe.setLoadout(loadout);
  render();
}

const wardrobe = mountWardrobe(byId("gear"), {
  loadout,
  onChange(value) {
    loadout = value;
    if (stage === "camp") save();
    send(live, "equip", { loadout });
  },
  onClose() {
    setGear(false);
    render();
  },
  onDepart(value) {
    if (stage !== "camp" || cinematic) return;
    loadout = value;
    save();
    send(live, "equip", { loadout });
    setGear(false);
    if (live?.ready) begin("camp-icefall", "trail");
    else readyDeparture = true;
    render();
  },
});

function setGear(open) {
  const panel = byId("gear");
  if (open === !panel.hidden) return;
  panel.hidden = !open;
  document.body.classList.toggle("fitting", open);
  panel.querySelector("details").open = false;
  send(live, "wardrobe", { detail: { open } });
}

function action(text, handler, primary = false) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.classList.toggle("primary", primary);
  button.onclick = handler;
  return button;
}

function render() {
  document.body.dataset.stage = stage;
  const atJunction = stage === "trail" && live?.ready && !runtimeIssue;
  byId("junction").hidden = !atJunction;
  byId("junction").inert = Boolean(cinematic);
  for (const stop of byId("route").children) {
    const progress = ["world", "camp", "trail", "branch", "summit"];
    const step = progress.indexOf(stop.dataset.stop);
    const current = progress.indexOf(
      stage === "bridge" || stage === "climb" ? "branch" : stage,
    );
    if (step === current) stop.setAttribute("aria-current", "step");
    else stop.removeAttribute("aria-current");
    stop.classList.toggle("visited", step < current);
  }
  const status = byId("status-card");
  const busy = stage !== "world" && !live?.ready && !cinematic;
  status.textContent = runtimeIssue || (busy ? "正在载入场景…" : "");
  status.hidden = !status.textContent || !byId("gear").hidden;
  const panel = byId("scene-actions");
  const buttons = byId("stage-buttons");
  buttons.replaceChildren();
  panel.hidden =
    stage === "world" || Boolean(cinematic) || !byId("gear").hidden || busy;
  if (runtimeIssue && !cinematic) {
    panel.hidden = false;
    byId("stage-title").textContent = "场景加载中断";
    byId("stage-copy").textContent = "可以重新载入当前阶段。";
    buttons.append(
      action(
        "重新载入",
        () => {
          remove(live);
          live = null;
          enter(stage, trialDone);
        },
        true,
      ),
    );
    return;
  }
  if (panel.hidden) return;
  if (stage === "camp") {
    const openGear = () => {
      if (embedded) {
        window.parent.postMessage({ type: "mocklife-scene-visit:open-wardrobe", loadout }, origin);
        return;
      }
      setGear(true);
      render();
    };
    byId("stage-title").textContent = "大本营";
    byId("stage-copy").textContent = loadout
      ? "可在营地自由漫步观察经幡与山谷，或直接按当前配装出发。"
      : "控制登山者探索营地。配装后出发前往冰瀑。";
    if (embedded && loadout) {
      buttons.append(
        action("出发前往冰瀑", () => begin("camp-icefall", "trail"), true),
        action("调整装备", openGear, false),
      );
    } else {
      buttons.append(
        action("选择装备", openGear, true),
      );
    }
  } else if (stage === "trail") {
    panel.hidden = true;
  } else if (stage === "bridge" || stage === "climb") {
    byId("stage-title").textContent = trialDone
      ? "挑战完成"
      : sceneTitles[stage];
    byId("stage-copy").textContent = trialDone
      ? "你已通过所选路线。沿雪脊向峰顶出发。"
      : stage === "bridge"
        ? "跟着踏步经过冰缝，抵达对岸。"
        : "交替抓点，抬升身体，完成三段冰壁。";
    if (trialDone)
      buttons.append(
        action("继续冲顶", () => begin(`${stage}-summit`, "summit"), true),
      );
    else panel.hidden = true;
  } else {
    panel.hidden = !trialDone;
    byId("stage-title").textContent = "成功登顶";
    byId("stage-copy").textContent = "海拔 8,848.86 米";
  }
}

const players = ["shot-video", "shot-video-next"].map((id) => ({
  element: byId(id), index: -1, revision: 0, buffered: null, resumePlayback: false,
  hasSound: false,
}));
const soundToggle = byId("sound-toggle");
const soundKey = "mocklife-everest-muted";
let muted = false;
try { muted = localStorage.getItem(soundKey) === "1"; } catch {}
const sound = createExpeditionAudio({
  muted,
  onMuteChange(value) {
    soundToggle.setAttribute("aria-checked", String(!value));
    for (const slot of players) slot.element.muted = value || !slot.hasSound;
    try { localStorage.setItem(soundKey, value ? "1" : "0"); } catch {}
  },
});
soundToggle.setAttribute("aria-checked", String(!muted));
soundToggle.onclick = () => {
  sound.unlock();
  sound.setMuted(!sound.muted);
};
function unlockSound(event) {
  if (event.isTrusted) sound.unlock();
}
document.addEventListener("click", unlockSound, true);
document.addEventListener("keydown", unlockSound, true);

const heldFrame = byId("cinema-hold");
const cinemaPanel = byId("cinema");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
let lastFocus;
const progressBar = document.querySelector(".cinema-track i");
const dissolveSeconds = 0.48;
function readClips() {
  return fetch("./films.json", { cache: "no-cache" })
    .then((response) => {
      if (!response.ok) throw Error("过场索引未能载入");
      return response.json();
    })
    .catch(() => ({}));
}
function isLocalFilm(clip) { return typeof clip?.src === "string" && /^media\/[\w.-]+\.mp4$/.test(clip.src); }
function pausedCinema() {
  return document.hidden || byId("menu").open;
}
function alive(state) {
  return cinematic === state && !state.mediaAbort.signal.aborted;
}
function clearSlot(slot) {
  const video = slot.element;
  slot.revision++;
  slot.index = -1;
  slot.buffered = null;
  slot.resumePlayback = false;
  slot.failed = false;
  slot.hasSound = false;
  video.onended = video.onerror = video.onplaying = video.ontimeupdate = null;
  video.pause();
  video.muted = true;
  video.style.opacity = "0";
  video.style.zIndex = "-2";
  video.removeAttribute("src");
  video.load();
}
function stopFilms() {
  document.querySelectorAll(".review-handoff").forEach(node => node.remove());
  if (cinematic) {
    cinematic.mediaAbort.abort();
    cinematic.playGesture?.(); cinematic.playGesture = null;
    cinematic.animations.forEach((animation) => animation.cancel());
    cinematic.resumeWaiters.forEach((resolve) => resolve(false));
    cinematic.resumeWaiters.clear();
  }
  players.forEach(clearSlot);
  sound.setFilm({ active: false });
  heldFrame.hidden = true;
  heldFrame.width = heldFrame.height = 1;
  byId("cinema-play").hidden = true;
  cinemaPanel.style.opacity = "1";
  document.body.classList.remove("cinematic-active");
}
function waitResumed(state) {
  if (!alive(state)) return Promise.resolve(false);
  if (!pausedCinema()) return Promise.resolve(true);
  return new Promise((resolve) => state.resumeWaiters.add(resolve));
}
function waitMedia(state, slot, event, test, timeout = 14000) {
  if (test()) return Promise.resolve(true);
  return new Promise((resolve) => {
    let elapsed = 0;
    const video = slot.element, revision = slot.revision;
    const finish = (result) => {
      clearInterval(timer);
      video.removeEventListener(event, ready);
      video.removeEventListener("error", failed);
      state.mediaAbort.signal.removeEventListener("abort", failed);
      resolve(result && alive(state) && slot.revision === revision);
    };
    const ready = () => { if (test()) finish(true); };
    const failed = () => finish(false);
    const timer = setInterval(() => {
      if (!alive(state) || slot.revision !== revision) finish(false);
      else if (!pausedCinema() && (elapsed += 250) >= timeout) finish(false);
    }, 250);
    video.addEventListener(event, ready);
    video.addEventListener("error", failed);
    state.mediaAbort.signal.addEventListener("abort", failed, { once: true });
  });
}
function bufferShot(state, slot, index) {
  if (slot.index === index && slot.buffered) return slot.buffered;
  clearSlot(slot);
  const shot = state.clips[index];
  if (!shot) return Promise.resolve(false);
  slot.index = index;
  slot.hasSound = Boolean(shot.audio?.codec);
  slot.element.src = shot.src;
  slot.element.preload = "auto";
  // A transparent displayed element can decode on mobile while the old video
  // remains fully visible; hidden/display:none is deliberately not used.
  slot.element.load();
  slot.buffered = waitMedia(state, slot, "loadeddata", () => slot.element.readyState >= 2);
  return slot.buffered;
}
function retain(video) {
  if (video.readyState < 2 || !video.videoWidth) return;
  const scale = Math.min(1, 1920 / video.videoWidth);
  const width = Math.round(video.videoWidth * scale), height = Math.round(video.videoHeight * scale);
  if (heldFrame.width !== width || heldFrame.height !== height) {
    heldFrame.width = width; heldFrame.height = height;
  }
  try {
    heldFrame.getContext("2d").drawImage(video, 0, 0, width, height);
    heldFrame.hidden = false;
  } catch {}
}
async function fade(state, element, from, to, milliseconds) {
  if (cinematic !== state) return false;
  element.style.opacity = String(from);
  if (reduceMotion.matches || !milliseconds) {
    if (pausedCinema()) {
      const resumed = await new Promise((resolve) => state.resumeWaiters.add(resolve));
      if (!resumed || cinematic !== state) return false;
    }
    element.style.opacity = String(to);
    return true;
  }
  const animation = element.animate([{ opacity: from }, { opacity: to }], {
    duration: milliseconds, easing: "ease-in-out", fill: "forwards",
  });
  state.animations.add(animation);
  if (pausedCinema()) animation.pause();
  try { await animation.finished; } catch { return false; }
  finally { state.animations.delete(animation); }
  element.style.opacity = String(to);
  animation.cancel();
  return cinematic === state;
}
async function firstFrame(state, slot) {
  while (alive(state)) {
    if (!await waitResumed(state)) return false;
    slot.element.muted = sound.muted || !slot.hasSound;
    try { await slot.element.play(); }
    catch (error) {
      if (!alive(state)) return false;
      if (pausedCinema()) continue;
      if (error.name === "NotAllowedError") {
        byId("cinema-play").hidden = false;
        await new Promise((resolve) => { state.playGesture = resolve; });
        if (!alive(state)) return false;
        continue;
      }
      return false;
    }
    if (!alive(state)) return false;
    if (pausedCinema()) { slot.element.pause(); continue; }
    if (!slot.element.requestVideoFrameCallback) {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return alive(state) && slot.element.readyState >= 2;
    }
    return new Promise((resolve) => {
      const video = slot.element;
      let elapsed = 0, frameId;
      const finish = (ok) => {
        clearInterval(timer);
        if (frameId !== undefined) video.cancelVideoFrameCallback?.(frameId);
        video.removeEventListener("error", failed);
        state.mediaAbort.signal.removeEventListener("abort", failed);
        resolve(ok && alive(state));
      };
      const failed = () => finish(false);
      const timer = setInterval(() => {
        if (!pausedCinema() && (elapsed += 250) >= 14000) finish(false);
      }, 250);
      video.addEventListener("error", failed);
      state.mediaAbort.signal.addEventListener("abort", failed, { once: true });
      frameId = video.requestVideoFrameCallback(() => finish(true));
    });
  }
  return false;
}
function prepareNext(state) {
  if (cinematic === state && state.destination && !next)
    next = mount(state.destination, false, true);
}
function begin(name, destination = null, fromWorld = false) {
  if (cinematic || (!fromWorld && !live?.ready) || (fromWorld && stage !== "world")) return;
  const state = {
    name, destination, fromWorld, index: -1, clips: [], waiting: false,
    active: null, incoming: null, transitioning: false, revealing: false,
    mediaAbort: new AbortController(), animations: new Set(), resumeWaiters: new Set(),
  };
  cinematic = state;
  cinemaPanel.dataset.reviewChapter = state.name;
  lastFocus = document.activeElement;
  showFrame(live);
  cinemaPanel.hidden = false;
  cinemaPanel.style.opacity = "1";
  document.body.classList.add("cinematic-active");
  byId("arrival").hidden = true;
  setGear(false);
  byId("shot-chapter").textContent = chapters[name].title;
  byId("shot-title").textContent = "";
  progressBar.style.transform = "scaleX(0)";
  byId("skip").focus({ preventScroll: true });
  render();
  readClips().then((manifest) => {
    if (!alive(state) || state.waiting) return;
    state.clips = chapters[name].shots.flatMap((shot) =>
      isLocalFilm(manifest[shot.id]) ? [{ ...shot, ...manifest[shot.id] }] : []);
    if (!state.clips.length) { finishCinematic(state); return; }
    bufferShot(state, players[0], 0);
    if (state.clips.length > 1) bufferShot(state, players[1], 1);
    activateShot(state, 0, players[0]);
  });
}
async function activateShot(state, index, slot) {
  if (!alive(state) || state.waiting) return;
  state.transitioning = true;
  state.incoming = slot;
  const loaded = await bufferShot(state, slot, index);
  if (!alive(state) || state.waiting) return;
  if (loaded) sound.setFilm({ active: true, muxed: slot.hasSound });
  const painted = loaded && await firstFrame(state, slot);
  if (!alive(state) || state.waiting) return;
  if (!painted) {
    if (index + 1 < state.clips.length) {
      const prepared = players.find((player) => player !== state.active && player.index === index + 1) || slot;
      activateShot(state, index + 1, prepared);
    }
    else finishCinematic(state);
    return;
  }
  if (!await waitResumed(state)) return;
  const outgoing = state.active;
  if (outgoing) {
    retain(outgoing.element);
    outgoing.element.onended = outgoing.element.onerror = outgoing.element.ontimeupdate = null;
  }
  slot.element.style.zIndex = "-1";
  state.active = slot;
  state.incoming = null;
  state.index = index;
  byId("shot-title").textContent = state.clips[index].title;
  byId("cinema-play").hidden = true;
  prepareNext(state);
  bridgeHandoff(state, slot);
  slot.element.ontimeupdate = () => {
    if (!alive(state) || state.active !== slot || state.waiting) return;
    const video = slot.element, fraction = Number.isFinite(video.duration) && video.duration > 0 ? video.currentTime / video.duration : 0;
    progressBar.style.transform = `scaleX(${(index + fraction) / state.clips.length})`;
    if (!state.transitioning) retain(video);
    if (index + 1 < state.clips.length && !state.transitioning &&
      video.duration - video.currentTime <= (reduceMotion.matches ? .04 : dissolveSeconds)) advanceShot(state, slot);
  };
  slot.element.onended = () => advanceShot(state, slot);
  slot.element.onerror = () => {
    // The retained frame stays visible if a decoder/network error invalidates video.
    slot.failed = true;
    slot.element.style.opacity = "0";
    advanceShot(state, slot);
  };
  if (!await fade(state, slot.element, 0, 1, dissolveSeconds * 1000)) return;
  if (!alive(state) || state.waiting) return;
  if (slot.failed) {
    slot.element.style.opacity = "0";
    state.active = outgoing;
    if (outgoing) outgoing.element.style.opacity = "1";
    state.transitioning = false;
    if (index + 1 < state.clips.length) activateShot(state, index + 1, slot);
    else finishCinematic(state);
    return;
  }
  if (outgoing && outgoing !== slot) clearSlot(outgoing);
  slot.element.style.zIndex = "-2";
  retain(slot.element);
  state.transitioning = false;
  // Release the globe only after an opaque decoded frame covers it; keep a live
  // source scene available until destination handoff or a recoverable load failure.
  if (state.fromWorld) { releaseGlobe(); byId("globe").hidden = true; }
  if (index + 1 < state.clips.length) {
    const standby = players.find((player) => player !== slot);
    bufferShot(state, standby, index + 1);
  }
  if (slot.element.ended) advanceShot(state, slot);
}
function advanceShot(state, slot) {
  if (!alive(state) || state.waiting || state.transitioning || state.active !== slot) return;
  if (state.index + 1 >= state.clips.length) { finishCinematic(state); return; }
  const standby = players.find((player) => player !== slot);
  activateShot(state, state.index + 1, standby);
}
function finishCinematic(state) {
  if (cinematic !== state || state.revealing) return;
  state.waiting = true;
  state.mediaAbort.abort();
  state.playGesture?.(); state.playGesture = null;
  state.resumeWaiters.forEach((resolve) => resolve(false)); state.resumeWaiters.clear();
  // Cancel an in-progress dissolve at its current visible frame, not at opacity 0.
  for (const animation of state.animations) {
    const element = animation.effect?.target;
    if (element) element.style.opacity = getComputedStyle(element).opacity;
    animation.cancel();
  }
  state.animations.clear();
  players.forEach(({ element }) => { element.pause(); element.onended = element.onerror = element.ontimeupdate = null; });
  if (state.active && !state.active.failed) {
    retain(state.active.element); state.active.element.style.opacity = "1";
  }
  prepareNext(state);
  if (state.destination && !next?.ready) {
    byId("shot-title").textContent = `正在进入${sceneTitles[state.destination]}…`;
    return;
  }
  state.revealing = true;
  if (state.destination) {
    const previous = live;
    live = next;
    next = null;
    enter(state.destination);
    // A staged game is paused behind the movie, including during long menus or
    // buffering. Activate only the loaded destination, never a legacy film path.
    send(live, "play");
    if (stage === "trail") send(live, "junction");
    if (previous !== live) remove(previous);
  }
  fade(state, cinemaPanel, 1, 0, state.name === "junction-bridge" ? 0 : 420).then((finished) => {
    if (!finished || cinematic !== state) return;
    stopFilms();
    cinematic = null;
    cinemaPanel.hidden = true;
    showFrame(live);
    render();
    if (stage === "trail") {
      byId("choose-bridge").focus({ preventScroll: true });
    } else if (stage === "summit") send(live, "walk-focus");
    else live?.element.focus();
  });
}
function pauseCinema() {
  if (!cinematic) return;
  for (const slot of players) {
    slot.resumePlayback ||= !slot.element.paused && !slot.element.ended;
    slot.element.pause();
  }
  cinematic.animations.forEach((animation) => animation.pause());
}
function resumeCinema() {
  const state = cinematic;
  if (!state || pausedCinema()) return;
  state.animations.forEach((animation) => animation.play());
  state.resumeWaiters.forEach((resolve) => resolve(true)); state.resumeWaiters.clear();
  if (!state.waiting && !state.revealing) for (const slot of players) {
    if (slot.resumePlayback) slot.element.play().catch(() => {});
    slot.resumePlayback = false;
  }
}
byId("cinema-play").onclick = () => {
  const state = cinematic;
  if (!state?.incoming) return;
  state.incoming.element.play().then(() => {
    byId("cinema-play").hidden = true;
    state.playGesture?.(); state.playGesture = null;
  }).catch(() => {});
};
document.addEventListener("visibilitychange", () => document.hidden ? pauseCinema() : resumeCinema());

window.addEventListener("message", (message) => {
  const data = message.data;
  if (
    embedded &&
    message.origin === origin &&
    message.source === window.parent &&
    data?.type === "mocklife-scene-visit:equip"
  ) {
    try {
      loadout = createEquipmentSnapshot(data.loadout);
      wardrobe.setLoadout(loadout);
      if (stage === "camp") save();
      send(live, "equip", { loadout });
      setGear(false);
      if (data.depart && stage === "camp" && !cinematic) {
        if (live?.ready) begin("camp-icefall", "trail");
        else readyDeparture = true;
      }
      render();
    } catch {}
    return;
  }
  if (message.origin !== origin || data?.type !== "everest-scene") return;
  const frame = [live, next].find(
    (candidate) => candidate?.element.contentWindow === message.source,
  );
  if (!frame || frame.scene !== data.scene) return;
  if (data.event === "ready") {
    frame.ready = true;
    send(frame, "equip", { loadout });
    if (cinematic?.waiting && frame === next) finishCinematic(cinematic);
    else if (
      frame === live &&
      stage === "camp" &&
      readyDeparture &&
      !cinematic
    ) {
      readyDeparture = false;
      begin("camp-icefall", "trail");
    } else if (frame === live && stage === "trail" && !cinematic)
      send(frame, "junction");
    else if (frame === live && stage === "summit" && !cinematic)
      send(frame, "walk-focus");
    render();
  }
  if (data.event === "error") {
    const problem = data.detail?.message || "场景资源未能载入。";
    runtimeIssue = problem;
    if (cinematic) {
      const destination = cinematic.fromWorld ? cinematic.destination : null;
      let still = "";
      if (!heldFrame.hidden) {
        try { still = `url(${heldFrame.toDataURL("image/jpeg", .9)})`; } catch {}
      }
      stopFilms();
      remove(next);
      next = null;
      cinematic = null;
      byId("views").style.backgroundImage = still;
      if (destination) {
        stage = destination;
        releaseGlobe();
        byId("globe").hidden = true;
      }
      byId("cinema").hidden = true;
      showFrame(live);
      lastFocus?.focus({ preventScroll: true });
    }
    render();
  }
  if (frame !== live || cinematic) return;
  if (data.event === "contact") {
    const kind = data.detail?.kind;
    sound.contact(kind === "snow-step" ? "snow" : kind);
    return;
  }
  const reachedCrown = stage === "summit" && data.detail?.reachedCrown === true;
  if (
    data.event === "complete" &&
    !trialDone &&
    (stage === "bridge" || stage === "climb" || reachedCrown)
  ) {
    trialDone = true;
    save();
    if (stage === "summit") begin("summit-finish");
    render();
  }
});

function world() {
  sound.setScene("world");
  stopFilms();
  remove(live);
  remove(next);
  live = next = cinematic = null;
  byId("views").style.backgroundImage = embedded ? 'url("./media/camp-entry.webp")' : "";
  runtimeIssue = "";
  stage = "world";
  setGear(false);
  byId("cinema").hidden = true;
  byId("globe").hidden = embedded;
  byId("arrival").hidden = false;
  byId("resume").hidden = !saved;
  byId("enter").textContent = saved ? "重新开始" : "进入珠峰大本营";
  byId("enter").classList.toggle("primary", !saved);
  byId("enter").classList.toggle("secondary", Boolean(saved));
  if (!embedded) ensureGlobe();
  render();
}

function startJourney() {
  if (stage !== "world" || cinematic) return;
  loadout = defaults;
  trialDone = false;
  runtimeIssue = "";
  begin("world-camp", "camp", true);
}
byId("enter").onclick = startJourney;
byId("resume").onclick = () => {
  if (saved) {
    loadout = saved.loadout;
    enter(saved.stage, saved.finished);
  }
};
byId("skip").onclick = () => {
  if (cinematic) finishCinematic(cinematic);
};
byId("choose-bridge").onclick = () => begin("junction-bridge", "bridge");
byId("choose-climb").onclick = () => begin("junction-climb", "climb");
const menu = byId("menu");
if (embedded) menu.querySelector("h2").after(byId("route"));
function syncScenePause() {
  const paused = document.hidden || menu.open;
  if (live) send(live, paused ? "pause" : "resume");
}
document.addEventListener("visibilitychange", syncScenePause);
function summitControlsReady() {
  return stage === "summit" && live?.ready && !cinematic && !menu.open;
}
function forwardSummitInput(event) {
  if (!summitControlsReady() || !Object.hasOwn(walkKeys, event.code)) return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.target?.closest?.("input, select, textarea, [contenteditable=true]")) return;
  event.preventDefault();
  send(live, "walk-input", {
    detail: { code: event.code, down: event.type === "keydown", repeat: event.repeat },
  });
}
function resetSummitInput() {
  if (stage === "summit") send(live, "walk-reset");
}
window.addEventListener("keydown", forwardSummitInput);
window.addEventListener("keyup", forwardSummitInput);
window.addEventListener("blur", resetSummitInput);
byId("journey-menu").onclick = () => {
  resetSummitInput();
  pauseCinema();
  sound.pause();
  menu.showModal();
  syncScenePause();
};
if (embedded) {
  byId("return-world").textContent = new URLSearchParams(location.search).get("from") === "story" ? "返回故事" : "返回地点";
  byId("return-world").onclick = () => window.parent.postMessage({type: "mocklife-scene-visit:back"}, origin);
} else {
  byId("return-world").onclick = world;
}
menu.addEventListener("close", () => {
  syncScenePause();
  resumeCinema();
  sound.resume();
  if (summitControlsReady()) send(live, "walk-focus");
});
const globeOptions = {
  points: [
    {
      id: "everest",
      name: "珠穆朗玛峰",
      label: "珠穆朗玛峰",
      lat: 27.9881,
      lon: 86.925,
      country: "NP",
      region: "asia",
      playable: true,
    },
  ],
  hasPassport: true,
  selectedId: "everest",
  onSelect: startJourney,
  onNear: ({ lat, lon }) => {
    if (stage === "world" && Math.hypot(lat - 27.9881, lon - 86.925) < 10)
      startJourney();
  },
};
function releaseGlobe() {
  globe?.destroy();
  globe = null;
}
function ensureGlobe() {
  if (globe) return;
  mountGlobe(byId("globe"), globeOptions).then((controller) => {
    if (stage === "world") globe = controller;
    else controller.destroy();
  });
}
const portraitFraming = document.createElement("style");
portraitFraming.textContent = `
@media (orientation:portrait) {
  #cinema:is([data-review-chapter="junction-bridge"],[data-review-chapter="summit-finish"]) {
    background:#101719;
  }
  #cinema:is([data-review-chapter="junction-bridge"],[data-review-chapter="summit-finish"]) :is(.shot-player,#cinema-hold) {
    object-fit:contain;
  }
  #cinema[data-review-chapter="summit-finish"]::before { display:none; }
}`;
document.head.append(portraitFraming);

// Overlay only the final six 24 fps frames in the player. The distributed film is untouched.
function bridgeHandoff(state, slot) {
  if (state.name !== "junction-bridge") return;
  const panel = document.getElementById("cinema"), video = slot.element;
  const still = document.createElement("canvas");
  still.className = "review-handoff";
  panel.append(still);
  let tick;
  const stop = () => {
    cancelAnimationFrame(tick);
    if (cinematic !== state || panel.hidden) still.remove();
  };
  state.mediaAbort.signal.addEventListener("abort", stop, {once:true});
  function draw() {
    if (cinematic !== state || state.waiting || video.error) return stop();
    const remaining = video.duration - video.currentTime;
    if (next?.ready && Number.isFinite(remaining) && remaining < .25) {
      const src = next.element.contentDocument?.getElementById("scene");
      if (src?.width > 0) {
        if (!still.width || still.dataset.drawn !== "1") {
          still.width = src.width; still.height = src.height;
          still.getContext("2d").drawImage(src,0,0); still.dataset.drawn = "1";
        }
        const t = Math.min(1, Math.max(0,1-remaining/.25));
        still.style.opacity = String(t*t*(3-2*t));
      }
    }
    tick = requestAnimationFrame(draw);
  }
  draw();
}
world();
