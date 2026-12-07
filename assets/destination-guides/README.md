# 珠峰地势与历史线路资料图

派生日期：2026-11-04。图片用于地点深层阅读，不是当季登山线路、补给点分布或现实导航。

## 图中三种资料

等高线来自未改动的 `everest-source.json`：原始257 × 257高程网格，东西间隔72.8675米、南北间隔52.1227米。等高距100米，加粗线每500米；未平滑高程、未补点、未夸张高度。明暗是读地势的示意光照，不是照片或实时日照。

橙线来自 `routes/everest-south-col.geojson` 的383个历史OSM点，归档时间2026-10-01。该线与原始数据库局部坐标往返的最大差约0.000677米；没有平滑、改顶点或补连接。13,848.452米是原始局部平面的累计水平线长，不是3D攀登距离或行走时间。部分原OSM way记录说明线路参考2022–2023年的Strava热图，不能据此称为实测路迹。

大本营、C1、C2、C3、C4/南坳与峰顶是独立OSM点。原坐标与标签高度保留，不吸附到橙线上。大本营点距线起点约95.7米，C1距线约68.2米；标签的引线只连接文字与该点，不是补画的步道。它们不代表当季营地设施或可用补给。

## 坐标与高程

完整范围：86.81–87.00°E，27.945–28.065°N。地理坐标为WGS84参考；原局部转换使用球面等距近似，原点28°N、86.89°E，半径6,371,008.8米，X向东、Z向南，图上向北为-Z。不是精确椭球ENU测量。图中比例尺沿用该局部近似。

源数据以海平面以上米记录；具体垂直基准与geoid改正未核准。DEM最高采样8744米，峰顶8848.86米来自OSM标签；后者没有替换前者，也没有用于抬高地形。粗网格不能给出冰裂缝、梯桥、绳索、可落脚支点或精确峰顶几何。

## 来源与许可

高程：Mapzen / USGS / NASA。线路与营地：© OpenStreetMap contributors。合并地理数据库依照 [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供；[OpenStreetMap署名与版权](https://www.openstreetmap.org/copyright)。本图是这些资料的派生作品，不更改应用代码许可。

原始高程数据库SHA-256：`bba6e3b1f44e286b37fae16aeb857ebd13bc5f69aca7334f3d7b381fd89d2650`。

归档GeoJSON SHA-256：`1857e573288725aa254b53d2bb08ebef95bfa3df2e37eefaf2779d1daf4f1e9b`。

原数据库：[everest-source.json](../everest-source.json)。来源说明：[everest-source.md](../everest-source.md)。历史线：[everest-south-col.geojson](../routes/everest-south-col.geojson)。原始点位/接缝审计：[provenance](../routes/everest-south-col.provenance.json)。本图输入、输出哈希、变换、绘制步骤和独立点坐标：[图件处理记录](everest-contours.provenance.json)。

## 复现与展示

仓库脚本 `docs/tools/build-place-contours.py` 使用Matplotlib、ContourPy、NumPy和Pillow。依赖固定版本见 `docs/tools/place-contours-requirements.txt`。不使用游戏修整地面、游戏营地支持面或新的场景引擎。脚本运行前锁定原数据库与GeoJSON哈希，输入不符时拒绝绘制。

默认中文字体为本机Hiragino Sans GB；其他环境用 `MOCKLIFE_MAP_FONT` 指定中文字体。SVG已将文字转为路径，内嵌地势明暗，无运行字体或远程图像依赖。字体、绘图库或版本变化会影响输出字节，应重新登记哈希并视检。

正文用约322KB的WebP延迟加载。PNG与SVG供主动放大长读。源图1600 × 1536像素；把整幅图缩到手机宽度不能保证小标注可读，集成方须实际检查放大入口、关闭返回和320/390视口。
