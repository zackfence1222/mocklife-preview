/**
 * Web Audio 3D Spatial Sound Engine (`PannerNode` `HRTF` synced to `AudioListener`).
 * Supports:
 * - Immediate persisted mute check (`mocklife.v3.audio_muted`, `mocklife.audio.muted`,
 *   `mocklife-everest-muted`, plus mount `audioMuted` / `muted`) BEFORE starting AudioContext.
 * - Gentle 400-600ms ambient fade-in ramp aligned with `enterFromHeroFrame()`.
 * - Distance attenuation, shelter occlusion lowpass, and My Sim loadout sensory modulation.
 */
import * as THREE from 'three';
import { resolveSceneAssetUrl } from './chunk-streamer.mjs';

export const AUDIO_MUTE_STORAGE_KEYS = Object.freeze([
  'mocklife-everest-muted',
  'mocklife.v3.audio_muted',
  'mocklife.audio.muted',
]);

export function readPersistedAudioMuted({ muted = undefined, audioMuted = undefined, storage = undefined } = {}) {
  if (audioMuted === true || muted === true) return true;
  if (typeof storage?.isMuted === 'function') {
    try {
      if (storage.isMuted() === true) return true;
    } catch {}
  }

  const store = storage && typeof storage.getItem === 'function'
    ? storage
    : (typeof globalThis !== 'undefined' ? globalThis.localStorage : null);

  let sawExplicitUnmuted = false;
  if (store && typeof store.getItem === 'function') {
    for (const key of AUDIO_MUTE_STORAGE_KEYS) {
      try {
        const raw = store.getItem(key);
        if (raw === 'true' || raw === '1') return true;
        if (raw === 'false' || raw === '0') sawExplicitUnmuted = true;
      } catch {}
    }
  }
  if (audioMuted === undefined && muted === undefined && sawExplicitUnmuted) {
    return false;
  }
  return Boolean(audioMuted ?? muted ?? false);
}

export function writePersistedAudioMuted(nextMuted, storage = undefined) {
  const mutedBool = Boolean(nextMuted);
  if (typeof storage?.setMuted === 'function') {
    try { storage.setMuted(mutedBool); } catch {}
  }
  const store = storage && typeof storage.setItem === 'function'
    ? storage
    : (typeof globalThis !== 'undefined' ? globalThis.localStorage : null);
  const strVal = mutedBool ? 'true' : 'false';
  const bitVal = mutedBool ? '1' : '0';
  if (store && typeof store.setItem === 'function') {
    try { store.setItem('mocklife.v3.audio_muted', strVal); } catch {}
    try { store.setItem('mocklife.audio.muted', strVal); } catch {}
    try { store.setItem('mocklife-everest-muted', bitVal); } catch {}
  }
  return mutedBool;
}

export function createSpatialAudio({
  manifest = null,
  manifestUrl = './scene-v2.json',
  muted = undefined,
  audioMuted = undefined,
  storage = undefined,
  audioContextFactory = null,
} = {}) {
  const AudioCtx = audioContextFactory
    ? null
    : (typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null);

  let ctx = null;
  let masterGain = null;
  let shelterFilter = null;
  let isMuted = readPersistedAudioMuted({ muted, audioMuted, storage });
  let isPaused = false;
  let disposed = false;
  let currentTargetGain = isMuted ? 0 : 1;
  let lastRampDurationMs = 0;
  let sensoryCutoffHz = 18000;
  let shelterFactor = 0;

  const emitters = [];
  const forward = new THREE.Vector3();
  const up = new THREE.Vector3();

  function ensureContext() {
    if (disposed || isMuted) return null;
    if (!ctx) {
      if (audioContextFactory) {
        ctx = audioContextFactory();
      } else if (AudioCtx) {
        ctx = new AudioCtx();
      } else {
        return null;
      }
      masterGain = ctx.createGain();
      // Always start at 0 gain so muted or pre-entry states NEVER produce an audio burst
      masterGain.gain.value = 0;

      shelterFilter = ctx.createBiquadFilter();
      shelterFilter.type = 'lowpass';
      shelterFilter.frequency.value = sensoryCutoffHz;
      shelterFilter.connect(masterGain);
      masterGain.connect(ctx.destination);
    }
    return ctx;
  }

  async function initEmitters() {
    if (isMuted || disposed) return;
    const specs = Array.isArray(manifest?.audio) ? manifest.audio : [];
    if (!specs.length || !ensureContext()) return;

    for (const spec of specs) {
      if (!spec?.url || disposed || isMuted) continue;
      try {
        const url = resolveSceneAssetUrl(manifestUrl, spec.url);
        const res = await fetch(url);
        if (!res.ok || disposed || isMuted) continue;
        const arr = await res.arrayBuffer();
        const buf = await ctx.decodeAudioData(arr);
        if (disposed || isMuted) continue;

        const source = ctx.createBufferSource();
        source.buffer = buf;
        source.loop = spec.loop !== false;

        const panner = ctx.createPanner();
        panner.panningModel = 'HRTF';
        panner.distanceModel = spec.distanceModel || 'inverse';
        panner.refDistance = Number(spec.refDistance ?? 3);
        panner.maxDistance = Number(spec.maxDistance ?? 65);
        panner.rolloffFactor = Number(spec.rolloffFactor ?? 1.2);
        const pos = Array.isArray(spec.position) && spec.position.length === 3 ? spec.position : [0, 1.5, 0];
        panner.positionX.value = pos[0];
        panner.positionY.value = pos[1];
        panner.positionZ.value = pos[2];

        const gain = ctx.createGain();
        gain.gain.value = Number(spec.volume ?? 0.65);

        source.connect(gain);
        gain.connect(panner);
        panner.connect(shelterFilter);
        source.start(0);

        emitters.push({ source, panner, gain, position: pos });
      } catch {
        // Skip individual audio asset decode failure gracefully
      }
    }
  }

  function applyGainRamp(target, durationMs = 45) {
    currentTargetGain = target;
    lastRampDurationMs = durationMs;
    if (!masterGain || !ctx) return;
    const now = Number(ctx.currentTime || 0);
    const tau = Math.max(0.02, durationMs / 3000);
    if (typeof masterGain.gain.cancelScheduledValues === 'function') {
      masterGain.gain.cancelScheduledValues(now);
    }
    if (typeof masterGain.gain.setValueAtTime === 'function' && durationMs >= 200) {
      masterGain.gain.setValueAtTime(masterGain.gain.value || 0, now);
      if (typeof masterGain.gain.linearRampToValueAtTime === 'function') {
        masterGain.gain.linearRampToValueAtTime(target, now + durationMs / 1000);
        return;
      }
    }
    masterGain.gain.setTargetAtTime(target, now, tau);
  }

  function applyFilterFrequency() {
    if (!shelterFilter || !ctx) return;
    const effective = sensoryCutoffHz * Math.pow(0.08, shelterFactor);
    shelterFilter.frequency.setTargetAtTime(effective, Number(ctx.currentTime || 0), 0.08);
  }

  return {
    unlock() {
      if (isMuted || disposed) return false;
      const c = ensureContext();
      if (c && c.state === 'suspended') {
        c.resume?.().catch?.(() => {});
      }
      if (c && emitters.length === 0 && Array.isArray(manifest?.audio) && manifest.audio.length) {
        initEmitters();
      }
      return Boolean(c);
    },
    fadeIn(durationMs = 480) {
      const clampedMs = Math.max(400, Math.min(600, Number(durationMs || 480)));
      if (isMuted || isPaused || disposed) {
        currentTargetGain = 0;
        lastRampDurationMs = 0;
        if (masterGain && ctx) {
          masterGain.gain.value = 0;
        }
        return { ramped: false, muted: isMuted, durationMs: 0 };
      }
      const c = ensureContext();
      if (c && c.state === 'suspended') {
        c.resume?.().catch?.(() => {});
      }
      if (c && emitters.length === 0 && Array.isArray(manifest?.audio) && manifest.audio.length) {
        initEmitters();
      }
      applyGainRamp(1, clampedMs);
      return { ramped: true, muted: false, durationMs: clampedMs };
    },
    setMuted(nextMuted) {
      isMuted = writePersistedAudioMuted(Boolean(nextMuted), storage);
      if (isMuted) {
        applyGainRamp(0, 40);
        if (ctx && ctx.state === 'running') {
          ctx.suspend?.().catch?.(() => {});
        }
      } else {
        this.unlock();
        if (!isPaused) applyGainRamp(1, 450);
      }
      return isMuted;
    },
    setPaused(nextPaused) {
      isPaused = Boolean(nextPaused);
      applyGainRamp(isMuted || isPaused ? 0 : 1, 60);
      return isPaused;
    },
    setShelterFactor(factor = 0) {
      shelterFactor = Math.max(0, Math.min(1, Number(factor || 0)));
      applyFilterFrequency();
    },
    setLoadoutSensory({ windDamping = 0, underwaterFilterHz = null } = {}) {
      if (Number.isFinite(underwaterFilterHz) && underwaterFilterHz > 120) {
        sensoryCutoffHz = underwaterFilterHz;
      } else {
        sensoryCutoffHz = 18000 - Math.max(0, Math.min(1, windDamping)) * 9000;
      }
      applyFilterFrequency();
    },
    getAudioState() {
      return {
        muted: isMuted,
        paused: isPaused,
        hasContext: Boolean(ctx),
        currentGain: masterGain ? Number(masterGain.gain.value) : 0,
        targetGain: currentTargetGain,
        lastRampDurationMs,
        sensoryCutoffHz,
      };
    },
    updateListener(camera) {
      if (!ctx || !camera || isMuted) return;
      const l = ctx.listener;
      const p = camera.position;
      camera.getWorldDirection(forward);
      up.copy(camera.up).applyQuaternion(camera.quaternion).normalize();

      if (l.positionX) {
        l.positionX.value = p.x;
        l.positionY.value = p.y;
        l.positionZ.value = p.z;
        l.forwardX.value = forward.x;
        l.forwardY.value = forward.y;
        l.forwardZ.value = forward.z;
        l.upX.value = up.x;
        l.upY.value = up.y;
        l.upZ.value = up.z;
      } else if (l.setPosition) {
        l.setPosition(p.x, p.y, p.z);
        l.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
      }
    },
    dispose() {
      disposed = true;
      for (const e of emitters) {
        try { e.source.stop(); } catch {}
        e.source.disconnect();
        e.gain.disconnect();
        e.panner.disconnect();
      }
      emitters.length = 0;
      if (ctx) {
        ctx.close?.().catch?.(() => {});
        ctx = null;
      }
    },
  };
}
