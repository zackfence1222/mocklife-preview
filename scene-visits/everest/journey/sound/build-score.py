"""Render the expedition's four original instrumental loops to stereo PCM."""

import argparse
import math
import wave
from pathlib import Path

import numpy as np

RATE = 44100
TAU = 2 * math.pi
KEYS = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6,
        "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}


def note(label):
    return 2 ** ((KEYS[label[:-1]] + (int(label[-1]) + 1) * 12 - 69) / 12) * 440


def envelope(time, seconds, attack, tail):
    rise = np.sin(np.minimum(1, time / attack) * math.pi / 2) ** 2
    fall = np.sin(np.minimum(1, (seconds - time) / tail) * math.pi / 2) ** 2
    return rise * fall


def voice(pitch, time, seconds, timbre, rng):
    hz = note(pitch)
    ph = TAU * time * hz
    if timbre == "pluck":
        harmonic = rng.uniform(0, TAU, 6)
        wet = sum(
            weight * np.sin(ph * ratio + harmonic[index]) * np.exp(-time * (2.7 + index * 1.8))
            for index, (weight, ratio) in enumerate(((1, 1), (.38, 2), (.21, 3.001),
                                                     (.09, 4.004), (.05, 5.007), (.02, 6.009)))
        )
        return wet * envelope(time, seconds, .014, .26)
    if timbre == "piano":
        partials = sum(
            weight * np.sin(ph * k * (1 + .00042 * k * k)) * np.exp(-time * decay)
            for k, weight, decay in ((1, 1, 1.25), (2, .31, 2.2), (3, .24, 2.9), (4, .11, 5), (5, .04, 6.5))
        )
        detune = .14 * np.sin(ph * 1.0017 + .49) * np.exp(-1.35 * time)
        return (partials + detune) * envelope(time, seconds, .021, .31)
    if timbre == "bell":
        return (np.sin(ph) * np.exp(-time * 1.8)
                + .12 * np.sin(ph * 2.75) * np.exp(-time * 8.7)) * envelope(time, seconds, .013, .35)
    if timbre == "bass":
        return (.68 * np.sin(ph) + .22 * np.sin(ph * 2) + .07 * np.sin(ph * 3)) * envelope(
            time, seconds, .62, .87
        )
    vibrato = .21 * np.sin(TAU * (4.6 + rng.uniform(-.19, .19)) * time + rng.uniform(0, TAU))
    swell = .88 + .12 * np.sin(TAU * .31 * time + rng.uniform(0, TAU))
    sound = np.zeros_like(time)
    for offset in [-.0031, 0, .0029]:
        phase = ph * (1 + offset) + vibrato + rng.uniform(0, TAU)
        sound += .32 * (np.sin(phase) + .35 * np.sin(phase * 2) + .16 * np.sin(phase * 3) + .05 * np.sin(phase * 4))
    return sound * swell * envelope(time, seconds, .85, 1.37)


SCORES = {
    "camp": {
        "bpm": 78,
        "rooms": [
            ("D2", ["D3", "A3", "F#4", "E4"]), ("A1", ["A3", "C#4", "E4", "B4"]),
            ("B1", ["B3", "D4", "F#4", "A4"]), ("G1", ["G3", "D4", "B4", "A4"]),
            ("D2", ["D3", "A3", "F#4", "E4"]), ("A1", ["A3", "C#4", "E4", "B4"]),
            ("G1", ["G3", "D4", "B4", "A4"]), ("A1", ["A3", "E4", "A4", "D5"]),
        ],
        "motif": [[(2.3, "F#5"), (3.12, "E5")], [(1.45, "C#5")], [(2, "D5"), (3, "F#5")], [(1.65, "B4")],
                  [(2, "A4"), (2.71, "D5")], [(1.25, "E5"), (2.65, "B4")], [(2.10, "D5")], [(1.55, "E5")]],
        "part": "pluck",
        "figure": [0.08, .84, 1.64, 2.33, 2.98, 3.54],
        "gains": (.125, .081, .13, .075),
    },
    "icefall": {
        "bpm": 65,
        "rooms": [
            ("E2", ["E3", "B3", "G4", "F#4"]), ("C2", ["C3", "G3", "E4", "B4"]),
            ("G1", ["G3", "D4", "A4", "B4"]), ("D2", ["D3", "A3", "E4", "F#4"]),
            ("E2", ["E3", "B3", "G4", "F#4"]), ("C2", ["C3", "G3", "E4", "B4"]),
            ("A1", ["A3", "E4", "B4", "C5"]), ("B1", ["B3", "F#4", "A4", "E5"]),
        ],
        "motif": [[], [(1.9, "B4"), (3.2, "E5")], [(1.48, "D5")], [],
                  [(2.12, "G5")], [(1.1, "E5"), (2.8, "B4")], [], [(1.46, "F#5")]],
        "part": "piano",
        "figure": [.17, 1.58, 2.67],
        "gains": (.082, .078, .115, .065),
    },
    "summit": {
        "bpm": 70,
        "rooms": [
            ("D2", ["D3", "A3", "F#4", "E4"]), ("G1", ["G3", "B3", "D4", "A4"]),
            ("B1", ["B3", "D4", "F#4", "C#5"]), ("A1", ["A3", "C#4", "E4", "B4"]),
            ("D2", ["D3", "A3", "F#4", "E4"]), ("G1", ["G3", "D4", "A4", "B4"]),
            ("E2", ["E3", "B3", "G4", "D5"]), ("A1", ["A3", "E4", "B4", "D5"]),
        ],
        "motif": [[(.32, "A4"), (1.72, "D5"), (2.91, "F#5")], [(1.32, "E5"), (2.70, "D5")],
                  [(1.35, "D5"), (2.49, "F#5")], [(.91, "E5"), (2.74, "C#5")],
                  [(.32, "A4"), (1.6, "D5"), (2.8, "A5")], [(1.2, "G5"), (2.72, "F#5")],
                  [(.84, "G5"), (2.05, "E5")], [(1.1, "D5"), (2.3, "C#5")]],
        "part": "piano",
        "figure": [.14, .93, 2.04, 2.98],
        "gains": (.10, .112, .15, .085),
    },
    "film": {
        "bpm": 82,
        "rooms": [
            ("B1", ["B3", "F#3", "D4", "E4"]), ("G1", ["G3", "D4", "B4", "A4"]),
            ("D2", ["D3", "A3", "F#4", "E4"]), ("A1", ["A3", "C#4", "E4", "B4"]),
            ("B1", ["B3", "F#3", "D4", "A4"]), ("G1", ["G3", "D4", "B4", "A4"]),
            ("E2", ["E3", "B3", "G4", "F#4"]), ("F#2", ["F#3", "C#4", "A4", "E5"]),
        ],
        "motif": [[(.67, "F#5"), (2.63, "E5")], [(1.3, "D5")], [(1.12, "A4"), (2.65, "F#5")], [(2.10, "E5")],
                  [(1.14, "D5"), (2.75, "F#5")], [(1.36, "B4")], [(1.17, "E5"), (2.94, "G5")], [(1.62, "F#5")]],
        "part": "piano",
        "figure": [.08, .69, 1.24, 1.88, 2.49, 3.14],
        "gains": (.109, .102, .134, .101),
    },
}


def compose(name, arrangement):
    beat = 60 / arrangement["bpm"]
    frames = round(beat * len(arrangement["rooms"]) * 4 * RATE)
    output = np.zeros((frames, 2), dtype=np.float32)
    rng = np.random.default_rng({"camp": 17, "icefall": 33, "summit": 77, "film": 97}[name])

    def render(pitch, onset, duration, gain, pan, timbre):
        seconds = duration * beat
        length = round(seconds * RATE)
        time = np.arange(length) / RATE
        signal = voice(pitch, time, seconds, timbre, rng) * gain
        stereo = np.array([math.sqrt((1-pan)*.5),math.sqrt((1+pan)*.5)])
        head = round(onset * beat * RATE) % frames
        finish = min(length, frames - head)
        output[head:head+finish] += signal[:finish,None] * stereo
        if finish < length:
            output[:length-finish] += signal[finish:,None] * stereo

    pluck, pad, lead, bass = arrangement["gains"]
    for bar, (root, chord) in enumerate(arrangement["rooms"]):
        start = bar * 4
        voiced = [chord[0], chord[1], chord[2], chord[3]]
        render(root, start-.38, 4.77, bass, 0, "bass")
        for voice_index, pitch in enumerate(voiced):
            render(pitch, start-.22+voice_index*.063, 4.63, pad*(.90 if voice_index else 1),
                   [-.62,-.28,.35,.60][voice_index], "strings")
        for index, offset in enumerate(arrangement["figure"]):
            pick = [0, 2, 1, 3, 2, 1][index]
            render(chord[pick], start+offset+rng.uniform(-.027,.028), 1.68,
                   pluck*rng.uniform(.81,1.10), -.42 if index%2 else .28, arrangement["part"])
        for index, (offset, pitch) in enumerate(arrangement["motif"][bar]):
            render(pitch, start+offset, 2.28, lead/(1+.17*index), -.13 if index%2 else .25,
                   "bell" if name == "icefall" else "piano")
        if name == "film":
            render(root, start+.40, 1.10, bass*.45, -.07, "piano")
            render(root, start+2.11, .95, bass*.32, .10, "piano")

    dry = output.copy()
    for delay, gain, swap in [(.027,.14,True),(.067,.10,False),(.139,.075,True),(.281,.071,False),
                              (.423,.045,True),(.589,.039,False),(.77,.033,True),(.98,.021,True),
                              (1.190,.014,False),(1.46,.008,True)]:
        shifted = np.roll(dry[:,::-1] if swap else dry, round(delay * RATE), axis=0)
        output += shifted * gain
    rms = np.sqrt(np.mean(output ** 2))
    output *= min(.090/max(.001,rms), .82/max(.001,np.max(np.abs(output))))
    return output


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    args = parser.parse_args()
    args.directory.mkdir(parents=True, exist_ok=True)
    for name, arrangement in SCORES.items():
        output = compose(name, arrangement)
        path = args.directory / f"{name}-score.wav"
        with wave.open(str(path), 'wb') as file:
            file.setnchannels(2)
            file.setsampwidth(2)
            file.setframerate(RATE)
            file.writeframes((np.clip(output,-1,1)*32767).astype("<i2").tobytes())
        print(f"{path.name}: {len(output)/RATE:.2f}s, peak {np.max(np.abs(output)):.3f}")


if __name__ == "__main__":
    main()
