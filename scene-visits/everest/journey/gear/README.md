# 珠峰网页配装

装备目录和人物试穿复用 Web V25 的 `equipment.mjs` 与 `equipment-appearance.mjs`，来源为 `origin/codex/zack-web-ios-port` 的 `MockLife/Resources/SceneAssets/ResourcePacks/ZackWebV25/`。本目录调整了模块导入路径。装备数值和技能限制沿用 V25 游戏参数。

`../gear.js` 提供选择界面和同一份配装快照。营地、冰瀑、峰顶以及网页过场使用这份快照，让衣服、鞋底、手套、冰镐和供氧装备保持一致。试穿复用项目的登山者模型，按原始蒙皮权重贴合衣物，在手脚和背部添加挂件。装备更新后恢复角色当前动作。

当前网页使用 V25 的「敏捷」身体预设与「入门」冰镐技能，三套配装均可使用。技术冰镐保留力量与技能限制。界面列出的负重、保温、冰面抓地和供氧是游戏配装数据。
