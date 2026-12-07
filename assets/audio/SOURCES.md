# Current production audio: V3, 2026-11-03

V1/V2 used a Kenney game sound bank. V2 additionally used authored synthetic metal/ice/rope layers and a four-note summit phrase; the human listener rejected their cartoon character. **No Kenney audio, synthesized action layer, tonal rope, sub-impact, or musical phrase is used by the current production graph.** The only possible synthetic audio is an explicitly reported emergency wind fallback if the field-wind file fails to decode.

V3 ships ten recorded-material/wind assets, 2,494,295 bytes total. Recordings and proxies below are not represented as recordings made on Everest. All source licenses were checked from the official file page or the original license inside the authorized OpenGameArt download. No paid assets, AI audio service, login bypass, or unclear commercial library is used.

| Production asset | Recording and author | License | Included modification / use |
| --- | --- | --- | --- |
| snow-a.flac | `snow_step_dry-01.flac`, Iwan “qubodup” Gabovitch, [4 dry snow steps](https://opengameart.org/content/4-dry-snow-steps) | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | Original FLAC bytes; runtime silence trim, peak balance, light EQ. Author reports recording in Berlin winter 2008/2009. |
| snow-b.flac | Same pack, `snow_step_dry-02.flac` | CC0 | Same; variation B. |
| snow-c.flac | Same pack, `snow_step_dry-03.flac` | CC0 | Same; variation C and unaccented foot weight. |
| ice-contact.flac | Same pack, `snow_step_dry-04.flac` | CC0 | **Provisional material proxy:** a recorded hard-snow contact, lightly high-passed for setting a tool. It is not an ice-axe or glacier-ice recording. |
| rung-a.ogg | Eelke, [fboots on aluminum ladder 01](https://freesound.org/people/Eelke/sounds/462598/), excerpt/master by congusbongus in [Footsteps on different surfaces](https://opengameart.org/content/footsteps-on-different-surfaces), `footsteps/metal/1.ogg` | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | Original bytes of the licensed excerpt; game adds silence trim, gain, and gentle EQ. Metal ladder foot contact A. |
| rung-b.ogg | Same source and authorized pack, `footsteps/metal/3.ogg` | CC BY 3.0 | Same; contact B. No added resonance or artificial ringing. |
| rope.wav | ValentinPetiteau, [Rope - leash - slide - tie - swoosh - movement - handle.wav](https://freesound.org/people/ValentinPetiteau/sounds/624488/) | CC0 | Official HQ MP3 preview, crop 4.95–5.55 s, mono 32 kHz PCM, peak scale 1.23681, 5 ms / 45 ms fades. Author describes close sliding leash recording with Zoom H5. Used for rope draw. |
| rope-tight.wav | Same recording | CC0 | Crop 9.22–10.02 s, mono 32 kHz, scale 1.25552, same fades. Longer friction handling stands in for rope taking load. **No actual load-bearing rope snap is claimed.** |
| cloth.wav | Same recording | CC0 | Crop 12.35–12.77 s, mono 32 kHz, scale 0.74748, same fades. Quiet handling key retained for API compatibility; the source is leash handling, not a dedicated clothing or breathing recording. |
| wind-field.flac | dwightsabeast, [windy mountain plains](https://freesound.org/people/dwightsabeast/sounds/321412/) | CC0 | Official HQ MP3 preview, crop 5–21 s, stereo 32 kHz PCM, peak scale 1.10113. Last 600 ms crossfades into the prefix; loop starts at 0.6 s. Author describes a mountain-top afternoon at Manti, Utah, recorded with Tascam DR-05. **Utah, not Everest.** |

Source downloads:

- Snow official pack: `https://opengameart.org/sites/default/files/qubodup-snow_steps_dry_0.7z`. Original notice: `QUBODUP-SNOW-LICENSE.txt`.
- Metal authorized excerpt pack: `https://opengameart.org/sites/default/files/footsteps_0.zip`. Original notice: `EELKE-METAL-LICENSE.txt`.
- Rope official HQ preview: `https://cdn.freesound.org/previews/624/624488_10443988-hq.mp3`.
- Wind official HQ preview: `https://cdn.freesound.org/previews/321/321412_4144277-hq.mp3`.

Attribution to retain when distributing: **Metal ladder footsteps by Eelke, “fboots on aluminum ladder 01”, Freesound 462598, CC BY 3.0; excerpts/mastering by congusbongus via OpenGameArt “Footsteps on different surfaces”. Additional game processing: trim, gain and EQ.** See `THIRD_PARTY_AUDIO.txt` for a compact shipped notice.

Some additional Freesound candidate pages/previews returned HTTP 403 after the initial successful downloads. Those files were not bypassed or claimed as obtained. A game-designed Orogen ice-pick pack was rejected as a source after reading its author's pack description. The current ice and loaded-rope proxies are disclosed rather than presented as dedicated field recordings.

The mix uses recorded transients without synthesized accents, nearly original playback rates, restrained per-event wind ducking, and natural recording tails. Summit four-beat audio is final snow contact, quiet handling, a brief reduction in wind pressure, open distant wind, and return handling. There is no invented breath, carabiner sound, victory stinger, or background melody.

Listening QA: `tests/fixtures/audio-system.html` exposes live unlock/mute/pause, a same-production-graph 20 s export, and action-only / strong-wind buttons. The public source-preparation page documents recording crops. Measurements only check masking and lifecycle behavior. They are not subjective sound-quality approval.
