// Generalized 10-Track Pure Web Audio Procedural Multi-Track Random-Shuffle Engine
// Zero audio downloads · Jitter-free 25ms lookahead sequencer · Shared AudioContext bus · Zero GC hitches
// Supports regional cultural instrument synthesis:
//   - 'shakuhachi' : airy breathy bamboo flute (bandpass noise breath + warm triangle vibrato)
//   - 'koto'       : bright plucked Japanese zither (saw/tri hybrid + crisp highpass pluck transient)
//   - 'taiko'      : resonant pitch-dropping alpine ceremonial drum
//   - 'bonsho'     : temple bell inharmonic metallic shimmer overtones
//   - 'alphorn'    : warm wooden conical-bore Swiss Valais brass horn with alpine valley canyon echo
//   - 'dulcimer'   : bright hammered Swiss Hackbrett zither (dual-detuned metallic-wood chime)
//   - 'cowbell'    : pastoral bronze Treicheln Swiss meadow bell (inharmonic bronze overtones)
//   - 'strings'    : warm detuned alpine string choir pad
//   - 'rhodes'     : crystalline electric piano chime
//   - 'synth'      : sidechained euphoric descent groove (kick + hi-hat + sub bass + lead arp + big-air lowpass halo)

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const NOTE_HZ = Object.freeze({
  C1: 32.70, D1: 36.71, E1: 41.20, F1: 43.65, Fs1: 46.25, G1: 49.00, Gs1: 51.91, A1: 55.00, Bb1: 58.27, B1: 61.74,
  C2: 65.41, Cs2: 69.30, D2: 73.42, Ds2: 77.78, E2: 82.41, F2: 87.31, Fs2: 92.50, G2: 98.00, Gs2: 103.83, A2: 110.00, Bb2: 116.54, B2: 123.47,
  C3: 130.81, Cs3: 138.59, D3: 146.83, Ds3: 155.56, E3: 164.81, F3: 174.61, Fs3: 185.00, G3: 196.00, Gs3: 207.65, A3: 220.00, Bb3: 233.08, B3: 246.94,
  C4: 261.63, Cs4: 277.18, D4: 293.66, Ds4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, Gs4: 415.30, A4: 440.00, Bb4: 466.16, B4: 493.88,
  C5: 523.25, Cs5: 554.37, D5: 587.33, Ds5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, Gs5: 830.61, A5: 880.00, Bb5: 932.33, B5: 987.77,
  C6: 1046.50, Cs6: 1108.73, D6: 1174.66, Ds6: 1244.51, E6: 1318.51, F6: 1396.91, Fs6: 1479.98, G6: 1567.98, A6: 1760.00,
});

function cryptoRandomFloat() {
  try {
    if (globalThis.crypto?.getRandomValues) {
      const u = new Uint32Array(1);
      globalThis.crypto.getRandomValues(u);
      return u[0] / 4294967296;
    }
  } catch {}
  return Math.random();
}

function shuffleAvoidFirst(ids, lastFirstId) {
  const arr = ids.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(cryptoRandomFloat() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  if (arr.length > 1 && lastFirstId && arr[0] === lastFirstId) {
    const swapIdx = 1 + Math.floor(cryptoRandomFloat() * (arr.length - 1));
    [arr[0], arr[swapIdx]] = [arr[swapIdx], arr[0]];
  }
  return arr;
}

export function createMountainSoundtrack({
  scorePack,
  getContext = null,
  storage = null,
  onTrackChange = null,
}) {
  const mountainId = scorePack?.id || 'mountain';
  const ASCENT_KEY = `mocklife-${mountainId}-last-ascent-bgm-v1`;
  const DESCENT_KEY = `mocklife-${mountainId}-last-descent-bgm-v1`;

  const ascentTracks = scorePack?.ascentTracks || [];
  const descentTracks = scorePack?.descentTracks || [];
  const byId = new Map([...ascentTracks, ...descentTracks].map((t) => [t.id, t]));

  function readKey(k) {
    try { return (storage || globalThis.localStorage)?.getItem?.(k) || null; } catch { return null; }
  }
  function writeKey(k, v) {
    try { (storage || globalThis.localStorage)?.setItem?.(k, v); } catch {}
  }

  let ascentQueue = shuffleAvoidFirst(ascentTracks.map((t) => t.id), readKey(ASCENT_KEY));
  let descentQueue = shuffleAvoidFirst(descentTracks.map((t) => t.id), readKey(DESCENT_KEY));
  let ascentIdx = 0;
  let descentIdx = 0;
  if (ascentQueue[0]) writeKey(ASCENT_KEY, ascentQueue[0]);
  if (descentQueue[0]) writeKey(DESCENT_KEY, descentQueue[0]);

  let ctx = null;
  let masterGain = null;
  let musicFilter = null;
  let musicGain = null;
  let noiseBuf = null;
  let muted = false;
  let active = false;
  let currentMode = 'walk';
  let currentTrack = byId.get(ascentQueue[0]) || ascentTracks[0] || null;
  let pendingManualTrack = null;
  let schedulerTimer = 0;
  let nextStepTime = 0;
  let stepCounter = 0;
  let barsPlayed = 0;
  let duckLevel = 1.0;
  let airHalo = 0.0;

  function ensureContext() {
    if (ctx) return ctx;
    try {
      ctx = getContext ? getContext() : new (globalThis.AudioContext || globalThis.webkitAudioContext)();
    } catch {
      return null;
    }
    if (!ctx) return null;
    masterGain = ctx.createGain();
    masterGain.gain.value = muted ? 0 : 0.72;
    masterGain.connect(ctx.destination);

    musicFilter = ctx.createBiquadFilter();
    musicFilter.type = 'lowpass';
    musicFilter.frequency.value = 14000;
    musicFilter.Q.value = 0.7;

    musicGain = ctx.createGain();
    musicGain.gain.value = 0.56;
    musicFilter.connect(musicGain);
    musicGain.connect(masterGain);

    // Pre-generate 1.5s white noise buffer for Shakuhachi breath & percussion transients
    const len = Math.floor(ctx.sampleRate * 1.5);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function resolveFreq(n) {
    if (typeof n === 'number' && Number.isFinite(n)) return n;
    return NOTE_HZ[n] || 220;
  }

  // --- Regional Pure Web Audio Instrument Synthesizers ---

  function playPad(t, notes, dur, vol = 0.055) {
    if (!ctx || !notes?.length) return;
    const per = vol / Math.max(1, notes.length);
    for (let i = 0; i < notes.length; i++) {
      const f = resolveFreq(notes[i]);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.detune.setValueAtTime((i - 1.5) * 4.5, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(per, t + Math.min(0.65, dur * 0.35));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.35);
      osc.connect(g);
      g.connect(musicFilter);
      osc.start(t);
      osc.stop(t + dur + 0.4);
    }
  }

  function playKoto(t, note, dur = 0.9, vol = 0.09) {
    if (!ctx || !note) return;
    const f = resolveFreq(note);
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(f * 1.002, t);
    osc2.frequency.setValueAtTime(f * 2.0, t);
    // Authentic slight Japanese koto string bend at onset
    osc1.frequency.exponentialRampToValueAtTime(f, t + 0.045);
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(Math.min(7200, f * 9), t);
    filt.frequency.exponentialRampToValueAtTime(Math.max(420, f * 1.8), t + dur * 0.65);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc1.connect(filt);
    osc2.connect(filt);
    filt.connect(g);
    g.connect(musicFilter);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + dur + 0.05);
    osc2.stop(t + dur + 0.05);
  }

  function playShakuhachi(t, note, dur = 1.6, vol = 0.095) {
    if (!ctx || !note) return;
    const f = resolveFreq(note);
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(f * 0.975, t);
    osc.frequency.exponentialRampToValueAtTime(f, t + 0.14);
    lfo.frequency.setValueAtTime(5.2, t);
    lfoG.gain.setValueAtTime(f * 0.011, t);
    lfo.connect(lfoG);
    lfoG.connect(osc.frequency);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.28, dur * 0.25));
    g.gain.setValueAtTime(vol * 0.85, t + dur * 0.72);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.12);
    osc.connect(g);
    g.connect(musicFilter);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + dur + 0.18);
    lfo.stop(t + dur + 0.18);

    // Breathy bamboo edge hiss
    if (noiseBuf) {
      const n = ctx.createBufferSource();
      n.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(f * 2.1, t);
      bp.Q.value = 6.0;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(vol * 0.24, t + 0.18);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(musicFilter);
      n.start(t);
      n.stop(t + dur + 0.05);
    }
  }

  function playTaiko(t, pitchHz = 68, vol = 0.18) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitchHz * 1.9, t);
    osc.frequency.exponentialRampToValueAtTime(pitchHz, t + 0.09);
    osc.frequency.exponentialRampToValueAtTime(pitchHz * 0.78, t + 0.42);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.007);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
    osc.connect(g);
    g.connect(musicFilter);
    osc.start(t);
    osc.stop(t + 0.52);
  }

  function playBonshoBell(t, note, vol = 0.065) {
    if (!ctx || !note) return;
    const base = resolveFreq(note);
    const ratios = [1.0, 2.02, 2.76, 4.11];
    const gains = [1.0, 0.48, 0.26, 0.14];
    for (let i = 0; i < ratios.length; i++) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * ratios[i], t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol * gains[i], t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8 / (1 + i * 0.45));
      osc.connect(g);
      g.connect(musicFilter);
      osc.start(t);
      osc.stop(t + 3.0);
    }
  }

  function playAlphorn(t, note, dur = 2.0, vol = 0.088) {
    if (!ctx || !note) return;
    const f = resolveFreq(note);
    // Warm wooden conical-bore natural harmonic brass + gentle alpine valley echo (0.36s slap)
    const passes = [
      { delay: 0.0, gainMul: 1.0, cutMul: 1.0 },
      { delay: 0.36, gainMul: 0.30, cutMul: 0.72 },
    ];
    for (const p of passes) {
      const ts = t + p.delay;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(f * 0.992, ts);
      osc1.frequency.exponentialRampToValueAtTime(f, ts + 0.09);
      osc2.frequency.setValueAtTime(f * 2.0, ts);
      filt.type = 'lowpass';
      filt.Q.value = 1.6;
      filt.frequency.setValueAtTime(Math.max(380, f * 2.2) * p.cutMul, ts);
      filt.frequency.linearRampToValueAtTime(Math.min(1850, f * 4.4) * p.cutMul, ts + Math.min(0.42, dur * 0.32));
      filt.frequency.exponentialRampToValueAtTime(Math.max(320, f * 1.9) * p.cutMul, ts + dur + 0.25);
      g.gain.setValueAtTime(0.0001, ts);
      g.gain.linearRampToValueAtTime(vol * p.gainMul, ts + Math.min(0.24, dur * 0.22));
      g.gain.setValueAtTime(vol * p.gainMul * 0.86, ts + dur * 0.74);
      g.gain.exponentialRampToValueAtTime(0.0001, ts + dur + 0.32);
      osc1.connect(filt);
      osc2.connect(filt);
      filt.connect(g);
      g.connect(musicFilter);
      osc1.start(ts);
      osc2.start(ts);
      osc1.stop(ts + dur + 0.36);
      osc2.stop(ts + dur + 0.36);
    }
  }

  function playDulcimer(t, note, dur = 0.85, vol = 0.072) {
    if (!ctx || !note) return;
    const f = resolveFreq(note);
    // Swiss Hackbrett hammered dulcimer: dual slightly-detuned bright steel courses + wooden hammer sparkle
    const detunes = [-4.2, 4.2];
    for (let i = 0; i < detunes.length; i++) {
      const osc = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      osc.detune.setValueAtTime(detunes[i], t);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(Math.min(8200, f * 10.5), t);
      filt.frequency.exponentialRampToValueAtTime(Math.max(620, f * 2.1), t + dur * 0.72);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol * (i === 0 ? 0.65 : 0.35), t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(filt);
      filt.connect(g);
      g.connect(musicFilter);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    }
  }

  function playCowbell(t, note = 'G4', vol = 0.044) {
    if (!ctx || !note) return;
    const base = resolveFreq(note);
    // Pastoral Swiss bronze Treicheln cowbell overtone ratios
    const ratios = [1.0, 1.49, 2.31, 3.18];
    const gains = [1.0, 0.55, 0.28, 0.14];
    for (let i = 0; i < ratios.length; i++) {
      const osc = ctx.createOscillator();
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(base * ratios[i], t);
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(base * ratios[i], t);
      bp.Q.value = 3.6;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol * gains[i], t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.15 / (1 + i * 0.55));
      osc.connect(bp);
      bp.connect(g);
      g.connect(musicFilter);
      osc.start(t);
      osc.stop(t + 1.3);
    }
  }

  function playDescentKick(t, vol = 0.24) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(138, t);
    osc.frequency.exponentialRampToValueAtTime(44, t + 0.08);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(g);
    g.connect(musicFilter);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  function playDescentHat(t, vol = 0.045) {
    if (!ctx || !noiseBuf) return;
    const n = ctx.createBufferSource();
    n.buffer = noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(7200, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    n.connect(hp);
    hp.connect(g);
    g.connect(musicFilter);
    n.start(t);
    n.stop(t + 0.06);
  }

  function playBassNote(t, note, dur, vol = 0.12) {
    if (!ctx || !note) return;
    const f = resolveFreq(note);
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f, t);
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(340, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(filt);
    filt.connect(g);
    g.connect(musicFilter);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  function selectPoolTrack(poolMode, advance = false) {
    const isDesc = poolMode === 'ski' || poolMode === 'glide';
    const queue = isDesc ? descentQueue : ascentQueue;
    if (!queue.length) return null;
    if (advance) {
      if (isDesc) {
        descentIdx++;
        if (descentIdx >= descentQueue.length) {
          descentQueue = shuffleAvoidFirst(descentTracks.map((t) => t.id), descentQueue.at(-1));
          descentIdx = 0;
        }
        writeKey(DESCENT_KEY, descentQueue[descentIdx]);
      } else {
        ascentIdx++;
        if (ascentIdx >= ascentQueue.length) {
          ascentQueue = shuffleAvoidFirst(ascentTracks.map((t) => t.id), ascentQueue.at(-1));
          ascentIdx = 0;
        }
        writeKey(ASCENT_KEY, ascentQueue[ascentIdx]);
      }
    }
    const tr = byId.get(isDesc ? descentQueue[descentIdx] : ascentQueue[ascentIdx]) || null;
    return tr;
  }

  function switchTrack(tr) {
    if (!tr) return null;
    currentTrack = tr;
    stepCounter = 0;
    barsPlayed = 0;
    onTrackChange?.({ id: tr.id, title: tr.title, pool: tr.pool, bpm: tr.bpm });
    return tr;
  }

  function nextTrack(targetMode = null) {
    const m = targetMode || currentMode || 'walk';
    const tr = selectPoolTrack(m, true);
    if (!active) {
      pendingManualTrack = tr;
    }
    return switchTrack(tr);
  }

  function scheduleStep(t) {
    const tr = currentTrack;
    if (!tr || !tr.bars?.length) return;
    const stepInBar = stepCounter % 16;
    const barIdx = Math.floor(stepCounter / 16) % tr.bars.length;
    const bar = tr.bars[barIdx];
    const stepSec = 60 / (tr.bpm || 72) / 4;
    const isAlpine = scorePack?.uiTimbre === 'alpine';

    if (tr.pool === 'descent') {
      // High-energy rhythmic descent groove (112-126 BPM)
      if (stepInBar % 4 === 0) playDescentKick(t, 0.22);
      if (stepInBar % 2 === 1) playDescentHat(t, stepInBar % 4 === 2 ? 0.055 : 0.032);
      if (stepInBar === 0 || stepInBar === 6 || stepInBar === 10) {
        playBassNote(t, bar.bass, stepSec * 3.5, 0.11);
      }
      if (stepInBar === 0) playPad(t, bar.pad, stepSec * 15, 0.06);
      if (bar.arp?.length && stepInBar % 2 === 0) {
        const arpNote = bar.arp[(stepInBar / 2) % bar.arp.length];
        if (isAlpine) playDulcimer(t, arpNote, stepSec * 3.0, 0.072);
        else playKoto(t, arpNote, stepSec * 3.2, 0.068);
      }
      if (bar.alphorn) {
        for (const [sIdx, note, beats] of bar.alphorn) {
          if (sIdx === stepInBar) playAlphorn(t, note, beats * stepSec * 4, 0.076);
        }
      }
      if (bar.lead) {
        for (const [sIdx, note, beats] of bar.lead) {
          if (sIdx === stepInBar) {
            if (isAlpine) playAlphorn(t, note, beats * stepSec * 4, 0.074);
            else playShakuhachi(t, note, beats * stepSec * 4, 0.075);
          }
        }
      }
    } else {
      // Contemplative regional alpine / Japanese / global ascent score
      if (stepInBar === 0) {
        playPad(t, bar.pad, stepSec * 15.5, 0.058);
        if (bar.bass) playBassNote(t, bar.bass, stepSec * 12, 0.065);
        if (bar.bell) playBonshoBell(t, bar.bell, 0.055);
      }
      if (bar.cowbell) {
        for (const [sIdx, note] of bar.cowbell) {
          if (sIdx === stepInBar) playCowbell(t, note, 0.044);
        }
      }
      if (bar.taiko && bar.taiko.includes(stepInBar)) {
        playTaiko(t, stepInBar === 0 ? 64 : 84, stepInBar === 0 ? 0.14 : 0.085);
      }
      if (bar.koto?.length && stepInBar % 2 === 0) {
        const kn = bar.koto[(stepInBar / 2) % bar.koto.length];
        if (kn) playKoto(t, kn, stepSec * 5.2, 0.074);
      }
      if (bar.dulcimer?.length && stepInBar % 2 === 0) {
        const dn = bar.dulcimer[(stepInBar / 2) % bar.dulcimer.length];
        if (dn) playDulcimer(t, dn, stepSec * 4.6, 0.068);
      }
      if (bar.flute) {
        for (const [sIdx, note, beats] of bar.flute) {
          if (sIdx === stepInBar) playShakuhachi(t, note, beats * stepSec * 4, 0.088);
        }
      }
      if (bar.alphorn) {
        for (const [sIdx, note, beats] of bar.alphorn) {
          if (sIdx === stepInBar) playAlphorn(t, note, beats * stepSec * 4, 0.086);
        }
      }
    }

    stepCounter++;
    if (stepCounter % 16 === 0) {
      barsPlayed++;
      const maxBars = tr.pool === 'descent' ? 32 : 16;
      if (barsPlayed >= maxBars) {
        const autoNext = selectPoolTrack(currentMode, true);
        if (autoNext) switchTrack(autoNext);
      }
    }
  }

  function startScheduler() {
    if (schedulerTimer) return;
    const c = ensureContext();
    if (!c) return;
    nextStepTime = c.currentTime + 0.08;
    schedulerTimer = setInterval(() => {
      if (!active || muted || !ctx || ctx.state !== 'running') return;
      const tr = currentTrack;
      if (!tr) return;
      const stepSec = 60 / (tr.bpm || 72) / 4;
      while (nextStepTime < ctx.currentTime + 0.12) {
        scheduleStep(nextStepTime);
        nextStepTime += stepSec;
      }
    }, 25);
  }

  function unlock() {
    const c = ensureContext();
    if (c && c.state === 'suspended') {
      c.resume().catch(() => {});
    }
    startScheduler();
  }

  function playUiCue(kind = 'discover') {
    const c = ensureContext();
    if (!c || muted || c.state !== 'running') return;
    const now = c.currentTime + 0.01;
    const isAlpine = scorePack?.uiTimbre === 'alpine';
    if (kind === 'discover' || kind === 'scan') {
      if (isAlpine) {
        playDulcimer(now, 'F5', 0.75, 0.085);
        playDulcimer(now + 0.10, 'A5', 0.90, 0.082);
        playCowbell(now + 0.20, 'C5', 0.036);
      } else {
        playKoto(now, 'D5', 0.8, 0.09);
        playKoto(now + 0.11, 'A5', 1.1, 0.085);
        playBonshoBell(now + 0.2, 'D6', 0.045);
      }
    } else if (kind === 'summit') {
      if (isAlpine) {
        playAlphorn(now, 'F3', 1.8, 0.095);
        playDulcimer(now + 0.08, 'C5', 1.2, 0.09);
        playDulcimer(now + 0.22, 'F5', 1.3, 0.095);
        playAlphorn(now + 0.36, 'C4', 2.2, 0.095);
        playCowbell(now + 0.45, 'F5', 0.045);
      } else {
        playBonshoBell(now, 'D4', 0.085);
        playKoto(now + 0.08, 'D5', 1.3, 0.10);
        playKoto(now + 0.22, 'E5', 1.3, 0.10);
        playKoto(now + 0.36, 'A5', 1.5, 0.11);
        playShakuhachi(now + 0.45, 'D6', 2.4, 0.10);
      }
    } else if (kind === 'radio') {
      duckLevel = 0.42;
      setTimeout(() => { duckLevel = 1.0; }, 4500);
    } else if (kind === 'cairn') {
      // Tactile alpine stone clack
      if (noiseBuf) {
        const n = c.createBufferSource();
        n.buffer = noiseBuf;
        const bp = c.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1450, now);
        bp.Q.value = 3.2;
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.16, now + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
        n.connect(bp); bp.connect(g); g.connect(masterGain);
        n.start(now); n.stop(now + 0.09);
      }
      if (isAlpine) playCowbell(now + 0.04, 'C5', 0.032);
      else playBonshoBell(now + 0.04, 'A5', 0.032);
    }
  }

  function playFootstep(surfaceId = 'scoria', sprint = false) {
    const c = ensureContext();
    if (!c || muted || c.state !== 'running' || !noiseBuf || !masterGain) return;
    const now = c.currentTime + 0.005;
    const vol = sprint ? 0.11 : 0.075;
    // Filtered crunchy volcanic gravel / pine humus / crisp snow boot step
    const n = c.createBufferSource();
    n.buffer = noiseBuf;
    const filt = c.createBiquadFilter();
    filt.type = 'bandpass';
    const baseFreq = surfaceId === 'snow' ? 2400 : surfaceId === 'forest' ? 680 : 1280;
    filt.frequency.setValueAtTime(baseFreq * (0.88 + Math.random() * 0.24), now);
    filt.Q.value = surfaceId === 'snow' ? 1.8 : 2.6;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (surfaceId === 'snow' ? 0.11 : 0.085));
    n.connect(filt); filt.connect(g); g.connect(masterGain);
    n.start(now, Math.random() * 0.8, 0.14);

    // Subtle soft boot sole heel thud
    const thud = c.createOscillator();
    const tg = c.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(surfaceId === 'snow' ? 76 : 98, now);
    thud.frequency.exponentialRampToValueAtTime(42, now + 0.055);
    tg.gain.setValueAtTime(0.0001, now);
    tg.gain.linearRampToValueAtTime(vol * 0.55, now + 0.006);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    thud.connect(tg); tg.connect(masterGain);
    thud.start(now); thud.stop(now + 0.075);
  }

  function update({ active: isActive = false, mode = 'walk', airTime = 0 } = {}) {
    active = Boolean(isActive);
    const wantDesc = mode === 'ski' || mode === 'glide';
    const prevDesc = currentMode === 'ski' || currentMode === 'glide';
    currentMode = mode;

    if (active && pendingManualTrack) {
      const tr = pendingManualTrack;
      pendingManualTrack = null;
      switchTrack(tr);
    } else if (wantDesc !== prevDesc) {
      const tr = selectPoolTrack(mode, false);
      if (tr) switchTrack(tr);
    }

    if (active) startScheduler();

    if (ctx && masterGain && musicFilter && musicGain) {
      const now = ctx.currentTime;
      const targetMaster = (!active || muted) ? 0.0001 : 0.72;
      masterGain.gain.setTargetAtTime(targetMaster, now, 0.12);
      musicGain.gain.setTargetAtTime(0.56 * duckLevel, now, 0.18);
      // Big-Air Lowpass Halo during ski jumps / paraglide soaring!
      airHalo = airTime > 0.35 ? clamp(airTime * 0.45, 0, 1) : 0;
      const targetFreq = 14000 - airHalo * 11200;
      musicFilter.frequency.setTargetAtTime(targetFreq, now, 0.14);
    }
  }

  function setMuted(m) {
    muted = Boolean(m);
    if (ctx && masterGain) {
      masterGain.gain.setTargetAtTime(muted ? 0.0001 : (active ? 0.72 : 0.0001), ctx.currentTime, 0.06);
    }
  }

  function silence() {
    active = false;
    if (ctx && masterGain) {
      masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.06);
    }
  }

  function getCurrentTrack() {
    return currentTrack ? { id: currentTrack.id, title: currentTrack.title, pool: currentTrack.pool, bpm: currentTrack.bpm } : null;
  }

  function getPlaylistInfo() {
    return {
      ascentCount: ascentTracks.length,
      descentCount: descentTracks.length,
      totalCount: ascentTracks.length + descentTracks.length,
      ascentQueue: ascentQueue.slice(),
      descentQueue: descentQueue.slice(),
      current: getCurrentTrack(),
    };
  }

  return {
    unlock,
    update,
    nextTrack,
    playUiCue,
    playFootstep,
    setMuted,
    silence,
    getCurrentTrack,
    getPlaylistInfo,
    getSharedBus: () => masterGain,
    diagnostics: () => ({ muted, active, mode: currentMode, ...getPlaylistInfo() }),
    dispose() {
      if (schedulerTimer) clearInterval(schedulerTimer);
      schedulerTimer = 0;
      silence();
    },
  };
}
