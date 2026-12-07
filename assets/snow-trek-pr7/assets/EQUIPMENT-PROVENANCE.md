# 装备与布旗来源 — 本地原型

2026-11-03。本轮未购买资产、未调用付费生成、未上传人物或身体数据。

## 实际加入

- `photo-patch/climber-equipment.js`：本轮自行编写的程序几何、织纹/磨损材质、背包、登山杖和握持手套。不是下载的扫描模型，不声称摄影级人物资产。
- `photo-patch/trail-flag.js`：本轮自行编写的布面几何、纹理、阻尼Verlet和距离约束实现。使用项目已有Three.js，原许可证 `THREE-LICENSE.txt`保留。
- 原人物网格、骨架和材质仍沿用 `CHARACTER-PROVENANCE.md` 的Hunyuan资产。局部筛除仅发生在运行时复制加载的几何，不改原GLB。

## 核实过的开源参考及取舍

- Three.js布料示例：https://github.com/mrdoob/three.js/blob/r124/examples/webgl_animation_cloth.html 。Three.js MIT：https://github.com/mrdoob/three.js/blob/dev/LICENSE 。可参考固定节点、Verlet和距离约束；本轮实现为独立编写，没有复制完整旧示例。保留项目既有Three.js许可证。
- Kenney Survival Kit：https://kenney.nl/assets/survival-kit 。官网标记CC0，可用于原型；没有将整包低多边形风格资产塞入本写实照片场景，也没有声称该包里有已采用的写实旗子。
- Poly Haven资产API：https://github.com/Poly-Haven/Public-API 。资产CC0与API使用条款应分别看待。本轮没有下载其织物图片或使用在线API。

这些开源来源解决可用性与参考，不自动解决美术匹配。当前装备仍是演示级程序模型；要进一步做到真人近景，需要独立制作/扫描的高品质服装装备、合适UV和贴图，以及动作阶段的持续检查。
