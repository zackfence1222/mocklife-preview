/**
 * Procedural Web Audio Engine for Enoshima & Shichirigahama Coast
 * - Gentle rhythmic Sagami Bay ocean waves
 * - Shonan Black Kite ("ピーヒョロロ") call
 * - Cute Island Cat meow, anime discovery chimes & fanfare
 */
export class EnoshimaAudioEngine {
    ctx = null;
    muted = true;
    masterGain = null;
    waveRunning = false;
    _ensureContext() {
        if (!this.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC)
                return false;
            this.ctx = new AC();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = this.muted ? 0 : 0.45;
            this.masterGain.connect(this.ctx.destination);
        }
        if (this.ctx.state === 'suspended') {
            void this.ctx.resume();
        }
        return true;
    }
    toggleMute() {
        this.muted = !this.muted;
        if (!this.muted) {
            if (this._ensureContext() && this.ctx && this.masterGain) {
                this.masterGain.gain.setTargetAtTime(0.45, this.ctx.currentTime, 0.08);
                if (!this.waveRunning)
                    this._startOceanAmbience();
            }
        }
        else if (this.masterGain && this.ctx) {
            this.masterGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.08);
        }
        return !this.muted;
    }
    _startOceanAmbience() {
        if (!this.ctx || !this.masterGain)
            return;
        this.waveRunning = true;
        const bufferSize = this.ctx.sampleRate * 4;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            const sample = (lastOut + 0.02 * white) / 1.02;
            lastOut = sample;
            data[i] = sample * 2.8;
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 340;
        const waveGain = this.ctx.createGain();
        waveGain.gain.value = 0.24;
        // Slow rhythmic Shonan surf swell LFO
        const lfo = this.ctx.createOscillator();
        lfo.frequency.value = 0.14;
        const lfoGain = this.ctx.createGain();
        lfoGain.gain.value = 0.11;
        lfo.connect(lfoGain);
        lfoGain.connect(waveGain.gain);
        lfo.start();
        noise.connect(filter);
        filter.connect(waveGain);
        waveGain.connect(this.masterGain);
        noise.start();
    }
    playCatMeow() {
        if (this.muted || !this._ensureContext() || !this.ctx || !this.masterGain)
            return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, t);
        osc.frequency.exponentialRampToValueAtTime(860, t + 0.11);
        osc.frequency.exponentialRampToValueAtTime(610, t + 0.34);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.24, t + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.4);
    }
    playHawkCry() {
        if (this.muted || !this._ensureContext() || !this.ctx || !this.masterGain)
            return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        // Classic Japanese Black Kite "Pii-hyororo!" whistle contour
        osc.frequency.setValueAtTime(2150, t);
        osc.frequency.exponentialRampToValueAtTime(2650, t + 0.12);
        osc.frequency.exponentialRampToValueAtTime(1950, t + 0.32);
        osc.frequency.exponentialRampToValueAtTime(2200, t + 0.44);
        osc.frequency.exponentialRampToValueAtTime(1650, t + 0.65);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.18, t + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.68);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.72);
    }
    playDiscoveryChime() {
        if (this.muted || !this._ensureContext() || !this.ctx || !this.masterGain)
            return;
        const ctx = this.ctx;
        const masterGain = this.masterGain;
        const t = ctx.currentTime;
        const notes = [587.33, 880.0, 1174.66]; // D5 - A5 - D6 anime sparkle
        notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.001, t + i * 0.07);
            gain.gain.linearRampToValueAtTime(0.18, t + i * 0.07 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.42);
            osc.connect(gain);
            gain.connect(masterGain);
            osc.start(t + i * 0.07);
            osc.stop(t + i * 0.07 + 0.45);
        });
    }
    playSoftTick() {
        if (this.muted || !this._ensureContext() || !this.ctx || !this.masterGain)
            return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(720, t);
        osc.frequency.exponentialRampToValueAtTime(960, t + 0.08);
        gain.gain.setValueAtTime(0.16, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.16);
    }
    playMissThud() {
        if (this.muted || !this._ensureContext() || !this.ctx || !this.masterGain)
            return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(190, t);
        osc.frequency.exponentialRampToValueAtTime(75, t + 0.25);
        gain.gain.setValueAtTime(0.22, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.3);
    }
    playVictoryFanfare() {
        if (this.muted || !this._ensureContext() || !this.ctx || !this.masterGain)
            return;
        const ctx = this.ctx;
        const masterGain = this.masterGain;
        const t = ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.001, t + i * 0.11);
            gain.gain.linearRampToValueAtTime(0.22, t + i * 0.11 + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.11 + 0.65);
            osc.connect(gain);
            gain.connect(masterGain);
            osc.start(t + i * 0.11);
            osc.stop(t + i * 0.11 + 0.7);
        });
    }
}
