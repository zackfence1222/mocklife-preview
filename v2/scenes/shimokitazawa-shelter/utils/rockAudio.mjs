export class RockAudioEngine {
    ctx;
    muted;
    stepTimer;
    stepIndex;
    constructor() {
        this.ctx = null;
        this.muted = false;
        this.stepTimer = null;
        this.stepIndex = 0;
    }
    ensureContext() {
        if (!this.ctx) {
            const win = window;
            const AudioCtx = window.AudioContext || win.webkitAudioContext;
            if (AudioCtx)
                this.ctx = new AudioCtx();
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => { });
        }
    }
    setMuted(m) {
        this.muted = m;
    }
    // Synthesize kick drum
    playKick(time) {
        if (this.muted || !this.ctx)
            return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(140, time);
        osc.frequency.exponentialRampToValueAtTime(42, time + 0.12);
        gain.gain.setValueAtTime(0.32, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(time);
        osc.stop(time + 0.15);
    }
    // Synthesize snare drum
    playSnare(time) {
        if (this.muted || !this.ctx)
            return;
        const bufSize = Math.floor(this.ctx.sampleRate * 0.11);
        const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++)
            data[i] = Math.random() * 2 - 1;
        const noise = this.ctx.createBufferSource();
        noise.buffer = buf;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 1100;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.18, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
        noise.connect(filter).connect(gain).connect(this.ctx.destination);
        noise.start(time);
        noise.stop(time + 0.12);
    }
    // Synthesize driving indie rock bass note
    playBass(time, freq) {
        if (this.muted || !this.ctx)
            return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, time);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 520;
        gain.gain.setValueAtTime(0.14, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.19);
        osc.connect(filter).connect(gain).connect(this.ctx.destination);
        osc.start(time);
        osc.stop(time + 0.2);
    }
    // Play a single 8th-note step of the 132 BPM J-Rock groove (I - V - vi - IV in D major)
    playBackingStep(step, energized = false) {
        if (this.muted || !this.ctx)
            return;
        const now = this.ctx.currentTime + 0.01;
        const beatInBar = step % 8;
        const bar = Math.floor(step / 8) % 4;
        const bassRoots = [73.42, 110.0, 123.47, 98.0]; // D2, A2, B2, G2
        if (beatInBar === 0 || beatInBar === 3 || beatInBar === 4) {
            this.playKick(now);
        }
        if (beatInBar === 2 || beatInBar === 6) {
            this.playSnare(now);
        }
        const rootFreq = bassRoots[bar] ?? 73.42;
        this.playBass(now, rootFreq * (energized && beatInBar % 2 === 1 ? 2 : 1));
    }
    // Crisp guitar strum chime on hitting a rhythm note
    playHitNote(lane, grade = 'PERFECT') {
        this.ensureContext();
        if (this.muted || !this.ctx)
            return;
        const now = this.ctx.currentTime;
        const laneFreqs = [293.66, 369.99, 440.0]; // D4, F#4, A4 power triad
        const base = laneFreqs[lane % 3] ?? 293.66;
        const osc = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc2.type = 'sawtooth';
        osc.frequency.setValueAtTime(base, now);
        osc2.frequency.setValueAtTime(base * 1.5, now);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = grade === 'PERFECT' ? 2800 : 1600;
        gain.gain.setValueAtTime(grade === 'PERFECT' ? 0.22 : 0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(filter);
        osc2.connect(filter);
        filter.connect(gain).connect(this.ctx.destination);
        osc.start(now);
        osc2.start(now);
        osc.stop(now + 0.23);
        osc2.stop(now + 0.23);
    }
    // Muted guitar thud on MISS
    playMiss() {
        this.ensureContext();
        if (this.muted || !this.ctx)
            return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(115, now);
        osc.frequency.exponentialRampToValueAtTime(65, now + 0.12);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.14);
    }
    // Dramatic Mango Box Shatter + Spotlight Fanfare!
    playBoxBreakFanfare() {
        this.ensureContext();
        if (this.muted || !this.ctx)
            return;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const chord = [293.66, 369.99, 440.0, 587.33, 739.99];
        chord.forEach((f, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(f, now + idx * 0.045);
            const filter = ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 3200;
            gain.gain.setValueAtTime(0.16, now + idx * 0.045);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.65);
            osc.connect(filter).connect(gain).connect(ctx.destination);
            osc.start(now + idx * 0.045);
            osc.stop(now + idx * 0.045 + 0.68);
        });
    }
    // Cheerful chime (or cute high meow) when finding a hidden object
    playFindChime(isCat = false) {
        this.ensureContext();
        if (this.muted || !this.ctx)
            return;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const notes = isCat ? [660, 880, 1175] : [523.25, 659.25, 783.99];
        notes.forEach((f, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = isCat ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(f, now + i * 0.07);
            if (isCat && i === 2) {
                osc.frequency.exponentialRampToValueAtTime(980, now + i * 0.07 + 0.22);
            }
            gain.gain.setValueAtTime(0.20, now + i * 0.07);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.25);
            osc.connect(gain).connect(ctx.destination);
            osc.start(now + i * 0.07);
            osc.stop(now + i * 0.07 + 0.26);
        });
    }
}
