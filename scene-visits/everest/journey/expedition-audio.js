const files = { wind: "wind-altitude" };
const contactFiles = {
  rung: ["rung-a", "rung-b"],
  snow: ["snow-a", "snow-b", "snow-c"],
  "ice-axe": ["ice-axe"],
  "ice-grip": ["ice-grip"],
  rope: ["rope"],
};
const contactGain = { rung: .58, snow: .40, "ice-axe": .69, "ice-grip": .51, rope: .41 };
const sceneWind = { camp: .22, trail: .31, bridge: .34, climb: .27, summit: .32 };

const audioPath = (basename) => new URL(`./sound/${basename}.m4a`, import.meta.url);

export function createExpeditionAudio({ muted: initialMuted = false, onMuteChange } = {}) {
  const AmbientContext = window.AudioContext ?? window.webkitAudioContext;
  const tracks = new Map();
  const webLoops = new Map();
  const effects = new Map();
  const bufferLoads = new Map();
  const cursors = new Map();
  const lastTrigger = new Map();
  const activeContacts = new Set();
  let context;
  let master;
  let contactBus;
  let stage = "world";
  let reachedSummit = false;
  let film = { active: false, muxed: false };
  let paused = false;
  let muted = Boolean(initialMuted);
  let unlocked = false;
  let disposed = false;
  let rampFrame = 0;
  let scheduledStart;
  let mixRevision = 0;
  let contactRevision = 0;

  function audible() {
    return unlocked && !disposed && !paused && !muted && !document.hidden;
  }

  function decode(basename) {
    if (!bufferLoads.has(basename)) {
      const request = fetch(audioPath(basename))
        .then((response) => {
          if (!response.ok || !context) throw new Error("未能读取声音素材");
          return response.arrayBuffer();
        })
        .then((data) => context.decodeAudioData(data))
        .catch(() => {
          bufferLoads.delete(basename);
          return null;
        });
      bufferLoads.set(basename, request);
    }
    return bufferLoads.get(basename);
  }

  function getLoop(key) {
    if (!tracks.has(key)) {
      const player = new Audio(audioPath(files[key]));
      player.loop = true;
      player.preload = "none";
      player.volume = 0;
      tracks.set(key, player);
    }
    return tracks.get(key);
  }

  function getEffect(basename) {
    if (!effects.has(basename)) {
      const player = new Audio(audioPath(basename));
      player.preload = "auto";
      effects.set(basename, player);
    }
    return effects.get(basename);
  }

  function pausePlayers() {
    contactRevision += 1;
    for (const key of webLoops.keys()) stopLoop(key);
    for (const player of tracks.values()) {
      player.pause();
      player.volume = 0;
    }
    for (const player of effects.values()) player.pause();
    for (const source of activeContacts) source.stop();
    activeContacts.clear();
  }

  function stopLoop(key) {
    const loop = webLoops.get(key);
    if (!loop) return;
    webLoops.delete(key);
    clearTimeout(loop.retire);
    loop.source.stop();
    loop.source.disconnect();
    loop.volume.disconnect();
  }

  function windLevel() {
    if (film.active) return film.muxed ? 0 : .34;
    if (stage === "summit" && reachedSummit) return .39;
    return sceneWind[stage] ?? 0;
  }

  function applyWebMix(active, revision) {
    const timeConstant = film.active ? .075 : .17;
    function fade(loop, target) {
      const now = context.currentTime;
      loop.volume.gain.cancelScheduledValues(now);
      loop.volume.gain.setTargetAtTime(target, now, timeConstant);
    }

    for (const [key, loop] of webLoops) {
      clearTimeout(loop.retire);
      fade(loop, active.get(key) ?? 0);
      if (!active.has(key)) loop.retire = setTimeout(() => stopLoop(key), 860);
    }

    for (const [key, gain] of active) {
      if (webLoops.has(key)) continue;
      decode(files[key]).then((buffer) => {
        if (!buffer || revision !== mixRevision || context.state !== "running") return;
        const source = context.createBufferSource();
        const volume = context.createGain();
        volume.gain.value = 0;
        source.buffer = buffer;
        source.loop = true;
        source.connect(volume);
        volume.connect(master);
        source.start();
        const loop = { source, volume, retire: undefined };
        webLoops.set(key, loop);
        fade(loop, gain);
      });
    }
  }

  function applyMediaMix(active) {
    for (const key of active.keys()) {
      const player = getLoop(key);
      if (player.paused) player.play().catch(() => {});
    }
    const now = performance.now();
    const previous = new Map([...tracks].map(([key, player]) => [key, player.volume]));
    const length = film.active ? 310 : 780;
    function fade(time) {
      if (!audible()) return;
      const step = Math.max(0, Math.min(1, (time - now) / length));
      const eased = step * step * (3 - 2 * step);
      for (const [key, player] of tracks) {
        const from = previous.get(key) ?? 0;
        const target = active.get(key) ?? 0;
        player.volume = from + (target - from) * eased;
        if (step === 1 && !active.has(key)) player.pause();
      }
      if (step < 1) rampFrame = requestAnimationFrame(fade);
    }
    rampFrame = requestAnimationFrame(fade);
  }

  function applyMix() {
    if (disposed) return;
    cancelAnimationFrame(rampFrame);
    const revision = ++mixRevision;
    if (!audible()) {
      pausePlayers();
      return;
    }

    const gain = windLevel();
    const active = gain ? new Map([["wind", gain]]) : new Map();
    if (context) {
      if (context.state === "running") applyWebMix(active, revision);
    } else {
      applyMediaMix(active);
    }
  }

  function unlock() {
    if (disposed) return Promise.resolve(false);
    if (scheduledStart) return scheduledStart;
    if (unlocked && (!context || context.state === "running")) return Promise.resolve(true);
    if (!unlocked && AmbientContext) {
      try {
        context = new AmbientContext();
        master = context.createGain();
        contactBus = context.createGain();
        contactBus.gain.value = .97;
        contactBus.connect(master);
        master.connect(context.destination);
        context.onstatechange = applyMix;
        for (const variants of Object.values(contactFiles)) {
          for (const file of variants) decode(file);
        }
      } catch {
        context = undefined;
      }
    }
    unlocked = true;
    if (context?.state === "running" || !context) {
      applyMix();
      return Promise.resolve(true);
    }
    scheduledStart = context.resume()
      .then(() => {
        applyMix();
        return context.state === "running";
      })
      .catch(() => false)
      .finally(() => { scheduledStart = undefined; });
    return scheduledStart;
  }

  function setScene(next) {
    if (disposed || next === stage) return;
    stage = next;
    if (stage !== "summit") reachedSummit = false;
    lastTrigger.clear();
    applyMix();
  }

  function setFilm(options) {
    if (disposed) return;
    const next = typeof options === "boolean" ? { active: options } : options ?? {};
    const active = Boolean(next.active);
    const chapter = active ? document.querySelector("#cinema")?.dataset.reviewChapter : undefined;
    const state = { active, muxed: Boolean(next.muxed), chapter };
    if (film.active && !active && film.chapter === "summit-finish") reachedSummit = true;
    if (state.active === film.active && state.muxed === film.muxed && chapter === film.chapter) return;
    film = state;
    applyMix();
  }

  function contact(contactKind) {
    const kind = contactKind === "rink" ? "rung" : contactKind;
    const variants = contactFiles[kind];
    if (!audible() || !variants || film.active) return;
    const stamp = performance.now();
    if (stamp - (lastTrigger.get(kind) ?? -Infinity) < 115) return;
    lastTrigger.set(kind, stamp);
    const slot = cursors.get(kind) ?? 0;
    const file = variants[slot % variants.length];
    cursors.set(kind, slot + 1);
    const startedStage = stage;
    const revision = contactRevision;
    if (context?.state === "running") {
      decode(file).then((buffer) => {
        if (!audible() || film.active || stage !== startedStage || revision !== contactRevision
          || performance.now() - stamp > 165) return;
        if (!buffer) return;
        const source = context.createBufferSource();
        const volume = context.createGain();
        source.buffer = buffer;
        source.playbackRate.value = [1, .97, 1.036][slot % 3];
        volume.gain.value = contactGain[kind];
        source.connect(volume);
        volume.connect(contactBus);
        activeContacts.add(source);
        source.onended = () => {
          activeContacts.delete(source);
          source.disconnect();
          volume.disconnect();
        };
        source.start();
      });
    } else if (!context) {
      const voice = getEffect(file);
      voice.currentTime = 0;
      voice.volume = contactGain[kind];
      voice.play().catch(() => {});
    }
  }

  function setMuted(next) {
    const value = Boolean(next);
    if (disposed || muted === value) return;
    muted = value;
    onMuteChange?.(muted);
    applyMix();
  }

  function pause() {
    if (disposed || paused) return;
    paused = true;
    applyMix();
  }

  function resume() {
    if (disposed || !paused) return;
    paused = false;
    applyMix();
    if (unlocked && context?.state !== "running") unlock();
  }

  function onVisibilityChange() {
    applyMix();
    if (!document.hidden && unlocked && context?.state !== "running") unlock();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(rampFrame);
    pausePlayers();
    for (const player of [...tracks.values(), ...effects.values()]) player.removeAttribute("src");
    document.removeEventListener("visibilitychange", onVisibilityChange);
    if (context) {
      context.onstatechange = null;
      context.close().catch(() => {});
    }
    tracks.clear();
    effects.clear();
    bufferLoads.clear();
  }

  document.addEventListener("visibilitychange", onVisibilityChange);
  return { unlock, setScene, setFilm, contact, setMuted, pause, resume, dispose, get muted() { return muted; } };
}
