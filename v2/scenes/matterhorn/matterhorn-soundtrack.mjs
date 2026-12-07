// Matterhorn (瑞士马特洪峰 · 赫恩利山脊 4,478m) 10-Track Swiss Valais Alpine Soundtrack (matterhorn-soundtrack.mjs)
// 6 Contemplative Swiss Alpine Ascent Tracks (Alphorn w/ valley echo, Hackbrett hammered dulcimer, Bronze Treicheln cowbells, Alpine strings)
// 4 Euphoric Alpine Freeride Descent Tracks (116-126 BPM Alpine Electronic Fusion: Kick, Hat, Bass, Hackbrett Arps, Alphorn Leads)
// 0 KB audio downloads · 100% verified against mountain-soundtrack.mjs NOTE_HZ table.

export const MATTERHORN_SOUNDTRACK = Object.freeze({
  id: 'matterhorn',
  uiTimbre: 'alpine',
  ascentTracks: [
    {
      id: 'mh-asc-schwarzsee-cowbells',
      pool: 'ascent',
      title: '黑湖晨钟 · Schwarzsee Morning Cowbells (F Major Lydian)',
      bpm: 64,
      bars: [
        {
          pad: ['F3', 'C4', 'A4'],
          bass: 'F2',
          cowbell: [[0, 'F4'], [8, 'C5']],
          dulcimer: ['F4', 'A4', 'C5', 'D5', 'C5', 'A4', 'G4', 'F4'],
          alphorn: [[0, 'C4', 2.2], [10, 'F4', 1.5]],
        },
        {
          pad: ['Bb3', 'D4', 'F4'],
          bass: 'Bb2',
          cowbell: [[4, 'D5']],
          dulcimer: ['Bb4', 'A4', 'G4', 'F4', 'G4', 'A4', 'C5', 'D5'],
          alphorn: [[2, 'G4', 2.0], [10, 'F4', 1.5]],
        },
        {
          pad: ['G3', 'B3', 'D4'],
          bass: 'G2',
          cowbell: [[0, 'G4'], [12, 'D5']],
          dulcimer: ['G4', 'B4', 'D5', 'F5', 'D5', 'B4', 'A4', 'G4'],
          alphorn: [[0, 'A4', 2.0], [8, 'G4', 1.5], [12, 'F4', 1.0]],
        },
        {
          pad: ['C3', 'G3', 'E4'],
          bass: 'C2',
          cowbell: [[0, 'C5']],
          dulcimer: ['C5', 'Bb4', 'A4', 'G4', 'F4', 'G4', 'A4', 'C5'],
          alphorn: [[4, 'C4', 2.5]],
        },
      ],
    },
    {
      id: 'mh-asc-valais-alphorn-echo',
      pool: 'ascent',
      title: '瓦莱阿尔卑斯长号 · Valais Alphorn Echo (Bb Natural Harmonic)',
      bpm: 60,
      bars: [
        {
          pad: ['Bb2', 'F3', 'D4'],
          bass: 'Bb1',
          cowbell: [[0, 'Bb4']],
          dulcimer: ['Bb3', 'F4', 'Bb4', 'D5', 'C5', 'Bb4', 'F4', 'D4'],
          alphorn: [[0, 'F3', 1.8], [6, 'Bb3', 2.0], [12, 'D4', 1.2]],
        },
        {
          pad: ['Ds3', 'G3', 'Bb3'],
          bass: 'Ds2',
          dulcimer: ['Ds4', 'G4', 'Bb4', 'C5', 'Bb4', 'G4', 'F4', 'Ds4'],
          alphorn: [[0, 'F4', 2.5], [10, 'D4', 1.5]],
        },
        {
          pad: ['F3', 'A3', 'C4'],
          bass: 'F2',
          cowbell: [[8, 'F4']],
          dulcimer: ['F4', 'A4', 'C5', 'D5', 'C5', 'A4', 'G4', 'F4'],
          alphorn: [[2, 'C4', 2.0], [10, 'Bb3', 1.8]],
        },
        {
          pad: ['Bb2', 'F3', 'Bb3'],
          bass: 'Bb1',
          cowbell: [[0, 'F4'], [12, 'Bb4']],
          dulcimer: ['Bb4', 'F4', 'D4', 'Bb3', 'D4', 'F4', 'Bb4', 'D5'],
          alphorn: [[4, 'F3', 2.8]],
        },
      ],
    },
    {
      id: 'mh-asc-hornli-granite-ridge',
      pool: 'ascent',
      title: '赫恩利花岗岩脊 · Hörnli Granite Ridge (D Dorian)',
      bpm: 72,
      bars: [
        {
          pad: ['D3', 'A3', 'F4'],
          bass: 'D2',
          taiko: [0, 10],
          dulcimer: ['D4', 'F4', 'A4', 'B4', 'C5', 'B4', 'A4', 'F4'],
          alphorn: [[0, 'A3', 2.0], [8, 'D4', 1.5], [12, 'C4', 1.0]],
        },
        {
          pad: ['G3', 'B3', 'D4'],
          bass: 'G2',
          taiko: [0, 8],
          dulcimer: ['G4', 'A4', 'B4', 'D5', 'B4', 'A4', 'G4', 'E4'],
          alphorn: [[2, 'E4', 2.0], [10, 'D4', 1.5]],
        },
        {
          pad: ['C3', 'G3', 'E4'],
          bass: 'C2',
          taiko: [0, 12],
          dulcimer: ['C4', 'E4', 'G4', 'A4', 'C5', 'A4', 'G4', 'E4'],
          alphorn: [[0, 'G4', 2.0], [8, 'F4', 1.5]],
        },
        {
          pad: ['A3', 'D4', 'E4'],
          bass: 'A2',
          cowbell: [[0, 'A4']],
          taiko: [0],
          dulcimer: ['A4', 'G4', 'F4', 'E4', 'D4', 'F4', 'A4', 'D5'],
          alphorn: [[4, 'A3', 2.5]],
        },
      ],
    },
    {
      id: 'mh-asc-gorner-glacier-organ',
      pool: 'ascent',
      title: '戈尔纳冰川风琴 · Gorner Glacier Cathedral (C Lydian)',
      bpm: 58,
      bars: [
        {
          pad: ['C3', 'G3', 'E4'],
          bass: 'C2',
          cowbell: [[0, 'G4']],
          dulcimer: ['C5', 'G4', 'Fs4', 'E4', 'G4', 'B4', 'C5', 'E5'],
          alphorn: [[0, 'G3', 2.5], [10, 'C4', 1.5]],
        },
        {
          pad: ['D3', 'A3', 'Fs4'],
          bass: 'D2',
          dulcimer: ['D5', 'A4', 'Fs4', 'E4', 'Fs4', 'A4', 'D5', 'Fs5'],
          alphorn: [[0, 'D4', 2.2], [8, 'E4', 1.8]],
        },
        {
          pad: ['E3', 'B3', 'G4'],
          bass: 'E2',
          cowbell: [[8, 'B4']],
          dulcimer: ['E5', 'B4', 'G4', 'Fs4', 'G4', 'B4', 'D5', 'B4'],
          alphorn: [[2, 'G4', 2.0], [10, 'Fs4', 1.5]],
        },
        {
          pad: ['C3', 'G3', 'B3'],
          bass: 'C2',
          dulcimer: ['C5', 'B4', 'G4', 'E4', 'G4', 'C5', 'E5', 'G5'],
          alphorn: [[4, 'C4', 2.6]],
        },
      ],
    },
    {
      id: 'mh-asc-solvay-midnight-rope',
      pool: 'ascent',
      title: '索尔维星夜绳队 · Solvay Midnight Rope (E Aeolian)',
      bpm: 62,
      bars: [
        {
          pad: ['E3', 'B3', 'G4'],
          bass: 'E2',
          cowbell: [[0, 'E4']],
          dulcimer: ['E4', 'G4', 'B4', 'D5', 'B4', 'A4', 'G4', 'Fs4'],
          alphorn: [[0, 'B3', 2.5], [10, 'E4', 1.5]],
        },
        {
          pad: ['C3', 'G3', 'E4'],
          bass: 'C2',
          dulcimer: ['C4', 'E4', 'G4', 'B4', 'A4', 'G4', 'E4', 'D4'],
          alphorn: [[2, 'G4', 2.0], [10, 'Fs4', 1.5]],
        },
        {
          pad: ['D3', 'A3', 'Fs4'],
          bass: 'D2',
          taiko: [0, 12],
          dulcimer: ['D4', 'Fs4', 'A4', 'B4', 'A4', 'Fs4', 'E4', 'D4'],
          alphorn: [[0, 'A4', 2.0], [8, 'G4', 1.8]],
        },
        {
          pad: ['B2', 'Fs3', 'D4'],
          bass: 'B1',
          cowbell: [[0, 'B4']],
          dulcimer: ['B4', 'A4', 'G4', 'Fs4', 'E4', 'G4', 'B4', 'E5'],
          alphorn: [[4, 'E4', 2.6]],
        },
      ],
    },
    {
      id: 'mh-asc-alpengluhen-pyramid',
      pool: 'ascent',
      title: '马特洪金字塔日照 · Matterhorn Alpenglühen (G Major)',
      bpm: 68,
      bars: [
        {
          pad: ['G3', 'D4', 'B4'],
          bass: 'G2',
          cowbell: [[0, 'G4'], [12, 'D5']],
          dulcimer: ['G4', 'B4', 'D5', 'Fs5', 'G5', 'D5', 'B4', 'A4'],
          alphorn: [[0, 'D4', 2.0], [8, 'G4', 2.0]],
        },
        {
          pad: ['C3', 'G3', 'E4'],
          bass: 'C2',
          dulcimer: ['C5', 'E5', 'G5', 'E5', 'D5', 'C5', 'B4', 'G4'],
          alphorn: [[0, 'E4', 2.0], [8, 'D4', 1.5], [12, 'B3', 1.0]],
        },
        {
          pad: ['D3', 'A3', 'Fs4'],
          bass: 'D2',
          taiko: [0, 8],
          dulcimer: ['D5', 'Fs5', 'A5', 'Fs5', 'D5', 'C5', 'A4', 'Fs4'],
          alphorn: [[2, 'A4', 2.0], [10, 'G4', 1.5]],
        },
        {
          pad: ['G3', 'B3', 'D4'],
          bass: 'G2',
          cowbell: [[0, 'G4']],
          dulcimer: ['G4', 'A4', 'B4', 'D5', 'G5', 'D5', 'B4', 'G4'],
          alphorn: [[4, 'G4', 2.6]],
        },
      ],
    },
  ],
  descentTracks: [
    {
      id: 'mh-desc-furgg-powder-carve',
      pool: 'descent',
      title: '富尔格冰川极速粉雪 · Furgg Glacier Powder Carve',
      bpm: 120,
      bars: [
        {
          pad: ['F3', 'C4', 'A4'],
          bass: 'F2',
          arp: ['F4', 'A4', 'C5', 'F5', 'E5', 'C5', 'A4', 'G4'],
          lead: [[0, 'C4', 1.5], [6, 'F4', 1.5], [12, 'G4', 1.0]],
        },
        {
          pad: ['Bb3', 'D4', 'F4'],
          bass: 'Bb2',
          arp: ['Bb4', 'D5', 'F5', 'D5', 'C5', 'Bb4', 'A4', 'G4'],
          lead: [[0, 'A4', 2.0], [8, 'G4', 1.5]],
        },
        {
          pad: ['D3', 'A3', 'F4'],
          bass: 'D2',
          arp: ['D4', 'F4', 'A4', 'D5', 'C5', 'A4', 'G4', 'F4'],
          lead: [[2, 'F4', 1.5], [8, 'A4', 2.0]],
        },
        {
          pad: ['C3', 'G3', 'E4'],
          bass: 'C2',
          arp: ['C4', 'E4', 'G4', 'C5', 'Bb4', 'A4', 'G4', 'E4'],
          lead: [[0, 'G4', 2.0], [10, 'C4', 1.5]],
        },
      ],
    },
    {
      id: 'mh-desc-hornli-edge-rush',
      pool: 'descent',
      title: '赫恩利刃脊贴壁疾滑 · Hörnli Couloir Rush',
      bpm: 124,
      bars: [
        {
          pad: ['D3', 'A3', 'F4'],
          bass: 'D2',
          arp: ['D4', 'F4', 'A4', 'C5', 'D5', 'C5', 'A4', 'F4'],
          lead: [[0, 'D4', 1.5], [6, 'A4', 1.5], [12, 'G4', 1.0]],
        },
        {
          pad: ['Bb2', 'F3', 'D4'],
          bass: 'Bb1',
          arp: ['Bb4', 'A4', 'F4', 'D4', 'F4', 'A4', 'Bb4', 'D5'],
          lead: [[0, 'F4', 2.0], [8, 'G4', 1.5]],
        },
        {
          pad: ['C3', 'G3', 'E4'],
          bass: 'C2',
          arp: ['C5', 'G4', 'E4', 'C4', 'E4', 'G4', 'C5', 'E5'],
          lead: [[2, 'A4', 1.5], [8, 'G4', 2.0]],
        },
        {
          pad: ['A2', 'E3', 'C4'],
          bass: 'A1',
          arp: ['A4', 'G4', 'E4', 'C4', 'D4', 'E4', 'G4', 'A4'],
          lead: [[0, 'E4', 2.0], [10, 'D4', 1.5]],
        },
      ],
    },
    {
      id: 'mh-desc-theodul-ice-slalom',
      pool: 'descent',
      title: '西奥杜尔冰原回转 · Theodul Glacier Slalom',
      bpm: 118,
      bars: [
        {
          pad: ['G3', 'D4', 'B4'],
          bass: 'G2',
          arp: ['G4', 'B4', 'D5', 'G5', 'Fs5', 'D5', 'B4', 'A4'],
          lead: [[0, 'G4', 1.5], [6, 'B4', 1.5], [12, 'D5', 1.0]],
        },
        {
          pad: ['E3', 'B3', 'G4'],
          bass: 'E2',
          arp: ['E4', 'G4', 'B4', 'E5', 'D5', 'B4', 'A4', 'G4'],
          lead: [[0, 'B4', 2.0], [8, 'A4', 1.5]],
        },
        {
          pad: ['C3', 'G3', 'E4'],
          bass: 'C2',
          arp: ['C4', 'E4', 'G4', 'C5', 'B4', 'G4', 'E4', 'D4'],
          lead: [[2, 'G4', 1.5], [8, 'E4', 2.0]],
        },
        {
          pad: ['D3', 'A3', 'Fs4'],
          bass: 'D2',
          arp: ['D4', 'Fs4', 'A4', 'D5', 'C5', 'A4', 'Fs4', 'D4'],
          lead: [[0, 'Fs4', 2.0], [10, 'D4', 1.5]],
        },
      ],
    },
    {
      id: 'mh-desc-zermatt-wing-soar',
      pool: 'descent',
      title: '采尔马特谷风翱翔 · Zermatt Valley Wing Soar',
      bpm: 116,
      bars: [
        {
          pad: ['C3', 'G3', 'E4'],
          bass: 'C2',
          arp: ['C5', 'G4', 'E4', 'G4', 'C5', 'D5', 'E5', 'G5'],
          lead: [[0, 'C4', 2.0], [8, 'E4', 1.5], [12, 'G4', 1.0]],
        },
        {
          pad: ['F3', 'A3', 'C4'],
          bass: 'F2',
          arp: ['F4', 'A4', 'C5', 'F5', 'E5', 'C5', 'A4', 'G4'],
          lead: [[0, 'A4', 2.0], [8, 'G4', 1.5]],
        },
        {
          pad: ['A3', 'C4', 'E4'],
          bass: 'A2',
          arp: ['A4', 'C5', 'E5', 'G5', 'E5', 'C5', 'B4', 'A4'],
          lead: [[2, 'E4', 1.5], [8, 'G4', 2.0]],
        },
        {
          pad: ['G3', 'B3', 'D4'],
          bass: 'G2',
          arp: ['G4', 'B4', 'D5', 'G5', 'D5', 'B4', 'A4', 'G4'],
          lead: [[0, 'D4', 2.0], [10, 'C4', 1.5]],
        },
      ],
    },
  ],
});

export default MATTERHORN_SOUNDTRACK;
