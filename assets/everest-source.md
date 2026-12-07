# Everest terrain source and reproduction

The interactive terrain and static poster use the real repository resource
`MockLife/Resources/SceneAssets/EverestTerrain.json`, version `everest-dem-osm-v1`.
The unchanged database is supplied alongside this file as [everest-source.json](everest-source.json).

Source SHA-256: `bba6e3b1f44e286b37fae16aeb857ebd13bc5f69aca7334f3d7b381fd89d2650`
(478,342 bytes, verified against the repository build manifest).

Elevation: Mapzen / USGS / NASA, based on public-domain elevation components.
Route and camps: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
This combined and adapted geographic database is available under
[Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
The attribution and database license do not change the application code license.

The source grid is 257 × 257, covering 18,654.0914 × 13,343.4096 metres.
The coordinate origin is 28° N, 86.89° E; X increases east and Z increases south.
Heights are absolute metres above sea level. The current v8 web preview uses a 257 × 257
grid sampled across the same domain with the native application's triangle
interpolation, encoded as little-endian Float32. Vertical scale is 1.
The display normalizes all three axes by the same metre scale; it does not add
5,000 metres or stretch the mountain vertically.

The source's highest DEM sample is 8,744 m. The OSM summit reference is tagged
8,848.86 m and may differ from sampled terrain. The preview does not replace the
terrain sample with that tag. Camp tags also carry separate source elevations.
The 383-point southern route has a horizontal mapped-path length of 13,848.452 m;
this is neither surveyed climbing distance nor expedition duration. The data is
for a virtual experience and is unsuitable for real navigation.

Reproduce from the supplied unchanged source with the project's Python scripts:

```sh
python docs/tools/prepare-terrain.py dist/assets/everest-source.json dist/assets
python docs/tools/render-terrain-poster.py dist/assets/everest-preview.json dist/assets/everest-poster.webp
```

The renderer uses only this DEM and route. Rock/snow colors and lighting are
illustrative materials, not satellite photographs or a current snow forecast.
The static WebP is a rendered view of the same data; it is not a separate model.

## Historical imagery on the mobile terrain

`everest-albedo.webp` adds archived imagery to the same DEM. Terrain heights,
route and coordinates are unchanged. The base is Sentinel-2 L2A imagery dated
2024-02-16 (contains modified Copernicus Sentinel data, 2024). The inner image is
Venµs © CNES / ISA, licensed under
[CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/), included here for
this owner-private, non-commercial demonstration. Historical imagery does not
show current weather, snow or route safety.

The DEM extent is 86.81–87.00° E / 27.945–28.065° N. The 1024 × 732 image is
sampled from archived `imagery-refined.jpg` and `core/venus-source-rebuilt.png`.
The latter retains its source alpha, multiplied by a 192-source-pixel inner
feather around its geographic bounds and original no-data holes. Only crop,
resampling, alpha blending and WebP encoding
are applied; no surface details are generated. Image top is north, left is west.

`everest-albedo-source.json` records source bounds and file hashes. Reproduce it
with `docs/tools/build-terrain-albedo.py` and the archived Everest web directory.
The original spherical tangent-plane transform uses 28° N, 86.89° E and radius
6,371,008.8 m. These imagery sources do not replace the Mapzen/USGS/NASA elevation
attribution above. Gentle terrain lighting is a viewing effect, not another
satellite observation. The static poster continues to use illustrative materials.
