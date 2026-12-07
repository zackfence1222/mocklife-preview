# 远征配乐与现场音效

`camp-score.m4a`、`icefall-score.m4a`、`summit-score.m4a`、`film-score.m4a` 是本次为 MockLife 写作的四段原创循环配乐。分别使用 D 大调拨弦、E 小调冰瀑气氛、D 大调钢琴弦乐主题与 B 小调过场动机。可用 `python build-score.py /tmp/expedition-score` 重新生成未压缩试听音频（需 NumPy）。

接触与风声复用 V25 的素材并导出为本地 AAC。原素材见 `origin/codex/zack-web-ios-port` 的 `MockLife/Resources/SceneAssets/ResourcePacks/ZackWebV25/assets/audio`。

| 网页素材 | 作者及来源 | 处理 |
| --- | --- | --- |
| `rung-a/b.m4a` | Eelke，fboots on aluminum ladder 01，CC BY 3.0。congusbongus 为 Footsteps on different surfaces 截取及制作。见[原录音](https://freesound.org/people/Eelke/sounds/462598/)和[录音合集](https://opengameart.org/content/footsteps-on-different-surfaces)。 | 消除前导静音，高通、限制峰值并转 AAC。 |
| `snow-a/b/c.m4a`、`ice-grip.m4a` | Iwan “qubodup” Gabovitch，4 dry snow steps，CC0。见[原录音合集](https://opengameart.org/content/4-dry-snow-steps)。 | 三种雪面脚步变体。抓点是对硬雪录音的修短与调音。 |
| `ice-axe.m4a` | Gabovitch 硬雪录音与 Eelke 铝梯录音的组合。雪录音 CC0，金属录音 CC BY 3.0。 | 硬雪高通并叠加短金属瞬态，作为冰镐动作音效。 |
| `rope.m4a` | ValentinPetiteau，Freesound 624488，CC0。见[原录音](https://freesound.org/people/ValentinPetiteau/sounds/624488/)。 | V25 截取的受力绳索声再均衡。 |
| `wind.m4a` | dwightsabeast，windy mountain plains，CC0，录于美国犹他州。见[原录音](https://freesound.org/people/dwightsabeast/sounds/321412/)。 | 循环环境风。 |

[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) · [CC0](https://creativecommons.org/publicdomain/zero/1.0/)
