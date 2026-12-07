/**
 * Procedural Web Audio Synthesizer for Suga Shrine Anime Experience
 * Zero external audio files required; mobile-safe lazy AudioContext unlock.
 */
export class AnimeAudioEngine {
    ctx = null;
    muted = false;
    lastTickAt = 0;
    ensureContext() {
        if (this.muted)
            return null;
        if (!this.ctx) {
            const win = window;
            const AC = window.AudioContext ?? win.webkitAudioContext;
            if (!AC)
                return null;
            this.ctx = new AC();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => { });
        }
        return this.ctx;
    }
    toggleMute() {
        this.muted = !this.muted;
        return this.muted;
    }
    playTone(freq, duration = 0.35, type = 'sine', gainVal = 0.08, delay = 0) {
        const ctx = this.ensureContext();
        if (!ctx)
            return;
        const now = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.03);
    }
    playTimelineTick(t) {
        const now = performance.now();
        if (now - this.lastTickAt < 75)
            return;
        this.lastTickAt = now;
        // Pentatonic crystalline tick sweeping with timeline
        const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
        const idx = Math.min(scale.length - 1, Math.max(0, Math.floor(t * scale.length)));
        const freq = scale[idx] ?? 523.25;
        this.playTone(freq, 0.14, 'triangle', 0.035);
    }
    playResonanceChord() {
        // Lush Shinkai-inspired piano/celesta major-9th arpeggio
        const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
        notes.forEach((f, i) => {
            this.playTone(f, 1.4, 'sine', 0.065, i * 0.075);
            this.playTone(f * 2, 0.9, 'triangle', 0.02, i * 0.075);
        });
    }
    playEasterEggChime() {
        const notes = [880.0, 1174.66, 1318.51, 1760.0];
        notes.forEach((f, i) => {
            this.playTone(f, 0.65, 'sine', 0.055, i * 0.06);
        });
    }
    playShutterSound() {
        const ctx = this.ensureContext();
        if (!ctx)
            return;
        // Crisp mechanical SLR shutter click
        const bufferSize = Math.floor(ctx.sampleRate * 0.07);
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.18));
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1900;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.22, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        noise.start();
    }
}
