/**
 * Procedural WebAudio Engine for Kamakura-Kōkō-Mae Crossing:
 * - Authentic Japanese crossing bell ("Kan-Kan-Kan" metallic harmonic strike)
 * - Gentle Shonan coastal ocean surf ambience
 * - Camera shutter click for Photo Mode
 */
export class CrossingAudioEngine {
    ctx = null;
    enabled = false;
    lastBellStep = -1;
    surfGain = null;
    getAudioContextConstructor() {
        const win = window;
        return window.AudioContext ?? win.webkitAudioContext ?? null;
    }
    toggle() {
        if (!this.ctx) {
            const AudioCtx = this.getAudioContextConstructor();
            if (!AudioCtx)
                return false;
            this.ctx = new AudioCtx();
            this._initOceanSurf();
        }
        this.enabled = !this.enabled;
        if (this.enabled && this.ctx.state === 'suspended') {
            void this.ctx.resume();
        }
        if (this.surfGain) {
            this.surfGain.gain.setTargetAtTime(this.enabled ? 0.065 : 0.0, this.ctx.currentTime, 0.25);
        }
        return this.enabled;
    }
    _initOceanSurf() {
        if (!this.ctx)
            return;
        const bufferSize = this.ctx.sampleRate * 3;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            const sample = (lastOut + 0.02 * white) / 1.02;
            lastOut = sample;
            data[i] = sample * 2.5;
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 420;
        this.surfGain = this.ctx.createGain();
        this.surfGain.gain.value = 0.0;
        noise.connect(filter);
        filter.connect(this.surfGain);
        this.surfGain.connect(this.ctx.destination);
        noise.start();
    }
    _strikeBell() {
        if (!this.ctx || !this.enabled)
            return;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        // Classic Japanese crossing bell dual metallic partials (~720Hz & ~1485Hz)
        const freqs = [725, 1490, 2240];
        const amps = [0.14, 0.07, 0.025];
        freqs.forEach((f, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = idx === 0 ? 'triangle' : 'sine';
            osc.frequency.setValueAtTime(f, now);
            const amp = amps[idx] ?? 0.05;
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(amp, now + 0.008);
            gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.36);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.38);
        });
    }
    playShutter() {
        if (!this.ctx) {
            const AudioCtx = this.getAudioContextConstructor();
            if (!AudioCtx)
                return;
            this.ctx = new AudioCtx();
        }
        if (this.ctx.state === 'suspended') {
            void this.ctx.resume();
        }
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(920, now);
        osc.frequency.exponentialRampToValueAtTime(180, now + 0.06);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.08);
    }
    playTrainChime() {
        if (!this.ctx || !this.enabled)
            return;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        // Gentle Japanese railway departure chime (2-note major 3rd bell)
        [587.3, 739.9, 880.0].forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.14);
            gain.gain.setValueAtTime(0.001, now + idx * 0.14);
            gain.gain.linearRampToValueAtTime(0.11, now + idx * 0.14 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.55);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + idx * 0.14);
            osc.stop(now + idx * 0.14 + 0.58);
        });
    }
    update(elapsed, warningActive) {
        if (!this.enabled || !this.ctx)
            return;
        // Gentle surf wave swell modulation
        if (this.surfGain) {
            const swell = 0.048 + 0.024 * Math.sin(elapsed * 0.55);
            this.surfGain.gain.setTargetAtTime(swell, this.ctx.currentTime, 0.15);
        }
        if (warningActive) {
            const step = Math.floor(elapsed * 2.15);
            if (step !== this.lastBellStep) {
                this.lastBellStep = step;
                this._strikeBell();
            }
        }
    }
}
