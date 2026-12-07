# 海外地点实景封面

`global-covers.mjs` 按正式地点 ID 导出 88 处海外卡片，涵盖高山、徒步、城市地标、冲浪及滑雪，含已有的两处作者三维扫描封面。网球、水肺以及中国地点采用各自的素材清单。每个条目提供小图、大图、主体描述、作者、许可、原文件页与建议裁切位置。

先由具名文章与 Commons 文件检索找到候选，再核对原图说明、作者、许可、主体及构图。宽地域的封面注明具体子地点或看向该山的位置。帕切纳湾采用林缘营地的现场照片，拍摄坐标距目录点约530米。罗尼溪采用起点附近的秋季谷地，努沙采用第一岬角附近的海岸。白环山域与路线的关系依据[白环滑雪路线运营方的线路介绍](https://www.derweissering.ski/en/the-most-legendary-ski-circuit/the-circuit)。地球标记沿用目录中的地点参考坐标。

`global-sources.json` 保存逐图来源与许可、小大图 SHA-256 和实际解码的输入 SHA-256。注明 `localSource` 的图片复用项目内具名资产，两个全景使用其有来源记录的透视取景，两个扫描使用明确标记的原作者扫描封面。新下载的照片沿用原始比例缩放，移动端裁切由界面负责。上述照片展示历史拍摄场景。

在项目目录运行（需要 Pillow），冷缓存时下载正式记录的文件；同一缓存可离线复跑：

```sh
python3 dist/assets/editorial-covers/prepare-global-covers.py --cache /tmp/mocklife-cover-sources --fetch
python3 dist/assets/editorial-covers/prepare-global-covers.py --cache /tmp/mocklife-cover-sources
```
