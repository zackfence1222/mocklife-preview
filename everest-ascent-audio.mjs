// Pure Web Audio Musical Engine, Shared Master Bus & Alpine Foley for Everest Ascent (0 KB downloads!)
// Modeled on Death Stranding (Low Roar silence-before-bloom ridge epiphanies),
// Journey (expressive solo cello, Karplus-Strong harp & summit apotheosis),
// Firewatch (4-stage intimate VHF radio pipeline with sidechain ducking),
// and Steep (118 BPM sidechained euphoric descent groove with big-air lowpass halo).
//
// Zero external downloads · Jitter-free 25ms lookahead sequencer · Shared AudioContext bus · Zero GC hitches.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);

// Full equal-temperament alpine pitch table (A4 = 440 Hz)
const NOTE_HZ = Object.freeze({
  E1: 41.20,
  Fs1: 46.25,
  G1: 49.00,
  Gs1: 51.91,
  A1: 55.00,
  B1: 61.74,
  C2: 65.41,
  Cs2: 69.30,
  D2: 73.42,
  Ds2: 77.78,
  E2: 82.41,
  F2: 87.31,
  Fs2: 92.50,
  G2: 98.00,
  Gs2: 103.83,
  A2: 110.00,
  Bb2: 116.54,
  B2: 123.47,
  C3: 130.81,
  Cs3: 138.59,
  D3: 146.83,
  Ds3: 155.56,
  E3: 164.81,
  F3: 174.61,
  Fs3: 185.00,
  G3: 196.00,
  Gs3: 207.65,
  A3: 220.00,
  Bb3: 233.08,
  B3: 246.94,
  C4: 261.63,
  Cs4: 277.18,
  D4: 293.66,
  Ds4: 311.13,
  E4: 329.63,
  F4: 349.23,
  Fs4: 369.99,
  G4: 392.00,
  Gs4: 415.30,
  A4: 440.00,
  Bb4: 466.16,
  B4: 493.88,
  C5: 523.25,
  Cs5: 554.37,
  D5: 587.33,
  Ds5: 622.25,
  E5: 659.25,
  F5: 698.46,
  Fs5: 739.99,
  G5: 783.99,
  Gs5: 830.61,
  A5: 880.00,
  B5: 987.77,
  C6: 1046.50,
  Cs6: 1108.73,
  D6: 1174.66,
  E6: 1318.51,
  Fs6: 1479.98,
  G6: 1567.98,
  A6: 1760.00,
});

const BOWL_HZ = Object.freeze([NOTE_HZ.D4, NOTE_HZ.A4, NOTE_HZ.D5]);
const SUMMIT_CHIME_HZ = Object.freeze([
  NOTE_HZ.D5, NOTE_HZ.Fs5, NOTE_HZ.A5, NOTE_HZ.B5, NOTE_HZ.D6, NOTE_HZ.Fs6,
]);
const ECHO_LADDER_HZ = Object.freeze([
  NOTE_HZ.D5, NOTE_HZ.E5, NOTE_HZ.Fs5, NOTE_HZ.A5, NOTE_HZ.B5, NOTE_HZ.D6,
]);

// Sparse contemplative phrases for open-trail exploration between set-pieces
const EXPLORE_PHRASES = Object.freeze([
  [NOTE_HZ.B3, NOTE_HZ.Fs4, NOTE_HZ.D4, NOTE_HZ.A3, NOTE_HZ.E4, NOTE_HZ.D4],
  [NOTE_HZ.D4, NOTE_HZ.A3, NOTE_HZ.Fs4, NOTE_HZ.E4, NOTE_HZ.B3, NOTE_HZ.A3],
  [NOTE_HZ.E4, NOTE_HZ.B3, NOTE_HZ.Fs4, NOTE_HZ.A4, NOTE_HZ.Fs4, NOTE_HZ.D4],
]);

// =============================================================================
// Musical Set-Piece Score Tables (Pure Data, Zero Per-Step Allocations)
// =============================================================================

// Set-Piece #1: "Silent Cwm · 沉默之谷" — 68 BPM, 4/4 (16 steps/bar)
// Bm9 -> Gmaj7(#11) -> Dmaj9/F# -> Asus4->A -> Em9 -> Gmaj7 -> Bm7 -> Aadd9
const SILENT_CWM_BARS = Object.freeze([
  {
    name: 'Bm9',
    bass: NOTE_HZ.B1,
    choir: [NOTE_HZ.B2, NOTE_HZ.Fs3, NOTE_HZ.A3, NOTE_HZ.Cs4],
    rhodes: [NOTE_HZ.B2, NOTE_HZ.Fs3, NOTE_HZ.A3, NOTE_HZ.Cs4, NOTE_HZ.D4],
    arp: [NOTE_HZ.B3, NOTE_HZ.Fs4, NOTE_HZ.A4, NOTE_HZ.Cs5, NOTE_HZ.D5, NOTE_HZ.A4, NOTE_HZ.Fs4, NOTE_HZ.D4],
    melody: [[0, NOTE_HZ.Fs4, 2.5], [10, NOTE_HZ.E4, 0.7], [12, NOTE_HZ.D4, 1.2]],
    cello: [[0, NOTE_HZ.Fs4, 2.4], [10, NOTE_HZ.E4, 0.75], [12, NOTE_HZ.D4, 1.2]],
  },
  {
    name: 'Gmaj7#11',
    bass: NOTE_HZ.G1,
    choir: [NOTE_HZ.G2, NOTE_HZ.D3, NOTE_HZ.Fs3, NOTE_HZ.Cs4],
    rhodes: [NOTE_HZ.G2, NOTE_HZ.D3, NOTE_HZ.Fs3, NOTE_HZ.B3, NOTE_HZ.Cs4],
    arp: [NOTE_HZ.G3, NOTE_HZ.D4, NOTE_HZ.Fs4, NOTE_HZ.B4, NOTE_HZ.Cs5, NOTE_HZ.B4, NOTE_HZ.Fs4, NOTE_HZ.D4],
    melody: [[0, NOTE_HZ.Cs4, 1.5], [6, NOTE_HZ.B3, 1.5], [12, NOTE_HZ.Fs4, 1.2]],
    cello: [[0, NOTE_HZ.Cs4, 1.6], [6, NOTE_HZ.B3, 1.5], [12, NOTE_HZ.Fs4, 1.1]],
  },
  {
    name: 'Dmaj9/F#',
    bass: NOTE_HZ.Fs1,
    choir: [NOTE_HZ.Fs2, NOTE_HZ.D3, NOTE_HZ.E3, NOTE_HZ.A3],
    rhodes: [NOTE_HZ.Fs2, NOTE_HZ.D3, NOTE_HZ.E3, NOTE_HZ.A3, NOTE_HZ.Fs4],
    arp: [NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.E4, NOTE_HZ.Fs4, NOTE_HZ.A4, NOTE_HZ.Fs4, NOTE_HZ.E4, NOTE_HZ.A3],
    melody: [[0, NOTE_HZ.E4, 2.0], [8, NOTE_HZ.D4, 1.1], [12, NOTE_HZ.A3, 1.1]],
    cello: [[0, NOTE_HZ.E4, 2.0], [8, NOTE_HZ.D4, 1.1], [12, NOTE_HZ.A3, 1.1]],
  },
  {
    name: 'Asus4->A',
    bass: NOTE_HZ.A1,
    choir: [NOTE_HZ.A2, NOTE_HZ.D3, NOTE_HZ.E3, NOTE_HZ.A3],
    choirResolve: [NOTE_HZ.A2, NOTE_HZ.Cs3, NOTE_HZ.E3, NOTE_HZ.A3],
    rhodes: [NOTE_HZ.A2, NOTE_HZ.D3, NOTE_HZ.E3, NOTE_HZ.A3],
    rhodesResolve: [NOTE_HZ.A2, NOTE_HZ.Cs3, NOTE_HZ.E3, NOTE_HZ.A3],
    arp: [NOTE_HZ.A3, NOTE_HZ.D4, NOTE_HZ.E4, NOTE_HZ.A4, NOTE_HZ.A3, NOTE_HZ.Cs4, NOTE_HZ.E4, NOTE_HZ.A4],
    melody: [[0, NOTE_HZ.D4, 2.0], [8, NOTE_HZ.Cs4, 2.1]],
    cello: [[0, NOTE_HZ.D4, 2.0], [8, NOTE_HZ.Cs4, 2.1]],
  },
  {
    name: 'Em9',
    bass: NOTE_HZ.E2,
    choir: [NOTE_HZ.E3, NOTE_HZ.G3, NOTE_HZ.B3, NOTE_HZ.Fs4],
    rhodes: [NOTE_HZ.E3, NOTE_HZ.G3, NOTE_HZ.B3, NOTE_HZ.D4, NOTE_HZ.Fs4],
    arp: [NOTE_HZ.E3, NOTE_HZ.B3, NOTE_HZ.G4, NOTE_HZ.Fs4, NOTE_HZ.D4, NOTE_HZ.B3, NOTE_HZ.G4, NOTE_HZ.E4],
    melody: [[0, NOTE_HZ.B4, 2.4], [10, NOTE_HZ.A4, 0.65], [12, NOTE_HZ.Fs4, 1.1]],
    cello: [[0, NOTE_HZ.B4, 2.5], [10, NOTE_HZ.A4, 0.7], [12, NOTE_HZ.Fs4, 1.15]],
  },
  {
    name: 'Gmaj7',
    bass: NOTE_HZ.G1,
    choir: [NOTE_HZ.G2, NOTE_HZ.D3, NOTE_HZ.Fs3, NOTE_HZ.B3],
    rhodes: [NOTE_HZ.G2, NOTE_HZ.D3, NOTE_HZ.Fs3, NOTE_HZ.B3, NOTE_HZ.D4],
    arp: [NOTE_HZ.G3, NOTE_HZ.D4, NOTE_HZ.Fs4, NOTE_HZ.B4, NOTE_HZ.D5, NOTE_HZ.B4, NOTE_HZ.Fs4, NOTE_HZ.D4],
    melody: [[0, NOTE_HZ.G4, 1.5], [6, NOTE_HZ.Fs4, 1.5], [12, NOTE_HZ.D4, 1.1]],
    cello: [[0, NOTE_HZ.G4, 1.6], [6, NOTE_HZ.Fs4, 1.5], [12, NOTE_HZ.D4, 1.15]],
  },
  {
    name: 'Bm7',
    bass: NOTE_HZ.B1,
    choir: [NOTE_HZ.B2, NOTE_HZ.Fs3, NOTE_HZ.A3, NOTE_HZ.D4],
    rhodes: [NOTE_HZ.B2, NOTE_HZ.Fs3, NOTE_HZ.A3, NOTE_HZ.D4, NOTE_HZ.Fs4],
    arp: [NOTE_HZ.B3, NOTE_HZ.Fs4, NOTE_HZ.A4, NOTE_HZ.D5, NOTE_HZ.Fs5, NOTE_HZ.D5, NOTE_HZ.A4, NOTE_HZ.Fs4],
    melody: [[0, NOTE_HZ.E4, 1.5], [6, NOTE_HZ.Fs4, 1.5], [12, NOTE_HZ.A4, 1.1]],
    cello: [[0, NOTE_HZ.E4, 1.6], [6, NOTE_HZ.Fs4, 1.5], [12, NOTE_HZ.A4, 1.2]],
  },
  {
    name: 'Aadd9',
    bass: NOTE_HZ.A1,
    choir: [NOTE_HZ.A2, NOTE_HZ.E3, NOTE_HZ.B3, NOTE_HZ.Cs4],
    rhodes: [NOTE_HZ.A2, NOTE_HZ.E3, NOTE_HZ.B3, NOTE_HZ.Cs4, NOTE_HZ.E4],
    arp: [NOTE_HZ.A3, NOTE_HZ.E4, NOTE_HZ.B4, NOTE_HZ.Cs5, NOTE_HZ.E5, NOTE_HZ.Cs5, NOTE_HZ.B4, NOTE_HZ.E4],
    melody: [[0, NOTE_HZ.Fs4, 2.0], [8, NOTE_HZ.E4, 2.2]],
    cello: [[0, NOTE_HZ.Fs4, 2.0], [8, NOTE_HZ.E4, 2.2]],
  },
]);

// Set-Piece #2: "Headlamp River · 头灯星河" — Act 4 Night, 6/8 at 64 BPM (6 eighth-note steps/bar)
// Em9 -> Cmaj7 -> G -> D/F# (2 bars per chord = 8-bar nocturnal constellation)
const STAR_RIVER_BARS = Object.freeze([
  {
    name: 'Em9',
    bass: NOTE_HZ.E1,
    choir: [NOTE_HZ.E2, NOTE_HZ.B2, NOTE_HZ.G3, NOTE_HZ.Fs4],
    subArp: [NOTE_HZ.E2, NOTE_HZ.B2, NOTE_HZ.G3, NOTE_HZ.Fs3, NOTE_HZ.B2, NOTE_HZ.G3],
    celesta: [[0, NOTE_HZ.B4], [3, NOTE_HZ.Fs5], [5, NOTE_HZ.G5]],
    celloPedal: NOTE_HZ.E3,
  },
  {
    name: 'Em9',
    bass: NOTE_HZ.E1,
    choir: [NOTE_HZ.E2, NOTE_HZ.B2, NOTE_HZ.G3, NOTE_HZ.Fs4],
    subArp: [NOTE_HZ.E2, NOTE_HZ.B2, NOTE_HZ.G3, NOTE_HZ.D4, NOTE_HZ.B3, NOTE_HZ.Fs3],
    celesta: [[0, NOTE_HZ.E5], [2, NOTE_HZ.D5], [4, NOTE_HZ.B4]],
    celloPedal: NOTE_HZ.G3,
  },
  {
    name: 'Cmaj7',
    bass: NOTE_HZ.C2,
    choir: [NOTE_HZ.C3, NOTE_HZ.G3, NOTE_HZ.B3, NOTE_HZ.E4],
    subArp: [NOTE_HZ.C2, NOTE_HZ.G2, NOTE_HZ.E3, NOTE_HZ.B3, NOTE_HZ.G2, NOTE_HZ.E3],
    celesta: [[0, NOTE_HZ.B4], [3, NOTE_HZ.G5], [5, NOTE_HZ.E5]],
    celloPedal: NOTE_HZ.C3,
  },
  {
    name: 'Cmaj7',
    bass: NOTE_HZ.C2,
    choir: [NOTE_HZ.C3, NOTE_HZ.G3, NOTE_HZ.B3, NOTE_HZ.E4],
    subArp: [NOTE_HZ.C2, NOTE_HZ.G2, NOTE_HZ.E3, NOTE_HZ.D4, NOTE_HZ.B3, NOTE_HZ.G3],
    celesta: [[0, NOTE_HZ.D5], [3, NOTE_HZ.B4]],
    celloPedal: NOTE_HZ.E3,
  },
  {
    name: 'G',
    bass: NOTE_HZ.G1,
    choir: [NOTE_HZ.G2, NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.B3],
    subArp: [NOTE_HZ.G2, NOTE_HZ.D3, NOTE_HZ.B3, NOTE_HZ.A3, NOTE_HZ.D3, NOTE_HZ.B3],
    celesta: [[0, NOTE_HZ.D5], [2, NOTE_HZ.B4], [4, NOTE_HZ.A4]],
    celloPedal: NOTE_HZ.D3,
  },
  {
    name: 'G',
    bass: NOTE_HZ.G1,
    choir: [NOTE_HZ.G2, NOTE_HZ.D3, NOTE_HZ.B3, NOTE_HZ.D4],
    subArp: [NOTE_HZ.G2, NOTE_HZ.D3, NOTE_HZ.B3, NOTE_HZ.D4, NOTE_HZ.B3, NOTE_HZ.G3],
    celesta: [[0, NOTE_HZ.G5], [3, NOTE_HZ.Fs5], [5, NOTE_HZ.D5]],
    celloPedal: NOTE_HZ.B2,
  },
  {
    name: 'D/F#',
    bass: NOTE_HZ.Fs1,
    choir: [NOTE_HZ.Fs2, NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.E4],
    subArp: [NOTE_HZ.Fs2, NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.E4, NOTE_HZ.D3, NOTE_HZ.A3],
    celesta: [[0, NOTE_HZ.Fs5], [3, NOTE_HZ.E5], [5, NOTE_HZ.D5]],
    celloPedal: NOTE_HZ.Fs3,
  },
  {
    name: 'D/F#',
    bass: NOTE_HZ.Fs1,
    choir: [NOTE_HZ.Fs2, NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.Fs4],
    subArp: [NOTE_HZ.Fs2, NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.D4, NOTE_HZ.A3, NOTE_HZ.Fs3],
    celesta: [[0, NOTE_HZ.A4], [3, NOTE_HZ.Fs5]],
    celloPedal: NOTE_HZ.A3,
  },
]);

// Set-Piece #3: "Cloud Sea Apotheosis · 云海加冕" — 76 BPM, 4/4 (16 steps/bar), D Major
// Dmaj9 -> A/C# -> Bm7 -> Gmaj7 -> Dmaj9/F# -> Gmaj7 -> A11 -> Dmaj9
const SUMMIT_APOTHEOSIS_BARS = Object.freeze([
  {
    name: 'Dmaj9',
    bass: NOTE_HZ.D2,
    choir: [NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.E4, NOTE_HZ.Fs4],
    horns: [NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.Fs4],
    rhodes: [NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.Cs4, NOTE_HZ.E4, NOTE_HZ.Fs4],
    harpGliss: [NOTE_HZ.D4, NOTE_HZ.E4, NOTE_HZ.Fs4, NOTE_HZ.A4, NOTE_HZ.B4, NOTE_HZ.D5, NOTE_HZ.E5, NOTE_HZ.Fs5],
    celloLow: [[0, NOTE_HZ.D4, 1.5], [6, NOTE_HZ.Fs4, 1.0], [10, NOTE_HZ.A4, 1.5]],
    celloHigh: [[0, NOTE_HZ.A4, 1.5], [6, NOTE_HZ.B4, 1.0], [10, NOTE_HZ.D5, 1.6]],
  },
  {
    name: 'A/C#',
    bass: NOTE_HZ.Cs2,
    choir: [NOTE_HZ.Cs3, NOTE_HZ.A3, NOTE_HZ.E4, NOTE_HZ.A4],
    horns: [NOTE_HZ.Cs3, NOTE_HZ.E3, NOTE_HZ.A3, NOTE_HZ.Cs4],
    rhodes: [NOTE_HZ.Cs3, NOTE_HZ.E3, NOTE_HZ.A3, NOTE_HZ.B3, NOTE_HZ.E4],
    harpGliss: [NOTE_HZ.Cs4, NOTE_HZ.E4, NOTE_HZ.A4, NOTE_HZ.B4, NOTE_HZ.Cs5, NOTE_HZ.E5, NOTE_HZ.A5],
    celloLow: [[0, NOTE_HZ.B4, 1.5], [6, NOTE_HZ.A4, 1.5], [12, NOTE_HZ.E4, 1.1]],
    celloHigh: [[0, NOTE_HZ.E5, 1.6], [6, NOTE_HZ.Cs5, 1.5], [12, NOTE_HZ.A4, 1.1]],
  },
  {
    name: 'Bm7',
    bass: NOTE_HZ.B1,
    choir: [NOTE_HZ.B2, NOTE_HZ.Fs3, NOTE_HZ.A3, NOTE_HZ.D4],
    horns: [NOTE_HZ.B2, NOTE_HZ.Fs3, NOTE_HZ.D4],
    rhodes: [NOTE_HZ.B2, NOTE_HZ.Fs3, NOTE_HZ.A3, NOTE_HZ.D4, NOTE_HZ.Fs4],
    harpGliss: [NOTE_HZ.B3, NOTE_HZ.D4, NOTE_HZ.Fs4, NOTE_HZ.A4, NOTE_HZ.B4, NOTE_HZ.D5, NOTE_HZ.Fs5],
    celloLow: [[0, NOTE_HZ.Fs4, 1.8], [8, NOTE_HZ.D4, 1.1], [12, NOTE_HZ.B3, 1.1]],
    celloHigh: [[0, NOTE_HZ.D5, 1.8], [8, NOTE_HZ.B4, 1.1], [12, NOTE_HZ.Fs4, 1.1]],
  },
  {
    name: 'Gmaj7',
    bass: NOTE_HZ.G1,
    choir: [NOTE_HZ.G2, NOTE_HZ.D3, NOTE_HZ.Fs3, NOTE_HZ.B3],
    horns: [NOTE_HZ.G2, NOTE_HZ.D3, NOTE_HZ.B3, NOTE_HZ.Fs4],
    rhodes: [NOTE_HZ.G2, NOTE_HZ.D3, NOTE_HZ.Fs3, NOTE_HZ.A3, NOTE_HZ.B3],
    harpGliss: [NOTE_HZ.G3, NOTE_HZ.B3, NOTE_HZ.D4, NOTE_HZ.Fs4, NOTE_HZ.A4, NOTE_HZ.B4, NOTE_HZ.D5],
    celloLow: [[0, NOTE_HZ.G4, 1.6], [6, NOTE_HZ.Fs4, 1.4], [12, NOTE_HZ.D4, 1.2]],
    celloHigh: [[0, NOTE_HZ.B4, 1.6], [6, NOTE_HZ.A4, 1.4], [12, NOTE_HZ.Fs4, 1.2]],
  },
  {
    name: 'Dmaj9/F#',
    bass: NOTE_HZ.Fs1,
    choir: [NOTE_HZ.Fs2, NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.E4],
    horns: [NOTE_HZ.Fs2, NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.Fs4],
    rhodes: [NOTE_HZ.Fs2, NOTE_HZ.D3, NOTE_HZ.E3, NOTE_HZ.A3, NOTE_HZ.Fs4],
    harpGliss: [NOTE_HZ.Fs3, NOTE_HZ.A3, NOTE_HZ.D4, NOTE_HZ.E4, NOTE_HZ.Fs4, NOTE_HZ.A4, NOTE_HZ.D5],
    celloLow: [[0, NOTE_HZ.Fs4, 1.8], [8, NOTE_HZ.A4, 1.2], [12, NOTE_HZ.E4, 1.2]],
    celloHigh: [[0, NOTE_HZ.A4, 1.5], [6, NOTE_HZ.D5, 1.5], [12, NOTE_HZ.E5, 1.2]],
  },
  {
    name: 'Gmaj7',
    bass: NOTE_HZ.G1,
    choir: [NOTE_HZ.G2, NOTE_HZ.D3, NOTE_HZ.B3, NOTE_HZ.Fs4],
    horns: [NOTE_HZ.G2, NOTE_HZ.D3, NOTE_HZ.B3, NOTE_HZ.D4],
    rhodes: [NOTE_HZ.G2, NOTE_HZ.D3, NOTE_HZ.Fs3, NOTE_HZ.B3, NOTE_HZ.D4],
    harpGliss: [NOTE_HZ.G3, NOTE_HZ.D4, NOTE_HZ.Fs4, NOTE_HZ.A4, NOTE_HZ.B4, NOTE_HZ.D5, NOTE_HZ.Fs5],
    celloLow: [[0, NOTE_HZ.G4, 1.5], [6, NOTE_HZ.B4, 1.5], [12, NOTE_HZ.A4, 1.1]],
    celloHigh: [[0, NOTE_HZ.B4, 1.4], [6, NOTE_HZ.D5, 1.5], [12, NOTE_HZ.Fs5, 1.3]],
  },
  {
    name: 'A11',
    bass: NOTE_HZ.A1,
    choir: [NOTE_HZ.A2, NOTE_HZ.D3, NOTE_HZ.E3, NOTE_HZ.G3],
    horns: [NOTE_HZ.A2, NOTE_HZ.E3, NOTE_HZ.G3, NOTE_HZ.D4],
    rhodes: [NOTE_HZ.A2, NOTE_HZ.D3, NOTE_HZ.E3, NOTE_HZ.G3, NOTE_HZ.B3],
    harpGliss: [NOTE_HZ.A3, NOTE_HZ.D4, NOTE_HZ.E4, NOTE_HZ.G4, NOTE_HZ.A4, NOTE_HZ.Cs5, NOTE_HZ.E5],
    celloLow: [[0, NOTE_HZ.G4, 1.5], [6, NOTE_HZ.Fs4, 1.3], [12, NOTE_HZ.E4, 1.2]],
    celloHigh: [[0, NOTE_HZ.E5, 1.6], [6, NOTE_HZ.D5, 1.4], [12, NOTE_HZ.Cs5, 1.2]],
  },
  {
    name: 'Dmaj9',
    bass: NOTE_HZ.D2,
    choir: [NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.Fs4, NOTE_HZ.E5],
    horns: [NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.D4, NOTE_HZ.Fs4, NOTE_HZ.A4],
    rhodes: [NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.E4, NOTE_HZ.Fs4, NOTE_HZ.A4],
    harpGliss: [NOTE_HZ.D4, NOTE_HZ.E4, NOTE_HZ.Fs4, NOTE_HZ.A4, NOTE_HZ.B4, NOTE_HZ.D5, NOTE_HZ.E5, NOTE_HZ.Fs5, NOTE_HZ.A5, NOTE_HZ.D6],
    celloLow: [[0, NOTE_HZ.D4, 2.0], [8, NOTE_HZ.Fs4, 1.0], [12, NOTE_HZ.A4, 1.6]],
    celloHigh: [[0, NOTE_HZ.D5, 3.8]],
  },
]);

// Set-Piece #4: "Freefall Release · 破风速降" — 118 BPM, 4/4 (16 steps/bar)
// Dmaj9 -> Gmaj7 -> Bm7 -> A (uplifting post-rock / electronic-alpine groove)
const DESCENT_GROOVE_BARS = Object.freeze([
  {
    name: 'Dmaj9',
    bassLo: NOTE_HZ.D2,
    bassHi: NOTE_HZ.D3,
    pad: [NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.E4, NOTE_HZ.Fs4],
    arp: [NOTE_HZ.D4, NOTE_HZ.Fs4, NOTE_HZ.A4, NOTE_HZ.E5, NOTE_HZ.Fs5, NOTE_HZ.A4, NOTE_HZ.E5, NOTE_HZ.D5],
    echoNotes: [NOTE_HZ.D5, NOTE_HZ.Fs5, NOTE_HZ.A5],
  },
  {
    name: 'Gmaj7',
    bassLo: NOTE_HZ.G1,
    bassHi: NOTE_HZ.G2,
    pad: [NOTE_HZ.G2, NOTE_HZ.D3, NOTE_HZ.Fs3, NOTE_HZ.B3],
    arp: [NOTE_HZ.G4, NOTE_HZ.B4, NOTE_HZ.D5, NOTE_HZ.Fs5, NOTE_HZ.D5, NOTE_HZ.B4, NOTE_HZ.A4, NOTE_HZ.D5],
    echoNotes: [NOTE_HZ.G5, NOTE_HZ.B5, NOTE_HZ.D6],
  },
  {
    name: 'Bm7',
    bassLo: NOTE_HZ.B1,
    bassHi: NOTE_HZ.B2,
    pad: [NOTE_HZ.B2, NOTE_HZ.Fs3, NOTE_HZ.A3, NOTE_HZ.D4],
    arp: [NOTE_HZ.B4, NOTE_HZ.D5, NOTE_HZ.Fs5, NOTE_HZ.A5, NOTE_HZ.Fs5, NOTE_HZ.D5, NOTE_HZ.B4, NOTE_HZ.A4],
    echoNotes: [NOTE_HZ.Fs5, NOTE_HZ.A5, NOTE_HZ.D6],
  },
  {
    name: 'A',
    bassLo: NOTE_HZ.A1,
    bassHi: NOTE_HZ.A2,
    pad: [NOTE_HZ.A2, NOTE_HZ.E3, NOTE_HZ.A3, NOTE_HZ.Cs4],
    arp: [NOTE_HZ.A4, NOTE_HZ.Cs5, NOTE_HZ.E5, NOTE_HZ.A5, NOTE_HZ.E5, NOTE_HZ.Cs5, NOTE_HZ.B4, NOTE_HZ.E5],
    echoNotes: [NOTE_HZ.E5, NOTE_HZ.A5, NOTE_HZ.Cs6],
  },
]);

// Track #2 (Ascent): "Khumbu Morning Mist · 昆布晨雾" — F#m9 / A Major, 64 BPM, 4/4
const KHUMBU_MIST_BARS = Object.freeze([
  {
    name: 'F#m9',
    bass: NOTE_HZ.Fs1,
    choir: [NOTE_HZ.Fs2, NOTE_HZ.Cs3, NOTE_HZ.E3, NOTE_HZ.Gs3],
    rhodes: [NOTE_HZ.Fs2, NOTE_HZ.Cs3, NOTE_HZ.E3, NOTE_HZ.Gs3, NOTE_HZ.A3],
    arp: [NOTE_HZ.Fs3, NOTE_HZ.Cs4, NOTE_HZ.E4, NOTE_HZ.Gs4, NOTE_HZ.A4, NOTE_HZ.E4, NOTE_HZ.Cs4, NOTE_HZ.A3],
    melody: [[0, NOTE_HZ.Cs4, 2.2], [8, NOTE_HZ.E4, 1.2], [12, NOTE_HZ.A4, 1.2]],
    cello: [[0, NOTE_HZ.Cs4, 2.3], [8, NOTE_HZ.E4, 1.2], [12, NOTE_HZ.Gs4, 1.1]],
  },
  {
    name: 'Dmaj7',
    bass: NOTE_HZ.D2,
    choir: [NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.Cs4, NOTE_HZ.Fs4],
    rhodes: [NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.Cs4, NOTE_HZ.E4, NOTE_HZ.Fs4],
    arp: [NOTE_HZ.D4, NOTE_HZ.Fs4, NOTE_HZ.A4, NOTE_HZ.Cs5, NOTE_HZ.E5, NOTE_HZ.Cs5, NOTE_HZ.A4, NOTE_HZ.Fs4],
    melody: [[0, NOTE_HZ.Fs4, 1.8], [8, NOTE_HZ.E4, 1.4], [12, NOTE_HZ.Cs4, 1.1]],
    cello: [[0, NOTE_HZ.Fs4, 1.9], [8, NOTE_HZ.E4, 1.3], [12, NOTE_HZ.D4, 1.1]],
  },
  {
    name: 'Aadd9',
    bass: NOTE_HZ.A1,
    choir: [NOTE_HZ.A2, NOTE_HZ.E3, NOTE_HZ.B3, NOTE_HZ.Cs4],
    rhodes: [NOTE_HZ.A2, NOTE_HZ.E3, NOTE_HZ.B3, NOTE_HZ.Cs4, NOTE_HZ.E4],
    arp: [NOTE_HZ.A3, NOTE_HZ.E4, NOTE_HZ.B4, NOTE_HZ.Cs5, NOTE_HZ.E5, NOTE_HZ.B4, NOTE_HZ.A4, NOTE_HZ.E4],
    melody: [[0, NOTE_HZ.B4, 2.0], [8, NOTE_HZ.A4, 1.2], [12, NOTE_HZ.E4, 1.2]],
    cello: [[0, NOTE_HZ.A4, 2.2], [8, NOTE_HZ.Gs4, 1.0], [12, NOTE_HZ.E4, 1.2]],
  },
  {
    name: 'E6/G#',
    bass: NOTE_HZ.Gs1,
    choir: [NOTE_HZ.Gs2, NOTE_HZ.E3, NOTE_HZ.B3, NOTE_HZ.Cs4],
    rhodes: [NOTE_HZ.Gs2, NOTE_HZ.E3, NOTE_HZ.Gs3, NOTE_HZ.B3, NOTE_HZ.Cs4],
    arp: [NOTE_HZ.Gs3, NOTE_HZ.B3, NOTE_HZ.E4, NOTE_HZ.Gs4, NOTE_HZ.B4, NOTE_HZ.Gs4, NOTE_HZ.E4, NOTE_HZ.B3],
    melody: [[0, NOTE_HZ.Gs4, 2.0], [8, NOTE_HZ.Fs4, 2.0]],
    cello: [[0, NOTE_HZ.Gs4, 2.0], [8, NOTE_HZ.Fs4, 2.0]],
  },
  {
    name: 'Bm9',
    bass: NOTE_HZ.B1,
    choir: [NOTE_HZ.B2, NOTE_HZ.Fs3, NOTE_HZ.A3, NOTE_HZ.Cs4],
    rhodes: [NOTE_HZ.B2, NOTE_HZ.Fs3, NOTE_HZ.A3, NOTE_HZ.Cs4, NOTE_HZ.D4],
    arp: [NOTE_HZ.B3, NOTE_HZ.D4, NOTE_HZ.Fs4, NOTE_HZ.A4, NOTE_HZ.Cs5, NOTE_HZ.A4, NOTE_HZ.Fs4, NOTE_HZ.D4],
    melody: [[0, NOTE_HZ.D4, 1.6], [6, NOTE_HZ.Fs4, 1.6], [12, NOTE_HZ.A4, 1.2]],
    cello: [[0, NOTE_HZ.D4, 1.8], [8, NOTE_HZ.Fs4, 1.2], [12, NOTE_HZ.A4, 1.1]],
  },
  {
    name: 'Dmaj7#11',
    bass: NOTE_HZ.D2,
    choir: [NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.Cs4, NOTE_HZ.Gs4],
    rhodes: [NOTE_HZ.D3, NOTE_HZ.Fs3, NOTE_HZ.A3, NOTE_HZ.Cs4, NOTE_HZ.Gs4],
    arp: [NOTE_HZ.D4, NOTE_HZ.A4, NOTE_HZ.Cs5, NOTE_HZ.Gs4, NOTE_HZ.Fs4, NOTE_HZ.A4, NOTE_HZ.E4, NOTE_HZ.D4],
    melody: [[0, NOTE_HZ.Gs4, 2.0], [8, NOTE_HZ.Fs4, 1.2], [12, NOTE_HZ.E4, 1.1]],
    cello: [[0, NOTE_HZ.Gs4, 2.0], [8, NOTE_HZ.Fs4, 2.0]],
  },
  {
    name: 'C#m7',
    bass: NOTE_HZ.Cs2,
    choir: [NOTE_HZ.Cs3, NOTE_HZ.Gs3, NOTE_HZ.B3, NOTE_HZ.E4],
    rhodes: [NOTE_HZ.Cs3, NOTE_HZ.Gs3, NOTE_HZ.B3, NOTE_HZ.E4, NOTE_HZ.Gs4],
    arp: [NOTE_HZ.Cs4, NOTE_HZ.E4, NOTE_HZ.Gs4, NOTE_HZ.B4, NOTE_HZ.E5, NOTE_HZ.B4, NOTE_HZ.Gs4, NOTE_HZ.E4],
    melody: [[0, NOTE_HZ.E4, 1.6], [6, NOTE_HZ.Gs4, 1.5], [12, NOTE_HZ.B4, 1.1]],
    cello: [[0, NOTE_HZ.E4, 1.8], [8, NOTE_HZ.Gs4, 2.0]],
  },
  {
    name: 'Esus4->E',
    bass: NOTE_HZ.E1,
    choir: [NOTE_HZ.E2, NOTE_HZ.B2, NOTE_HZ.A3, NOTE_HZ.E4],
    choirResolve: [NOTE_HZ.E2, NOTE_HZ.B2, NOTE_HZ.Gs3, NOTE_HZ.E4],
    rhodes: [NOTE_HZ.E2, NOTE_HZ.B2, NOTE_HZ.A3, NOTE_HZ.B3],
    rhodesResolve: [NOTE_HZ.E2, NOTE_HZ.B2, NOTE_HZ.Gs3, NOTE_HZ.B3],
    arp: [NOTE_HZ.E3, NOTE_HZ.A3, NOTE_HZ.B3, NOTE_HZ.E4, NOTE_HZ.E3, NOTE_HZ.Gs3, NOTE_HZ.B3, NOTE_HZ.E4],
    melody: [[0, NOTE_HZ.A4, 2.0], [8, NOTE_HZ.Gs4, 2.1]],
    cello: [[0, NOTE_HZ.A4, 2.0], [8, NOTE_HZ.Gs4, 2.1]],
  },
]);

// Track #3 (Ascent): "Prayer Flags in the Wind · 经幡风吟" — G Lydian, 72 BPM, 4/4
const PRAYER_FLAGS_BARS = Object.freeze([
  {
    name: 'Gmaj9',
    bass: NOTE_HZ.G1,
    choir: [NOTE_HZ.G2, NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.B3],
    horns: [NOTE_HZ.G2, NOTE_HZ.D3, NOTE_HZ.B3],
    rhodes: [NOTE_HZ.G2, NOTE_HZ.D3, NOTE_HZ.Fs3, NOTE_HZ.A3, NOTE_HZ.B3],
    harpGliss: [NOTE_HZ.G3, NOTE_HZ.A3, NOTE_HZ.B3, NOTE_HZ.D4, NOTE_HZ.E4, NOTE_HZ.G4, NOTE_HZ.A4, NOTE_HZ.B4],
    celloLow: [[0, NOTE_HZ.B3, 1.6], [6, NOTE_HZ.D4, 1.4], [12, NOTE_HZ.A4, 1.2]],
    celloHigh: [[0, NOTE_HZ.G4, 1.6], [6, NOTE_HZ.A4, 1.4], [12, NOTE_HZ.B4, 1.4]],
  },
  {
    name: 'A/G',
    bass: NOTE_HZ.G1,
    choir: [NOTE_HZ.G2, NOTE_HZ.E3, NOTE_HZ.A3, NOTE_HZ.Cs4],
    horns: [NOTE_HZ.G2, NOTE_HZ.E3, NOTE_HZ.Cs4],
    rhodes: [NOTE_HZ.G2, NOTE_HZ.E3, NOTE_HZ.A3, NOTE_HZ.B3, NOTE_HZ.Cs4],
    harpGliss: [NOTE_HZ.A3, NOTE_HZ.B3, NOTE_HZ.Cs4, NOTE_HZ.E4, NOTE_HZ.A4, NOTE_HZ.B4, NOTE_HZ.Cs5, NOTE_HZ.E5],
    celloLow: [[0, NOTE_HZ.Cs4, 1.8], [8, NOTE_HZ.E4, 1.4], [12, NOTE_HZ.B3, 1.0]],
    celloHigh: [[0, NOTE_HZ.A4, 1.8], [8, NOTE_HZ.B4, 1.3], [12, NOTE_HZ.Cs5, 1.2]],
  },
  {
    name: 'F#m7',
    bass: NOTE_HZ.Fs1,
    choir: [NOTE_HZ.Fs2, NOTE_HZ.Cs3, NOTE_HZ.E3, NOTE_HZ.A3],
    horns: [NOTE_HZ.Fs2, NOTE_HZ.Cs3, NOTE_HZ.A3],
    rhodes: [NOTE_HZ.Fs2, NOTE_HZ.Cs3, NOTE_HZ.E3, NOTE_HZ.A3, NOTE_HZ.B3],
    harpGliss: [NOTE_HZ.Fs3, NOTE_HZ.A3, NOTE_HZ.B3, NOTE_HZ.Cs4, NOTE_HZ.E4, NOTE_HZ.Fs4, NOTE_HZ.A4],
    celloLow: [[0, NOTE_HZ.E4, 1.6], [6, NOTE_HZ.Cs4, 1.5], [12, NOTE_HZ.A3, 1.2]],
    celloHigh: [[0, NOTE_HZ.Cs5, 1.6], [6, NOTE_HZ.A4, 1.5], [12, NOTE_HZ.Fs4, 1.2]],
  },
  {
    name: 'Bm9',
    bass: NOTE_HZ.B1,
    choir: [NOTE_HZ.B2, NOTE_HZ.Fs3, NOTE_HZ.A3, NOTE_HZ.Cs4],
    horns: [NOTE_HZ.B2, NOTE_HZ.Fs3, NOTE_HZ.D4],
    rhodes: [NOTE_HZ.B2, NOTE_HZ.Fs3, NOTE_HZ.A3, NOTE_HZ.Cs4, NOTE_HZ.D4],
    harpGliss: [NOTE_HZ.B3, NOTE_HZ.Cs4, NOTE_HZ.D4, NOTE_HZ.Fs4, NOTE_HZ.A4, NOTE_HZ.B4, NOTE_HZ.D5],
    celloLow: [[0, NOTE_HZ.D4, 1.8], [8, NOTE_HZ.Fs4, 1.4], [12, NOTE_HZ.E4, 1.1]],
    celloHigh: [[0, NOTE_HZ.B4, 1.8], [8, NOTE_HZ.A4, 1.4], [12, NOTE_HZ.Fs4, 1.1]],
  },
  {
    name: 'Em9',
    bass: NOTE_HZ.E2,
    choir: [NOTE_HZ.E3, NOTE_HZ.B3, NOTE_HZ.G3, NOTE_HZ.Fs4],
    horns: [NOTE_HZ.E3, NOTE_HZ.B3, NOTE_HZ.G4],
    rhodes: [NOTE_HZ.E3, NOTE_HZ.G3, NOTE_HZ.B3, NOTE_HZ.D4, NOTE_HZ.Fs4],
    harpGliss: [NOTE_HZ.E4, NOTE_HZ.Fs4, NOTE_HZ.G4, NOTE_HZ.B4, NOTE_HZ.D5, NOTE_HZ.E5, NOTE_HZ.Fs5],
    celloLow: [[0, NOTE_HZ.G4, 1.6], [6, NOTE_HZ.Fs4, 1.4], [12, NOTE_HZ.E4, 1.2]],
    celloHigh: [[0, NOTE_HZ.B4, 1.6], [6, NOTE_HZ.D5, 1.4], [12, NOTE_HZ.E5, 1.2]],
  },
  {
    name: 'Aadd9',
    bass: NOTE_HZ.A1,
    choir: [NOTE_HZ.A2, NOTE_HZ.E3, NOTE_HZ.B3, NOTE_HZ.Cs4],
    horns: [NOTE_HZ.A2, NOTE_HZ.E3, NOTE_HZ.Cs4, NOTE_HZ.A4],
    rhodes: [NOTE_HZ.A2, NOTE_HZ.E3, NOTE_HZ.B3, NOTE_HZ.Cs4, NOTE_HZ.E4],
    harpGliss: [NOTE_HZ.A3, NOTE_HZ.B3, NOTE_HZ.Cs4, NOTE_HZ.E4, NOTE_HZ.A4, NOTE_HZ.B4, NOTE_HZ.Cs5],
    celloLow: [[0, NOTE_HZ.E4, 1.8], [8, NOTE_HZ.Cs4, 1.2], [12, NOTE_HZ.B3, 1.2]],
    celloHigh: [[0, NOTE_HZ.E5, 1.8], [8, NOTE_HZ.Cs5, 1.2], [12, NOTE_HZ.B4, 1.2]],
  },
  {
    name: 'Dmaj9',
    bass: NOTE_HZ.D2,
    choir: [NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.E4, NOTE_HZ.Fs4],
    horns: [NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.Fs4],
    rhodes: [NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.E4, NOTE_HZ.Fs4, NOTE_HZ.A4],
    harpGliss: [NOTE_HZ.D4, NOTE_HZ.E4, NOTE_HZ.Fs4, NOTE_HZ.A4, NOTE_HZ.B4, NOTE_HZ.D5, NOTE_HZ.Fs5],
    celloLow: [[0, NOTE_HZ.Fs4, 1.6], [6, NOTE_HZ.A4, 1.5], [12, NOTE_HZ.D4, 1.2]],
    celloHigh: [[0, NOTE_HZ.D5, 1.6], [6, NOTE_HZ.E5, 1.5], [12, NOTE_HZ.Fs5, 1.2]],
  },
  {
    name: 'Gmaj7#11',
    bass: NOTE_HZ.G1,
    choir: [NOTE_HZ.G2, NOTE_HZ.D3, NOTE_HZ.Fs3, NOTE_HZ.Cs4],
    horns: [NOTE_HZ.G2, NOTE_HZ.D3, NOTE_HZ.B3, NOTE_HZ.Fs4],
    rhodes: [NOTE_HZ.G2, NOTE_HZ.D3, NOTE_HZ.Fs3, NOTE_HZ.B3, NOTE_HZ.Cs4],
    harpGliss: [NOTE_HZ.G3, NOTE_HZ.B3, NOTE_HZ.Cs4, NOTE_HZ.D4, NOTE_HZ.Fs4, NOTE_HZ.A4, NOTE_HZ.B4, NOTE_HZ.D5],
    celloLow: [[0, NOTE_HZ.B4, 2.2], [8, NOTE_HZ.A4, 1.8]],
    celloHigh: [[0, NOTE_HZ.G5, 3.6]],
  },
]);

// Track #4 (Ascent): "Serac Echoes · 冰塔回声" — C#m9, 66 BPM, 6/8 crystalline glacial nocturne
const SERAC_ECHOES_BARS = Object.freeze([
  {
    name: 'C#m9',
    bass: NOTE_HZ.Cs2,
    choir: [NOTE_HZ.Cs3, NOTE_HZ.Gs3, NOTE_HZ.E4, NOTE_HZ.Ds4],
    subArp: [NOTE_HZ.Cs2, NOTE_HZ.Gs2, NOTE_HZ.E3, NOTE_HZ.Ds3, NOTE_HZ.Gs2, NOTE_HZ.E3],
    celesta: [[0, NOTE_HZ.Gs4], [3, NOTE_HZ.Ds5], [5, NOTE_HZ.E5]],
    celloPedal: NOTE_HZ.Cs3,
  },
  {
    name: 'C#m9',
    bass: NOTE_HZ.Cs2,
    choir: [NOTE_HZ.Cs3, NOTE_HZ.Gs3, NOTE_HZ.B3, NOTE_HZ.E4],
    subArp: [NOTE_HZ.Cs2, NOTE_HZ.Gs2, NOTE_HZ.E3, NOTE_HZ.B3, NOTE_HZ.Gs3, NOTE_HZ.Ds3],
    celesta: [[0, NOTE_HZ.Cs5], [2, NOTE_HZ.B4], [4, NOTE_HZ.Gs4]],
    celloPedal: NOTE_HZ.E3,
  },
  {
    name: 'Amaj7',
    bass: NOTE_HZ.A1,
    choir: [NOTE_HZ.A2, NOTE_HZ.E3, NOTE_HZ.Gs3, NOTE_HZ.Cs4],
    subArp: [NOTE_HZ.A2, NOTE_HZ.E3, NOTE_HZ.Cs4, NOTE_HZ.Gs3, NOTE_HZ.E3, NOTE_HZ.Cs4],
    celesta: [[0, NOTE_HZ.Gs4], [3, NOTE_HZ.E5], [5, NOTE_HZ.Cs5]],
    celloPedal: NOTE_HZ.A2,
  },
  {
    name: 'Amaj7',
    bass: NOTE_HZ.A1,
    choir: [NOTE_HZ.A2, NOTE_HZ.E3, NOTE_HZ.B3, NOTE_HZ.Cs4],
    subArp: [NOTE_HZ.A2, NOTE_HZ.E3, NOTE_HZ.Cs4, NOTE_HZ.B3, NOTE_HZ.Gs3, NOTE_HZ.E3],
    celesta: [[0, NOTE_HZ.B4], [3, NOTE_HZ.Gs4]],
    celloPedal: NOTE_HZ.Cs3,
  },
  {
    name: 'Eadd9',
    bass: NOTE_HZ.E1,
    choir: [NOTE_HZ.E2, NOTE_HZ.B2, NOTE_HZ.Fs3, NOTE_HZ.Gs3],
    subArp: [NOTE_HZ.E2, NOTE_HZ.B2, NOTE_HZ.Gs3, NOTE_HZ.Fs3, NOTE_HZ.B2, NOTE_HZ.Gs3],
    celesta: [[0, NOTE_HZ.B4], [2, NOTE_HZ.Gs4], [4, NOTE_HZ.Fs4]],
    celloPedal: NOTE_HZ.B2,
  },
  {
    name: 'Eadd9',
    bass: NOTE_HZ.E1,
    choir: [NOTE_HZ.E2, NOTE_HZ.B2, NOTE_HZ.Gs3, NOTE_HZ.B3],
    subArp: [NOTE_HZ.E2, NOTE_HZ.B2, NOTE_HZ.Gs3, NOTE_HZ.B3, NOTE_HZ.Gs3, NOTE_HZ.E3],
    celesta: [[0, NOTE_HZ.E5], [3, NOTE_HZ.Ds5], [5, NOTE_HZ.B4]],
    celloPedal: NOTE_HZ.Gs3,
  },
  {
    name: 'B/D#',
    bass: NOTE_HZ.Ds2,
    choir: [NOTE_HZ.Ds3, NOTE_HZ.B3, NOTE_HZ.Fs4, NOTE_HZ.Cs4],
    subArp: [NOTE_HZ.Ds2, NOTE_HZ.B2, NOTE_HZ.Fs3, NOTE_HZ.Cs4, NOTE_HZ.B2, NOTE_HZ.Fs3],
    celesta: [[0, NOTE_HZ.Ds5], [3, NOTE_HZ.Cs5], [5, NOTE_HZ.B4]],
    celloPedal: NOTE_HZ.Ds3,
  },
  {
    name: 'B/D#',
    bass: NOTE_HZ.Ds2,
    choir: [NOTE_HZ.Ds3, NOTE_HZ.B3, NOTE_HZ.Fs4, NOTE_HZ.Ds4],
    subArp: [NOTE_HZ.Ds2, NOTE_HZ.B2, NOTE_HZ.Fs3, NOTE_HZ.B3, NOTE_HZ.Fs3, NOTE_HZ.Ds3],
    celesta: [[0, NOTE_HZ.Fs4], [3, NOTE_HZ.Ds5]],
    celloPedal: NOTE_HZ.Fs3,
  },
]);

// Descent Groove #2: "Powder Aurora · 粉雪极光" — F#m9 -> Dmaj7 -> Aadd9 -> E, 122 BPM
const POWDER_AURORA_BARS = Object.freeze([
  {
    name: 'F#m9',
    bassLo: NOTE_HZ.Fs1,
    bassHi: NOTE_HZ.Fs2,
    pad: [NOTE_HZ.Fs2, NOTE_HZ.Cs3, NOTE_HZ.E3, NOTE_HZ.Gs3],
    arp: [NOTE_HZ.Fs4, NOTE_HZ.A4, NOTE_HZ.Cs5, NOTE_HZ.E5, NOTE_HZ.Gs5, NOTE_HZ.E5, NOTE_HZ.Cs5, NOTE_HZ.A4],
    echoNotes: [NOTE_HZ.Cs5, NOTE_HZ.E5, NOTE_HZ.A5],
  },
  {
    name: 'Dmaj7',
    bassLo: NOTE_HZ.D2,
    bassHi: NOTE_HZ.D3,
    pad: [NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.Cs4, NOTE_HZ.Fs4],
    arp: [NOTE_HZ.D4, NOTE_HZ.Fs4, NOTE_HZ.A4, NOTE_HZ.Cs5, NOTE_HZ.E5, NOTE_HZ.Cs5, NOTE_HZ.A4, NOTE_HZ.Fs4],
    echoNotes: [NOTE_HZ.Fs5, NOTE_HZ.A5, NOTE_HZ.Cs6],
  },
  {
    name: 'Aadd9',
    bassLo: NOTE_HZ.A1,
    bassHi: NOTE_HZ.A2,
    pad: [NOTE_HZ.A2, NOTE_HZ.E3, NOTE_HZ.B3, NOTE_HZ.Cs4],
    arp: [NOTE_HZ.A4, NOTE_HZ.B4, NOTE_HZ.Cs5, NOTE_HZ.E5, NOTE_HZ.A5, NOTE_HZ.E5, NOTE_HZ.Cs5, NOTE_HZ.B4],
    echoNotes: [NOTE_HZ.E5, NOTE_HZ.A5, NOTE_HZ.B5],
  },
  {
    name: 'E',
    bassLo: NOTE_HZ.E1,
    bassHi: NOTE_HZ.E2,
    pad: [NOTE_HZ.E2, NOTE_HZ.B2, NOTE_HZ.E3, NOTE_HZ.Gs3],
    arp: [NOTE_HZ.E4, NOTE_HZ.Gs4, NOTE_HZ.B4, NOTE_HZ.E5, NOTE_HZ.Gs5, NOTE_HZ.E5, NOTE_HZ.B4, NOTE_HZ.Gs4],
    echoNotes: [NOTE_HZ.Gs5, NOTE_HZ.B5, NOTE_HZ.E6],
  },
]);

// Descent Groove #3: "Cloudline Soar · 云端滑翔" — Gmaj9 -> Em9 -> Cmaj7 -> Dadd9, 114 BPM (warm soaring glide vibe)
const CLOUDLINE_SOAR_BARS = Object.freeze([
  {
    name: 'Gmaj9',
    bassLo: NOTE_HZ.G1,
    bassHi: NOTE_HZ.G2,
    pad: [NOTE_HZ.G2, NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.B3],
    arp: [NOTE_HZ.G4, NOTE_HZ.B4, NOTE_HZ.D5, NOTE_HZ.A5, NOTE_HZ.Fs5, NOTE_HZ.D5, NOTE_HZ.B4, NOTE_HZ.A4],
    echoNotes: [NOTE_HZ.G5, NOTE_HZ.B5, NOTE_HZ.D6],
  },
  {
    name: 'Em9',
    bassLo: NOTE_HZ.E1,
    bassHi: NOTE_HZ.E2,
    pad: [NOTE_HZ.E2, NOTE_HZ.B2, NOTE_HZ.G3, NOTE_HZ.Fs4],
    arp: [NOTE_HZ.E4, NOTE_HZ.G4, NOTE_HZ.B4, NOTE_HZ.Fs5, NOTE_HZ.D5, NOTE_HZ.B4, NOTE_HZ.G4, NOTE_HZ.Fs4],
    echoNotes: [NOTE_HZ.E5, NOTE_HZ.G5, NOTE_HZ.B5],
  },
  {
    name: 'Cmaj7',
    bassLo: NOTE_HZ.C2,
    bassHi: NOTE_HZ.C3,
    pad: [NOTE_HZ.C3, NOTE_HZ.G3, NOTE_HZ.B3, NOTE_HZ.E4],
    arp: [NOTE_HZ.C4, NOTE_HZ.E4, NOTE_HZ.G4, NOTE_HZ.B4, NOTE_HZ.D5, NOTE_HZ.B4, NOTE_HZ.G4, NOTE_HZ.E4],
    echoNotes: [NOTE_HZ.G5, NOTE_HZ.B5, NOTE_HZ.E6],
  },
  {
    name: 'Dadd9',
    bassLo: NOTE_HZ.D2,
    bassHi: NOTE_HZ.D3,
    pad: [NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.E4, NOTE_HZ.Fs4],
    arp: [NOTE_HZ.D4, NOTE_HZ.Fs4, NOTE_HZ.A4, NOTE_HZ.E5, NOTE_HZ.Fs5, NOTE_HZ.D5, NOTE_HZ.A4, NOTE_HZ.E4],
    echoNotes: [NOTE_HZ.D5, NOTE_HZ.Fs5, NOTE_HZ.A5],
  },
]);

// Descent Groove #4: "Lhotse Velocity · 洛子风暴" — Em9 -> Cmaj7 -> G -> D/F#, 124 BPM (driving freeride pulse)
const LHOTSE_VELOCITY_BARS = Object.freeze([
  {
    name: 'Em9',
    bassLo: NOTE_HZ.E1,
    bassHi: NOTE_HZ.E2,
    pad: [NOTE_HZ.E2, NOTE_HZ.B2, NOTE_HZ.G3, NOTE_HZ.Fs4],
    arp: [NOTE_HZ.E4, NOTE_HZ.B4, NOTE_HZ.G5, NOTE_HZ.Fs5, NOTE_HZ.E5, NOTE_HZ.B4, NOTE_HZ.D5, NOTE_HZ.B4],
    echoNotes: [NOTE_HZ.E5, NOTE_HZ.B5, NOTE_HZ.G6],
  },
  {
    name: 'Cmaj7',
    bassLo: NOTE_HZ.C2,
    bassHi: NOTE_HZ.C3,
    pad: [NOTE_HZ.C3, NOTE_HZ.G3, NOTE_HZ.B3, NOTE_HZ.E4],
    arp: [NOTE_HZ.C4, NOTE_HZ.G4, NOTE_HZ.B4, NOTE_HZ.E5, NOTE_HZ.G5, NOTE_HZ.E5, NOTE_HZ.B4, NOTE_HZ.G4],
    echoNotes: [NOTE_HZ.E5, NOTE_HZ.G5, NOTE_HZ.B5],
  },
  {
    name: 'G',
    bassLo: NOTE_HZ.G1,
    bassHi: NOTE_HZ.G2,
    pad: [NOTE_HZ.G2, NOTE_HZ.D3, NOTE_HZ.B3, NOTE_HZ.D4],
    arp: [NOTE_HZ.G4, NOTE_HZ.D5, NOTE_HZ.B4, NOTE_HZ.G5, NOTE_HZ.Fs5, NOTE_HZ.D5, NOTE_HZ.B4, NOTE_HZ.A4],
    echoNotes: [NOTE_HZ.G5, NOTE_HZ.B5, NOTE_HZ.D6],
  },
  {
    name: 'D/F#',
    bassLo: NOTE_HZ.Fs1,
    bassHi: NOTE_HZ.Fs2,
    pad: [NOTE_HZ.Fs2, NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.E4],
    arp: [NOTE_HZ.Fs4, NOTE_HZ.A4, NOTE_HZ.D5, NOTE_HZ.E5, NOTE_HZ.Fs5, NOTE_HZ.D5, NOTE_HZ.A4, NOTE_HZ.E4],
    echoNotes: [NOTE_HZ.Fs5, NOTE_HZ.A5, NOTE_HZ.D6],
  },
]);

// Curated 10-track Multi-Track Random-Shuffle Everest Soundtrack Album
const ASCENT_PLAYLIST = Object.freeze([
  Object.freeze({
    id: 'silent-cwm',
    title: '沉默之谷',
    subtitle: 'Silent Cwm · Bm9',
    mode: 'ascent',
    engine: 'rhodes-harp-cello',
    bpm: 68,
    stepsPerBar: 16,
    totalBars: 16,
    bars: SILENT_CWM_BARS,
  }),
  Object.freeze({
    id: 'khumbu-mist',
    title: '昆布晨雾',
    subtitle: 'Khumbu Mist · F#m9',
    mode: 'ascent',
    engine: 'rhodes-harp-cello',
    bpm: 64,
    stepsPerBar: 16,
    totalBars: 16,
    bars: KHUMBU_MIST_BARS,
  }),
  Object.freeze({
    id: 'prayer-flags',
    title: '经幡风吟',
    subtitle: 'Prayer Flags · G Lydian',
    mode: 'ascent',
    engine: 'lydian-horns',
    bpm: 72,
    stepsPerBar: 16,
    totalBars: 16,
    bars: PRAYER_FLAGS_BARS,
  }),
  Object.freeze({
    id: 'serac-echoes',
    title: '冰塔回声',
    subtitle: 'Serac Echoes · C#m9 6/8',
    mode: 'ascent',
    engine: 'nocturne-celesta',
    bpm: 66,
    stepsPerBar: 6,
    totalBars: 16,
    bars: SERAC_ECHOES_BARS,
  }),
  Object.freeze({
    id: 'star-river',
    title: '头灯星河',
    subtitle: 'Headlamp River · Em9 6/8',
    mode: 'ascent',
    engine: 'nocturne-celesta',
    bpm: 64,
    stepsPerBar: 6,
    totalBars: 16,
    bars: STAR_RIVER_BARS,
  }),
  Object.freeze({
    id: 'cloud-sea',
    title: '云海加冕',
    subtitle: 'Cloud Sea · Dmaj9',
    mode: 'ascent',
    engine: 'lydian-horns',
    bpm: 76,
    stepsPerBar: 16,
    totalBars: 16,
    bars: SUMMIT_APOTHEOSIS_BARS,
  }),
]);

const DESCENT_PLAYLIST = Object.freeze([
  Object.freeze({
    id: 'freefall-release',
    title: '破风速降',
    subtitle: 'Freefall Release · 118 BPM',
    mode: 'descent',
    engine: 'descent-groove',
    bpm: 118,
    stepsPerBar: 16,
    totalBars: 9999,
    warmHorns: false,
    bars: DESCENT_GROOVE_BARS,
  }),
  Object.freeze({
    id: 'powder-aurora',
    title: '粉雪极光',
    subtitle: 'Powder Aurora · 122 BPM',
    mode: 'descent',
    engine: 'descent-groove',
    bpm: 122,
    stepsPerBar: 16,
    totalBars: 9999,
    warmHorns: false,
    bars: POWDER_AURORA_BARS,
  }),
  Object.freeze({
    id: 'cloudline-soar',
    title: '云端滑翔',
    subtitle: 'Cloudline Soar · 114 BPM',
    mode: 'descent',
    engine: 'descent-groove',
    bpm: 114,
    stepsPerBar: 16,
    totalBars: 9999,
    warmHorns: true,
    bars: CLOUDLINE_SOAR_BARS,
  }),
  Object.freeze({
    id: 'lhotse-velocity',
    title: '洛子风暴',
    subtitle: 'Lhotse Velocity · 124 BPM',
    mode: 'descent',
    engine: 'descent-groove',
    bpm: 124,
    stepsPerBar: 16,
    totalBars: 9999,
    warmHorns: false,
    bars: LHOTSE_VELOCITY_BARS,
  }),
]);

function cryptoRandomFloat() {
  try {
    if (globalThis.crypto?.getRandomValues) {
      const buf = new Uint32Array(1);
      globalThis.crypto.getRandomValues(buf);
      return buf[0] / 4294967296;
    }
  } catch {}
  return Math.random();
}

function createShuffledDeck(tracks, storageKey) {
  const list = [...tracks];
  let order = [];
  let cursor = 0;

  function readLastOpening() {
    try {
      return globalThis.localStorage?.getItem?.(storageKey) || '';
    } catch {
      return '';
    }
  }

  function writeLastOpening(id) {
    try {
      globalThis.localStorage?.setItem?.(storageKey, id);
    } catch {}
  }

  function reshuffle(avoidFirstId = '') {
    const arr = [...list];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(cryptoRandomFloat() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    if (avoidFirstId && arr.length > 1 && arr[0].id === avoidFirstId) {
      const swapIdx = 1 + Math.floor(cryptoRandomFloat() * (arr.length - 1));
      const tmp = arr[0];
      arr[0] = arr[swapIdx];
      arr[swapIdx] = tmp;
    }
    order = arr;
    cursor = 0;
  }

  const prevOpening = readLastOpening();
  reshuffle(prevOpening);
  if (order[0]) writeLastOpening(order[0].id);

  function toMeta(track, idx) {
    return {
      id: track.id,
      title: track.title,
      subtitle: track.subtitle,
      mode: track.mode,
      bpm: track.bpm,
      index: idx,
      total: order.length,
    };
  }

  return {
    current() {
      return order[cursor] || list[0];
    },
    currentMeta() {
      const tr = order[cursor] || list[0];
      return toMeta(tr, cursor);
    },
    advance() {
      const prevId = order[cursor]?.id || '';
      cursor++;
      if (cursor >= order.length) {
        reshuffle(prevId);
      }
      const tr = order[cursor];
      if (tr) writeLastOpening(tr.id);
      return tr;
    },
    orderIds() {
      return order.map((t) => t.id);
    },
    findById(id) {
      return list.find((t) => t.id === id) || null;
    },
    toMeta,
  };
}

const MAX_ACTIVE_VOICES = 44;
const MASTER_NOMINAL_GAIN = 0.96;
const REVERB_BASE_WET = 0.44;
const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.12;

function createSeededRand(seed = 20268848) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createLoopingNoiseBuffer(ctx, seconds = 3.0) {
  const length = Math.max(1024, Math.round(ctx.sampleRate * seconds));
  const buf = ctx.createBuffer(2, length, ctx.sampleRate);
  const rand = createSeededRand(73428848);
  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch);
    let pink = 0;
    for (let i = 0; i < length; i++) {
      const w = rand() * 2 - 1;
      pink = pink * 0.945 + w * 0.055;
      out[i] = w * 0.56 + pink * 0.90;
    }
    const seam = Math.min(1024, Math.floor(length / 6));
    for (let i = 0; i < seam; i++) {
      const f = i / seam;
      out[length - seam + i] = out[length - seam + i] * (1 - f) + out[i] * f;
    }
  }
  return buf;
}

function createSoftClipCurve(drive = 1.55, samples = 512) {
  const curve = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = Math.tanh(x * drive) / Math.tanh(drive);
  }
  return curve;
}

// Procedural 4.2-second Stereo Himalayan Cathedral Convolver IR (0 KB download, builds once <12ms)
function createHimalayanCathedralIR(ctx, seconds = 4.2) {
  const sr = ctx.sampleRate;
  const len = Math.max(2048, Math.round(sr * seconds));
  const buf = ctx.createBuffer(2, len, sr);
  let seed = 88481953;
  const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296) * 2 - 1;

  // Discrete early ridge reflections across the Western Cwm amphitheater (L/R decorrelated)
  const reflections = [
    [0.041, 0.42, 0.18],
    [0.079, 0.16, 0.39],
    [0.128, 0.31, 0.21],
    [0.194, 0.19, 0.28],
    [0.276, 0.22, 0.14],
    [0.382, 0.13, 0.19],
  ];

  const preLen = Math.min(len - 1, Math.round(sr * 0.035)); // 35ms open-air pre-delay
  const bloomSamples = Math.max(1, sr * 0.085);

  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch);
    let lp1 = 0;
    let lp2 = 0;
    let prev = 0;
    for (let i = preLen; i < len; i++) {
      const t = (i - preLen) / sr;
      const frac = t / seconds;
      // Dual-slope decay: lush mid-body (RT60 ~3.2s) + velvety sub-tail (RT60 ~5.0s)
      const env = 0.72 * Math.exp(-t * 1.95) + 0.28 * Math.exp(-t * 0.92);
      const attack = Math.min(1, (i - preLen) / bloomSamples);
      const w = rand();
      // Progressive snow-air absorption: bright ice shimmer early -> warm wool late
      const alpha = 0.48 * Math.pow(Math.max(0, 1 - frac), 1.35) + 0.045;
      lp1 += alpha * (w - lp1);
      lp2 += alpha * 0.78 * (lp1 - lp2);
      const mod = 1 + 0.09 * Math.sin(t * (ch === 0 ? 1.7 : 2.13) + ch * 1.9);
      const hp = lp2 - prev * 0.992;
      prev = lp2;
      out[i] = hp * env * attack * mod;
    }
    for (const [sec, aL, aR] of reflections) {
      const idx = Math.round(sec * sr);
      const a = (ch === 0 ? aL : aR) * 0.45;
      if (idx > 2 && idx + 2 < len) {
        out[idx - 1] += a * 0.25;
        out[idx] += a * 0.50;
        out[idx + 1] += a * 0.25;
      }
    }
    // RMS-normalize to predictable rich reverb energy
    let sq = 0;
    for (let i = 0; i < len; i++) sq += out[i] * out[i];
    const scale = 0.24 / Math.max(1e-5, Math.sqrt(sq / sr));
    for (let i = 0; i < len; i++) out[i] *= scale;
  }
  return buf;
}

function normalizePercent(val, fallback = 1) {
  if (!Number.isFinite(val)) return fallback;
  if (val > 1.001) return clamp(val / 100, 0, 1);
  return clamp(val, 0, 1);
}

function canonicalSetPieceId(rawId) {
  const s = String(rawId || '').trim().toLowerCase();
  if (!s) return 'crest-cwm';
  if (s === 'crest-cwm' || s === 'cwm' || s === 'silent-cwm') return 'crest-cwm';
  if (s === 'crest-star-river' || s === 'star-river' || s === 'headlamp-river' || s === 'act4') {
    return 'crest-star-river';
  }
  if (
    s === 'summit' ||
    s === 'crest-summit' ||
    s === 'summit-triumph' ||
    s === 'crest-dawn-ridge' ||
    s === 'crest-dawn' ||
    s === 'apotheosis' ||
    s === 'summit-conquered'
  ) {
    return 'summit';
  }
  if (s === 'descent-groove' || s === 'descent' || s === 'ski' || s === 'glide') {
    return 'descent-groove';
  }
  return 'crest-cwm';
}

export function createAscentAudio(options = {}) {
  const getInjectedContext =
    typeof options?.getContext === 'function'
      ? options.getContext
      : typeof options?.audioContextFactory === 'function'
        ? options.audioContextFactory
        : null;
  const fixedContext = options?.sharedContext || null;

  let ctx = null;
  let ownsContext = true;
  let sharedContext = Boolean(getInjectedContext || fixedContext);

  // Master & shared routing buses
  let masterPreBus = null;
  let masterLowShelf = null;
  let masterAirShelf = null;
  let compressor = null;
  let masterGain = null;
  let analyser = null;
  let meterBuf = null;

  // Sub-buses
  let musicBus = null;
  let airHushFilter = null;
  let musicDuckGain = null;
  let descentChordPump = null;
  let windLowpass = null;
  let windDuckGain = null;
  let radioBus = null;
  let descentBus = null;

  // Effects: 4.2s Himalayan Cathedral Reverb + Dotted-8th Stereo Tape Delay
  let reverbSend = null;
  let reverbPreDelay = null;
  let reverbConvolver = null;
  let reverbHighpass = null;
  let reverbLowpass = null;
  let tapeDelaySend = null;

  // Cached buffers & shapers (zero per-note allocations)
  let noiseBuf = null;
  let rhodesClipCurve = null;
  let radioClipCurve = null;
  const karplusCache = new Map();

  // Persistent layer buses & chord-gliding voices
  let l1Gain = null;
  let l1Filter = null;
  let l2Gain = null;
  let l2Filter = null;
  let l3Gain = null;
  let l3ChoirOscs = [];
  let l3Formant1 = null;
  let l3Formant2 = null;
  let l3Formant3 = null;
  let l4Gain = null;
  let l4Filter = null;
  let l4PadOscs = [];

  const continuousOscs = [];
  const continuousNodes = [];
  const activeVoices = new Set();

  let unlocked = false;
  let muted = false;
  let disposed = false;
  let visible = typeof globalThis.document === 'undefined'
    ? true
    : globalThis.document.visibilityState !== 'hidden';

  // 25ms lookahead scheduler state
  let schedulerTimer = null;
  let activeSetPiece = null;
  // { id, phase: 'vacuum'|'riser'|'bloom'|'coda', startedAt, bloomAt, nextStepTime, stepIdx, barIdx, totalBars, bpm, stepsPerBar, pass, celloLastFreq }

  let lastWallMs = 0;
  let lastCtxTime = -1;
  let summitBloom = 0;
  let crestBoostRemaining = 0;
  let flyoverBoostRemaining = 0;
  let summitBoostRemaining = 0;

  // Live modulation & sidechain tracking
  let currentWindDuck = 1.0;
  let currentWindLpHz = 3800;
  let currentMusicDuck = 1.0;
  let currentAirHush = 0.0;
  let radioDuckUntil = 0;
  let vacuumUntil = 0;
  let currentDescentBarIdx = 0;

  // Auto-trigger deduplication across update() and onArrival()
  let lastAutoCrestId = '';
  let lastSummitAuto = false;
  let lastAct4Auto = false;
  let lastMode = 'walk';
  let lastSetPieceTriggeredAt = Object.create(null);

  // Sample-accurate clocks for non-setpiece ambient/vital events
  let nextBowlAt = 0;
  let bowlIndex = 0;
  let nextBeatAt = 0;
  let nextExploreAt = 0;
  let exploreStep = 0;
  let explorePhraseIdx = 0;
  let nextChimeAt = 0;
  let chimeIndex = 0;
  let nextO2BreathAt = 0;
  let nextGlacierCrackAt = 0;
  let nextFlagSnapAt = 0;
  let echoIndex = 0;
  let lastActive = false;

  // Curated Multi-Track Random-Shuffle Decks (fresh random order per play session, never repeats last opening track!)
  const onTrackChange = typeof options?.onTrackChange === 'function' ? options.onTrackChange : null;
  const ascentDeck = createShuffledDeck(ASCENT_PLAYLIST, 'mocklife-everest-last-ascent-bgm-v1');
  const descentDeck = createShuffledDeck(DESCENT_PLAYLIST, 'mocklife-everest-last-descent-bgm-v1');
  let currentTrackMeta = ascentDeck.currentMeta();
  const trackHistory = [];
  let bgmStartedOnce = false;
  let descentRunCount = 0;
  let nextBgmAt = 0;
  let pendingManualTrack = null;

  // Cached latest game telemetry consumed by the 25ms scheduler
  const live = {
    active: false,
    mode: 'walk',
    act: '',
    phase: '',
    altM: 5364,
    windMps: 4,
    solarHour: 10,
    moving: false,
    speedMps: 0,
    speedKmh: 0,
    stamina: 1,
    oxygen: 1,
    onOxygen: false,
    oxygenHighFlow: false,
    blizzardGust: false,
    inCamp: false,
    isSummit: false,
    isAct4DeathZone: false,
    isAct2Crest: false,
    isAct3Wall: false,
    isAct1bIcefall: false,
    isGoldenDawn: false,
    inFlyover: false,
    inGazeOrPhoto: false,
    grounded: true,
    airTime: 0,
    l1Target: 0,
    l2Target: 0,
    l3Target: 0,
    l4Target: 0,
    targetBpm: 58,
    reverbWet: REVERB_BASE_WET,
    summitFilterHz: 420,
  };

  const schedRand = createSeededRand(88480404);
  const paramCache = new WeakMap();
  const cueCounts = Object.create(null);

  const stats = {
    active: false,
    mode: 'walk',
    act: '',
    phase: '',
    altM: 5364,
    l1Camp: 0,
    l2Tension: 0,
    l3Crest: 0,
    l4Summit: 0,
    heartBpm: 58,
    reverbWet: REVERB_BASE_WET,
    summitFilterHz: 420,
    crestBoostRemaining: 0,
    o2BreathActive: false,
    o2Breaths: 0,
    glacierCracks: 0,
    maxConcurrentVoices: 0,
    scheduledNotes: 0,
    singingBowls: 0,
    heartbeats: 0,
    summitChimes: 0,
    cuesPlayed: 0,
    lastCue: '',
  };

  function setTargetSmooth(param, value, now, tc = 0.08) {
    if (!param || !Number.isFinite(value)) return;
    const prev = paramCache.get(param);
    if (prev !== undefined && Math.abs(prev - value) < 0.00035) return;
    paramCache.set(param, value);
    try {
      param.setTargetAtTime(value, now, Math.max(0.005, tc));
    } catch {}
  }

  function forceParam(param, value, now, tc = 0.03) {
    if (!param || !Number.isFinite(value)) return;
    paramCache.set(param, value);
    try {
      param.cancelScheduledValues(now);
      param.setTargetAtTime(value, now, Math.max(0.004, tc));
    } catch {}
  }

  function reapExpiredVoices() {
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const v of activeVoices) {
      if (v.endTime <= now - 0.05) {
        cleanupVoice(v);
      }
    }
  }

  function cleanupVoice(voice) {
    if (!activeVoices.has(voice)) return;
    activeVoices.delete(voice);
    for (const n of voice.nodes) {
      try { n.disconnect(); } catch {}
    }
  }

  function registerVoice(source, nodes, endTime) {
    const voice = { source, nodes, endTime };
    activeVoices.add(voice);
    if (activeVoices.size > stats.maxConcurrentVoices) {
      stats.maxConcurrentVoices = activeVoices.size;
    }
    try {
      source.onended = () => cleanupVoice(voice);
    } catch {}
    return voice;
  }

  function canEmitVoice(isAmbient = false) {
    if (!ctx || !masterGain || !noiseBuf || muted || !unlocked || disposed || !visible) return false;
    if (ctx.state !== 'running') return false;
    reapExpiredVoices();
    const limit = isAmbient ? MAX_ACTIVE_VOICES - 8 : MAX_ACTIVE_VOICES;
    return activeVoices.size < limit;
  }

  function connectRouted(node, {
    bus = musicBus,
    dry = 1.0,
    wet = 0.85,
    delay = 0.0,
    pan = 0,
  } = {}) {
    const created = [];
    let tail = node;
    if (pan !== 0 && ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = clamp(pan, -0.95, 0.95);
      tail.connect(panner);
      tail = panner;
      created.push(panner);
    }
    const targetBus = bus || musicBus || masterPreBus;
    if (dry > 0.0005 && targetBus) {
      if (Math.abs(dry - 1) < 0.001) {
        tail.connect(targetBus);
      } else {
        const dg = ctx.createGain();
        dg.gain.value = dry;
        tail.connect(dg);
        dg.connect(targetBus);
        created.push(dg);
      }
    }
    if (wet > 0.0005 && reverbSend) {
      if (Math.abs(wet - 1) < 0.001) {
        tail.connect(reverbSend);
      } else {
        const wg = ctx.createGain();
        wg.gain.value = wet;
        tail.connect(wg);
        wg.connect(reverbSend);
        created.push(wg);
      }
    }
    if (delay > 0.0005 && tapeDelaySend) {
      const tg = ctx.createGain();
      tg.gain.value = delay;
      tail.connect(tg);
      tg.connect(tapeDelaySend);
      created.push(tg);
    }
    return created;
  }

  function makePersistentOsc(type, freq, detuneCents = 0) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    if (detuneCents !== 0 && osc.detune) {
      osc.detune.value = detuneCents;
    }
    continuousOscs.push(osc);
    continuousNodes.push(osc);
    return osc;
  }

  function trackNode(node) {
    if (node) continuousNodes.push(node);
    return node;
  }

  // Lazy physical-modeling Karplus-Strong plucked alpine harp / acoustic guitar string cache
  function getKarplusBuffer(freq) {
    if (!ctx) return null;
    const key = Math.round(clamp(freq, 55, 2200) * 10);
    const cached = karplusCache.get(key);
    if (cached) return cached;

    const sr = ctx.sampleRate;
    const dur = 2.55;
    const len = Math.max(1024, Math.round(sr * dur));
    const buf = ctx.createBuffer(1, len, sr);
    const out = buf.getChannelData(0);
    const N = Math.max(8, Math.round(sr / (key / 10)));
    const ring = new Float32Array(N);

    // Warm soft-finger excitation noise (lowpass-shaped seeded burst)
    const rand = createSeededRand((key * 2654435761) >>> 0);
    let lp = 0;
    for (let i = 0; i < N; i++) {
      const w = rand() * 2 - 1;
      lp += 0.36 * (w - lp);
      ring[i] = lp;
    }
    // Remove DC bias from excitation
    let mean = 0;
    for (let i = 0; i < N; i++) mean += ring[i];
    mean /= N;
    for (let i = 0; i < N; i++) ring[i] -= mean;

    // Physical string damping: higher pitches decay naturally faster, lower strings sustain warmly
    const decay = clamp(0.9968 - (key / 10) * 0.0000018, 0.991, 0.9972);
    const attackLen = Math.max(16, Math.round(sr * 0.0035));
    let ptr = 0;
    let peak = 1e-4;
    for (let i = 0; i < len; i++) {
      const nextPtr = (ptr + 1) % N;
      const sample = decay * 0.5 * (ring[ptr] + ring[nextPtr]);
      ring[ptr] = sample;
      ptr = nextPtr;
      const att = i < attackLen ? i / attackLen : 1;
      const tailFade = i > len - 1200 ? (len - i) / 1200 : 1;
      const val = sample * att * tailFade;
      out[i] = val;
      const abs = Math.abs(val);
      if (abs > peak) peak = abs;
    }
    const norm = 0.82 / peak;
    for (let i = 0; i < len; i++) out[i] *= norm;

    if (karplusCache.size >= 48) {
      karplusCache.delete(karplusCache.keys().next().value);
    }
    karplusCache.set(key, buf);
    return buf;
  }

  function ensureGraph() {
    if (ctx || disposed) return !!ctx;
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

      // -----------------------------------------------------------------------
      // 1. Unified Master Mastering Bus
      //    masterPreBus -> LowShelf(+1.5dB @ 95Hz) -> HighShelf Air(+2.2dB @ 8.5kHz)
      //    -> DynamicsCompressor(-16dB, 3:1) -> masterGain -> Analyser -> destination
      // -----------------------------------------------------------------------
      masterPreBus = trackNode(ctx.createGain());
      masterPreBus.gain.value = 1.0;

      masterLowShelf = trackNode(ctx.createBiquadFilter());
      masterLowShelf.type = 'lowshelf';
      masterLowShelf.frequency.value = 95;
      masterLowShelf.gain.value = 1.5;

      masterAirShelf = trackNode(ctx.createBiquadFilter());
      masterAirShelf.type = 'highshelf';
      masterAirShelf.frequency.value = 8500;
      masterAirShelf.gain.value = 2.2;

      masterGain = trackNode(ctx.createGain());
      masterGain.gain.value = 0;

      masterPreBus.connect(masterLowShelf);
      masterLowShelf.connect(masterAirShelf);

      if (ctx.createDynamicsCompressor) {
        compressor = trackNode(ctx.createDynamicsCompressor());
        compressor.threshold.value = -16;
        compressor.knee.value = 14;
        compressor.ratio.value = 3.0;
        compressor.attack.value = 0.012;
        compressor.release.value = 0.18;
        masterAirShelf.connect(compressor);
        compressor.connect(masterGain);
      } else {
        masterAirShelf.connect(masterGain);
      }

      if (ctx.createAnalyser) {
        analyser = trackNode(ctx.createAnalyser());
        analyser.fftSize = 256;
        meterBuf = new Float32Array(analyser.fftSize);
        masterGain.connect(analyser);
        analyser.connect(ctx.destination);
      } else {
        masterGain.connect(ctx.destination);
      }

      // -----------------------------------------------------------------------
      // 2. Submix Buses with True Sidechain Ducking & Big-Air Lowpass Halo
      // -----------------------------------------------------------------------
      musicBus = trackNode(ctx.createGain());
      musicBus.gain.value = 1.0;

      airHushFilter = trackNode(ctx.createBiquadFilter());
      airHushFilter.type = 'lowpass';
      airHushFilter.frequency.value = 18000;
      airHushFilter.Q.value = 0.72;

      musicDuckGain = trackNode(ctx.createGain());
      musicDuckGain.gain.value = 1.0;

      musicBus.connect(airHushFilter);
      airHushFilter.connect(musicDuckGain);
      musicDuckGain.connect(masterPreBus);

      descentChordPump = trackNode(ctx.createGain());
      descentChordPump.gain.value = 1.0;
      descentChordPump.connect(musicBus);

      // Ambient/wind/glacier/O2 bus (ducks smoothly during Silence-Before-Bloom & VHF radio)
      windLowpass = trackNode(ctx.createBiquadFilter());
      windLowpass.type = 'lowpass';
      windLowpass.frequency.value = 3800;
      windLowpass.Q.value = 0.6;

      windDuckGain = trackNode(ctx.createGain());
      windDuckGain.gain.value = 1.0;

      windLowpass.connect(windDuckGain);
      windDuckGain.connect(masterPreBus);

      // Dedicated VHF radio bus (bypasses musicDuckGain so Tenzing cuts through warmly!)
      radioBus = trackNode(ctx.createGain());
      radioBus.gain.value = 1.0;
      radioBus.connect(masterPreBus);

      // Shared descent SFX return bus for everest-descent-audio.mjs
      descentBus = trackNode(ctx.createGain());
      descentBus.gain.value = 1.0;
      descentBus.connect(masterPreBus);

      // -----------------------------------------------------------------------
      // 3. 4.2s Procedural Himalayan Cathedral Reverb + Dotted-8th Stereo Tape Delay
      // -----------------------------------------------------------------------
      reverbSend = trackNode(ctx.createGain());
      reverbSend.gain.value = REVERB_BASE_WET;

      try {
        if (ctx.createConvolver) {
          reverbConvolver = trackNode(ctx.createConvolver());
          reverbConvolver.buffer = createHimalayanCathedralIR(ctx, 4.2);

          reverbHighpass = trackNode(ctx.createBiquadFilter());
          reverbHighpass.type = 'highpass';
          reverbHighpass.frequency.value = 120;
          reverbHighpass.Q.value = 0.6;

          reverbLowpass = trackNode(ctx.createBiquadFilter());
          reverbLowpass.type = 'lowpass';
          reverbLowpass.frequency.value = 4600;
          reverbLowpass.Q.value = 0.65;

          if (ctx.createDelay) {
            reverbPreDelay = trackNode(ctx.createDelay(0.12));
            reverbPreDelay.delayTime.value = 0.032;
            reverbSend.connect(reverbPreDelay);
            reverbPreDelay.connect(reverbConvolver);
          } else {
            reverbSend.connect(reverbConvolver);
          }
          reverbConvolver.connect(reverbHighpass);
          reverbHighpass.connect(reverbLowpass);
          // Route wet cathedral return through airHushFilter -> musicDuckGain so big air & radio hush it too!
          reverbLowpass.connect(airHushFilter);
        } else {
          reverbSend.connect(airHushFilter);
        }
      } catch {
        reverbSend.connect(airHushFilter);
      }

      // Stereo Dotted-Eighth Ping-Pong Tape Delay (~330ms L / ~440ms R)
      tapeDelaySend = trackNode(ctx.createGain());
      tapeDelaySend.gain.value = 0.46;
      try {
        if (ctx.createDelay && ctx.createChannelMerger) {
          const dL = trackNode(ctx.createDelay(1.0));
          const dR = trackNode(ctx.createDelay(1.0));
          dL.delayTime.value = 0.330;
          dR.delayTime.value = 0.440;

          const tapeLpL = trackNode(ctx.createBiquadFilter());
          tapeLpL.type = 'lowpass';
          tapeLpL.frequency.value = 2400;
          const tapeLpR = trackNode(ctx.createBiquadFilter());
          tapeLpR.type = 'lowpass';
          tapeLpR.frequency.value = 2300;

          const tapeHp = trackNode(ctx.createBiquadFilter());
          tapeHp.type = 'highpass';
          tapeHp.frequency.value = 185;

          const fbL = trackNode(ctx.createGain());
          fbL.gain.value = 0.36;
          const fbR = trackNode(ctx.createGain());
          fbR.gain.value = 0.34;

          const merger = trackNode(ctx.createChannelMerger(2));
          const delayOut = trackNode(ctx.createGain());
          delayOut.gain.value = 0.62;
          const delayToRev = trackNode(ctx.createGain());
          delayToRev.gain.value = 0.28;

          tapeDelaySend.connect(tapeHp);
          tapeHp.connect(dL);
          tapeHp.connect(dR);

          dL.connect(tapeLpL);
          dR.connect(tapeLpR);

          // Cross-coupled stereo ping-pong feedback
          tapeLpL.connect(fbL);
          fbL.connect(dR);
          tapeLpR.connect(fbR);
          fbR.connect(dL);

          tapeLpL.connect(merger, 0, 0);
          tapeLpR.connect(merger, 0, 1);
          merger.connect(delayOut);
          delayOut.connect(airHushFilter);
          delayOut.connect(delayToRev);
          delayToRev.connect(reverbSend);
        }
      } catch {}

      noiseBuf = createLoopingNoiseBuffer(ctx, 3.0);
      rhodesClipCurve = createSoftClipCurve(1.55, 512);
      radioClipCurve = createSoftClipCurve(2.6, 512);

      // -----------------------------------------------------------------------
      // 4. Persistent Adaptive Pads (Quiet Camp Floor + Chord-Following Choir/Summit)
      // -----------------------------------------------------------------------

      // L1 · Quiet Intimate Camp Hearth Pad (sits gently at ~-32 dBFS so blooms have >= 16 dB contrast!)
      l1Filter = trackNode(ctx.createBiquadFilter());
      l1Filter.type = 'lowpass';
      l1Filter.frequency.value = 340;
      l1Filter.Q.value = 0.65;

      l1Gain = trackNode(ctx.createGain());
      l1Gain.gain.value = 0;

      const l1Voices = [
        ['sine', NOTE_HZ.D2, 0, 0.048],
        ['triangle', NOTE_HZ.D2, 2.5, 0.015],
        ['sine', NOTE_HZ.A2, 0, 0.028],
        ['triangle', NOTE_HZ.A2, -2.0, 0.009],
      ];
      for (const [type, freq, detune, gainVal] of l1Voices) {
        const osc = makePersistentOsc(type, freq, detune);
        const vg = trackNode(ctx.createGain());
        vg.gain.value = gainVal;
        osc.connect(vg);
        vg.connect(l1Filter);
      }
      const l1Lfo = makePersistentOsc('sine', 0.08);
      const l1LfoDepth = trackNode(ctx.createGain());
      l1LfoDepth.gain.value = 32;
      l1Lfo.connect(l1LfoDepth);
      l1LfoDepth.connect(l1Filter.frequency);

      l1Filter.connect(l1Gain);
      l1Gain.connect(musicBus);
      const l1Wet = trackNode(ctx.createGain());
      l1Wet.gain.value = 0.85;
      l1Gain.connect(l1Wet);
      l1Wet.connect(reverbSend);

      // L2 · Alpine Death-Zone Tension Sub-Undercurrent
      l2Filter = trackNode(ctx.createBiquadFilter());
      l2Filter.type = 'lowpass';
      l2Filter.frequency.value = 195;
      l2Filter.Q.value = 0.85;

      l2Gain = trackNode(ctx.createGain());
      l2Gain.gain.value = 0;

      for (const [type, freq, detune, gainVal] of [
        ['sine', NOTE_HZ.B1, 0, 0.068],
        ['triangle', NOTE_HZ.Fs2, -3.5, 0.032],
      ]) {
        const osc = makePersistentOsc(type, freq, detune);
        const vg = trackNode(ctx.createGain());
        vg.gain.value = gainVal;
        osc.connect(vg);
        vg.connect(l2Filter);
      }
      l2Filter.connect(l2Gain);
      l2Gain.connect(musicBus);
      const l2Wet = trackNode(ctx.createGain());
      l2Wet.gain.value = 0.25;
      l2Gain.connect(l2Wet);
      l2Wet.connect(reverbSend);

      // L3 · Airy Vocal-Formant Choir Pad (520Hz / 1100Hz / 2600Hz parallel formants)
      // Dynamically glides pitches via glideChoirToChord(freqs, t) to follow live progressions!
      const l3Sum = trackNode(ctx.createGain());
      l3Sum.gain.value = 1.0;

      const l3Specs = [
        ['sawtooth', NOTE_HZ.B2, -4.5, 0.14],
        ['sawtooth', NOTE_HZ.Fs3, 3.8, 0.14],
        ['triangle', NOTE_HZ.A3, -3.2, 0.16],
        ['sawtooth', NOTE_HZ.Cs4, 4.2, 0.12],
      ];
      l3ChoirOscs = [];
      for (const [type, freq, detune, gainVal] of l3Specs) {
        const osc = makePersistentOsc(type, freq, detune);
        const vg = trackNode(ctx.createGain());
        vg.gain.value = gainVal;
        osc.connect(vg);
        vg.connect(l3Sum);
        l3ChoirOscs.push(osc);
      }

      // Subtle breathy pink-noise air mixed BEFORE formants for organic Icelandic choir sheen
      const choirBreathSrc = trackNode(ctx.createBufferSource());
      choirBreathSrc.buffer = noiseBuf;
      choirBreathSrc.loop = true;
      const choirBreathGain = trackNode(ctx.createGain());
      choirBreathGain.gain.value = 0.045;
      choirBreathSrc.connect(choirBreathGain);
      choirBreathGain.connect(l3Sum);
      continuousOscs.push(choirBreathSrc);

      // 3 Parallel Vocal Bandpass Formants (520Hz / 1100Hz / 2600Hz) with +12 dB makeup gain!
      l3Formant1 = trackNode(ctx.createBiquadFilter());
      l3Formant1.type = 'bandpass';
      l3Formant1.frequency.value = 520;
      l3Formant1.Q.value = 2.2;
      const l3F1G = trackNode(ctx.createGain());
      l3F1G.gain.value = 1.85;

      l3Formant2 = trackNode(ctx.createBiquadFilter());
      l3Formant2.type = 'bandpass';
      l3Formant2.frequency.value = 1100;
      l3Formant2.Q.value = 2.6;
      const l3F2G = trackNode(ctx.createGain());
      l3F2G.gain.value = 1.35;

      l3Formant3 = trackNode(ctx.createBiquadFilter());
      l3Formant3.type = 'bandpass';
      l3Formant3.frequency.value = 2600;
      l3Formant3.Q.value = 3.0;
      const l3F3G = trackNode(ctx.createGain());
      l3F3G.gain.value = 0.72;

      const l3Lfo = makePersistentOsc('sine', 0.075);
      const l3LfoD1 = trackNode(ctx.createGain());
      l3LfoD1.gain.value = 55;
      const l3LfoD2 = trackNode(ctx.createGain());
      l3LfoD2.gain.value = 140;
      const l3LfoD3 = trackNode(ctx.createGain());
      l3LfoD3.gain.value = 180;
      l3Lfo.connect(l3LfoD1);
      l3LfoD1.connect(l3Formant1.frequency);
      l3Lfo.connect(l3LfoD2);
      l3LfoD2.connect(l3Formant2.frequency);
      l3Lfo.connect(l3LfoD3);
      l3LfoD3.connect(l3Formant3.frequency);

      l3Gain = trackNode(ctx.createGain());
      l3Gain.gain.value = 0;

      l3Sum.connect(l3Formant1);
      l3Formant1.connect(l3F1G);
      l3F1G.connect(l3Gain);
      l3Sum.connect(l3Formant2);
      l3Formant2.connect(l3F2G);
      l3F2G.connect(l3Gain);
      l3Sum.connect(l3Formant3);
      l3Formant3.connect(l3F3G);
      l3F3G.connect(l3Gain);

      l3Gain.connect(musicBus);
      const l3Wet = trackNode(ctx.createGain());
      l3Wet.gain.value = 1.2;
      l3Gain.connect(l3Wet);
      l3Wet.connect(reverbSend);

      // L4 · Summit Apotheosis Warm Detuned Horn/String Pad (glides chordally during Summit!)
      l4Filter = trackNode(ctx.createBiquadFilter());
      l4Filter.type = 'lowpass';
      l4Filter.frequency.value = 420;
      l4Filter.Q.value = 0.85;

      l4Gain = trackNode(ctx.createGain());
      l4Gain.gain.value = 0;

      const l4Specs = [
        ['sine', NOTE_HZ.D2, 0, 0.11],
        ['sawtooth', NOTE_HZ.D3, -5.0, 0.085],
        ['sawtooth', NOTE_HZ.A3, 4.0, 0.075],
        ['triangle', NOTE_HZ.E4, -3.0, 0.085],
        ['sawtooth', NOTE_HZ.Fs4, 4.5, 0.072],
        ['triangle', NOTE_HZ.A4, -3.5, 0.075],
      ];
      l4PadOscs = [];
      for (const [type, freq, detune, gainVal] of l4Specs) {
        const osc = makePersistentOsc(type, freq, detune);
        const vg = trackNode(ctx.createGain());
        vg.gain.value = gainVal;
        osc.connect(vg);
        vg.connect(l4Filter);
        l4PadOscs.push(osc);
      }

      l4Filter.connect(l4Gain);
      l4Gain.connect(musicBus);
      const l4Wet = trackNode(ctx.createGain());
      l4Wet.gain.value = 1.15;
      l4Gain.connect(l4Wet);
      l4Wet.connect(reverbSend);

      const tStart = ctx.currentTime;
      for (const src of continuousOscs) {
        src.start(tStart);
      }

      nextBowlAt = tStart + 3.2;
      nextBeatAt = tStart + 0.5;
      nextExploreAt = tStart + 2.4;
      nextChimeAt = tStart + 1.4;
      nextO2BreathAt = tStart + 1.1;
      nextGlacierCrackAt = tStart + 14.0;
      nextFlagSnapAt = tStart + 4.0;

      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function glideChoirToChord(freqs, atTime, tc = 0.24) {
    if (!ctx || !Array.isArray(freqs) || !l3ChoirOscs.length) return;
    for (let i = 0; i < l3ChoirOscs.length; i++) {
      const f = freqs[i % freqs.length];
      if (Number.isFinite(f) && f > 20) {
        try { l3ChoirOscs[i].frequency.setTargetAtTime(f, atTime, tc); } catch {}
      }
    }
  }

  function glideSummitPadToChord(bass, freqs, atTime, tc = 0.26) {
    if (!ctx || !l4PadOscs.length) return;
    const targets = [
      bass || NOTE_HZ.D2,
      freqs[0] || NOTE_HZ.D3,
      freqs[1] || NOTE_HZ.A3,
      freqs[2] || NOTE_HZ.E4,
      freqs[3] || NOTE_HZ.Fs4,
      (freqs[1] || NOTE_HZ.A3) * 2,
    ];
    for (let i = 0; i < l4PadOscs.length; i++) {
      const f = targets[i];
      if (Number.isFinite(f) && f > 20) {
        try { l4PadOscs[i].frequency.setTargetAtTime(f, atTime, tc); } catch {}
      }
    }
  }

  // ===========================================================================
  // Low-level Click-Free Primitives
  // ===========================================================================
  function scheduleTone({
    at,
    freq = 440,
    slideTo = null,
    dur = 0.4,
    attack = 0.012,
    peakGain = 0.08,
    type = 'sine',
    bus = musicBus,
    dry = 1.0,
    wet = 0.85,
    delay = 0.0,
    pan = 0,
    filterType = null,
    filterFreq = 2000,
    filterEndFreq = null,
    filterQ = 1.0,
  }) {
    const t0 = Math.max(ctx.currentTime, at);
    const safeDur = Math.max(0.02, dur);
    const safeAttack = clamp(attack, 0.002, safeDur * 0.45);
    const safePeak = Math.max(0.0002, peakGain);
    const stopAt = t0 + safeDur + 0.03;

    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (slideTo != null && slideTo > 20) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + safeDur);
    }

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(safePeak, t0 + safeAttack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + safeDur);

    const nodes = [osc, g];
    let tail = osc;
    if (filterType) {
      const filt = ctx.createBiquadFilter();
      filt.type = filterType;
      filt.Q.value = filterQ;
      filt.frequency.setValueAtTime(Math.max(25, filterFreq), t0);
      if (filterEndFreq != null && filterEndFreq > 25) {
        filt.frequency.exponentialRampToValueAtTime(Math.max(25, filterEndFreq), t0 + safeDur);
      }
      tail.connect(filt);
      tail = filt;
      nodes.push(filt);
    }
    tail.connect(g);
    nodes.push(...connectRouted(g, { bus, dry, wet, delay, pan }));
    registerVoice(osc, nodes, stopAt);

    osc.start(t0);
    osc.stop(stopAt);
  }

  function scheduleNoise({
    at,
    dur = 0.25,
    attack = 0.015,
    peakGain = 0.08,
    filterType = 'bandpass',
    startFreq = 1200,
    endFreq = null,
    midFreq = null,
    Q = 1.2,
    highpassFreq = null,
    bus = musicBus,
    dry = 1.0,
    wet = 0.5,
    delay = 0.0,
    pan = 0,
    panEnd = null,
  }) {
    const t0 = Math.max(ctx.currentTime, at);
    const safeDur = Math.max(0.02, dur);
    const safeAttack = clamp(attack, 0.002, safeDur * 0.45);
    const safePeak = Math.max(0.0002, peakGain);
    const stopAt = t0 + safeDur + 0.035;

    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;

    const filt = ctx.createBiquadFilter();
    filt.type = filterType;
    filt.Q.value = Q;
    filt.frequency.setValueAtTime(Math.max(25, startFreq), t0);
    if (midFreq != null && midFreq > 25 && endFreq != null && endFreq > 25) {
      filt.frequency.exponentialRampToValueAtTime(Math.max(25, midFreq), t0 + safeDur * 0.45);
      filt.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), t0 + safeDur);
    } else if (endFreq != null && endFreq > 25) {
      filt.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), t0 + safeDur);
    }

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(safePeak, t0 + safeAttack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + safeDur);

    const nodes = [src, filt, g];
    let head = src;
    if (highpassFreq != null && highpassFreq > 20) {
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = highpassFreq;
      hp.Q.value = 0.7;
      head.connect(hp);
      head = hp;
      nodes.push(hp);
    }
    head.connect(filt);
    filt.connect(g);

    if (panEnd != null && ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(clamp(pan, -0.95, 0.95), t0);
      panner.pan.linearRampToValueAtTime(clamp(panEnd, -0.95, 0.95), t0 + safeDur);
      g.connect(panner);
      nodes.push(panner);
      nodes.push(...connectRouted(panner, { bus, dry, wet, delay, pan: 0 }));
    } else {
      nodes.push(...connectRouted(g, { bus, dry, wet, delay, pan }));
    }

    registerVoice(src, nodes, stopAt);
    const bufOffset = schedRand() * Math.max(0.1, noiseBuf.duration - 0.15);
    src.start(t0, bufOffset);
    src.stop(stopAt);
  }

  // ===========================================================================
  // Expressive Pure-Web-Audio Musical Instruments (0 KB Download)
  // ===========================================================================

  // 1. Warm Felt Rhodes Electric Piano (detuned sine + FM tine + soft hammer transient + velocity LPF)
  function playFeltRhodes(t0, freq, dur = 2.4, vel = 0.18, pan = 0) {
    if (!canEmitVoice(true)) return;
    const at = Math.max(ctx.currentTime, t0);
    const safeDur = Math.max(0.18, dur);
    const stopAt = at + safeDur + 0.04;
    const f = clamp(freq, 55, 2200);

    const carrier = ctx.createOscillator();
    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(f, at);

    const twin = ctx.createOscillator();
    twin.type = 'sine';
    twin.frequency.setValueAtTime(f * 1.0018, at);

    // Warm 2x FM bark decaying smoothly into felt body
    const mod = ctx.createOscillator();
    mod.type = 'sine';
    mod.frequency.setValueAtTime(f * 2.0, at);
    const modGain = ctx.createGain();
    modGain.gain.setValueAtTime(f * (0.95 + vel * 1.6), at);
    modGain.gain.exponentialRampToValueAtTime(Math.max(0.5, f * 0.11), at + Math.min(0.5, safeDur * 0.4));
    mod.connect(modGain);
    modGain.connect(carrier.frequency);

    // Glassy Rhodes bell tine (7x partial, quick 90ms decay)
    const tine = ctx.createOscillator();
    tine.type = 'sine';
    tine.frequency.setValueAtTime(f * 7.0, at);
    const tineGain = ctx.createGain();
    tineGain.gain.setValueAtTime(0.0001, at);
    tineGain.gain.linearRampToValueAtTime(vel * 0.16, at + 0.005);
    tineGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.095);
    tine.connect(tineGain);

    const sum = ctx.createGain();
    sum.gain.value = 1.0;
    const cGain = ctx.createGain();
    cGain.gain.value = 0.72;
    const tGain = ctx.createGain();
    tGain.gain.value = 0.34;
    carrier.connect(cGain);
    twin.connect(tGain);
    cGain.connect(sum);
    tGain.connect(sum);
    tineGain.connect(sum);

    const nodes = [carrier, twin, mod, modGain, tine, tineGain, sum, cGain, tGain];
    let chain = sum;

    if (ctx.createWaveShaper && rhodesClipCurve) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = rhodesClipCurve;
      shaper.oversample = 'none';
      chain.connect(shaper);
      chain = shaper;
      nodes.push(shaper);
    }

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.Q.value = 0.85;
    lpf.frequency.setValueAtTime(clamp(f * (4.4 + vel * 6.5), 650, 4800), at);
    lpf.frequency.exponentialRampToValueAtTime(clamp(f * 1.85, 260, 1650), at + Math.min(1.4, safeDur * 0.85));

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.linearRampToValueAtTime(vel, at + 0.012);
    env.gain.exponentialRampToValueAtTime(vel * 0.56, at + Math.min(0.42, safeDur * 0.35));
    env.gain.exponentialRampToValueAtTime(0.0001, at + safeDur);

    chain.connect(lpf);
    lpf.connect(env);
    nodes.push(lpf, env);
    nodes.push(...connectRouted(env, { bus: musicBus, dry: 0.82, wet: 0.92, delay: 0.42, pan }));

    registerVoice(carrier, nodes, stopAt);
    carrier.start(at);
    twin.start(at);
    mod.start(at);
    tine.start(at);
    carrier.stop(stopAt);
    twin.stop(stopAt);
    mod.stop(stopAt);
    tine.stop(stopAt);

    // Subtle soft felt hammer transient
    if (vel >= 0.1) {
      scheduleNoise({
        at,
        dur: 0.026,
        attack: 0.003,
        peakGain: vel * 0.14,
        filterType: 'bandpass',
        startFreq: 680,
        endFreq: 420,
        Q: 1.4,
        bus: musicBus,
        dry: 0.6,
        wet: 0.4,
        pan,
      });
    }
    stats.scheduledNotes++;
  }

  // 2. Karplus-Strong Plucked Alpine Harp (cached physical-modeling string buffers)
  function playKarplusHarp(t0, freq, dur = 2.1, vel = 0.16, pan = 0) {
    if (!canEmitVoice(true)) return;
    const buf = getKarplusBuffer(freq);
    if (!buf) return;
    const at = Math.max(ctx.currentTime, t0);
    const safeDur = Math.min(buf.duration, Math.max(0.25, dur));
    const stopAt = at + safeDur + 0.03;

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(clamp(freq * 7.2, 1600, 6200), at);
    filt.frequency.exponentialRampToValueAtTime(clamp(freq * 2.2, 480, 2100), at + safeDur);
    filt.Q.value = 0.7;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.linearRampToValueAtTime(vel, at + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, at + safeDur);

    src.connect(filt);
    filt.connect(env);
    const nodes = [src, filt, env, ...connectRouted(env, { bus: musicBus, dry: 0.74, wet: 1.05, delay: 0.44, pan })];
    registerVoice(src, nodes, stopAt);

    src.start(at);
    src.stop(stopAt);
    stats.scheduledNotes++;
  }

  // 3. Expressive Solo Cello (filtered sawtooth + 5.2 Hz delayed vibrato LFO + slow bow attack + wood body)
  function playSoloCello(t0, freq, dur = 2.2, vel = 0.22, pan = -0.14, slideFromFreq = null) {
    if (!canEmitVoice(true)) return;
    const at = Math.max(ctx.currentTime, t0);
    const safeDur = Math.max(0.32, dur);
    const stopAt = at + safeDur + 0.05;
    const f = clamp(freq, 65, 1600);

    const saw = ctx.createOscillator();
    saw.type = 'sawtooth';
    const tri = ctx.createOscillator();
    tri.type = 'triangle';

    if (slideFromFreq && Math.abs(slideFromFreq - f) > 2 && slideFromFreq > 50) {
      saw.frequency.setValueAtTime(slideFromFreq, at);
      saw.frequency.exponentialRampToValueAtTime(f, at + 0.085);
      tri.frequency.setValueAtTime(slideFromFreq, at);
      tri.frequency.exponentialRampToValueAtTime(f, at + 0.085);
    } else {
      saw.frequency.setValueAtTime(f, at);
      tri.frequency.setValueAtTime(f, at);
    }
    if (tri.detune) tri.detune.value = -3.2;

    // Expressive 5.2 Hz delayed vibrato LFO (clean onset -> blooms smoothly after 0.24s)
    const vibLfo = ctx.createOscillator();
    vibLfo.type = 'sine';
    vibLfo.frequency.setValueAtTime(5.2, at);
    const vibGain = ctx.createGain();
    vibGain.gain.setValueAtTime(0.0001, at);
    vibGain.gain.setValueAtTime(0.0001, at + Math.min(0.24, safeDur * 0.22));
    vibGain.gain.linearRampToValueAtTime(14.5, at + Math.min(0.78, safeDur * 0.65));
    vibLfo.connect(vibGain);
    if (saw.detune) vibGain.connect(saw.detune);
    if (tri.detune) vibGain.connect(tri.detune);

    const mix = ctx.createGain();
    mix.gain.value = 1.0;
    const sawG = ctx.createGain();
    sawG.gain.value = 0.68;
    const triG = ctx.createGain();
    triG.gain.value = 0.42;
    saw.connect(sawG);
    tri.connect(triG);
    sawG.connect(mix);
    triG.connect(mix);

    // Authentic cello wooden body formants (215 Hz + 520 Hz) + expressive bow lowpass
    const body1 = ctx.createBiquadFilter();
    body1.type = 'peaking';
    body1.frequency.value = 215;
    body1.Q.value = 2.2;
    body1.gain.value = 6.5;

    const body2 = ctx.createBiquadFilter();
    body2.type = 'peaking';
    body2.frequency.value = 520;
    body2.Q.value = 2.5;
    body2.gain.value = 4.8;

    const bowLp = ctx.createBiquadFilter();
    bowLp.type = 'lowpass';
    bowLp.Q.value = 0.9;
    const peakCut = clamp(f * 4.2, 1350, 2600);
    bowLp.frequency.setValueAtTime(clamp(f * 1.9, 620, 1200), at);
    bowLp.frequency.exponentialRampToValueAtTime(peakCut, at + Math.min(0.45, safeDur * 0.35));
    bowLp.frequency.exponentialRampToValueAtTime(clamp(f * 2.3, 720, 1350), at + safeDur);

    const env = ctx.createGain();
    const att = clamp(safeDur * 0.22, 0.14, 0.34);
    env.gain.setValueAtTime(0.0001, at);
    env.gain.linearRampToValueAtTime(vel, at + att);
    env.gain.setValueAtTime(vel * 0.88, at + Math.max(att + 0.05, safeDur - 0.28));
    env.gain.exponentialRampToValueAtTime(0.0001, at + safeDur);

    mix.connect(body1);
    body1.connect(body2);
    body2.connect(bowLp);
    bowLp.connect(env);

    const nodes = [
      saw, tri, vibLfo, vibGain, mix, sawG, triG, body1, body2, bowLp, env,
      ...connectRouted(env, { bus: musicBus, dry: 0.78, wet: 1.05, delay: 0.22, pan }),
    ];
    registerVoice(saw, nodes, stopAt);

    saw.start(at);
    tri.start(at);
    vibLfo.start(at);
    saw.stop(stopAt);
    tri.stop(stopAt);
    vibLfo.stop(stopAt);

    // Subtle bow-rosin bite on onset
    scheduleNoise({
      at,
      dur: 0.055,
      attack: 0.012,
      peakGain: vel * 0.09,
      filterType: 'bandpass',
      startFreq: 2500,
      endFreq: 1800,
      Q: 2.0,
      bus: musicBus,
      dry: 0.55,
      wet: 0.6,
      pan,
    });
    stats.scheduledNotes++;
  }

  // 4. Crystalline Celesta / Ice-Box Bell (Set-Piece #2 & Summit sparkle)
  function playCelesta(t0, freq, dur = 1.9, vel = 0.15, pan = 0) {
    if (!canEmitVoice(true)) return;
    const at = Math.max(ctx.currentTime, t0);
    scheduleTone({
      at,
      freq,
      dur,
      attack: 0.004,
      peakGain: vel,
      type: 'sine',
      bus: musicBus,
      dry: 0.65,
      wet: 1.25,
      delay: 0.48,
      pan,
    });
    scheduleTone({
      at: at + 0.006,
      freq: freq * 2.0,
      dur: dur * 0.65,
      attack: 0.003,
      peakGain: vel * 0.22,
      type: 'sine',
      bus: musicBus,
      dry: 0.45,
      wet: 1.35,
      delay: 0.35,
      pan: -pan * 0.6,
    });
    scheduleTone({
      at,
      freq: freq * 3.99,
      dur: 0.22,
      attack: 0.002,
      peakGain: vel * 0.09,
      type: 'sine',
      bus: musicBus,
      dry: 0.4,
      wet: 1.1,
      pan,
    });
    stats.scheduledNotes++;
  }

  // 5. Warm Alpine French Horn Swell (Set-Piece #3 Summit Apotheosis)
  function playAlpineHornChord(t0, freqs, dur = 3.2, vel = 0.11) {
    if (!canEmitVoice(true) || !Array.isArray(freqs)) return;
    const at = Math.max(ctx.currentTime, t0);
    freqs.forEach((f, idx) => {
      const pan = (idx - (freqs.length - 1) * 0.5) * 0.26;
      scheduleTone({
        at: at + idx * 0.025,
        freq: f,
        dur,
        attack: Math.min(0.46, dur * 0.28),
        peakGain: vel,
        type: 'sawtooth',
        bus: musicBus,
        dry: 0.72,
        wet: 1.15,
        delay: 0.15,
        pan,
        filterType: 'lowpass',
        filterFreq: 380,
        filterEndFreq: 1850,
        filterQ: 0.95,
      });
    });
  }

  // 6. Warm Muted Floor Tom & Descent Kick / Snare / Hi-Hat
  function playFloorTom(t0, vel = 0.16) {
    if (!canEmitVoice(true)) return;
    scheduleTone({
      at: t0,
      freq: 92,
      slideTo: 54,
      dur: 0.36,
      attack: 0.005,
      peakGain: vel,
      type: 'sine',
      bus: musicBus,
      dry: 0.92,
      wet: 0.85,
      filterType: 'lowpass',
      filterFreq: 260,
    });
  }

  function playDescentKick(t0, vel = 0.30, doSidechain = true) {
    if (!canEmitVoice(true)) return;
    const at = Math.max(ctx.currentTime, t0);
    scheduleTone({
      at,
      freq: 118,
      slideTo: 42,
      dur: 0.22,
      attack: 0.003,
      peakGain: vel,
      type: 'sine',
      bus: musicBus,
      dry: 1.0,
      wet: 0.08,
    });
    // Crisp beater punch
    scheduleTone({
      at,
      freq: 220,
      slideTo: 70,
      dur: 0.032,
      attack: 0.002,
      peakGain: vel * 0.42,
      type: 'triangle',
      bus: musicBus,
      dry: 0.9,
      wet: 0.05,
    });
    // Smooth -4.5 dB sidechain pump on descent chord pad!
    if (doSidechain && descentChordPump) {
      try {
        descentChordPump.gain.cancelScheduledValues(at);
        descentChordPump.gain.setValueAtTime(1.0, at);
        descentChordPump.gain.linearRampToValueAtTime(0.56, at + 0.015);
        descentChordPump.gain.exponentialRampToValueAtTime(1.0, at + 0.24);
      } catch {}
    }
  }

  function playDescentSnare(t0, vel = 0.15) {
    if (!canEmitVoice(true)) return;
    const at = Math.max(ctx.currentTime, t0);
    scheduleTone({
      at,
      freq: 192,
      slideTo: 115,
      dur: 0.11,
      attack: 0.002,
      peakGain: vel * 0.65,
      type: 'triangle',
      bus: musicBus,
      dry: 0.95,
      wet: 0.32,
    });
    scheduleNoise({
      at,
      dur: 0.16,
      attack: 0.003,
      peakGain: vel,
      filterType: 'bandpass',
      startFreq: 2150,
      endFreq: 1400,
      Q: 1.1,
      highpassFreq: 850,
      bus: musicBus,
      dry: 0.9,
      wet: 0.45,
    });
  }

  function playDescentHat(t0, vel = 0.055, open = false) {
    if (!canEmitVoice(true)) return;
    scheduleNoise({
      at: t0,
      dur: open ? 0.14 : 0.048,
      attack: 0.002,
      peakGain: vel,
      filterType: 'highpass',
      startFreq: 6800,
      endFreq: 8200,
      Q: 0.9,
      bus: musicBus,
      dry: 0.85,
      wet: 0.25,
      pan: open ? 0.24 : -0.18,
    });
  }

  // ===========================================================================
  // Ambient & Vital Generators (Singing Bowls, Heartbeat, O2 Breath, Glacier Cracks)
  // ===========================================================================
  function triggerSingingBowl(at, intensity) {
    if (!canEmitVoice(true)) return;
    const freq = BOWL_HZ[bowlIndex % BOWL_HZ.length];
    bowlIndex++;
    const amp = clamp(0.052 * intensity, 0.014, 0.068);
    const pan = (bowlIndex % 2 === 0 ? -1 : 1) * (0.20 + schedRand() * 0.16);

    scheduleTone({ at, freq, dur: 4.3, attack: 0.022, peakGain: amp, type: 'sine', dry: 0.62, wet: 1.45, pan });
    scheduleTone({ at, freq: freq * 1.0038, dur: 3.9, attack: 0.03, peakGain: amp * 0.56, type: 'sine', dry: 0.52, wet: 1.45, pan: -pan * 0.6 });
    scheduleTone({ at, freq: freq * 2.756, dur: 1.9, attack: 0.012, peakGain: amp * 0.16, type: 'sine', dry: 0.42, wet: 1.35, pan: pan * 0.8 });
    stats.singingBowls++;
  }

  function triggerHeartbeat(at, intensity, bpm) {
    if (!canEmitVoice(true)) return;
    const beatSec = 60 / clamp(bpm, 54, 92);
    const dubDelay = clamp(beatSec * 0.27, 0.165, 0.235);
    const lubGain = clamp(0.21 * intensity, 0.022, 0.24);

    scheduleTone({
      at,
      freq: 56,
      slideTo: 40,
      dur: 0.155,
      attack: 0.014,
      peakGain: lubGain,
      type: 'sine',
      bus: musicBus,
      dry: 1.0,
      wet: 0.08,
      filterType: 'lowpass',
      filterFreq: 145,
    });
    scheduleTone({
      at: at + dubDelay,
      freq: 60,
      slideTo: 43,
      dur: 0.12,
      attack: 0.012,
      peakGain: lubGain * 0.68,
      type: 'sine',
      bus: musicBus,
      dry: 1.0,
      wet: 0.08,
      filterType: 'lowpass',
      filterFreq: 155,
    });
    stats.heartbeats++;
  }

  function triggerSummitChime(at, intensity) {
    if (!canEmitVoice(true)) return;
    const freq = SUMMIT_CHIME_HZ[chimeIndex % SUMMIT_CHIME_HZ.length];
    chimeIndex += 1 + (schedRand() > 0.65 ? 1 : 0);
    const pan = (schedRand() * 2 - 1) * 0.58;
    const amp = clamp(0.068 * intensity, 0.014, 0.086);
    playCelesta(at, freq, 2.8, amp, pan);
    stats.summitChimes++;
  }

  // Death-Zone -34°C O2 Regulator Breathing (automatically ducked -14 dB during set-pieces/radio!)
  function triggerO2Breath(at, periodSec) {
    if (!canEmitVoice(true)) return;
    const inSetPieceOrRadio = Boolean(activeSetPiece) || at < radioDuckUntil;
    const duckMult = inSetPieceOrRadio ? 0.20 : 1.0; // -14 dB during musical set-pieces & radio!
    const highFlow = live.oxygenHighFlow;
    const exertion = clamp(1 - live.stamina * 0.65 + (live.moving ? 0.25 : 0), 0.35, 1.2);
    const baseAmp = 0.075 * exertion * duckMult;
    if (baseAmp < 0.004) return;

    // 1. Brass demand-valve micro click
    scheduleTone({
      at,
      freq: highFlow ? 2250 : 1920,
      slideTo: highFlow ? 1480 : 1240,
      dur: 0.018,
      attack: 0.002,
      peakGain: baseAmp * 0.55,
      type: 'triangle',
      bus: masterPreBus,
      dry: 0.9,
      wet: 0.08,
    });
    // 2. Cold pressurized O2 inhale hiss (cavity + regulator jet)
    const inhaleDur = clamp(periodSec * 0.36, 0.58, 1.35);
    scheduleNoise({
      at: at + 0.012,
      dur: inhaleDur,
      attack: inhaleDur * 0.28,
      peakGain: baseAmp * (highFlow ? 1.25 : 0.95),
      filterType: 'bandpass',
      startFreq: highFlow ? 2250 : 1350,
      endFreq: highFlow ? 1950 : 1180,
      Q: 2.2,
      bus: masterPreBus,
      dry: 0.92,
      wet: 0.14,
    });
    scheduleNoise({
      at: at + 0.015,
      dur: inhaleDur * 0.92,
      attack: inhaleDur * 0.22,
      peakGain: baseAmp * (highFlow ? 0.72 : 0.42),
      filterType: 'bandpass',
      startFreq: highFlow ? 5400 : 4500,
      endFreq: highFlow ? 4800 : 4000,
      Q: 3.0,
      bus: masterPreBus,
      dry: 0.85,
      wet: 0.1,
    });
    // 3. Warm foggy exhale through mask baffle
    const exhaleAt = at + periodSec * 0.45;
    const exhaleDur = clamp(periodSec * 0.40, 0.65, 1.45);
    scheduleNoise({
      at: exhaleAt,
      dur: exhaleDur,
      attack: exhaleDur * 0.22,
      peakGain: baseAmp * 0.78,
      filterType: 'bandpass',
      startFreq: 520,
      endFreq: 310,
      Q: 1.8,
      bus: masterPreBus,
      dry: 0.92,
      wet: 0.18,
    });
    stats.o2Breaths++;
  }

  // Dispersive Khumbu Glacier Ice Fracture (laser-like physics whip crack into 4.2s Cathedral IR)
  function triggerGlacierCrack(at, intensity = 0.75) {
    if (!canEmitVoice(true)) return;
    const pan = (schedRand() * 2 - 1) * 0.72;
    scheduleNoise({
      at,
      dur: 0.032,
      attack: 0.002,
      peakGain: 0.095 * intensity,
      filterType: 'highpass',
      startFreq: 2400,
      endFreq: 1600,
      Q: 1.1,
      bus: windLowpass,
      dry: 0.82,
      wet: 1.45,
      pan,
    });
    scheduleTone({
      at,
      freq: 2150,
      slideTo: 138,
      dur: 0.165,
      attack: 0.002,
      peakGain: 0.09 * intensity,
      type: 'triangle',
      bus: windLowpass,
      dry: 0.75,
      wet: 1.55,
      pan,
    });
    stats.glacierCracks++;
  }

  // Subtle Tibetan Prayer-Flag cloth snaps in wind near Base Camp / C2 / Summit
  function triggerPrayerFlagSnap(at, windMps) {
    if (!canEmitVoice(true)) return;
    const str = clamp((windMps - 5) / 18, 0.2, 1.0);
    const pan = (schedRand() * 2 - 1) * 0.62;
    for (let i = 0; i < 3; i++) {
      scheduleNoise({
        at: at + i * (0.042 + schedRand() * 0.035),
        dur: 0.044,
        attack: 0.006,
        peakGain: 0.036 * str * (i === 1 ? 1.15 : 0.8),
        filterType: 'bandpass',
        startFreq: 680 + i * 95,
        endFreq: 480,
        Q: 2.1,
        bus: windLowpass,
        dry: 0.75,
        wet: 0.5,
        pan,
      });
    }
  }

  // ===========================================================================
  // Sidechain Ducking & Big-Air Lowpass Halo Controllers
  // ===========================================================================
  function setWindVacuum(duck, lpHz, now, tc = 0.22) {
    currentWindDuck = clamp(duck, 0.1, 1.0);
    currentWindLpHz = clamp(lpHz, 180, 4200);
    if (!ctx) return;
    setTargetSmooth(windDuckGain?.gain, currentWindDuck, now, tc);
    setTargetSmooth(windLowpass?.frequency, currentWindLpHz, now, tc);
  }

  function applyRadioDuck(now, holdDurSec) {
    const endAt = now + holdDurSec;
    radioDuckUntil = Math.max(radioDuckUntil, endAt);
    currentMusicDuck = 0.44; // -7 dB
    if (!ctx || !musicDuckGain) return;
    try {
      musicDuckGain.gain.cancelScheduledValues(now);
      musicDuckGain.gain.setTargetAtTime(0.44, now, 0.09);
      musicDuckGain.gain.setTargetAtTime(1.0, endAt, 0.55);
    } catch {}
    if (windDuckGain && now >= vacuumUntil) {
      currentWindDuck = Math.min(currentWindDuck, 0.50);
      try {
        windDuckGain.gain.cancelScheduledValues(now);
        windDuckGain.gain.setTargetAtTime(0.50, now, 0.10);
        windDuckGain.gain.setTargetAtTime(1.0, endAt, 0.65);
      } catch {}
    }
  }

  function setAirHush(frac) {
    const f = clamp(Number(frac) || 0, 0, 1);
    currentAirHush = f;
    if (!ctx || !airHushFilter) return;
    const now = ctx.currentTime;
    // Exponential perceptual frequency mapping 18000 Hz -> 480 Hz
    const hz = 18000 * Math.pow(480 / 18000, f);
    setTargetSmooth(airHushFilter.frequency, hz, now, f > 0.05 ? 0.14 : 0.06);
  }

  function slamAirHush(strength = 1.0) {
    const hadAir = currentAirHush > 0.12;
    currentAirHush = 0;
    if (!ctx || !airHushFilter) return;
    const now = ctx.currentTime;
    // Instantaneous slam back to full 18 kHz bandwidth!
    forceParam(airHushFilter.frequency, 18000, now, 0.015);
    if (hadAir && canEmitVoice(false)) {
      const s = clamp(Number(strength) || 0.9, 0.4, 1.4);
      // Synced landing sub-stomp + crystalline crash shimmer
      scheduleTone({
        at: now,
        freq: 112,
        slideTo: 34,
        dur: 0.24,
        attack: 0.003,
        peakGain: 0.24 * s,
        type: 'sine',
        bus: musicBus,
        dry: 1.0,
        wet: 0.25,
      });
      scheduleNoise({
        at: now,
        dur: 0.42,
        attack: 0.005,
        peakGain: 0.12 * s,
        filterType: 'highpass',
        startFreq: 3800,
        endFreq: 2600,
        Q: 0.7,
        bus: musicBus,
        dry: 0.72,
        wet: 1.1,
      });
    }
  }

  // ===========================================================================
  // Set-Piece Orchestration Engine (25ms Lookahead Sequencer)
  // ===========================================================================
  function recordTrackMeta(track, deck = null) {
    if (!track) return currentTrackMeta;
    const order = deck ? deck.orderIds() : [];
    const idx = Math.max(0, order.indexOf(track.id));
    const meta = {
      id: track.id,
      title: track.title,
      subtitle: track.subtitle,
      mode: track.mode,
      bpm: track.bpm,
      index: idx,
      total: deck ? order.length : (track.mode === 'descent' ? DESCENT_PLAYLIST.length : ASCENT_PLAYLIST.length),
    };
    currentTrackMeta = meta;
    if (trackHistory[trackHistory.length - 1] !== meta.id) {
      trackHistory.push(meta.id);
      if (trackHistory.length > 16) trackHistory.shift();
    }
    try { onTrackChange?.(meta); } catch {}
    return meta;
  }

  function startPlaylistTrack(track, { isBgm = true, delaySec = 0.08 } = {}) {
    if (!track || disposed) return null;
    const now = ctx ? ctx.currentTime : 0;
    const startAt = now + Math.max(0.02, delaySec);
    if (track.mode === 'descent') {
      activeSetPiece = {
        id: 'descent-groove',
        trackId: track.id,
        title: track.title,
        engine: 'descent-groove',
        bars: track.bars,
        warmHorns: Boolean(track.warmHorns),
        isBgm: false,
        gainScale: 1.0,
        phase: delaySec > 0.35 ? 'riser' : 'bloom',
        startedAt: now,
        bloomAt: startAt,
        nextStepTime: startAt,
        stepIdx: 0,
        barIdx: 0,
        totalBars: 9999,
        bpm: track.bpm,
        stepsPerBar: track.stepsPerBar || 16,
        celloLastFreq: null,
      };
      currentDescentBarIdx = 0;
      if (ctx) {
        forceParam(airHushFilter?.frequency, 18000, now, 0.05);
        setWindVacuum(1.0, 3800, now, 0.25);
        setTargetSmooth(reverbSend?.gain, 0.46, now, 0.25);
      }
      return recordTrackMeta(track, descentDeck);
    }

    activeSetPiece = {
      id: isBgm ? `bgm-${track.id}` : track.id,
      trackId: track.id,
      title: track.title,
      engine: track.engine,
      bars: track.bars,
      isBgm: Boolean(isBgm),
      gainScale: isBgm ? 0.78 : 1.0,
      phase: 'bloom',
      startedAt: now,
      bloomAt: startAt,
      nextStepTime: startAt,
      stepIdx: 0,
      barIdx: 0,
      totalBars: track.totalBars || 16,
      bpm: track.bpm,
      stepsPerBar: track.stepsPerBar || 16,
      celloLastFreq: null,
    };
    if (ctx) {
      setTargetSmooth(reverbSend?.gain, isBgm ? 0.50 : 0.58, now, 0.45);
    }
    return recordTrackMeta(track, ascentDeck);
  }

  function nextTrack(requestedMode = null) {
    const modeKind = requestedMode === 'descent' || requestedMode === 'ski' || requestedMode === 'glide'
      ? 'descent'
      : requestedMode === 'ascent' || requestedMode === 'walk'
        ? 'ascent'
        : (live.mode === 'ski' || live.mode === 'glide' ? 'descent' : 'ascent');
    const deck = modeKind === 'descent' ? descentDeck : ascentDeck;
    const track = deck.advance();
    const meta = recordTrackMeta(track, deck);
    if (modeKind === 'ascent') bgmStartedOnce = true;

    if (ctx && unlocked && !muted && visible && live.active && ctx.state === 'running') {
      pendingManualTrack = null;
      startPlaylistTrack(track, { isBgm: modeKind === 'ascent', delaySec: 0.08 });
    } else {
      activeSetPiece = null;
      pendingManualTrack = { track, mode: modeKind };
    }
    return meta;
  }

  function getCurrentTrack() {
    if (activeSetPiece?.trackId) {
      return { ...currentTrackMeta };
    }
    const deck = (live.mode === 'ski' || live.mode === 'glide') ? descentDeck : ascentDeck;
    if (pendingManualTrack?.track) {
      return recordTrackMeta(pendingManualTrack.track, deck);
    }
    if (currentTrackMeta?.mode === deck.current().mode) {
      return { ...currentTrackMeta };
    }
    return deck.currentMeta();
  }

  function getPlaylistInfo() {
    return {
      ascentCount: ASCENT_PLAYLIST.length,
      descentCount: DESCENT_PLAYLIST.length,
      ascentOrder: ascentDeck.orderIds(),
      descentOrder: descentDeck.orderIds(),
      currentTrack: getCurrentTrack(),
      trackHistory: [...trackHistory],
    };
  }

  function playSetPiece(rawId, opts = {}) {
    if (disposed) return false;
    const id = canonicalSetPieceId(rawId);
    const wallNow = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const force = Boolean(opts?.force);

    // Deduplicate rapid duplicate triggers (e.g., onArrival + update firing on same frame)
    if (!force && activeSetPiece && activeSetPiece.id === id) {
      const prevAt = lastSetPieceTriggeredAt[id] || 0;
      if (wallNow - prevAt < 6000) return true;
    }
    lastSetPieceTriggeredAt[id] = wallNow;
    pendingManualTrack = null;

    if (id === 'crest-cwm') {
      crestBoostRemaining = Math.max(crestBoostRemaining, 52.0);
    } else if (id === 'summit') {
      summitBoostRemaining = Math.max(summitBoostRemaining, 54.0);
    }

    const now = ctx ? ctx.currentTime : 0;

    if (id === 'crest-cwm') {
      // Set-Piece #1: Silent Cwm — 1.8s Silence-Before-Bloom Vacuum -> 68 BPM 16-bar bloom
      const tr = ascentDeck.findById('silent-cwm') || ASCENT_PLAYLIST[0];
      const vacuumSec = 1.8;
      activeSetPiece = {
        id: 'crest-cwm',
        trackId: tr.id,
        title: tr.title,
        engine: 'rhodes-harp-cello',
        bars: tr.bars,
        isBgm: false,
        gainScale: 1.0,
        phase: 'vacuum',
        startedAt: now,
        bloomAt: now + vacuumSec,
        nextStepTime: now + vacuumSec,
        stepIdx: 0,
        barIdx: 0,
        totalBars: 16,
        bpm: 68,
        stepsPerBar: 16,
        celloLastFreq: null,
      };
      recordTrackMeta(tr, ascentDeck);
      vacuumUntil = now + vacuumSec;
      setWindVacuum(0.14, 220, now, 0.20);
      if (ctx) {
        forceParam(l1Gain?.gain, 0.0005, now, 0.16);
        forceParam(l2Gain?.gain, 0.0005, now, 0.16);
        forceParam(l3Gain?.gain, 0.0005, now, 0.16);
        forceParam(l4Gain?.gain, 0.0005, now, 0.16);
        setTargetSmooth(reverbSend?.gain, 0.58, now, 0.35);
      }
      return true;
    }

    if (id === 'crest-star-river') {
      // Set-Piece #2: Headlamp River — 1.4s Blizzard Filter Vacuum -> 64 BPM 6/8 16-bar nocturnal bloom
      const tr = ascentDeck.findById('star-river') || ASCENT_PLAYLIST[4];
      const vacuumSec = 1.4;
      activeSetPiece = {
        id: 'crest-star-river',
        trackId: tr.id,
        title: tr.title,
        engine: 'nocturne-celesta',
        bars: tr.bars,
        isBgm: false,
        gainScale: 1.0,
        phase: 'vacuum',
        startedAt: now,
        bloomAt: now + vacuumSec,
        nextStepTime: now + vacuumSec,
        stepIdx: 0,
        barIdx: 0,
        totalBars: 16,
        bpm: 64,
        stepsPerBar: 6, // 6/8 eighth notes (dotted-quarter = 64 BPM)
        celloLastFreq: null,
      };
      recordTrackMeta(tr, ascentDeck);
      vacuumUntil = now + vacuumSec;
      setWindVacuum(0.16, 210, now, 0.22);
      if (ctx) {
        forceParam(l1Gain?.gain, 0.0005, now, 0.16);
        forceParam(l2Gain?.gain, 0.0005, now, 0.16);
        forceParam(l3Gain?.gain, 0.0005, now, 0.16);
        forceParam(l4Gain?.gain, 0.0005, now, 0.16);
        setTargetSmooth(reverbSend?.gain, 0.56, now, 0.35);
      }
      return true;
    }

    if (id === 'summit') {
      // Set-Piece #3: Cloud Sea Apotheosis — 2.0s Sacred Summit Hush -> 76 BPM D-major 16-bar anthem
      const tr = ascentDeck.findById('cloud-sea') || ASCENT_PLAYLIST[5];
      const vacuumSec = 2.0;
      activeSetPiece = {
        id: 'summit',
        trackId: tr.id,
        title: tr.title,
        engine: 'lydian-horns',
        bars: tr.bars,
        isBgm: false,
        gainScale: 1.0,
        phase: 'vacuum',
        startedAt: now,
        bloomAt: now + vacuumSec,
        nextStepTime: now + vacuumSec,
        stepIdx: 0,
        barIdx: 0,
        totalBars: 16,
        bpm: 76,
        stepsPerBar: 16,
        celloLastFreq: null,
      };
      recordTrackMeta(tr, ascentDeck);
      vacuumUntil = now + vacuumSec;
      setWindVacuum(0.12, 200, now, 0.22);
      if (ctx) {
        forceParam(l1Gain?.gain, 0.0005, now, 0.16);
        forceParam(l2Gain?.gain, 0.0005, now, 0.16);
        forceParam(l3Gain?.gain, 0.0005, now, 0.16);
        forceParam(l4Gain?.gain, 0.0005, now, 0.16);
        setTargetSmooth(reverbSend?.gain, 0.62, now, 0.35);
        // Single sacred Tibetan bronze bell D3 ringing into 2.0s summit silence!
        if (canEmitVoice(false)) {
          scheduleTone({ at: now + 0.08, freq: NOTE_HZ.D3, dur: 5.2, attack: 0.018, peakGain: 0.16, type: 'sine', dry: 0.65, wet: 1.55 });
          scheduleTone({ at: now + 0.08, freq: NOTE_HZ.D3 * 1.0036, dur: 4.8, attack: 0.025, peakGain: 0.09, type: 'sine', dry: 0.55, wet: 1.55 });
          scheduleTone({ at: now + 0.08, freq: NOTE_HZ.D3 * 2.756, dur: 2.3, attack: 0.012, peakGain: 0.035, type: 'sine', dry: 0.45, wet: 1.4 });
        }
      }
      return true;
    }

    if (id === 'descent-groove') {
      return startDescentDropIn(opts?.mode || live.mode || 'ski', force);
    }

    return false;
  }

  function startDescentDropIn(mode = 'ski', force = false) {
    if (disposed) return false;
    const wallNow = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!force && activeSetPiece && activeSetPiece.id === 'descent-groove') {
      if (wallNow - (lastSetPieceTriggeredAt['descent-groove'] || 0) < 3000) return true;
    }
    lastSetPieceTriggeredAt['descent-groove'] = wallNow;

    let tr = null;
    if (pendingManualTrack?.mode === 'descent' && pendingManualTrack.track) {
      tr = pendingManualTrack.track;
      pendingManualTrack = null;
    } else if (descentRunCount > 0) {
      tr = descentDeck.advance();
    } else {
      tr = descentDeck.current();
    }
    descentRunCount++;

    const now = ctx ? ctx.currentTime : 0;
    const riserSec = 1.4;
    activeSetPiece = {
      id: 'descent-groove',
      trackId: tr.id,
      title: tr.title,
      engine: 'descent-groove',
      bars: tr.bars,
      warmHorns: Boolean(tr.warmHorns),
      isBgm: false,
      gainScale: 1.0,
      phase: 'riser',
      startedAt: now,
      bloomAt: now + riserSec,
      nextStepTime: now + riserSec,
      stepIdx: 0,
      barIdx: 0,
      totalBars: 9999, // loops & rotates cleanly across all 4 shuffled grooves until exiting descent
      bpm: tr.bpm,
      stepsPerBar: 16,
      celloLastFreq: null,
    };
    currentDescentBarIdx = 0;
    recordTrackMeta(tr, descentDeck);

    if (ctx && canEmitVoice(false)) {
      // Restore full bandwidth & wind for high-energy release
      forceParam(airHushFilter?.frequency, 18000, now, 0.05);
      setWindVacuum(1.0, 3800, now, 0.25);
      setTargetSmooth(reverbSend?.gain, 0.46, now, 0.25);

      // 1. Ski binding CLACK-LOCK or Canopy WHOOMP-INFLATE
      if (mode === 'glide') {
        scheduleNoise({ at: now, dur: 0.36, attack: 0.02, peakGain: 0.22, filterType: 'lowpass', startFreq: 420, endFreq: 120, Q: 1.8, dry: 0.95, wet: 0.45 });
        scheduleTone({ at: now + 0.02, freq: 120, slideTo: 48, dur: 0.24, attack: 0.01, peakGain: 0.16, type: 'sine', dry: 1.0, wet: 0.2 });
      } else {
        scheduleTone({ at: now, freq: 2450, slideTo: 1680, dur: 0.035, attack: 0.002, peakGain: 0.11, type: 'triangle', dry: 1.0, wet: 0.35 });
        scheduleTone({ at: now + 0.045, freq: 3150, slideTo: 2200, dur: 0.045, attack: 0.002, peakGain: 0.12, type: 'triangle', dry: 1.0, wet: 0.4 });
      }

      // 2. 1.4s Rising Tension Swell harmonized to active groove's resolving dominant + Accelerating Snare Build
      const riserChord = tr.bars?.[tr.bars.length - 1]?.pad || [NOTE_HZ.A2, NOTE_HZ.D3, NOTE_HZ.E3, NOTE_HZ.G3, NOTE_HZ.Cs4];
      riserChord.forEach((f, idx) => {
        scheduleTone({
          at: now + 0.04,
          freq: f,
          dur: riserSec - 0.04,
          attack: riserSec * 0.86,
          peakGain: 0.068,
          type: 'sawtooth',
          bus: musicBus,
          dry: 0.78,
          wet: 0.95,
          pan: (idx - 1.5) * 0.22,
          filterType: 'lowpass',
          filterFreq: 320,
          filterEndFreq: 4400,
          filterQ: 1.6,
        });
      });
      scheduleNoise({
        at: now + 0.05,
        dur: riserSec - 0.05,
        attack: riserSec * 0.85,
        peakGain: 0.14,
        filterType: 'bandpass',
        startFreq: 380,
        endFreq: 4200,
        Q: 2.2,
        bus: musicBus,
        dry: 0.85,
        wet: 0.9,
      });
      // Accelerating drop-in snare roll
      const snareOffsets = [0.22, 0.50, 0.74, 0.94, 1.10, 1.22, 1.31];
      snareOffsets.forEach((off, idx) => {
        playDescentSnare(now + off, 0.065 + idx * 0.016);
      });
    }
    return true;
  }

  function stopSetPiece() {
    if (!activeSetPiece) return;
    activeSetPiece = null;
    if (ctx) {
      const now = ctx.currentTime;
      setWindVacuum(1.0, 3800, now, 0.8);
      setTargetSmooth(airHushFilter?.frequency, 18000, now, 0.12);
    }
  }

  // Schedule a single step of the active Set-Piece or Shuffled BGM Track cleanly on AudioContext.currentTime
  function scheduleSetPieceStep(sp, at) {
    const bar = sp.barIdx;
    const step = sp.stepIdx;
    const engine = sp.engine || (
      sp.id === 'crest-star-river' ? 'nocturne-celesta'
        : sp.id === 'summit' ? 'lydian-horns'
          : sp.id === 'descent-groove' ? 'descent-groove'
            : 'rhodes-harp-cello'
    );
    const gainScale = sp.gainScale ?? 1.0;

    if (engine === 'rhodes-harp-cello') {
      const barList = sp.bars || SILENT_CWM_BARS;
      const spec = barList[bar % barList.length];
      const pass = Math.floor(bar / 8); // 0 = bars 0..7 build, 1 = bars 8..15 lush climax
      const beatSec = 60 / sp.bpm;

      // Bar downbeat: bass + Felt Rhodes chord + choir voice-leading
      if (step === 0) {
        glideChoirToChord(spec.choir, at, 0.25);
        const rawChoir = bar < 2 ? 0.18 : bar < 4 ? 0.42 : pass === 0 ? 0.72 : 0.88;
        const choirTarget = sp.isBgm ? rawChoir * 0.56 : rawChoir;
        setTargetSmooth(l3Gain?.gain, choirTarget, at, 0.45);
        // Only modulate wind vacuum on dramatic story set-pieces (keep wind natural during exploration BGM)
        if (!sp.isBgm && bar >= 4) setWindVacuum(0.28, 950, at, 1.2);

        // Warm deep sub-anchor
        scheduleTone({
          at,
          freq: spec.bass,
          dur: beatSec * 3.85,
          attack: 0.045,
          peakGain: (bar < 4 ? 0.22 : 0.27) * gainScale,
          type: 'sine',
          bus: musicBus,
          dry: 1.0,
          wet: 0.35,
        });
        // Felt Rhodes chord voicing (softly rolled for human touch!)
        spec.rhodes.forEach((f, idx) => {
          playFeltRhodes(
            at + idx * 0.022,
            f,
            spec.rhodesResolve ? beatSec * 2.1 : beatSec * 3.9,
            (bar < 2 ? 0.13 : 0.15) * (idx === 0 ? 1.0 : 0.84) * gainScale,
            (idx - 2) * 0.22
          );
        });
      }

      // Mid-bar suspension release on beat 3 (step 8)
      if (step === 8 && spec.rhodesResolve) {
        if (spec.choirResolve) glideChoirToChord(spec.choirResolve, at, 0.20);
        spec.rhodesResolve.forEach((f, idx) => {
          playFeltRhodes(at + idx * 0.018, f, beatSec * 2.15, 0.13 * gainScale, (idx - 1.5) * 0.2);
        });
      }

      // Felt Rhodes Lead Melody (Bars 0..3 intimate lead, Pass 2 harmonic doubling)
      for (const [mStep, mFreq, mBeats] of spec.melody) {
        if (mStep === step && (bar < 4 || pass === 1)) {
          playFeltRhodes(at, mFreq, mBeats * beatSec * 1.15, (bar < 4 ? 0.21 : 0.15) * gainScale, 0.18);
        }
      }

      // Karplus-Strong Plucked Alpine Harp 8th-note syncopations (enters Bar 2!)
      if (bar >= 2 && step % 2 === 0) {
        const arpIdx = (step / 2) % spec.arp.length;
        const hFreq = spec.arp[arpIdx];
        const pan = (arpIdx % 2 === 0 ? -0.38 : 0.38);
        const vel = (bar < 4 ? 0.14 : pass === 0 ? 0.18 : 0.21) * gainScale;
        playKarplusHarp(at, hFreq, beatSec * 2.4, vel, pan);
      }

      // Expressive Solo Cello Counter-Melody (blooms in Bar 4 through Bar 15!)
      if (bar >= 4) {
        for (const [cStep, cFreq, cBeats] of spec.cello) {
          if (cStep === step) {
            playSoloCello(at, cFreq, cBeats * beatSec * 1.05, (pass === 1 ? 0.28 : 0.24) * gainScale, -0.18, sp.celloLastFreq);
            sp.celloLastFreq = cFreq;
          }
        }
        // Warm muted alpine floor-tom pulse on beats 1 and 3.5
        if (step === 0 || step === 10) {
          playFloorTom(at, (step === 0 ? 0.19 : 0.13) * gainScale);
        }
      }
      return;
    }

    if (engine === 'nocturne-celesta') {
      const barList = sp.bars || STAR_RIVER_BARS;
      const spec = barList[bar % barList.length];
      const pass = Math.floor(bar / 8);
      const eighthSec = (60 / sp.bpm) / 3; // 6/8 dotted-quarter

      if (step === 0) {
        glideChoirToChord(spec.choir, at, 0.30);
        const rawChoir = pass === 0 ? 0.44 : 0.62;
        setTargetSmooth(l3Gain?.gain, sp.isBgm ? rawChoir * 0.60 : rawChoir, at, 0.5);

        // Deep nocturnal sub-anchor
        scheduleTone({
          at,
          freq: spec.bass,
          dur: eighthSec * 5.9,
          attack: 0.08,
          peakGain: 0.22 * gainScale,
          type: 'sine',
          bus: musicBus,
          dry: 1.0,
          wet: 0.35,
        });

        // Warm bowed low cello pedal (every bar, gliding smoothly)
        if (bar >= 1) {
          playSoloCello(at, spec.celloPedal, eighthSec * 5.8, (pass === 1 ? 0.24 : 0.19) * gainScale, -0.22, sp.celloLastFreq);
          sp.celloLastFreq = spec.celloPedal;
        }
      }

      // Warm analog 6/8 pulsing sub-arpeggio (filtered saw + sub breathing slowly over 16s)
      const arpFreq = spec.subArp[step % spec.subArp.length];
      const breathLfo = 0.5 + 0.5 * Math.sin((bar * 6 + step) * 0.14);
      const cut = 320 + breathLfo * 680 + (pass === 1 ? 260 : 0);
      scheduleTone({
        at,
        freq: arpFreq,
        dur: eighthSec * 1.45,
        attack: 0.014,
        peakGain: (step === 0 || step === 3 ? 0.145 : 0.105) * gainScale,
        type: 'sawtooth',
        bus: musicBus,
        dry: 0.78,
        wet: 0.95,
        delay: 0.32,
        pan: (step - 2.5) * 0.12,
        filterType: 'lowpass',
        filterFreq: cut,
        filterEndFreq: cut * 0.55,
        filterQ: 2.2,
      });

      // Fragile crystalline Celesta / Bell upper constellation voices
      for (const [cStep, cFreq] of spec.celesta) {
        if (cStep === step) {
          playCelesta(at, cFreq, eighthSec * 5.2, (pass === 1 ? 0.17 : 0.14) * gainScale, (step % 2 === 0 ? 0.34 : -0.34));
        }
      }
      return;
    }

    if (engine === 'lydian-horns') {
      const barList = sp.bars || SUMMIT_APOTHEOSIS_BARS;
      const spec = barList[bar % barList.length];
      const pass = Math.floor(bar / 8); // Pass 1 builds warmly, Pass 2 soars octave higher
      const beatSec = 60 / sp.bpm;

      if (step === 0) {
        glideChoirToChord(spec.choir, at, 0.24);
        glideSummitPadToChord(spec.bass, spec.choir, at, 0.26);
        setTargetSmooth(l3Gain?.gain, (pass === 0 ? 0.68 : 0.86) * (sp.isBgm ? 0.55 : 1.0), at, 0.45);
        setTargetSmooth(l4Gain?.gain, (pass === 0 ? 0.78 : 0.98) * (sp.isBgm ? 0.42 : 1.0), at, 0.55);
        setTargetSmooth(l4Filter?.frequency, pass === 0 ? 1550 : 2850, at, 0.6);
        if (!sp.isBgm && bar >= 3) setWindVacuum(0.32, 1600, at, 1.4);

        // Majestic sub-foundation
        scheduleTone({
          at,
          freq: spec.bass,
          dur: beatSec * 3.9,
          attack: 0.05,
          peakGain: 0.27 * gainScale,
          type: 'sine',
          bus: musicBus,
          dry: 1.0,
          wet: 0.45,
        });

        // Luminous Warm Alpine French Horn Choir Swell
        playAlpineHornChord(at, spec.horns, beatSec * 3.85, (pass === 1 ? 0.135 : 0.105) * gainScale);

        // Warm Felt Rhodes foundation
        spec.rhodes.forEach((f, idx) => {
          playFeltRhodes(at + idx * 0.018, f, beatSec * 3.6, 0.135 * gainScale, (idx - 2) * 0.2);
        });

        // Sweeping Karplus-Strong Harp Glissando on bars 0, 3, 7, 8, 11, 15!
        if (bar % 4 === 0 || bar % 4 === 3) {
          const notes = spec.harpGliss;
          const spacing = clamp((beatSec * 0.85) / notes.length, 0.042, 0.095);
          notes.forEach((hf, idx) => {
            const pan = lerp(-0.62, 0.62, idx / Math.max(1, notes.length - 1));
            playKarplusHarp(at + idx * spacing, hf, beatSec * 2.8, (pass === 1 ? 0.175 : 0.145) * gainScale, pan);
          });
        }
      }

      // Shimmering Harp arpeggio pulses on non-gliss bars
      if (step % 2 === 0 && (step >= 8 || (bar % 4 !== 0 && bar % 4 !== 3))) {
        const arpNotes = spec.harpGliss;
        const hf = arpNotes[(step / 2) % arpNotes.length];
        playKarplusHarp(at, hf, beatSec * 2.1, 0.13 * gainScale, step % 4 === 0 ? -0.36 : 0.36);
      }

      // Soaring Expressive Solo Cello Melody (lifts an octave on Pass 2!)
      const celloPhrase = pass === 1 ? spec.celloHigh : spec.celloLow;
      for (const [cStep, cFreq, cBeats] of celloPhrase) {
        if (cStep === step) {
          playSoloCello(at, cFreq, cBeats * beatSec * 1.05, (pass === 1 ? 0.31 : 0.26) * gainScale, -0.15, sp.celloLastFreq);
          sp.celloLastFreq = cFreq;
        }
      }

      // Cathedral High Shimmer Celesta bells on peak bars
      if (step === 8 && (bar % 2 === 0 || pass === 1)) {
        const top = spec.harpGliss[spec.harpGliss.length - 1];
        playCelesta(at, top, beatSec * 3.2, (pass === 1 ? 0.12 : 0.085) * gainScale, 0.42);
      }

      // Warm cinematic orchestral pulse on Pass 2
      if (pass === 1 && (step === 0 || step === 8)) {
        playFloorTom(at, (step === 0 ? 0.21 : 0.14) * gainScale);
      }
      return;
    }

    if (engine === 'descent-groove') {
      // Auto-rotate to the next shuffled Descent Groove every 32 bars (~64s) during marathon descents!
      if (bar > 0 && step === 0 && bar % 32 === 0) {
        const nextTr = descentDeck.advance();
        if (nextTr) {
          sp.trackId = nextTr.id;
          sp.title = nextTr.title;
          sp.bars = nextTr.bars;
          sp.bpm = nextTr.bpm;
          sp.warmHorns = Boolean(nextTr.warmHorns);
          recordTrackMeta(nextTr, descentDeck);
        }
      }
      const barList = sp.bars || DESCENT_GROOVE_BARS;
      const idx = bar % barList.length;
      currentDescentBarIdx = idx;
      const spec = barList[idx];
      const sixteenthSec = 60 / sp.bpm / 4;
      const speedNorm = clamp((live.speedKmh - 25) / 95, 0, 1);
      const inBigAir = currentAirHush > 0.22;
      const grooveBoost = 1.33; // +2.5 dB so music-only sits ~ -18.5 dBFS cleanly with zero clipping

      // Downbeat sidechained uplifting synth chord pad (routed through descentChordPump!)
      if (step === 0) {
        glideChoirToChord(spec.pad, at, 0.14);
        setTargetSmooth(l3Gain?.gain, 0.30 * grooveBoost, at, 0.25);
        setTargetSmooth(l4Gain?.gain, 0.22 * grooveBoost, at, 0.25);
        setTargetSmooth(l4Filter?.frequency, 1200 + speedNorm * 1400, at, 0.25);

        if (sp.warmHorns && bar % 2 === 0) {
          playAlpineHornChord(at, spec.pad.slice(0, 3), sixteenthSec * 15.2, 0.088 * grooveBoost);
        }

        spec.pad.forEach((f, i) => {
          scheduleTone({
            at,
            freq: f,
            dur: sixteenthSec * 15.8,
            attack: 0.04,
            peakGain: 0.068 * grooveBoost,
            type: 'sawtooth',
            bus: descentChordPump,
            dry: 0.78,
            wet: 0.85,
            pan: (i - 1.5) * 0.26,
            filterType: 'lowpass',
            filterFreq: 1100 + speedNorm * 2200,
            filterEndFreq: 820 + speedNorm * 1200,
            filterQ: 0.9,
          });
        });
      }

      // Drums: mute softly during weightless Big-Air suspension (>0.35s) so landing stomp SLAMS back!
      if (!inBigAir) {
        if (step % 4 === 0) {
          playDescentKick(at, 0.27 * grooveBoost, true);
        }
        if (step === 4 || step === 12) {
          playDescentSnare(at, 0.135 * grooveBoost);
        }
        if (step % 2 === 0) {
          playDescentHat(at, (step % 4 === 2 ? 0.062 : 0.036) * grooveBoost, step === 14);
        }
      }

      // Driving Octave Synth Bass (8th-note syncopation)
      if (step % 2 === 0) {
        const useHi = step % 4 === 2;
        scheduleTone({
          at,
          freq: useHi ? spec.bassHi : spec.bassLo,
          dur: sixteenthSec * 1.85,
          attack: 0.006,
          peakGain: (inBigAir ? 0.09 : 0.165) * grooveBoost,
          type: 'sawtooth',
          bus: descentChordPump,
          dry: 0.95,
          wet: 0.18,
          filterType: 'lowpass',
          filterFreq: 420 + speedNorm * 380,
          filterEndFreq: 210,
          filterQ: 1.6,
        });
      }

      // Speed-Modulated 16th-Note Uplifting Alpine Synth Arpeggio (blended cleanly at -18.5 dBFS!)
      const arpNote = spec.arp[step % spec.arp.length];
      const arpCut = lerp(950, 5200, speedNorm);
      scheduleTone({
        at,
        freq: arpNote,
        dur: sixteenthSec * 1.75,
        attack: 0.005,
        peakGain: (step % 4 === 0 ? 0.105 : 0.078) * grooveBoost,
        type: 'triangle',
        bus: musicBus,
        dry: 0.72,
        wet: 0.85,
        delay: 0.38,
        pan: ((step % 4) - 1.5) * 0.24,
        filterType: 'lowpass',
        filterFreq: arpCut,
        filterEndFreq: arpCut * 0.45,
        filterQ: 1.3,
      });

      // Shimmering top-octave euphoric harmony above 80 km/h!
      if (speedNorm > 0.58 && (step === 0 || step === 6 || step === 12)) {
        playCelesta(at, arpNote * 2.0, sixteenthSec * 4.5, 0.072 * speedNorm * grooveBoost, step === 6 ? 0.42 : -0.42);
      }
    }
  }

  // ===========================================================================
  // Jitter-Free 25ms Lookahead Scheduler Tick
  // ===========================================================================
  function schedulerTick() {
    if (!ctx || !unlocked || muted || disposed || !visible || !live.active) return;
    if (ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const horizon = now + SCHEDULE_AHEAD_SEC;

    // 1. Active Musical Set-Piece or Shuffled Exploration BGM Lookahead Scheduling
    if (activeSetPiece) {
      const sp = activeSetPiece;

      if (sp.phase === 'vacuum' || sp.phase === 'riser') {
        if (horizon >= sp.bloomAt) {
          sp.phase = 'bloom';
          sp.nextStepTime = Math.max(now, sp.bloomAt);
        }
      }

      if (sp.phase === 'bloom') {
        if (sp.nextStepTime < now - 0.5) {
          sp.nextStepTime = now;
        }
        const stepDur = sp.stepsPerBar === 6
          ? (60 / sp.bpm) / 3 // 6/8 eighth notes
          : (60 / sp.bpm) / 4; // 4/4 sixteenth notes

        let guard = 0;
        while (sp.nextStepTime < horizon && guard < 8) {
          guard++;
          if (sp.barIdx >= sp.totalBars) {
            // Radiant resolved coda ring-out harmonized to the track's final chord!
            const finalBar = sp.bars?.[sp.bars.length - 1];
            const coda = finalBar?.rhodes || finalBar?.choir || [NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.E4, NOTE_HZ.Fs4, NOTE_HZ.A4];
            const codaVel = sp.isBgm ? 0.105 : 0.14;
            coda.forEach((f, idx) => playFeltRhodes(sp.nextStepTime + idx * 0.04, f, 4.2, codaVel, (idx - 2) * 0.2));
            const wasBgm = Boolean(sp.isBgm);
            const endAt = sp.nextStepTime;
            activeSetPiece = null;
            if (!wasBgm) {
              setWindVacuum(1.0, 3800, endAt + 1.2, 1.4);
            }
            nextBgmAt = endAt + (wasBgm ? (7.5 + schedRand() * 4.5) : 12.0);
            break;
          }

          scheduleSetPieceStep(sp, sp.nextStepTime);
          sp.nextStepTime += stepDur;
          sp.stepIdx++;
          if (sp.stepIdx >= sp.stepsPerBar) {
            sp.stepIdx = 0;
            sp.barIdx++;
          }
        }
      }
    } else if (live.mode === 'walk') {
      // Auto-launch queued manual track OR seamlessly cue next shuffled Ascent BGM track after natural mountain breath
      if (pendingManualTrack?.mode === 'ascent' && pendingManualTrack.track) {
        const queued = pendingManualTrack.track;
        pendingManualTrack = null;
        bgmStartedOnce = true;
        startPlaylistTrack(queued, { isBgm: true, delaySec: 0.06 });
      } else if (nextBgmAt <= 0) {
        nextBgmAt = now + 2.2;
      } else if (now >= nextBgmAt) {
        const nextTr = bgmStartedOnce ? ascentDeck.advance() : ascentDeck.current();
        bgmStartedOnce = true;
        startPlaylistTrack(nextTr, { isBgm: true, delaySec: 0.08 });
      }
    } else if (live.mode === 'ski' || live.mode === 'glide') {
      if (pendingManualTrack?.mode === 'descent' && pendingManualTrack.track) {
        const queued = pendingManualTrack.track;
        pendingManualTrack = null;
        startPlaylistTrack(queued, { isBgm: false, delaySec: 0.06 });
      }
    }

    // 2. Sample-Accurate Heartbeat Pulse (66 BPM baseline in Act 4 Death Zone, -70% on 4L O2!)
    const inSummitHush = activeSetPiece?.id === 'summit' && now < activeSetPiece.bloomAt;
    const inVacuumHush = Boolean(activeSetPiece && activeSetPiece.id !== 'descent-groove' && now < activeSetPiece.bloomAt);
    const heartActive = live.mode === 'walk' && !inVacuumHush && (live.l2Target > 0.09 || activeSetPiece?.id === 'crest-star-river');
    if (heartActive) {
      const bpm = activeSetPiece?.id === 'crest-star-river'
        ? clamp(live.oxygenHighFlow ? 58 : Math.max(66, live.targetBpm), 58, 88)
        : live.targetBpm;
      const heartInt = activeSetPiece?.id === 'crest-star-river'
        ? (live.oxygenHighFlow ? 0.22 : 0.72) // sharply ducks -70% when surging 4L O2!
        : live.l2Target;

      if (nextBeatAt < now - 0.5) nextBeatAt = now + 0.04;
      let guard = 0;
      while (nextBeatAt < horizon && guard < 4) {
        guard++;
        triggerHeartbeat(nextBeatAt, heartInt, bpm);
        nextBeatAt += 60 / bpm;
      }
    } else if (nextBeatAt < now) {
      nextBeatAt = now + 0.35;
    }

    // 3. Death-Zone -34°C O2 Regulator Breathing (altM > 7450, walk mode, auto-ducked -14 dB during set-pieces)
    const shouldBreatheO2 =
      live.mode === 'walk' &&
      live.altM > 7450 &&
      !live.inCamp &&
      live.oxygen > 0.01 &&
      !inSummitHush;
    stats.o2BreathActive = shouldBreatheO2;
    if (shouldBreatheO2) {
      const period = clamp(lerp(2.15, 3.65, live.stamina) - (live.moving ? 0.35 : 0), 2.05, 3.85);
      if (nextO2BreathAt < now - 0.5) nextO2BreathAt = now + 0.25;
      if (nextO2BreathAt < horizon) {
        triggerO2Breath(nextO2BreathAt, period);
        nextO2BreathAt += period;
      }
    } else if (nextO2BreathAt < now) {
      nextO2BreathAt = now + 0.8;
    }

    // 4. Open-Trail Ambient Musical Elements (only when NO Set-Piece is commanding the stage!)
    if (!activeSetPiece && live.mode === 'walk') {
      // L1 Singing Bowls in Camp / Quiet Hearth
      if (live.l1Target > 0.20) {
        if (nextBowlAt < now - 0.5) nextBowlAt = now + 1.2;
        if (nextBowlAt < horizon) {
          triggerSingingBowl(nextBowlAt, live.l1Target);
          nextBowlAt += 8.2 + schedRand() * 6.5;
        }
      } else if (nextBowlAt < now) {
        nextBowlAt = now + 2.5;
      }

      // Sparse meditative Felt-Rhodes / Harp notes on scenic stretches (never busy!)
      if (live.l3Target > 0.22) {
        if (nextExploreAt < now - 0.5) nextExploreAt = now + 0.9;
        if (nextExploreAt < horizon) {
          const phrase = EXPLORE_PHRASES[explorePhraseIdx % EXPLORE_PHRASES.length];
          const noteHz = phrase[exploreStep % phrase.length];
          const pan = (exploreStep % 2 === 0 ? -0.26 : 0.26);
          if (exploreStep % 3 === 0) {
            playFeltRhodes(nextExploreAt, noteHz, 2.6, 0.095 * live.l3Target, pan);
          } else {
            playKarplusHarp(nextExploreAt, noteHz, 2.2, 0.105 * live.l3Target, pan);
          }
          exploreStep++;
          let gap = 0.88 + schedRand() * 0.42;
          if (exploreStep >= phrase.length) {
            exploreStep = 0;
            explorePhraseIdx = (explorePhraseIdx + 1) % EXPLORE_PHRASES.length;
            gap = 2.6 + schedRand() * 1.4;
          }
          nextExploreAt += gap;
        }
      } else if (nextExploreAt < now) {
        nextExploreAt = now + 1.2;
      }

      // L4 Summit Shimmering Chimes (when lingering at Summit post-Apotheosis)
      if (live.l4Target > 0.28) {
        if (nextChimeAt < now - 0.5) nextChimeAt = now + 0.8;
        if (nextChimeAt < horizon) {
          triggerSummitChime(nextChimeAt, live.l4Target);
          nextChimeAt += 1.9 + schedRand() * 1.6;
        }
      } else if (nextChimeAt < now) {
        nextChimeAt = now + 1.1;
      }
    }

    // 5. Living Mountain Ambient Foley: Khumbu Glacier Ice Cracks & Tibetan Prayer Flags
    if (live.mode === 'walk' && now >= vacuumUntil) {
      if (live.isAct1bIcefall || live.isAct2Crest) {
        if (nextGlacierCrackAt < now - 1.0) nextGlacierCrackAt = now + 10.0 + schedRand() * 8.0;
        if (nextGlacierCrackAt < horizon) {
          triggerGlacierCrack(nextGlacierCrackAt, activeSetPiece ? 0.35 : 0.85);
          nextGlacierCrackAt += 16.0 + schedRand() * 14.0;
        }
      }
      if ((live.inCamp || live.isSummit) && live.windMps > 5.0) {
        if (nextFlagSnapAt < now - 1.0) nextFlagSnapAt = now + 2.5 + schedRand() * 3.0;
        if (nextFlagSnapAt < horizon) {
          triggerPrayerFlagSnap(nextFlagSnapAt, live.windMps);
          nextFlagSnapAt += 3.8 + schedRand() * 5.2;
        }
      }
    }

    // Restore currentMusicDuck/currentWindDuck telemetry smoothly after radio / vacuum ends
    if (now >= radioDuckUntil && currentMusicDuck < 0.99) {
      currentMusicDuck = Math.min(1.0, currentMusicDuck + 0.04);
    }
    if (!activeSetPiece && now >= radioDuckUntil && now >= vacuumUntil && currentWindDuck < 0.99) {
      currentWindDuck = Math.min(1.0, currentWindDuck + 0.03);
    }
  }

  function startScheduler() {
    if (schedulerTimer || disposed) return;
    schedulerTimer = setInterval(schedulerTick, LOOKAHEAD_MS);
  }

  function stopScheduler() {
    if (schedulerTimer) {
      clearInterval(schedulerTimer);
      schedulerTimer = null;
    }
  }

  // ===========================================================================
  // Firewatch 4-Stage VHF Radio Pipeline & Visceral Alpine Foley: playCue(...)
  // ===========================================================================
  function playFirewatchVhfRadio(now, payload = {}) {
    const text = String(payload?.radio?.text || payload?.text || payload?.replyText || payload?.message || '');
    const dur = clamp(1.55 + text.length * 0.048, 1.85, 3.6);
    const altGrit = clamp((live.altM - 5250) / 3400, 0.1, 1.0); // grainier at 7,892m South Col!

    // Stage 1: Sidechain duck music -7 dB & wind -6 dB cleanly
    applyRadioDuck(now, dur + 0.18);

    // Build shared telephone-band FM channel (HP 360 Hz -> BP 1850 Hz -> LP 2850 Hz -> mild clip)
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 360;
    hp.Q.value = 0.85;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2850;
    lp.Q.value = 0.95;

    const radioOut = ctx.createGain();
    radioOut.gain.value = 1.0;

    const bandNodes = [hp, lp, radioOut];
    let chain = hp;
    chain.connect(lp);
    chain = lp;
    if (ctx.createWaveShaper && radioClipCurve) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = radioClipCurve;
      chain.connect(shaper);
      chain = shaper;
      bandNodes.push(shaper);
    }
    chain.connect(radioOut);
    radioOut.connect(radioBus);

    // Stage 2: Crisp PTT click-in transient + 85ms FM squelch burst + 1340 Hz key-up chirp
    scheduleTone({
      at: now,
      freq: 2250,
      slideTo: 820,
      dur: 0.014,
      attack: 0.002,
      peakGain: 0.16,
      type: 'triangle',
      bus: hp,
      dry: 1.0,
      wet: 0.04,
    });
    scheduleNoise({
      at: now + 0.004,
      dur: 0.085,
      attack: 0.004,
      peakGain: 0.155,
      filterType: 'bandpass',
      startFreq: 1920,
      endFreq: 1780,
      Q: 2.2,
      bus: hp,
      dry: 1.0,
      wet: 0.05,
    });
    scheduleTone({
      at: now + 0.055,
      freq: 1340,
      dur: 0.036,
      attack: 0.003,
      peakGain: 0.085,
      type: 'sine',
      bus: hp,
      dry: 1.0,
      wet: 0.05,
    });

    // Stage 3: Altitude-grainy FM carrier hiss floor + 3-5 warm non-verbal voice cadence syllables
    const bodyStart = now + 0.095;
    const bodyDur = Math.max(0.45, dur - 0.19);
    const tailAt = bodyStart + bodyDur;
    const carrierSrc = ctx.createBufferSource();
    carrierSrc.buffer = noiseBuf;
    carrierSrc.loop = true;
    const carrierBp = ctx.createBiquadFilter();
    carrierBp.type = 'bandpass';
    carrierBp.frequency.value = 1750 + altGrit * 420;
    carrierBp.Q.value = 1.6;
    const carrierG = ctx.createGain();
    const hissLevel = 0.032 + altGrit * 0.038;
    carrierG.gain.setValueAtTime(0.0001, bodyStart);
    carrierG.gain.linearRampToValueAtTime(hissLevel, bodyStart + 0.03);
    carrierG.gain.setValueAtTime(hissLevel, Math.max(bodyStart + 0.03, tailAt - 0.03));
    carrierG.gain.exponentialRampToValueAtTime(0.0001, tailAt);
    carrierSrc.connect(carrierBp);
    carrierBp.connect(carrierG);
    carrierG.connect(hp);

    const carrierEnd = tailAt + 0.26;
    // Register carrier + shared telephone chain together so everything cleans up AFTER Stage 4 tail completes!
    registerVoice(carrierSrc, [carrierSrc, carrierBp, carrierG, ...bandNodes], carrierEnd);
    carrierSrc.start(bodyStart, schedRand() * 1.5);
    carrierSrc.stop(tailAt + 0.26);

    // 3–5 warm non-verbal voice cadence syllables (soft formant-filtered baritone warmth)
    const syllableCount = clamp(Math.round(3 + (text.length / 26)), 3, 5);
    const sylSpan = (bodyDur - 0.12) / syllableCount;
    const basePitches = [142, 158, 148, 165, 136];
    const formantPairs = [
      [540, 1180],
      [640, 1420],
      [480, 1080],
      [600, 1320],
      [510, 1120],
    ];
    for (let i = 0; i < syllableCount; i++) {
      const sAt = bodyStart + 0.06 + i * sylSpan;
      const sDur = clamp(sylSpan * 0.64, 0.14, 0.34);
      const pitch = basePitches[i % basePitches.length] * (0.97 + schedRand() * 0.06);
      const [f1, f2] = formantPairs[i % formantPairs.length];
      scheduleTone({
        at: sAt,
        freq: pitch,
        slideTo: pitch * (i === syllableCount - 1 ? 0.89 : 1.05),
        dur: sDur,
        attack: 0.028,
        peakGain: 0.088,
        type: 'sawtooth',
        bus: hp,
        dry: 1.0,
        wet: 0.04,
        filterType: 'bandpass',
        filterFreq: f1,
        filterEndFreq: f1 * 0.92,
        filterQ: 2.6,
      });
      scheduleTone({
        at: sAt + 0.008,
        freq: pitch * 2.0,
        slideTo: pitch * 1.94,
        dur: sDur * 0.88,
        attack: 0.025,
        peakGain: 0.045,
        type: 'triangle',
        bus: hp,
        dry: 1.0,
        wet: 0.04,
        filterType: 'bandpass',
        filterFreq: f2,
        filterQ: 3.0,
      });
    }

    // Stage 4: Iconic closing roger chirp (1480 Hz) + closing FM squelch tail ("kshhh-kt")
    scheduleTone({
      at: tailAt,
      freq: 1480,
      dur: 0.048,
      attack: 0.003,
      peakGain: 0.115,
      type: 'sine',
      bus: hp,
      dry: 1.0,
      wet: 0.06,
    });
    scheduleNoise({
      at: tailAt + 0.036,
      dur: 0.095,
      attack: 0.004,
      peakGain: 0.155,
      filterType: 'bandpass',
      startFreq: 2100,
      endFreq: 1380,
      Q: 2.0,
      bus: hp,
      dry: 1.0,
      wet: 0.05,
    });
    scheduleTone({
      at: tailAt + 0.125,
      freq: 1420,
      slideTo: 540,
      dur: 0.014,
      attack: 0.002,
      peakGain: 0.11,
      type: 'triangle',
      bus: hp,
      dry: 1.0,
      wet: 0.03,
    });
  }

  function playCue(name, payload = {}) {
    if (disposed || !name) return false;
    const cue = String(name).toLowerCase();

    // Latch logical emotional state even pre-unlock
    if (cue === 'crest') {
      crestBoostRemaining = Math.max(crestBoostRemaining, 24.0);
      stats.crestBoostRemaining = +crestBoostRemaining.toFixed(2);
    } else if (cue === 'flyover') {
      flyoverBoostRemaining = Math.max(flyoverBoostRemaining, 11.0);
    } else if (cue === 'summit') {
      summitBoostRemaining = Math.max(summitBoostRemaining, 30.0);
    }

    if (!canEmitVoice(false)) return false;
    const now = ctx.currentTime;

    try {
      switch (cue) {
        case 'welcome': {
          // Gentle first-gesture alpine welcome shimmer
          playKarplusHarp(now, NOTE_HZ.D4, 2.2, 0.11, -0.18);
          playKarplusHarp(now + 0.12, NOTE_HZ.A4, 2.4, 0.10, 0.18);
          break;
        }

        case 'scan': {
          // Odradek Glacier Pulse (sonar-harp harmonic ping) + Guiding Wind stereo whoosh!
          scheduleTone({ at: now, freq: NOTE_HZ.D6, slideTo: NOTE_HZ.A6, dur: 0.44, attack: 0.005, peakGain: 0.125, type: 'sine', dry: 0.9, wet: 1.4, delay: 0.45, pan: -0.12 });
          playKarplusHarp(now + 0.02, NOTE_HZ.D5, 1.9, 0.16, -0.22);
          playKarplusHarp(now + 0.09, NOTE_HZ.A5, 2.1, 0.14, 0.24);
          // Guiding Wind whoosh sweeping left -> right into Himalayan Cathedral
          scheduleNoise({
            at: now,
            dur: 0.95,
            attack: 0.06,
            peakGain: 0.125,
            filterType: 'bandpass',
            startFreq: 340,
            midFreq: 2650,
            endFreq: 640,
            Q: 4.8,
            bus: musicBus,
            dry: 0.78,
            wet: 1.4,
            pan: -0.45,
            panEnd: 0.45,
          });
          playCelesta(now + 0.24, NOTE_HZ.A5, 1.4, 0.085, 0.30);
          break;
        }

        case 'piton': {
          // Stage 1: crisp metallic steel hammer ring (inharmonic partials + shaft body)
          scheduleTone({ at: now, freq: 2150, slideTo: 2080, dur: 0.19, attack: 0.002, peakGain: 0.145, type: 'triangle', dry: 1.0, wet: 1.0 });
          scheduleTone({ at: now, freq: 3480, slideTo: 3410, dur: 0.16, attack: 0.002, peakGain: 0.105, type: 'sine', dry: 1.0, wet: 1.1 });
          scheduleTone({ at: now, freq: 5180, slideTo: 5040, dur: 0.12, attack: 0.002, peakGain: 0.065, type: 'sine', dry: 0.9, wet: 1.15 });
          scheduleTone({ at: now, freq: 195, slideTo: 72, dur: 0.07, attack: 0.002, peakGain: 0.16, type: 'sine', dry: 1.0, wet: 0.3 });
          // Brittle blue-ice bite shatter
          scheduleNoise({ at: now + 0.01, dur: 0.068, attack: 0.002, peakGain: 0.13, filterType: 'highpass', startFreq: 3100, endFreq: 2050, Q: 1.1, dry: 0.95, wet: 0.75 });
          // Stage 2 (0.17s later): resonant locking steel PING!
          scheduleTone({ at: now + 0.17, freq: 2960, dur: 0.62, attack: 0.002, peakGain: 0.135, type: 'sine', dry: 0.9, wet: 1.5, delay: 0.25 });
          scheduleTone({ at: now + 0.17, freq: 2969, dur: 0.54, attack: 0.003, peakGain: 0.062, type: 'sine', dry: 0.75, wet: 1.5 });
          scheduleTone({ at: now + 0.17, freq: 5920, dur: 0.26, attack: 0.002, peakGain: 0.032, type: 'sine', dry: 0.6, wet: 1.4 });
          break;
        }

        case 'thermos': {
          // Warm ceramic thermos pour (liquid resonant glug pulses) + steam sigh + warm D-major hearth glow!
          for (let i = 0; i < 4; i++) {
            scheduleNoise({
              at: now + i * 0.072,
              dur: 0.085,
              attack: 0.012,
              peakGain: 0.082 * (1 - i * 0.1),
              filterType: 'bandpass',
              startFreq: 460 + i * 115,
              endFreq: 760 + i * 135,
              Q: 4.5,
              bus: musicBus,
              dry: 0.9,
              wet: 0.4,
              pan: -0.1,
            });
          }
          // Cozy hot ginger-tea steam sigh
          scheduleNoise({
            at: now + 0.22,
            dur: 0.58,
            attack: 0.12,
            peakGain: 0.062,
            filterType: 'bandpass',
            startFreq: 1180,
            endFreq: 560,
            Q: 1.15,
            bus: musicBus,
            dry: 0.8,
            wet: 0.75,
          });
          // Warm Felt Rhodes hearth triad (D4 -> F#4 -> A4)
          [NOTE_HZ.D4, NOTE_HZ.Fs4, NOTE_HZ.A4].forEach((f, idx) => {
            playFeltRhodes(now + 0.14 + idx * 0.105, f, 1.85, 0.125, (idx - 1) * 0.18);
          });
          break;
        }

        case 'radio': {
          playFirewatchVhfRadio(now, payload);
          break;
        }

        case 'avalanche': {
          // Deep Khumbu glacier ice fracture whip crack + colossal distant avalanche rumble
          triggerGlacierCrack(now, 1.15);
          scheduleNoise({
            at: now + 0.06,
            dur: 3.8,
            attack: 0.42,
            peakGain: 0.30,
            filterType: 'lowpass',
            startFreq: 105,
            endFreq: 30,
            Q: 2.1,
            bus: musicBus,
            dry: 0.95,
            wet: 1.15,
            pan: -0.25,
            panEnd: 0.28,
          });
          scheduleNoise({
            at: now + 0.40,
            dur: 3.2,
            attack: 0.52,
            peakGain: 0.16,
            filterType: 'lowpass',
            startFreq: 155,
            endFreq: 42,
            Q: 1.3,
            bus: musicBus,
            dry: 0.65,
            wet: 1.5,
            pan: 0.32,
            panEnd: -0.22,
          });
          scheduleTone({ at: now + 0.08, freq: 54, slideTo: 28, dur: 1.65, attack: 0.18, peakGain: 0.18, type: 'sine', dry: 1.0, wet: 0.38 });
          break;
        }

        case 'wonder': {
          // Luminous Alpine Wonder discovery sting (Karplus harp harmonic triad + celesta sparkle)
          const notes = [NOTE_HZ.D4, NOTE_HZ.A4, NOTE_HZ.Fs5, NOTE_HZ.A5];
          notes.forEach((f, idx) => {
            playKarplusHarp(now + idx * 0.085, f, 2.5, 0.165, (idx - 1.5) * 0.24);
          });
          playCelesta(now + 0.26, NOTE_HZ.D6, 2.4, 0.135, 0.28);
          break;
        }

        case 'overlook': {
          // "豁然开朗" Overlook Reveal Bloom (warm Dmaj9 harp arpeggio + alpine horn swell + celesta glint)
          playAlpineHornChord(now + 0.04, [NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.E4], 3.2, 0.082);
          [NOTE_HZ.D4, NOTE_HZ.Fs4, NOTE_HZ.A4, NOTE_HZ.Cs5, NOTE_HZ.E5].forEach((f, idx) => {
            playKarplusHarp(now + idx * 0.075, f, 2.7, 0.135, (idx - 2) * 0.18);
          });
          playCelesta(now + 0.34, NOTE_HZ.A5, 2.6, 0.115, 0.24);
          break;
        }

        case 'tribute': {
          // Deep reverent Tibetan bronze singing bowl (slow beating harmonic pair, calm & solemn)
          scheduleTone({ at: now, freq: NOTE_HZ.D4 * 0.75, dur: 4.8, attack: 0.08, peakGain: 0.115, type: 'sine', dry: 0.62, wet: 1.85, pan: -0.08 });
          scheduleTone({ at: now + 0.02, freq: NOTE_HZ.D4 * 0.75 * 1.0042, dur: 4.6, attack: 0.10, peakGain: 0.085, type: 'sine', dry: 0.58, wet: 1.9, pan: 0.08 });
          scheduleTone({ at: now + 0.06, freq: NOTE_HZ.A4 * 1.5, dur: 3.4, attack: 0.14, peakGain: 0.042, type: 'sine', dry: 0.45, wet: 1.85, pan: 0.14 });
          break;
        }

        case 'yakBell': {
          // Hollow resonant Himalayan brass yak bell clank + alpine valley echo
          const vol = clamp(Number(payload?.volume ?? 0.45) || 0.45, 0.08, 0.75);
          const f0 = 338 + ((now * 97) % 34);
          scheduleTone({ at: now, freq: f0, dur: 0.95, attack: 0.005, peakGain: 0.068 * vol, type: 'triangle', dry: 0.78, wet: 1.1, pan: (Math.sin(now * 3.1) * 0.42) });
          scheduleTone({ at: now + 0.004, freq: f0 * 2.18, dur: 0.52, attack: 0.004, peakGain: 0.036 * vol, type: 'sine', dry: 0.65, wet: 1.25 });
          scheduleTone({ at: now + 0.32, freq: f0 * 0.96, dur: 0.85, attack: 0.006, peakGain: 0.052 * vol, type: 'triangle', dry: 0.72, wet: 1.15, pan: -(Math.sin(now * 3.1) * 0.32) });
          break;
        }

        case 'chough': {
          // Crisp echoing Yellow-Billed Alpine Chough double mountain call
          const vol = clamp(Number(payload?.volume ?? 0.42) || 0.42, 0.1, 0.68);
          const pan = Math.cos(now * 2.3) * 0.52;
          scheduleTone({ at: now, freq: 1840, slideTo: 2420, dur: 0.14, attack: 0.012, peakGain: 0.046 * vol, type: 'triangle', dry: 0.55, wet: 1.65, pan });
          scheduleTone({ at: now + 0.17, freq: 2260, slideTo: 1620, dur: 0.19, attack: 0.014, peakGain: 0.040 * vol, type: 'sine', dry: 0.50, wet: 1.75, pan: pan * 0.8 });
          break;
        }

        case 'helicopter': {
          // Soft distant Khumbu Valley B3 supply helicopter rhythmic rotor pulse
          const vol = clamp(Number(payload?.volume ?? 0.34) || 0.34, 0.08, 0.55);
          for (let k = 0; k < 8; k++) {
            scheduleNoise({
              at: now + k * 0.145,
              dur: 0.11,
              attack: 0.025,
              peakGain: (0.045 + Math.sin((k / 7) * Math.PI) * 0.042) * vol,
              filterType: 'lowpass',
              startFreq: 165,
              endFreq: 95,
              Q: 1.2,
              dry: 0.7,
              wet: 1.35,
              pan: -0.35 + k * 0.1,
            });
          }
          break;
        }

        case 'marmot': {
          // Crisp twin high-altitude Himalayan marmot / snowcock whistle echoing off moraine boulders
          const vol = clamp(Number(payload?.volume ?? 0.44) || 0.44, 0.1, 0.65);
          const pan = Math.sin(now * 2.7) * 0.45;
          scheduleTone({ at: now, freq: 2950, slideTo: 2480, dur: 0.11, attack: 0.008, peakGain: 0.052 * vol, type: 'sine', dry: 0.62, wet: 1.5, pan });
          scheduleTone({ at: now + 0.16, freq: 3120, slideTo: 2620, dur: 0.13, attack: 0.008, peakGain: 0.044 * vol, type: 'sine', dry: 0.56, wet: 1.65, pan: pan * 0.85 });
          break;
        }

        case 'act-ready': {
          // Triumphant Act Goal milestone fanfare (Rhodes + Alpine Horn swell + Celesta shimmer)
          playAlpineHornChord(now, [NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.Fs4], 2.8, 0.115);
          const fanfare = [NOTE_HZ.D4, NOTE_HZ.Fs4, NOTE_HZ.A4, NOTE_HZ.D5];
          fanfare.forEach((f, idx) => {
            playFeltRhodes(now + idx * 0.095, f, 2.2, 0.155, (idx - 1.5) * 0.2);
          });
          playCelesta(now + 0.36, NOTE_HZ.Fs5, 2.3, 0.125, 0.25);
          break;
        }

        case 'cairn-like': {
          // Warm Tibetan bell dyad (D5 + A5)
          scheduleTone({ at: now, freq: NOTE_HZ.D5, dur: 1.8, attack: 0.012, peakGain: 0.11, type: 'sine', dry: 0.72, wet: 1.5, delay: 0.3, pan: -0.16 });
          scheduleTone({ at: now + 0.045, freq: NOTE_HZ.A5, dur: 1.75, attack: 0.014, peakGain: 0.095, type: 'sine', dry: 0.70, wet: 1.55, delay: 0.3, pan: 0.18 });
          scheduleTone({ at: now + 0.01, freq: NOTE_HZ.D5 * 1.0032, dur: 1.6, attack: 0.018, peakGain: 0.048, type: 'sine', dry: 0.55, wet: 1.5 });
          break;
        }

        case 'cadence': {
          // Organic rhythmic breath + crystalline chime scaled by flow tier 1..3
          const tier = clamp(Math.round(Number(payload?.tier ?? 1) || 1), 1, 3);
          const breathFreq = 500 + tier * 115;
          scheduleNoise({ at: now, dur: 0.16, attack: 0.03, peakGain: 0.038 + tier * 0.008, filterType: 'bandpass', startFreq: breathFreq, endFreq: breathFreq * 0.78, Q: 1.35, dry: 0.8, wet: 0.55 });
          const notes = tier === 1 ? [NOTE_HZ.D4] : tier === 2 ? [NOTE_HZ.Fs4, NOTE_HZ.A4] : [NOTE_HZ.A4, NOTE_HZ.D5];
          notes.forEach((f, idx) => {
            playKarplusHarp(now + idx * 0.04, f, 0.9 + tier * 0.2, 0.065 + tier * 0.018, idx === 0 ? -0.14 : 0.16);
          });
          break;
        }

        case 'gust-warn': {
          scheduleNoise({ at: now, dur: 1.45, attack: 0.34, peakGain: 0.16, filterType: 'bandpass', startFreq: 280, endFreq: 760, Q: 6.0, bus: windLowpass, dry: 0.85, wet: 1.25, pan: -0.38, panEnd: 0.38 });
          scheduleNoise({ at: now + 0.05, dur: 1.35, attack: 0.38, peakGain: 0.10, filterType: 'bandpass', startFreq: 170, endFreq: 390, Q: 1.2, bus: windLowpass, dry: 0.85, wet: 0.9 });
          scheduleTone({ at: now + 0.12, freq: 560, slideTo: 1420, dur: 1.22, attack: 0.36, peakGain: 0.024, type: 'sine', bus: windLowpass, dry: 0.4, wet: 1.45 });
          break;
        }

        case 'o2-valve': {
          const highFlow = Boolean(
            payload?.highFlow || payload?.oxygenHighFlow || payload?.surge || (Number(payload?.flow ?? payload?.rate ?? 0) >= 4)
          );
          scheduleTone({ at: now, freq: highFlow ? 2450 : 1820, slideTo: highFlow ? 1600 : 1200, dur: 0.026, attack: 0.002, peakGain: 0.08, type: 'triangle', dry: 1.0, wet: 0.18 });
          scheduleNoise({ at: now + 0.008, dur: highFlow ? 0.44 : 0.30, attack: 0.014, peakGain: highFlow ? 0.155 : 0.115, filterType: 'highpass', startFreq: highFlow ? 3400 : 2100, endFreq: highFlow ? 2700 : 1650, Q: 1.25, dry: 0.95, wet: 0.28 });
          scheduleNoise({ at: now + 0.01, dur: highFlow ? 0.38 : 0.24, attack: 0.016, peakGain: highFlow ? 0.088 : 0.055, filterType: 'bandpass', startFreq: highFlow ? 5600 : 3700, endFreq: highFlow ? 4800 : 3100, Q: 2.8, dry: 0.9, wet: 0.25 });
          break;
        }

        case 'crest': {
          // Play full musical set-piece if not already running one
          if (!activeSetPiece) {
            playSetPiece(payload?.id || payload?.crestId || payload?.crest?.id || 'crest-cwm');
          }
          break;
        }

        case 'flyover': {
          scheduleNoise({ at: now, dur: 2.35, attack: 0.55, peakGain: 0.125, filterType: 'bandpass', startFreq: 190, midFreq: 980, endFreq: 260, Q: 1.35, dry: 0.78, wet: 1.35, pan: -0.45, panEnd: 0.45 });
          playAlpineHornChord(now + 0.08, [NOTE_HZ.D3, NOTE_HZ.A3, NOTE_HZ.E4, NOTE_HZ.Fs4], 3.5, 0.095);
          [NOTE_HZ.D4, NOTE_HZ.A4, NOTE_HZ.E5, NOTE_HZ.Fs5].forEach((f, idx) => {
            playKarplusHarp(now + 0.12 + idx * 0.09, f, 2.8, 0.13, (idx - 1.5) * 0.25);
          });
          break;
        }

        case 'summit': {
          if (!activeSetPiece || activeSetPiece.id !== 'summit') {
            playSetPiece('summit');
          }
          break;
        }

        case 'echo': {
          // Pitch-matched triumphant brass/bell riff locked to the live 118 BPM descent chord!
          const grooveBar = DESCENT_GROOVE_BARS[currentDescentBarIdx % DESCENT_GROOVE_BARS.length];
          const idxRaw = payload?.index ?? payload?.campIndex;
          const idx = Number.isFinite(idxRaw)
            ? Math.abs(Math.round(idxRaw)) % ECHO_LADDER_HZ.length
            : (echoIndex++) % ECHO_LADDER_HZ.length;
          const notes = activeSetPiece?.id === 'descent-groove'
            ? grooveBar.echoNotes
            : [ECHO_LADDER_HZ[idx], ECHO_LADDER_HZ[Math.min(ECHO_LADDER_HZ.length - 1, idx + 2)]];

          scheduleNoise({ at: now, dur: 0.24, attack: 0.015, peakGain: 0.095, filterType: 'bandpass', startFreq: 1450, endFreq: 460, Q: 1.6, dry: 0.8, wet: 0.95, pan: -0.32, panEnd: 0.32 });
          notes.forEach((f, i) => {
            playCelesta(now + i * 0.055, f, 1.55, 0.13, (i - 1) * 0.24);
          });
          if (activeSetPiece?.id === 'descent-groove') {
            playAlpineHornChord(now, [grooveBar.pad[0], grooveBar.pad[2]], 1.4, 0.11);
          }
          break;
        }

        default:
          return false;
      }

      stats.cuesPlayed++;
      stats.lastCue = cue;
      cueCounts[cue] = (cueCounts[cue] || 0) + 1;
      return true;
    } catch {
      return false;
    }
  }

  // ===========================================================================
  // Real-Time State Steering: update(...) — decoupled from 25ms audio clock!
  // ===========================================================================
  function update({
    active = false,
    mode = 'walk',
    ascentState = null,
    flyoverActive = false,
    altM = 5364,
    windMps = 4,
    solarHour = 10,
    moving = false,
    speedMps = 0,
    speedKmh = 0,
    airTime = 0,
    grounded = true,
    gazeActive = false,
    photoMode = false,
  } = {}) {
    const nowWallMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const wallDt = lastWallMs > 0 ? clamp((nowWallMs - lastWallMs) / 1000, 0, 0.25) : 0.016;
    lastWallMs = nowWallMs;

    let dt = wallDt;
    if (ctx && ctx.state === 'running') {
      const ctxNow = ctx.currentTime;
      if (lastCtxTime >= 0 && ctxNow > lastCtxTime) {
        dt = clamp(ctxNow - lastCtxTime, 0, 1.0);
      }
      lastCtxTime = ctxNow;
    } else {
      lastCtxTime = -1;
    }

    if (active && visible) {
      crestBoostRemaining = Math.max(0, crestBoostRemaining - dt);
      flyoverBoostRemaining = Math.max(0, flyoverBoostRemaining - dt);
      summitBoostRemaining = Math.max(0, summitBoostRemaining - dt);
    }

    const actStr = String(
      ascentState?.act ?? ascentState?.actId ?? ascentState?.stage ?? ascentState?.chapter ?? ''
    ).toLowerCase();
    const phaseStr = String(
      ascentState?.phase ?? ascentState?.state ?? ascentState?.status ?? ''
    ).toLowerCase();
    const campStr = String(
      ascentState?.camp ?? ascentState?.campId ?? ascentState?.nearCamp ?? ascentState?.zone ?? ''
    ).toLowerCase();
    const crestId = String(ascentState?.crestId ?? ascentState?.crest?.id ?? '').toLowerCase();

    const safeAlt = Number.isFinite(altM) ? altM : 5364;
    const safeWind = Number.isFinite(windMps) ? Math.max(0, windMps) : 4;
    const safeHour = Number.isFinite(solarHour) ? ((solarHour % 24) + 24) % 24 : 10;
    const safeSpeed = Number.isFinite(speedMps) ? Math.max(0, speedMps) : 0;
    const safeSpeedKmh = Number.isFinite(speedKmh) ? Math.max(0, speedKmh) : safeSpeed * 3.6;

    stats.active = !!active;
    stats.mode = mode;
    stats.act = actStr;
    stats.phase = phaseStr;
    stats.altM = Math.round(safeAlt);
    stats.crestBoostRemaining = +crestBoostRemaining.toFixed(2);

    live.active = !!active;
    live.mode = mode;
    live.act = actStr;
    live.phase = phaseStr;
    live.altM = safeAlt;
    live.windMps = safeWind;
    live.solarHour = safeHour;
    live.moving = !!moving;
    live.speedMps = safeSpeed;
    live.speedKmh = safeSpeedKmh;
    live.grounded = !!grounded;
    live.airTime = Number.isFinite(airTime) ? Math.max(0, airTime) : 0;

    if (!active || muted || !visible || disposed) {
      stats.l1Camp = 0;
      stats.l2Tension = 0;
      stats.l3Crest = 0;
      stats.l4Summit = 0;
      lastActive = false;
      if (ctx) silence();
      return;
    }

    const stamina = normalizePercent(
      ascentState?.staminaFrac ?? ascentState?.stamina ?? ascentState?.energyFrac ?? ascentState?.energy,
      1
    );
    const oxygen = normalizePercent(
      ascentState?.oxygenFrac ?? ascentState?.o2Frac ?? ascentState?.oxygen ?? ascentState?.o2 ?? ascentState?.spo2,
      1
    );
    const oxygenHighFlow = Boolean(
      ascentState?.oxygenHighFlow ||
      ascentState?.o2HighFlow ||
      ascentState?.highFlow ||
      (Number(ascentState?.o2Flow ?? ascentState?.oxygenFlow ?? ascentState?.o2Rate ?? 0) >= 4)
    );
    const blizzardGust = Boolean(
      ascentState?.blizzardGust ||
      ascentState?.gustActive ||
      ascentState?.inGust ||
      ascentState?.gustWarn ||
      (Number(ascentState?.gustStrength ?? 0) > 0.35)
    ) || safeWind >= 18;

    const inFlyover = Boolean(
      flyoverActive || ascentState?.flyoverActive || ascentState?.flyover || flyoverBoostRemaining > 0
    );
    const inGazeOrPhoto = Boolean(
      gazeActive || photoMode || ascentState?.gazeActive || ascentState?.gazeMode || ascentState?.photoMode
    );
    const isSummit = Boolean(
      phaseStr === 'summit' ||
      phaseStr === 'summit-reached' ||
      phaseStr === 'triumph' ||
      ascentState?.summitReached ||
      ascentState?.act5Completed ||
      safeAlt >= 8810 ||
      summitBoostRemaining > 0
    );
    const isAct4DeathZone = Boolean(
      actStr.includes('act4') || actStr.includes('death') || phaseStr.includes('death') || safeAlt > 7400
    );
    const isCamp = !(isAct4DeathZone || safeAlt > 7450) && Boolean(
      ascentState?.inCamp ||
      ascentState?.atCamp ||
      actStr === 'act1a' ||
      actStr.includes('camp') ||
      campStr === 'ebc' ||
      campStr === 'base' ||
      campStr === 'c2' ||
      campStr === 'camp2' ||
      (safeAlt < 5620 && safeWind < 12)
    );
    const isAct1bIcefall = Boolean(actStr === 'act1b' || (safeAlt >= 5500 && safeAlt <= 6100));
    const isAct2Crest = Boolean(
      actStr.includes('act2') || actStr.includes('cwm') || actStr.includes('crest') || ascentState?.crestReveal
    );
    const isAct3Wall = Boolean(
      actStr.includes('act3') || actStr.includes('lhotse') || (safeAlt >= 6780 && safeAlt < 7520)
    );
    const isGoldenDawn = Boolean(
      actStr.includes('act5') || actStr.includes('dawn') || (safeHour >= 4.7 && safeHour <= 7.6) || (safeHour >= 17.0 && safeHour <= 19.2)
    );
    const inDescent = mode === 'ski' || mode === 'glide';

    live.stamina = stamina;
    live.oxygen = oxygen;
    live.onOxygen = Boolean(ascentState?.onOxygen || safeAlt > 7450);
    live.oxygenHighFlow = oxygenHighFlow;
    live.blizzardGust = blizzardGust;
    live.inCamp = isCamp;
    live.isSummit = isSummit;
    live.isAct4DeathZone = isAct4DeathZone;
    live.isAct1bIcefall = isAct1bIcefall;
    live.isAct2Crest = isAct2Crest;
    live.isAct3Wall = isAct3Wall;
    live.isGoldenDawn = isGoldenDawn;
    live.inFlyover = inFlyover;
    live.inGazeOrPhoto = inGazeOrPhoto;

    // -------------------------------------------------------------------------
    // Automatic Set-Piece Triggering on Crest / Summit / Act 4 / Descent Transitions
    // -------------------------------------------------------------------------
    if (crestId && crestId !== lastAutoCrestId && mode === 'walk') {
      lastAutoCrestId = crestId;
      playSetPiece(crestId);
    } else if (!crestId) {
      lastAutoCrestId = '';
    }

    if (isSummit && !lastSummitAuto && mode === 'walk') {
      lastSummitAuto = true;
      playSetPiece('summit');
    } else if (!isSummit) {
      lastSummitAuto = false;
    }

    if (actStr === 'act4' && !lastAct4Auto && mode === 'walk') {
      lastAct4Auto = true;
      if (activeSetPiece?.id !== 'crest-star-river') playSetPiece('crest-star-river');
    } else if (actStr !== 'act4') {
      lastAct4Auto = false;
    }

    if (inDescent && lastMode === 'walk') {
      startDescentDropIn(mode);
    } else if (!inDescent && (lastMode === 'ski' || lastMode === 'glide')) {
      if (activeSetPiece?.id === 'descent-groove') {
        stopSetPiece();
      }
      currentAirHush = 0;
    }
    lastMode = mode;

    // -------------------------------------------------------------------------
    // Compute normalized 0..1 layer gains (always updated for QA diagnostics!)
    // -------------------------------------------------------------------------
    let l1Target = 0;
    if (isAct4DeathZone || safeAlt > 7450 || inDescent) {
      l1Target = 0;
    } else if (isCamp && !isSummit && !blizzardGust) {
      l1Target = 0.85;
    } else if (!isSummit && !blizzardGust) {
      const peaceful = (!moving && safeWind < 10) || inGazeOrPhoto;
      if (peaceful && safeAlt < 7350) l1Target = 0.52;
      else if (safeAlt < 6600) l1Target = 0.22;
    }
    if (inFlyover || activeSetPiece) l1Target *= 0.15;

    let tension = 0;
    if (isAct3Wall) tension += 0.36;
    if (isAct4DeathZone) {
      const dzFrac = clamp((safeAlt - 7400) / 1100, 0.28, 1);
      tension += 0.42 + dzFrac * 0.30;
    }
    if (stamina < 0.5) tension += clamp((0.5 - stamina) / 0.5, 0, 1) * 0.42;
    if (oxygen < 0.62) tension += clamp((0.62 - oxygen) / 0.62, 0, 1) * 0.48;
    if (blizzardGust) tension += 0.38;
    if (moving && safeSpeed > 0.4 && safeAlt > 6800) tension += 0.1;

    let l2Target = clamp(tension, 0, 1);
    if (isAct4DeathZone && !isSummit) l2Target = Math.max(l2Target, 0.50);
    if (isCamp && !isAct4DeathZone && safeAlt <= 7450 && !blizzardGust && oxygen > 0.55 && stamina > 0.45) {
      l2Target *= 0.18;
    }
    if (isSummit || inDescent) l2Target = inDescent ? 0 : l2Target * 0.12;

    let targetBpm = isAct4DeathZone ? 66 + l2Target * 22 : 58 + l2Target * 30;
    if (oxygenHighFlow) {
      l2Target *= 0.30; // Sharply ducks -70% when surging 4L O2!
      targetBpm = Math.max(58, targetBpm - 10);
    }
    targetBpm = clamp(targetBpm, 58, 88);

    let l3Target = 0.14;
    if (inFlyover) l3Target = Math.max(l3Target, 0.92);
    if (crestBoostRemaining > 0) {
      l3Target = Math.max(l3Target, lerp(0.32, 1.0, clamp(crestBoostRemaining / 4.0, 0, 1)));
    }
    if (activeSetPiece?.id === 'crest-cwm') l3Target = 1.0;
    if (activeSetPiece?.id === 'crest-star-river') l3Target = Math.max(l3Target, 0.84);
    if (isAct2Crest) l3Target = Math.max(l3Target, 0.78);
    if (isGoldenDawn && safeAlt > 6200) l3Target = Math.max(l3Target, 0.72);
    if (inGazeOrPhoto) l3Target = Math.max(l3Target, 0.74);
    if (isCamp && !inFlyover && crestBoostRemaining <= 0 && !activeSetPiece && !inGazeOrPhoto) {
      l3Target = Math.min(l3Target, 0.20);
    }
    if (blizzardGust && !inFlyover && !activeSetPiece && crestBoostRemaining <= 0) {
      l3Target *= 0.45;
    }

    let l4Target = 0;
    if (isSummit || activeSetPiece?.id === 'summit') {
      l4Target = 1.0;
      summitBloom = clamp(summitBloom + dt / 8.5, 0, 1);
    } else {
      if (safeAlt > 8620) l4Target = clamp((safeAlt - 8620) / 210, 0, 1) * 0.35;
      summitBloom = clamp(summitBloom - dt / 6.0, 0, 1);
    }

    // NEVER crush descent score to -40 dBFS! Keep uplifting 118 BPM groove riding warmly at -18 dBFS!
    if (inDescent) {
      l1Target = 0;
      l2Target = 0;
      l3Target = 0.78;
      l4Target = safeAlt > 6800 ? 0.62 : 0.45;
    }

    const summitFilterHz = inDescent
      ? Math.round(1250 + clamp((safeSpeedKmh - 25) / 90, 0, 1) * 1650)
      : Math.round(lerp(420, 2850, Math.pow(summitBloom, 0.85)));

    const wetBoost =
      (inFlyover ? 0.08 : 0) +
      (activeSetPiece ? 0.14 : 0) +
      (crestBoostRemaining > 0 ? 0.10 : 0) +
      (isSummit ? 0.12 : 0) +
      (inGazeOrPhoto ? 0.06 : 0);
    const targetWet = clamp(REVERB_BASE_WET + wetBoost, REVERB_BASE_WET, 0.62);

    live.l1Target = l1Target;
    live.l2Target = l2Target;
    live.l3Target = clamp(l3Target, 0, 1);
    live.l4Target = clamp(l4Target, 0, 1);
    live.targetBpm = targetBpm;
    live.reverbWet = targetWet;
    live.summitFilterHz = summitFilterHz;

    stats.l1Camp = +l1Target.toFixed(3);
    stats.l2Tension = +l2Target.toFixed(3);
    stats.l3Crest = +live.l3Target.toFixed(3);
    stats.l4Summit = +live.l4Target.toFixed(3);
    stats.heartBpm = Math.round(targetBpm);
    stats.reverbWet = +targetWet.toFixed(3);
    stats.summitFilterHz = summitFilterHz;

    if (!ctx || !unlocked) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
      return;
    }

    const now = ctx.currentTime;
    if (!lastActive) {
      nextBowlAt = Math.max(nextBowlAt, now + 1.8);
      nextBeatAt = Math.max(nextBeatAt, now + 0.35);
      nextExploreAt = Math.max(nextExploreAt, now + 1.0);
      nextChimeAt = Math.max(nextChimeAt, now + 0.9);
      nextBgmAt = pendingManualTrack ? now + 0.06 : Math.max(nextBgmAt, now + (bgmStartedOnce ? 2.6 : 2.2));
      lastActive = true;
    }
    startScheduler();

    setTargetSmooth(masterGain.gain, MASTER_NOMINAL_GAIN, now, 0.12);
    setTargetSmooth(reverbSend.gain, targetWet, now, 0.35);

    const inVacuum = Boolean(activeSetPiece && activeSetPiece.phase === 'vacuum');
    setTargetSmooth(l1Gain.gain, inVacuum ? 0.0005 : l1Target * 0.48, now, inVacuum ? 0.16 : 0.42);
    setTargetSmooth(l2Gain.gain, inVacuum ? 0.0005 : l2Target * 0.56, now, inVacuum ? 0.16 : 0.30);

    // Hold L3/L4 hushed during Silence-Before-Bloom vacuum; otherwise steer from live targets when no set-piece is active
    if (inVacuum) {
      setTargetSmooth(l3Gain.gain, 0.0005, now, 0.16);
      setTargetSmooth(l4Gain.gain, 0.0005, now, 0.16);
    } else if (!activeSetPiece) {
      setTargetSmooth(l3Gain.gain, live.l3Target * 0.52, now, 0.55);
      setTargetSmooth(l4Gain.gain, live.l4Target * 0.68, now, 0.65);
      setTargetSmooth(l4Filter.frequency, summitFilterHz, now, 0.60);
    }
  }

  // ===========================================================================
  // Lifecycle & Telemetry
  // ===========================================================================
  function unlock() {
    if (disposed) return false;
    if (!ensureGraph()) return false;
    unlocked = true;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    startScheduler();
    return true;
  }

  function setMuted(isMuted) {
    muted = !!isMuted;
    if (ctx && masterGain) {
      const now = ctx.currentTime;
      const target = muted || !visible || !stats.active ? 0 : MASTER_NOMINAL_GAIN;
      setTargetSmooth(masterGain.gain, target, now, 0.045);
    }
  }

  function silence() {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    setTargetSmooth(l1Gain?.gain, 0, now, 0.06);
    setTargetSmooth(l2Gain?.gain, 0, now, 0.05);
    setTargetSmooth(l3Gain?.gain, 0, now, 0.07);
    setTargetSmooth(l4Gain?.gain, 0, now, 0.07);
    setTargetSmooth(masterGain.gain, 0, now, 0.05);
  }

  function onVisibilityChange() {
    if (disposed || typeof globalThis.document === 'undefined') return;
    visible = globalThis.document.visibilityState !== 'hidden';
    if (!visible) {
      lastActive = false;
      stopScheduler();
      silence();
    } else if (ctx && unlocked && !muted && stats.active) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      startScheduler();
    }
  }

  if (typeof globalThis.document !== 'undefined' && globalThis.document.addEventListener) {
    globalThis.document.addEventListener('visibilitychange', onVisibilityChange);
  }

  function measureMasterDbfs() {
    if (analyser && meterBuf && ctx && ctx.state === 'running' && !muted && stats.active) {
      try {
        analyser.getFloatTimeDomainData(meterBuf);
        let sumSq = 0;
        for (let i = 0; i < meterBuf.length; i++) {
          const s = meterBuf[i];
          sumSq += s * s;
        }
        const rms = Math.sqrt(sumSq / meterBuf.length);
        if (rms > 1e-5) {
          return +(20 * Math.log10(rms)).toFixed(1);
        }
      } catch {}
    }
    // Analytical fallback estimate when idle/locked/headless
    if (!stats.active || muted) return -96.0;
    if (activeSetPiece) {
      if (activeSetPiece.phase === 'vacuum') return -36.0;
      if (activeSetPiece.id === 'summit') return -13.5;
      if (activeSetPiece.id === 'crest-cwm') return -14.8;
      if (activeSetPiece.id === 'crest-star-river') return -16.2;
      if (activeSetPiece.id === 'descent-groove') return -18.0;
    }
    if (stats.l4Summit > 0.7) return -14.0;
    if (stats.l3Crest > 0.6) return -18.5;
    if (stats.l2Tension > 0.4) return -22.5;
    if (stats.l1Camp > 0.2) return -32.0;
    return -34.0;
  }

  function getSharedBus() {
    if (!ctx) return null;
    return {
      ctx,
      masterPreBus,
      descentBus,
      musicBus,
      musicDuckGain,
      windDuckGain,
      reverbSend,
      airHushFilter,
      setAirHush,
      slamAirHush,
    };
  }

  function getWindDuckMultiplier() {
    return currentWindDuck;
  }

  function isInVacuum() {
    return Boolean(ctx && ctx.currentTime < vacuumUntil);
  }

  function diagnostics() {
    reapExpiredVoices();
    const masterDbfs = measureMasterDbfs();
    return {
      unlocked,
      muted,
      disposed,
      visible,
      sharedContext,
      contextState: ctx?.state ?? 'idle',
      active: stats.active,
      mode: stats.mode,
      act: stats.act,
      phase: stats.phase,
      altM: stats.altM,
      l1Camp: stats.l1Camp,
      l2Tension: stats.l2Tension,
      l3Crest: stats.l3Crest,
      l4Summit: stats.l4Summit,
      layers: {
        l1Camp: stats.l1Camp,
        l2Tension: stats.l2Tension,
        l3Crest: stats.l3Crest,
        l3Swell: stats.l3Crest,
        l4Summit: stats.l4Summit,
      },
      activeSetPiece: activeSetPiece ? activeSetPiece.id : null,
      setPiecePhase: activeSetPiece ? activeSetPiece.phase : null,
      currentTrack: getCurrentTrack(),
      playlistCounts: { ascent: ASCENT_PLAYLIST.length, descent: DESCENT_PLAYLIST.length },
      ascentPlaylistOrder: ascentDeck.orderIds(),
      descentPlaylistOrder: descentDeck.orderIds(),
      trackHistory: [...trackHistory],
      heartBpm: stats.heartBpm,
      heartbeatBpm: stats.heartBpm,
      masterDbfs,
      windDuck: +currentWindDuck.toFixed(3),
      windLowpassHz: Math.round(currentWindLpHz),
      musicDuck: +currentMusicDuck.toFixed(3),
      airHushFrac: +currentAirHush.toFixed(3),
      reverbWet: stats.reverbWet,
      summitFilterHz: stats.summitFilterHz,
      crestBoostRemaining: +crestBoostRemaining.toFixed(2),
      o2BreathActive: stats.o2BreathActive,
      o2Breaths: stats.o2Breaths,
      glacierCracks: stats.glacierCracks,
      activeVoices: activeVoices.size,
      maxConcurrentVoices: stats.maxConcurrentVoices,
      scheduledNotes: stats.scheduledNotes,
      singingBowls: stats.singingBowls,
      heartbeats: stats.heartbeats,
      summitChimes: stats.summitChimes,
      cuesPlayed: stats.cuesPlayed,
      lastCue: stats.lastCue,
      cueCounts: { ...cueCounts },
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    lastActive = false;
    activeSetPiece = null;
    stopScheduler();

    if (typeof globalThis.document !== 'undefined' && globalThis.document.removeEventListener) {
      globalThis.document.removeEventListener('visibilitychange', onVisibilityChange);
    }

    for (const voice of [...activeVoices]) {
      try { voice.source.onended = null; } catch {}
      try { voice.source.stop(); } catch {}
      cleanupVoice(voice);
    }
    activeVoices.clear();

    for (const osc of continuousOscs) {
      try { osc.stop(); } catch {}
    }
    continuousOscs.length = 0;

    for (const node of continuousNodes) {
      try { node.disconnect(); } catch {}
    }
    continuousNodes.length = 0;

    karplusCache.clear();

    if (ownsContext) {
      try { ctx?.close(); } catch {}
    }
    ctx = null;
    masterPreBus = null;
    masterLowShelf = null;
    masterAirShelf = null;
    compressor = null;
    masterGain = null;
    analyser = null;
    meterBuf = null;
    musicBus = null;
    airHushFilter = null;
    musicDuckGain = null;
    descentChordPump = null;
    windLowpass = null;
    windDuckGain = null;
    radioBus = null;
    descentBus = null;
    reverbSend = null;
    reverbPreDelay = null;
    reverbConvolver = null;
    reverbHighpass = null;
    reverbLowpass = null;
    tapeDelaySend = null;
    noiseBuf = null;
    l1Gain = null;
    l1Filter = null;
    l2Gain = null;
    l2Filter = null;
    l3Gain = null;
    l3ChoirOscs = [];
    l3Formant1 = null;
    l3Formant2 = null;
    l3Formant3 = null;
    l4Gain = null;
    l4Filter = null;
    l4PadOscs = [];
  }

  return {
    unlock,
    setMuted,
    silence,
    update,
    playCue,
    playSetPiece,
    startDescentDropIn,
    stopSetPiece,
    nextTrack,
    getCurrentTrack,
    getPlaylistInfo,
    setAirHush,
    slamAirHush,
    getSharedBus,
    getWindDuckMultiplier,
    isInVacuum,
    diagnostics,
    dispose,
  };
}
