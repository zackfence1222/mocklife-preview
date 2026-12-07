/**
 * Restrained Web Audio synthesizer for MockLife aerial drone scenes.
 * Obeys MockLife host mute protocol (`ml-set-muted`), suspends cleanly when paused/hidden,
 * and tears down all audio nodes on `dispose()`.
 */
export class DroneAudioEngine {
    ctx = null;
    master = null;
    osc1 = null;
    osc2 = null;
    noiseSrc = null;
    rotorGain = null;
    windGain = null;
    windFilter = null;
    userEnabled = false;
    hostMuted = false;
    paused = false;
    disposed = false;
    get isAudible() {
        return this.userEnabled && !this.hostMuted && !this.paused && !this.disposed;
    }
    ensureContext() {
        if (this.disposed)
            return false;
        if (this.ctx)
            return true;
        const AudioCtx = globalThis.AudioContext ??
            (typeof window !== 'undefined' ? window.webkitAudioContext : undefined);
        if (!AudioCtx)
            return false;
        const ctx = new AudioCtx();
        this.ctx = ctx;
        const master = ctx.createGain();
        master.gain.value = 0.0;
        master.connect(ctx.destination);
        this.master = master;
        const rotorFilter = ctx.createBiquadFilter();
        rotorFilter.type = 'lowpass';
        rotorFilter.frequency.value = 400;
        rotorFilter.Q.value = 1.6;
        const rotorGain = ctx.createGain();
        rotorGain.gain.value = 0.048;
        this.rotorGain = rotorGain;
        const osc1 = ctx.createOscillator();
        osc1.type = 'triangle';
        osc1.frequency.value = 136;
        this.osc1 = osc1;
        const osc2 = ctx.createOscillator();
        osc2.type = 'sawtooth';
        osc2.frequency.value = 274;
        this.osc2 = osc2;
        const osc2Gain = ctx.createGain();
        osc2Gain.gain.value = 0.18;
        osc1.connect(rotorFilter);
        osc2.connect(osc2Gain);
        osc2Gain.connect(rotorFilter);
        rotorFilter.connect(rotorGain);
        rotorGain.connect(master);
        const bufLen = ctx.sampleRate * 2;
        const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < bufLen; i++) {
            const white = Math.random() * 2 - 1;
            b0 = 0.997 * b0 + white * 0.029;
            b1 = 0.985 * b1 + white * 0.032;
            b2 = 0.950 * b2 + white * 0.048;
            data[i] = (b0 + b1 + b2 + white * 0.015) * 2.0;
        }
        const noiseSrc = ctx.createBufferSource();
        noiseSrc.buffer = noiseBuf;
        noiseSrc.loop = true;
        this.noiseSrc = noiseSrc;
        const windFilter = ctx.createBiquadFilter();
        windFilter.type = 'bandpass';
        windFilter.frequency.value = 320;
        windFilter.Q.value = 0.9;
        this.windFilter = windFilter;
        const windGain = ctx.createGain();
        windGain.gain.value = 0.0;
        this.windGain = windGain;
        noiseSrc.connect(windFilter);
        windFilter.connect(windGain);
        windGain.connect(master);
        osc1.start();
        osc2.start();
        noiseSrc.start();
        return true;
    }
    syncGain() {
        if (!this.ctx || !this.master)
            return;
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        const target = this.isAudible ? 0.58 : 0.0;
        this.master.gain.setTargetAtTime(target, now, 0.1);
    }
    toggle() {
        if (!this.ensureContext())
            return false;
        if (this.ctx?.state === 'suspended') {
            void this.ctx.resume();
        }
        this.userEnabled = !this.userEnabled;
        if (this.userEnabled)
            this.hostMuted = false;
        this.syncGain();
        return this.isAudible;
    }
    setHostMuted(muted) {
        this.hostMuted = Boolean(muted);
        this.syncGain();
    }
    setPaused(paused) {
        this.paused = Boolean(paused);
        this.syncGain();
        if (this.ctx) {
            if (this.paused && this.ctx.state === 'running') {
                void this.ctx.suspend();
            }
            else if (!this.paused && this.userEnabled && !this.hostMuted && this.ctx.state === 'suspended') {
                void this.ctx.resume();
            }
        }
    }
    update(speedNorm, climbRate, fastMode) {
        if (!this.ctx || !this.isAudible || !this.osc1 || !this.osc2 || !this.rotorGain || !this.windFilter || !this.windGain) {
            return;
        }
        const now = this.ctx.currentTime;
        const load = Math.min(1.8, speedNorm * 0.85 + Math.max(0, climbRate) * 0.5);
        const baseFreq = fastMode ? 162 : 130;
        const f1 = baseFreq + load * (fastMode ? 88 : 48);
        this.osc1.frequency.setTargetAtTime(f1, now, 0.06);
        this.osc2.frequency.setTargetAtTime(f1 * 2.015, now, 0.06);
        this.rotorGain.gain.setTargetAtTime(0.042 + load * 0.04, now, 0.08);
        this.windFilter.frequency.setTargetAtTime(270 + speedNorm * 880, now, 0.08);
        this.windGain.gain.setTargetAtTime(Math.min(0.16, speedNorm * 0.1), now, 0.08);
    }
    playRingChime(comboIndex) {
        if (!this.ctx || !this.master || !this.isAudible)
            return;
        const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
        const freq = notes[comboIndex % notes.length] ?? 659.25;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + 0.14);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.44);
    }
    playShutter() {
        if (!this.ctx || !this.master || !this.isAudible)
            return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(1050, now);
        osc.frequency.exponentialRampToValueAtTime(210, now + 0.05);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.065);
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        try {
            this.osc1?.stop();
            this.osc2?.stop();
            this.noiseSrc?.stop();
        }
        catch {
            // Ignore already-stopped nodes
        }
        if (this.ctx) {
            void this.ctx.close().catch(() => { });
        }
        this.ctx = null;
        this.master = null;
        this.osc1 = null;
        this.osc2 = null;
        this.noiseSrc = null;
        this.rotorGain = null;
        this.windGain = null;
        this.windFilter = null;
    }
}
