// Pure Web Audio DSP Sound Engine for Everest Alpine Skiing & Paragliding (0 KB downloads!)
// Modeled on Lonely Mountains: Snow Riders, Steep, and Condor Soaring:
// - Skiing: continuous stereo speed- & edge-modulated steel-edge carving scrape,
//   hard-carve powder spray whoosh, airborne dramatic wind-hush (>0.38s) + sub-bass
//   jetstream roar (>75 km/h), and punchy strength-scaled 110->32 Hz landing thump.
// - Paragliding: laminar airspeed wind rush, proximity-boosted sub-bass jetstream roar,
//   ripstop nylon canopy flutter in banks/gusts, rising-tone thermal variometer beeps,
//   and alpine pentatonic / Doppler / canopy-snap flow combo audio cues.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Crisp D-major alpine pentatonic ladder (D5, E5, F#5, A5, B5, D6, E6, F#6)
const ALPINE_PENTATONIC_HZ = Object.freeze([
  587.33, 659.25, 739.99, 880.0, 987.77, 1174.66, 1318.51, 1479.98,
]);

function createLoopingNoiseBuffer(ctx, seconds = 3.0) {
  const length = Math.round(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, length, ctx.sampleRate);
  let seed = 918273645;
  const rand = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return (seed / 4294967296) * 2 - 1;
  };
  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch);
    let pink = 0;
    for (let i = 0; i < length; i++) {
      const w = rand();
      pink = pink * 0.94 + w * 0.06;
      out[i] = w * 0.65 + pink * 0.85;
    }
    // Crossfade loop seam smoothly
    const seam = Math.min(1024, Math.floor(length / 6));
    for (let i = 0; i < seam; i++) {
      const f = i / seam;
      out[length - seam + i] = out[length - seam + i] * (1 - f) + out[i] * f;
    }
  }
  return buf;
}

export function createEverestDescentAudio(options = {}) {
  const getInjectedContext =
    typeof options?.getContext === 'function'
      ? options.getContext
      : typeof options?.audioContextFactory === 'function'
        ? options.audioContextFactory
        : null;
  const fixedContext = options?.sharedContext || null;
  const getSharedBus = typeof options?.getSharedBus === 'function' ? options.getSharedBus : null;

  let ctx = null;
  let ownsContext = true;
  let sharedContext = Boolean(getInjectedContext || fixedContext);
  let sharedBus = null;
  let connectedToSharedBus = false;

  let master = null;
  let reverbTap = null;
  let noiseBuf = null;
  let noiseSrc = null;

  // Ski DSP chains
  let skiEdgeFilter = null;
  let skiEdgeGain = null;
  let skiSprayFilter = null;
  let skiSprayGain = null;
  let skiPanner = null;
  let chatterLfo = null;
  let chatterLfoGain = null;

  // Air rush + sub-bass jetstream wind roar + paraglider canopy flutter chains
  let airFilter = null;
  let airGain = null;
  let subWindFilter = null;
  let subWindGain = null;
  let flutterFilter = null;
  let flutterGain = null;
  let flutterLfo = null;
  let flutterLfoGain = null;

  const ownedNodes = [];
  function track(node) {
    if (node) ownedNodes.push(node);
    return node;
  }

  let unlocked = false;
  let muted = false;
  let disposed = false;
  let varioNextAt = 0;
  let lastProxCueAt = -10;
  let lastState = {
    mode: 'walk',
    skiCarveGain: 0,
    skiSprayGain: 0,
    airRushGain: 0,
    subWindRoarGain: 0,
    airHushFrac: 0,
    canopyFlutterGain: 0,
    surfaceHardpack: 0,
    varioRateHz: 0,
    varioBeeps: 0,
    landings: 0,
    jumps: 0,
    flowCues: 0,
    lastFlowCue: '',
  };

  function canEmitOneShot() {
    return Boolean(ctx && master && noiseBuf && !muted && unlocked && !disposed && ctx.state === 'running');
  }

  function tryAttachSharedBus() {
    if (!ctx || !master || connectedToSharedBus || !getSharedBus) return;
    const bus = getSharedBus();
    if (!bus || (bus.ctx && bus.ctx !== ctx)) return;
    sharedBus = bus;
    if (bus.descentBus) {
      try {
        master.disconnect();
        master.connect(bus.descentBus);
        connectedToSharedBus = true;
      } catch {}
    }
    if (bus.reverbSend && reverbTap) {
      try {
        reverbTap.disconnect();
        reverbTap.connect(bus.reverbSend);
      } catch {}
    }
  }

  function ensureGraph() {
    if (ctx || disposed) {
      tryAttachSharedBus();
      return !!ctx;
    }
    const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
    try {
      if (fixedContext) {
        ctx = fixedContext;
        ownsContext = false;
        sharedContext = true;
      } else if (getInjectedContext) {
        ctx = getInjectedContext();
        ownsContext = false;
        sharedContext = true;
      } else {
        if (!AudioCtx) return false;
        ctx = new AudioCtx({ latencyHint: 'interactive' });
        ownsContext = true;
        sharedContext = false;
      }
      if (!ctx) return false;

      sharedBus = getSharedBus ? getSharedBus() : null;
      if (sharedBus && sharedBus.ctx && sharedBus.ctx !== ctx) {
        sharedBus = null;
      }

      master = track(ctx.createGain());
      master.gain.value = 0;
      if (sharedBus?.descentBus) {
        master.connect(sharedBus.descentBus);
        connectedToSharedBus = true;
      } else {
        master.connect(ctx.destination);
      }

      // Subtle 0.18 reverb send into shared 4.2s Himalayan Cathedral IR (Western Cwm wall echoes!)
      reverbTap = track(ctx.createGain());
      reverbTap.gain.value = 0.18;
      if (sharedBus?.reverbSend) {
        reverbTap.connect(sharedBus.reverbSend);
      }

      noiseBuf = createLoopingNoiseBuffer(ctx, 3.0);
      noiseSrc = track(ctx.createBufferSource());
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      // 1. Ski steel-edge carving scrape (crisp resonant bandpass 650..4800 Hz + 28 Hz ice chatter LFO)
      skiEdgeFilter = track(ctx.createBiquadFilter());
      skiEdgeFilter.type = 'bandpass';
      skiEdgeFilter.frequency.value = 1200;
      skiEdgeFilter.Q.value = 2.1;
      skiEdgeGain = track(ctx.createGain());
      skiEdgeGain.gain.value = 0;

      chatterLfo = track(ctx.createOscillator());
      chatterLfo.type = 'sine';
      chatterLfo.frequency.value = 28;
      chatterLfoGain = track(ctx.createGain());
      chatterLfoGain.gain.value = 0;
      chatterLfo.connect(chatterLfoGain);
      chatterLfoGain.connect(skiEdgeGain.gain);

      // 2. Ski powder spray whoosh (broader silky snow swoosh 220..1800 Hz)
      skiSprayFilter = track(ctx.createBiquadFilter());
      skiSprayFilter.type = 'bandpass';
      skiSprayFilter.frequency.value = 650;
      skiSprayFilter.Q.value = 0.85;
      skiSprayGain = track(ctx.createGain());
      skiSprayGain.gain.value = 0;

      skiPanner = ctx.createStereoPanner ? track(ctx.createStereoPanner()) : null;
      noiseSrc.connect(skiEdgeFilter);
      skiEdgeFilter.connect(skiEdgeGain);
      noiseSrc.connect(skiSprayFilter);
      skiSprayFilter.connect(skiSprayGain);
      if (skiPanner) {
        skiEdgeGain.connect(skiPanner);
        skiSprayGain.connect(skiPanner);
        skiPanner.connect(master);
        skiPanner.connect(reverbTap);
      } else {
        skiEdgeGain.connect(master);
        skiSprayGain.connect(master);
        skiEdgeGain.connect(reverbTap);
        skiSprayGain.connect(reverbTap);
      }

      // 3. High-speed air rush (shared by skiing & paragliding; ducks cleanly during airtime hush)
      airFilter = track(ctx.createBiquadFilter());
      airFilter.type = 'bandpass';
      airFilter.frequency.value = 520;
      airFilter.Q.value = 0.65;
      airGain = track(ctx.createGain());
      airGain.gain.value = 0;
      noiseSrc.connect(airFilter);
      airFilter.connect(airGain);
      airGain.connect(master);

      // 3b. Deep sub-bass jetstream wind roar (resonant lowpass 60-200 Hz > 75 km/h & proximity rush)
      subWindFilter = track(ctx.createBiquadFilter());
      subWindFilter.type = 'lowpass';
      subWindFilter.frequency.value = 92;
      subWindFilter.Q.value = 2.6;
      subWindGain = track(ctx.createGain());
      subWindGain.gain.value = 0;
      noiseSrc.connect(subWindFilter);
      subWindFilter.connect(subWindGain);
      subWindGain.connect(master);

      // 4. Paraglider ripstop nylon canopy flutter (low-mid LFO-modulated membrane rumble)
      flutterFilter = track(ctx.createBiquadFilter());
      flutterFilter.type = 'bandpass';
      flutterFilter.frequency.value = 210;
      flutterFilter.Q.value = 1.6;
      flutterGain = track(ctx.createGain());
      flutterGain.gain.value = 0;
      flutterLfo = track(ctx.createOscillator());
      flutterLfo.type = 'sine';
      flutterLfo.frequency.value = 7.5;
      flutterLfoGain = track(ctx.createGain());
      flutterLfoGain.gain.value = 0.0;
      noiseSrc.connect(flutterFilter);
      flutterFilter.connect(flutterGain);
      flutterLfo.connect(flutterLfoGain);
      flutterLfoGain.connect(flutterGain.gain);
      flutterGain.connect(master);

      noiseSrc.start();
      chatterLfo.start();
      flutterLfo.start();
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function unlock() {
    if (disposed) return false;
    if (!ensureGraph()) return false;
    unlocked = true;
    tryAttachSharedBus();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return true;
  }

  function setMuted(isMuted) {
    muted = !!isMuted;
    if (ctx && master) {
      const now = ctx.currentTime;
      master.gain.setTargetAtTime(muted ? 0 : 0.85, now, 0.04);
    }
  }

  function silence() {
    sharedBus?.setAirHush?.(0);
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    skiEdgeGain?.gain.setTargetAtTime(0, now, 0.05);
    skiSprayGain?.gain.setTargetAtTime(0, now, 0.05);
    if (chatterLfoGain) chatterLfoGain.gain.setTargetAtTime(0, now, 0.05);
    airGain?.gain.setTargetAtTime(0, now, 0.06);
    subWindGain?.gain.setTargetAtTime(0, now, 0.06);
    flutterGain?.gain.setTargetAtTime(0, now, 0.06);
    if (flutterLfoGain) flutterLfoGain.gain.setTargetAtTime(0, now, 0.05);
    master.gain.setTargetAtTime(0, now, 0.05);
  }

  function playTone(now, freq, startOffset, dur, peakGain, type = 'sine', slideTo = null) {
    const t0 = now + startOffset;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (slideTo != null && slideTo > 0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peakGain, t0 + Math.min(0.012, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.015);
  }

  function playNoiseSweep(now, startFreq, endFreq, filterType, Q, startOffset, dur, peakGain) {
    const t0 = now + startOffset;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filt = ctx.createBiquadFilter();
    filt.type = filterType;
    filt.Q.value = Q;
    filt.frequency.setValueAtTime(Math.max(25, startFreq), t0);
    filt.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), t0 + dur);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t0);
    ng.gain.linearRampToValueAtTime(peakGain, t0 + Math.min(0.014, dur * 0.22));
    ng.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filt);
    filt.connect(ng);
    ng.connect(master);
    src.start(t0, Math.random() * 1.6, dur + 0.03);
  }

  function triggerVarioBeep(varioMps) {
    if (!canEmitOneShot()) return;
    const now = ctx.currentTime;
    if (now < varioNextAt) return;
    // Authentic paragliding variometer: pitch & beep cadence rise cleanly with climb rate!
    const liftNorm = clamp((varioMps - 0.3) / 3.2, 0, 1);
    const freq = 660 + liftNorm * 580; // 660 Hz -> 1240 Hz
    const dur = 0.14 - liftNorm * 0.055;
    const gap = 0.44 - liftNorm * 0.25;
    varioNextAt = now + dur + gap;

    try {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.035, now + dur);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.085, now + 0.012);
      g.gain.setValueAtTime(0.085, now + Math.max(0.02, dur - 0.022));
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + dur + 0.01);
      lastState.varioRateHz = Math.round(freq);
      lastState.varioBeeps++;
    } catch {}
  }

  function playLanding(strength = 0.85) {
    const s = clamp(Number.isFinite(strength) ? strength : 0.85, 0.3, 1.5);
    // Slam shared descent music lowpass filter straight back to 18 kHz on landing stomp!
    sharedBus?.slamAirHush?.(s);
    lastState.airHushFrac = 0;
    if (!canEmitOneShot()) return;
    const now = ctx.currentTime;
    try {
      // 1. Deep real bass sub-thump sweeping 110 -> 32 Hz scaled with landing strength
      const thumpDur = 0.19 + s * 0.07;
      playTone(now, 110, 0, thumpDur, clamp(0.28 * s, 0.08, 0.42), 'sine', 32);
      // Warm low-mid body transient so stomp punch translates crisply on laptop & phone speakers
      playTone(now, 128 + s * 16, 0, 0.11 + s * 0.03, clamp(0.14 * s, 0.04, 0.22), 'triangle', 46);

      // 2. Crisp snow-edge crunch + high sunlit powder-spray burst
      playNoiseSweep(now, 1380 + s * 420, 620, 'bandpass', 1.05, 0, 0.20 + s * 0.08, clamp(0.20 * s, 0.06, 0.32));
      playNoiseSweep(now, 2600 + s * 550, 1450, 'highpass', 0.7, 0.005, 0.15 + s * 0.06, clamp(0.11 * s, 0.03, 0.18));
      lastState.landings++;
    } catch {}
  }

  function playFlowCue(kind, mult = 1) {
    if (!canEmitOneShot()) return;
    const now = ctx.currentTime;
    const mIdx = clamp(Math.round(mult || 1) - 1, 0, 4);
    const root = ALPINE_PENTATONIC_HZ[mIdx];
    const third = ALPINE_PENTATONIC_HZ[Math.min(ALPINE_PENTATONIC_HZ.length - 1, mIdx + 1)];
    const fifth = ALPINE_PENTATONIC_HZ[Math.min(ALPINE_PENTATONIC_HZ.length - 1, mIdx + 2)];
    const oct = ALPINE_PENTATONIC_HZ[Math.min(ALPINE_PENTATONIC_HZ.length - 1, mIdx + 3)];

    try {
      if (kind === 'gate') {
        // Crisp alpine speed-gate Doppler slice + ascending two-note pentatonic chime
        playNoiseSweep(now, 1050, 320, 'bandpass', 1.5, 0, 0.14, 0.14);
        playTone(now, root, 0, 0.17, 0.11, 'sine', root * 1.01);
        playTone(now, fifth, 0.055, 0.22, 0.10, 'triangle', fifth * 1.008);
      } else if (kind === 'ring') {
        // Soaring sunlit wind-ring Doppler whoosh + luminous harmonic bell shimmer
        playNoiseSweep(now, 1550, 380, 'bandpass', 1.15, 0, 0.24, 0.16);
        playTone(now, root, 0, 0.26, 0.10, 'sine');
        playTone(now, fifth, 0.045, 0.30, 0.11, 'sine');
        playTone(now, oct, 0.09, 0.34, 0.08, 'triangle');
      } else if (kind === 'kicker') {
        // Energetic snow-lip spring pop + upward pitch lift
        playNoiseSweep(now, 950, 2900, 'highpass', 0.85, 0, 0.14, 0.14);
        playTone(now, 210, 0, 0.14, 0.13, 'triangle', 580);
        playTone(now, third, 0.04, 0.16, 0.075, 'sine', fifth);
      } else if (kind === 'stomp') {
        // Locked-in stomp chord sparkle + tight celebratory accent
        playTone(now, 148, 0, 0.12, 0.16, 'sine', 56);
        playTone(now, root, 0.015, 0.24, 0.11, 'triangle');
        playTone(now, fifth, 0.065, 0.28, 0.11, 'sine');
      } else if (kind === 'carve') {
        // Quick metallic edge-boost glint + rapid snow-slice whoosh
        playNoiseSweep(now, 1800, 3200, 'bandpass', 2.2, 0, 0.11, 0.11);
        playTone(now, fifth, 0, 0.15, 0.085, 'sine', oct);
      } else if (kind === 'proximity') {
        if (now - lastProxCueAt < 0.45) return;
        lastProxCueAt = now;
        // Tight high-speed proximity rush Doppler pulse + low shimmer
        playNoiseSweep(now, 840, 240, 'bandpass', 1.8, 0, 0.13, 0.12);
        playTone(now, root * 0.5, 0, 0.14, 0.07, 'triangle', third * 0.5);
      } else if (kind === 'base-pop') {
        // Dramatic ripstop canopy deployment snap + booming air-catch + heroic 3-note arpeggio!
        playNoiseSweep(now, 2600, 520, 'bandpass', 0.9, 0, 0.11, 0.28);
        playNoiseSweep(now, 320, 95, 'lowpass', 2.2, 0.025, 0.26, 0.26);
        playTone(now, 140, 0.015, 0.22, 0.22, 'sine', 42);
        playTone(now, ALPINE_PENTATONIC_HZ[0], 0.07, 0.24, 0.10, 'triangle');
        playTone(now, ALPINE_PENTATONIC_HZ[2], 0.13, 0.28, 0.11, 'sine');
        playTone(now, ALPINE_PENTATONIC_HZ[5], 0.19, 0.38, 0.12, 'sine');
      } else if (kind === 'finish') {
        // Celebratory 4-note Himalayan alpine pentatonic fanfare (D5 -> F#5 -> A5 -> D6)
        playTone(now, ALPINE_PENTATONIC_HZ[0], 0.00, 0.28, 0.11, 'triangle');
        playTone(now, ALPINE_PENTATONIC_HZ[2], 0.09, 0.30, 0.11, 'sine');
        playTone(now, ALPINE_PENTATONIC_HZ[3], 0.18, 0.34, 0.12, 'sine');
        playTone(now, ALPINE_PENTATONIC_HZ[5], 0.28, 0.56, 0.14, 'triangle');
        playTone(now, ALPINE_PENTATONIC_HZ[5] * 0.5, 0.28, 0.52, 0.08, 'sine');
      } else {
        return;
      }
      lastState.flowCues++;
      lastState.lastFlowCue = kind;
    } catch {}
  }

  function triggerImpact(kind, strength = 0.7) {
    if (kind === 'ski-land' || kind === 'glide-landed') {
      playLanding(strength);
      return;
    }
    if (!canEmitOneShot()) return;
    const now = ctx.currentTime;
    const s = clamp(strength, 0.25, 1.5);
    if (kind === 'ski-jump') {
      try {
        // Quick crisp ski-tail snap & pop off snow lip
        playNoiseSweep(now, 900, 2400, 'highpass', 0.75, 0, 0.15, 0.16 * s);
        lastState.jumps++;
      } catch {}
    } else if (kind === 'ski-scrape') {
      try {
        // Metallic ski-edge grit scrape off granite/serac ice
        playNoiseSweep(now, 2600, 1100, 'bandpass', 2.4, 0, 0.18, 0.24 * s);
        playNoiseSweep(now + 0.02, 520, 180, 'lowpass', 0.9, 0, 0.16, 0.18 * s);
      } catch {}
    } else if (kind === 'ski-crash') {
      try {
        // Visceral sub-bass impact thump + billowing snow tumble explosion
        playLanding(Math.min(1.4, 0.95 * s));
        playNoiseSweep(now, 1400, 220, 'bandpass', 0.85, 0, 0.42, 0.34 * s);
        playNoiseSweep(now + 0.06, 360, 85, 'lowpass', 0.7, 0, 0.36, 0.32 * s);
      } catch {}
    }
  }

  function update({ active = false, mode = 'walk', ski = null, glide = null, stormLevel = 0, altM = null }) {
    lastState.mode = mode;
    const storm = clamp(stormLevel || 0, 0, 1);
    const inDescent = mode === 'ski' || mode === 'glide';
    if (!active || muted || (!inDescent && storm < 0.18)) {
      lastState.skiCarveGain = 0;
      lastState.skiSprayGain = 0;
      lastState.airRushGain = 0;
      lastState.subWindRoarGain = 0;
      lastState.airHushFrac = 0;
      lastState.canopyFlutterGain = 0;
      lastState.surfaceHardpack = 0;
      if (ctx) silence();
      else sharedBus?.setAirHush?.(0);
      return;
    }

    // Dual-surface altitude awareness: upper Lhotse/South Col icy hardpack (>7,000m) vs Western Cwm deep powder
    const safeAlt = Number.isFinite(altM)
      ? altM
      : Number.isFinite(ski?.altM)
        ? ski.altM
        : Number.isFinite(glide?.altM)
          ? glide.altM
          : 6500;
    const hardpack = clamp((safeAlt - 6650) / 1450, 0, 1);

    // Always compute DSP target telemetry even before first user gesture unlock (for QA verification)
    let edgeG = 0, edgeFreq = 1200, edgeQ = 2.1, chatterAmp = 0;
    let sprayG = 0, sprayFreq = 650, sprayQ = 0.85, pan = 0;
    let airG = storm * 0.13, airFreq = 290 + storm * 480, flutG = 0, flutRate = 7.5;
    let subWindG = storm * 0.06, subWindFreq = 82 + storm * 28;
    let airHush = 0;

    if (mode === 'ski' && ski) {
      const spd = ski.speedMps ?? ski.speed ?? 0;
      const speedKmh = ski.speedKmh ?? spd * 3.6;
      const spdNorm = clamp(spd / 28, 0, 1.15);
      const edgeMag = Math.abs(ski.edge || 0);
      const brakeBoost = ski.braking ? 0.65 : 0;

      // Deep sub-bass jetstream roar scaling smoothly above 75 km/h
      const jetNorm = clamp((speedKmh - 75) / 55, 0, 1.2);
      subWindG = clamp(Math.max(subWindG, jetNorm * 0.24 + storm * 0.06), 0, 0.34);
      subWindFreq = clamp(64 + jetNorm * 98 + storm * 24, 60, 200);

      if (ski.grounded) {
        // Icy high-altitude hardpack emphasizes metallic steel-edge scrape + 28 Hz chatter;
        // lower Western Cwm bowls emphasize silky booming deep-powder pillow swoosh!
        const powderBoost = 1 - hardpack * 0.42;
        edgeG = clamp(spdNorm * (0.045 + edgeMag * (0.13 + hardpack * 0.05) + brakeBoost * 0.12), 0, 0.26);
        edgeFreq = 760 + spdNorm * 1950 + edgeMag * 1350 + hardpack * 620;
        edgeQ = 1.85 + hardpack * 0.95;
        chatterAmp = edgeG * hardpack * (0.28 + edgeMag * 0.22);

        sprayG = clamp(spdNorm * (0.024 + edgeMag * 0.20 + brakeBoost * 0.16) * powderBoost, 0, 0.28);
        sprayFreq = 240 + spdNorm * 580 + edgeMag * 420 + hardpack * 240;
        sprayQ = 0.70 + hardpack * 0.35;
        pan = clamp((ski.edge || 0) * 0.35, -0.4, 0.4);
        airG = Math.max(airG, clamp((spd - 10) / 22, 0, 1) * 0.12 + storm * 0.08);
        airFreq = 340 + spdNorm * 620 + storm * 220;
      } else {
        edgeG = 0;
        sprayG = 0;
        chatterAmp = 0;
        airG = Math.max(airG, 0.06 + spdNorm * 0.16 + storm * 0.08);
        airFreq = 580 + spdNorm * 820;

        // Big-Air Lowpass Halo: smoothly duck mid/high air & music filter to 480 Hz when airborne > 0.35s
        // so stomping back onto snow slams full-spectrum back open!
        const airTime = ski.airTime || 0;
        if (airTime > 0.35) {
          airHush = clamp((airTime - 0.35) / 0.45, 0, 1);
          airG *= (1 - airHush * 0.58);
          airFreq = airFreq * (1 - airHush * 0.56) + 215 * (airHush * 0.56);
          subWindG *= (1 - airHush * 0.36);
        }
      }
    } else if (mode === 'glide' && glide) {
      const air = glide.airspeedMps ?? glide.airspeed ?? 14;
      const speedKmh = Math.max(glide.speedKmh ?? 0, air * 3.6);
      const airNorm = clamp((air - 6) / 20, 0, 1.2);
      const bankMag = Math.abs(glide.roll || 0);
      const prox = clamp(glide.proximityFrac || 0, 0, 1);
      const thermBoost = (glide.liftMps || 0) > 0.6 ? 0.04 : 0;

      airG = clamp(Math.max(airG, 0.05 + airNorm * 0.16 + prox * 0.06 + thermBoost + storm * 0.07), 0, 0.28);
      airFreq = 360 + airNorm * 780 + (glide.speedBar || 0) * 320 + prox * 210 + storm * 180;

      // Support Big-Air Lowpass Halo in glide (airTime > 0.35s or soaring through cloud deck)
      const gAirTime = glide.airTime || 0;
      if (gAirTime > 0.35) {
        airHush = clamp((gAirTime - 0.35) / 0.45, 0, 1);
      } else if (glide.inCloudDeck) {
        airHush = 0.38;
      }
      if (airHush > 0) {
        airG *= (1 - airHush * 0.42);
        airFreq = airFreq * (1 - airHush * 0.45) + 260 * (airHush * 0.45);
      }

      // Deep sub-bass jetstream wind roar scaling above 75 km/h and boosted dynamically by proximityFrac
      const jetNorm = clamp((speedKmh - 75) / 55, 0, 1.2);
      subWindG = clamp(Math.max(subWindG, jetNorm * 0.22 + prox * 0.21 + storm * 0.06), 0, 0.36);
      subWindFreq = clamp(64 + jetNorm * 86 + prox * 52 + storm * 20, 60, 200);

      const gustLoad = clamp(bankMag * 1.1 + ((glide.leftBrake || 0) + (glide.rightBrake || 0)) * 0.35 + (glide.liftMps || 0) * 0.18 + prox * 0.45 + storm * 0.65, 0, 1.4);
      flutG = clamp(0.015 + gustLoad * 0.095, 0, 0.16);
      flutRate = 5.5 + airNorm * 5.0 + gustLoad * 4.5;

      if ((glide.varioMps || 0) > 0.35 && glide.phase !== 'launch') {
        triggerVarioBeep(glide.varioMps);
      } else {
        lastState.varioRateHz = 0;
      }
    }

    lastState.skiCarveGain = +edgeG.toFixed(3);
    lastState.skiSprayGain = +sprayG.toFixed(3);
    lastState.airRushGain = +airG.toFixed(3);
    lastState.subWindRoarGain = +subWindG.toFixed(3);
    lastState.airHushFrac = +airHush.toFixed(3);
    lastState.canopyFlutterGain = +flutG.toFixed(3);
    lastState.surfaceHardpack = +hardpack.toFixed(3);

    // Always synchronize Big-Air Lowpass Halo with shared ascent music bus!
    tryAttachSharedBus();
    sharedBus?.setAirHush?.(airHush);

    if (!ctx || !unlocked) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
      return;
    }

    const now = ctx.currentTime;
    master.gain.setTargetAtTime(0.88, now, 0.05);
    skiEdgeGain.gain.setTargetAtTime(edgeG, now, 0.04);
    skiEdgeFilter.frequency.setTargetAtTime(edgeFreq, now, 0.05);
    skiEdgeFilter.Q.setTargetAtTime(edgeQ, now, 0.08);
    if (chatterLfoGain) chatterLfoGain.gain.setTargetAtTime(chatterAmp, now, 0.05);

    skiSprayGain.gain.setTargetAtTime(sprayG, now, 0.045);
    skiSprayFilter.frequency.setTargetAtTime(sprayFreq, now, 0.05);
    skiSprayFilter.Q.setTargetAtTime(sprayQ, now, 0.08);
    if (skiPanner) skiPanner.pan.setTargetAtTime(pan, now, 0.06);

    const airTc = airHush > 0 ? 0.11 : 0.06;
    airGain.gain.setTargetAtTime(airG, now, airTc);
    airFilter.frequency.setTargetAtTime(airFreq, now, airTc);

    subWindGain.gain.setTargetAtTime(subWindG, now, 0.08);
    subWindFilter.frequency.setTargetAtTime(subWindFreq, now, 0.09);

    flutterGain.gain.setTargetAtTime(flutG, now, 0.07);
    flutterLfo.frequency.setTargetAtTime(flutRate, now, 0.08);
    flutterLfoGain.gain.setTargetAtTime(flutG * 0.55, now, 0.07);
  }

  function diagnostics() {
    return {
      unlocked,
      muted,
      sharedContext,
      connectedToSharedBus,
      contextState: ctx?.state ?? 'idle',
      ...lastState,
    };
  }

  function dispose() {
    disposed = true;
    sharedBus?.setAirHush?.(0);
    try { noiseSrc?.stop(); } catch {}
    try { chatterLfo?.stop(); } catch {}
    try { flutterLfo?.stop(); } catch {}
    for (const node of ownedNodes) {
      try { node.disconnect(); } catch {}
    }
    ownedNodes.length = 0;
    if (ownsContext) {
      try { ctx?.close(); } catch {}
    }
    ctx = null;
    sharedBus = null;
    connectedToSharedBus = false;
  }

  return {
    unlock,
    setMuted,
    silence,
    update,
    triggerImpact,
    playLanding,
    playFlowCue,
    diagnostics,
    dispose,
  };
}

