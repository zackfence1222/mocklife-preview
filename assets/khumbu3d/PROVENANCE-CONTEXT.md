# 原始来源记录与交接范围

`physical-r7/PROVENANCE.md` 和 `comfyui-r8/provenance.json` 原样保留上游声明；本目录是受控路线组件所需子集，不是上游编辑工作区的全量镜像。

上游固定目录提交：`1ac182417ac505664e67ae0bd834dc57066f0cae`，分支 `codex/map-3d-everest-khumbu`，路径 `Map3D/khumbu-walk-50m/dist/assets/`。以下是上游声明提到、未复制到本包且不参与运行的记录名；实际目录位置与内容仍需在[原始资产目录](https://github.com/lijinchen-0116/MockLife/tree/1ac182417ac505664e67ae0bd834dc57066f0cae/Map3D/khumbu-walk-50m/dist/assets)继续核对，不把原文省略的路径猜成已核实：

- `reference/photo-atlas-provenance.json`
- `ice-body-photo-provenance.json`（原文未明确相对目录）
- `reference/seamless-ice-provenance.json`

没有因这三份加工记录未随包附带就声称素材缺失，也没有声称来源归档完整。直接运行无需这些文件；若要重新裁切/烘焙或公开分发派生物，需先核对对应原记录及许可。当前运行资产的原始SHA和来源URL在 `ASSET-MANIFEST.json`，其中29份原始数据已比对一致。

角色模型沿用同一私有MockLife项目已有资产，不在此次交接新增公开授权。整体许可说明见 `../../../docs/ASSETS-AND-LICENSES.md`（从本目录返回包根）。
