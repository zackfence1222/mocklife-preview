export class ShinjukuAudioEngine {
    ctx;
    enabled;
    rainGain;
    masterGain;
    rainIntensity;
    melodyIndex;
    melodyNotes;
    bassNotes;
    constructor() {
        this.ctx = null;
        this.enabled = false;
        this.rainGain = null;
        this.masterGain = null;
        this.rainIntensity = 0.85;
        this.melodyIndex = 0;
        // Healing lyrical anime piano sequence (D major / B minor pentatonic-diatonic arpeggio)
        // Frequencies in Hz
        this.melodyNotes = [
            587.33, // D5
            659.25, // E5
            739.99, // F#5
            880.0, // A5
            739.99, // F#5
            659.25, // E5
            493.88, // B4
            587.33, // D5
            739.99, // F#5
            880.0, // A5
            987.77, // B5
            1174.66, // D6
            880.0, // A5
            739.99, // F#5
            659.25, // E5
            587.33, // D5
        ];
        this.bassNotes = [
            146.83, // D3
            196.0, // G3
            246.94, // B3
            220.0, // A3
        ];
    }
    init() {
        if (this.ctx)
            return;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx)
            return;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.72;
        this.masterGain.connect(this.ctx.destination);
        // Rain ambience (filtered pink-ish noise buffer)
        const bufferSize = this.ctx.sampleRate * 3;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            b0 = 0.997 * b0 + white * 0.029;
            b1 = 0.985 * b1 + white * 0.032;
            b2 = 0.950 * b2 + white * 0.048;
            data[i] = (b0 + b1 + b2 + white * 0.045) * 0.5;
        }
        const noiseSrc = this.ctx.createBufferSource();
        noiseSrc.buffer = buffer;
        noiseSrc.loop = true;
        const rainFilter = this.ctx.createBiquadFilter();
        rainFilter.type = 'bandpass';
        rainFilter.frequency.value = 1450;
        rainFilter.Q.value = 0.55;
        this.rainGain = this.ctx.createGain();
        this.rainGain.gain.value = 0.0;
        noiseSrc.connect(rainFilter);
        rainFilter.connect(this.rainGain);
        this.rainGain.connect(this.masterGain);
        noiseSrc.start();
    }
    toggle() {
        this.init();
        if (!this.ctx)
            return false;
        if (this.ctx.state === 'suspended') {
            void this.ctx.resume();
        }
        this.enabled = !this.enabled;
        this.setRainIntensity(this.rainIntensity);
        return this.enabled;
    }
    ensureEnabledForPlay() {
        if (!this.enabled)
            return;
        this.init();
        if (this.ctx && this.ctx.state === 'suspended') {
            void this.ctx.resume();
        }
    }
    setRainIntensity(val) {
        this.rainIntensity = Math.max(0, Math.min(1, val));
        if (!this.rainGain || !this.ctx)
            return;
        const target = this.enabled ? 0.025 + this.rainIntensity * 0.16 : 0.0;
        this.rainGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
    }
    playPianoTone(freq, duration = 1.9, volume = 0.22, delay = 0) {
        if (!this.enabled || !this.ctx || !this.masterGain)
            return;
        const now = this.ctx.currentTime + delay;
        // Warm piano voice: fundamental sine + soft triangle overtone
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        osc1.type = 'sine';
        osc2.type = 'triangle';
        osc1.frequency.setValueAtTime(freq, now);
        osc2.frequency.setValueAtTime(freq * 2.0, now);
        const g1 = this.ctx.createGain();
        const g2 = this.ctx.createGain();
        g1.gain.setValueAtTime(0.0001, now);
        g1.gain.linearRampToValueAtTime(volume, now + 0.015);
        g1.gain.exponentialRampToValueAtTime(0.0008, now + duration);
        g2.gain.setValueAtTime(0.0001, now);
        g2.gain.linearRampToValueAtTime(volume * 0.22, now + 0.01);
        g2.gain.exponentialRampToValueAtTime(0.0005, now + duration * 0.55);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2800, now);
        filter.frequency.exponentialRampToValueAtTime(900, now + duration);
        osc1.connect(g1);
        osc2.connect(g2);
        g1.connect(filter);
        g2.connect(filter);
        filter.connect(this.masterGain);
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + duration + 0.05);
        osc2.stop(now + duration + 0.05);
    }
    playRippleHit(grade = 'PERFECT') {
        if (!this.enabled)
            return;
        this.ensureEnabledForPlay();
        const idx = this.melodyIndex % this.melodyNotes.length;
        const freq = this.melodyNotes[idx] ?? 587.33;
        const bassFreq = this.bassNotes[Math.floor(idx / 4) % this.bassNotes.length] ?? 146.83;
        this.melodyIndex++;
        if (grade === 'PERFECT') {
            this.playPianoTone(freq, 2.2, 0.24, 0);
            this.playPianoTone(bassFreq, 2.6, 0.14, 0.02);
            // Crystal fifth harmonic shimmer
            this.playPianoTone(freq * 1.5, 1.4, 0.08, 0.07);
        }
        else if (grade === 'GOOD') {
            this.playPianoTone(freq, 1.7, 0.18, 0);
            this.playPianoTone(bassFreq, 2.0, 0.09, 0.02);
        }
        else {
            // Soft ambient water plop
            this.playPianoTone(freq * 0.5, 0.45, 0.07, 0);
        }
    }
    playAmbientTap() {
        if (!this.enabled)
            return;
        this.ensureEnabledForPlay();
        const note = this.melodyNotes[this.melodyIndex % this.melodyNotes.length] ?? 587.33;
        this.melodyIndex++;
        this.playPianoTone(note, 1.5, 0.14, 0);
    }
    playSunbreakChord() {
        if (!this.enabled)
            return;
        this.ensureEnabledForPlay();
        // Radiant Dmaj9 arpeggio
        const chord = [293.66, 440.0, 587.33, 659.25, 739.99, 1174.66];
        chord.forEach((f, i) => {
            this.playPianoTone(f, 3.2, 0.15, i * 0.09);
        });
    }
    playSoftClick() {
        if (!this.enabled)
            return;
        this.ensureEnabledForPlay();
        this.playPianoTone(739.99, 0.5, 0.10, 0);
    }
}
