import {createWorldLocalSurvey} from './world-local-survey.mjs?build=terrain-stitch-1';
import {createMassifElevation} from './massif-elevation.mjs?build=massif-k3-20261110';
import {waitForWorldAssetControl} from './world-asset-cache.mjs?build=v21.2-20261105-route-stories';
// Real, bounded-LOD terrain for a single Cesium Globe. No ion token, proxy,
// generated elevation, vertical exaggeration, or imagery is used here.
import {createElevationArchive, archiveForTile} from './world-elevation-archive.mjs?build=terrain-stitch-1';
import {PREVIEW_IMAGERY_PLACE_IDS,previewImageryFor} from './preview-imagery.mjs?build=khumbu-field-30';
const DEG = Math.PI / 180;
const R = 6371008.8;
const MAX_LEVEL = 14;
const MAX_RENDER_LEVEL = 19;
const DETAIL_WINDOWS=PREVIEW_IMAGERY_PLACE_IDS.map(id=>previewImageryFor(id));
const WIDTH = 65;
const MAX_LATITUDE = Math.atan(Math.sinh(Math.PI)) / DEG;
const SOURCE_CACHE_LIMIT = 160;
const GEOMETRY_CACHE_LIMIT = 150;
const TERRARIUM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
const DESCRIPTION = 'Public Mapzen Terrarium + existing Everest DEM; source levels 0–14, Web Mercator extent only; local MSL heights have no geoid correction';
const smooth = value => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};
const disposedError = () => Object.assign(new Error('Continuous terrain provider has been disposed'), { name: 'AbortError' });

/**
 * assetsBase is an absolute directory URL containing everest-heights-v8.bin.
 * onStats receives throttled snapshots; provider.stats is the live counter object.
 * Call dispose only after detaching this provider from the active Globe.
 */
export async function createContinuousTerrain({ Cesium: C, assetsBase, onStats } = {}) {
  if (!C?.WebMercatorTilingScheme || !C?.HeightmapTerrainData) throw new TypeError('A Cesium namespace is required');
  const root = new URL(assetsBase ?? new URL('./assets/', import.meta.url));
  if (!root.pathname.endsWith('/')) root.pathname += '/';
  await waitForWorldAssetControl();
  const response = await fetch(new URL('everest-heights-v8.bin?build=v21.2-20261105-route-stories', root));
  if (!response.ok) throw new Error(`Local DEM unavailable: ${response.status}`);
  const raw = await response.arrayBuffer();
  if (raw.byteLength !== 257 * 257 * 4) throw new Error('Unexpected local DEM byte length');
  // Explicitly read the archived little-endian format rather than assuming the
  // host typed-array byte order. These are existing source samples, not new DEM.
  let dem = new Float32Array(257 * 257);
  const view = new DataView(raw);
  for (let i = 0; i < dem.length; i++) {
    dem[i] = view.getFloat32(i * 4, true);
    if (!Number.isFinite(dem[i])) throw new Error('Local DEM contains a non-finite elevation');
  }

  const tilingScheme = new C.WebMercatorTilingScheme();
  const availability = new C.TileAvailability(tilingScheme, MAX_RENDER_LEVEL);
  for (let level = 0; level <= MAX_LEVEL; level++) availability.addAvailableTileRange(level, 0, 0, 2 ** level - 1, 2 ** level - 1);
  // Cesium chooses imagery detail from terrain-tile detail. Only these verified
  // local windows may subdivide further for orthophoto texels. Heights remain
  // bilinear samples of the same level-14 source, with no claimed new accuracy.
  const detailRanges=new Map();
  for(let level=MAX_LEVEL+1;level<=MAX_RENDER_LEVEL;level++){
    const factor=2**(level-16),ranges=DETAIL_WINDOWS.filter(window=>level<=window.source.maximumLevel).map(({tileWindow:[west,north,east,south]})=>[Math.floor(west*factor),Math.floor(north*factor),Math.ceil(east*factor)-1,Math.ceil(south*factor)-1]);
    detailRanges.set(level,ranges);for(const [west,north,east,south] of ranges)availability.addAvailableTileRange(level,west,north,east,south);
  }
  const orbitLevels = new Map(), sourceAbort = new AbortController();
  const archive = createElevationArchive(root, sourceAbort.signal);
  const survey=createWorldLocalSurvey(root,sourceAbort.signal);
  const massif=createMassifElevation(root,sourceAbort.signal);
  const imageCache = new Map(), decodedCache = new Map(), geometryCache = new Map(), queue = [];
  const stats = {
    requested: 0, loaded: 0, failed: 0, bytes: 0, geometryRequested: 0,
    geometryLoaded: 0, maxLevel: 0, networkActive: 0, networkQueued: 0,
    geometryInFlight: 0, sourceCacheEntries: 0, geometryCacheEntries: 0,
    archiveGeometryLoaded: 0, orbitGeometryLoaded: 0, localDemBytes: raw.byteLength, lastError: '', disposed: false,
  };
  let active = 0, geometryInFlight = 0, disposed = false, statsTimer = null, lastStatsTime = 0;
  let sourceConcurrency=4,geometryConcurrency=8;
  function syncStats() {
    stats.networkActive = active;
    stats.networkQueued = queue.length;
    stats.geometryInFlight = geometryInFlight;
    stats.sourceCacheEntries = imageCache.size;
    stats.geometryCacheEntries = geometryCache.size;
  }
  function emitStats() {
    statsTimer = null;
    syncStats();
    if (disposed || typeof onStats !== 'function') return;
    lastStatsTime = Date.now();
    // An observer must not turn a successful data request into a terrain failure.
    try { onStats({ ...stats }); } catch { /* The observer owns its errors. */ }
  }
  function notifyStats() {
    syncStats();
    if (disposed || typeof onStats !== 'function' || statsTimer !== null) return;
    const wait = 250 - (Date.now() - lastStatsTime);
    if (wait <= 0) emitStats();
    else statsTimer = setTimeout(emitStats, wait);
  }
  function trim(cache, limit) {
    while (cache.size > limit) { const key=cache.keys().next().value;cache.delete(key);if(cache===imageCache)decodedCache.delete(key); }
    syncStats();
  }
  function runQueue() {
    while (!disposed && active < sourceConcurrency && queue.length) {
      const job = queue.shift();
      active++;
      job.fn().then(job.resolve, job.reject).finally(() => {
        active--;
        runQueue();
        notifyStats();
      });
    }
    syncStats();
  }
  const limited = fn => new Promise((resolve, reject) => {
    if (disposed) { reject(disposedError()); return; }
    queue.push({ fn, resolve, reject });
    runQueue();
  });

  function sourceKey(level, x, y) {
    const n = 2 ** level;
    x = (x % n + n) % n;
    y = Math.max(0, Math.min(n - 1, y));
    return `${level}/${x}/${y}`;
  }
  function getImage(level, x, y) {
    if (disposed) return Promise.reject(disposedError());
    const key = sourceKey(level,x,y);
    if (imageCache.has(key)) return imageCache.get(key);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return Promise.reject(Object.assign(new Error('Terrain offline'), { name: 'AbortError' }));
    }
    const job = limited(async () => {
      if (disposed) throw disposedError();
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        throw Object.assign(new Error('Terrain offline'), { name: 'AbortError' });
      }
      stats.requested++;
      const request=new AbortController(), cancel=()=>request.abort();
      sourceAbort.signal.addEventListener('abort',cancel,{once:true});
      const timer=setTimeout(cancel,2500);
      let blob;
      try{
        const response=await fetch(`${TERRARIUM}/${key}.png`,{signal:request.signal});
        if(!response.ok)throw Error(`Terrarium ${key}: HTTP ${response.status}`);
        blob=await response.blob();
      }finally{clearTimeout(timer);sourceAbort.signal.removeEventListener('abort',cancel);}
      if(disposed)throw disposedError();
      stats.bytes += blob.size;
      if (disposed) throw disposedError();
      const bitmap = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      let pixels;
      try {
        if (disposed) throw disposedError();
        const canvas = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(256, 256) : document.createElement('canvas');
        canvas.width = canvas.height = 256;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) throw new Error('Terrarium decoding requires a 2D canvas');
        context.drawImage(bitmap, 0, 0);
        pixels = context.getImageData(0, 0, 256, 256).data;
      } finally { bitmap.close?.(); }
      if(imageCache.has(key))decodedCache.set(key,pixels);
      stats.loaded++;
      notifyStats();
      return pixels;
    }).catch(error => {
      if (imageCache.get(key) === job) imageCache.delete(key);
      if (error.name !== 'AbortError') { stats.failed++; stats.lastError = error.message; }
      notifyStats();
      throw error;
    });
    imageCache.set(key, job);
    trim(imageCache, SOURCE_CACHE_LIMIT);
    return job;
  }

  function sampleLegacyLocal(lon, lat) {
    if (disposed || !Number.isFinite(lon) || !Number.isFinite(lat)) return undefined;
    const x = (lon - 86.89) * R * Math.cos(28 * DEG) * DEG, z = (28 - lat) * R * DEG;
    const col = (x + 7854.3542743960825) / 72.86754453785497, row = (z + 7227.680215179781) / 52.12269385946898;
    if (col < 0 || col > 256 || row < 0 || row > 256) return undefined;
    const i = Math.min(255, Math.floor(col)), j = Math.min(255, Math.floor(row)), u = col - i, v = row - j;
    return (dem[j * 257 + i] * (1 - u) + dem[j * 257 + i + 1] * u) * (1 - v)
      + (dem[(j + 1) * 257 + i] * (1 - u) + dem[(j + 1) * 257 + i + 1] * u) * v;
  }
  function sampleLocal(lon,lat){return massif.sample(lon,lat)?.height??sampleLegacyLocal(lon,lat);}
  function blendLocal(height, lon, lat) {
    const regional=massif.sample(lon,lat);
    if(regional)return height+(regional.height-height)*regional.weight;
    const local = sampleLegacyLocal(lon, lat);
    if (local === undefined) return survey.blend(height,lon,lat);
    const edge = Math.min((lon - 86.81) * R * Math.cos(28 * DEG) * DEG, (87 - lon) * R * Math.cos(28 * DEG) * DEG,
      (lat - 27.945) * R * DEG, (28.065 - lat) * R * DEG);
    return height + (local - height) * smooth(edge / 1200);
  }
  const getBlocks = (level, x, y) => Promise.all([
    getImage(level, x, y), getImage(level, x + 1, y),
    getImage(level, x, y + 1), getImage(level, x + 1, y + 1),
  ]);
  function decodePixel(blocks, sx, sy, sourceY, tileCount) {
    // Horizontal coordinates wrap at the dateline. At the southern Mercator
    // boundary there is no next row: retain the last real source pixel instead
    // of incorrectly wrapping to the top row of the same tile.
    const py = sourceY === tileCount - 1 ? Math.min(sy, 255) : sy;
    const block = (py >= 256 ? 2 : 0) + (sx >= 256 ? 1 : 0);
    const index = ((py % 256) * 256 + (sx % 256)) * 4, pixels = blocks[block];
    return pixels[index] * 256 + pixels[index + 1] + pixels[index + 2] / 256 - 32768;
  }
  function sampleBlocks(blocks, pixelX, pixelY, sourceY, tileCount) {
    const ix = Math.floor(pixelX), iy = Math.floor(pixelY), fx = pixelX - ix, fy = pixelY - iy;
    const a = decodePixel(blocks, ix, iy, sourceY, tileCount) * (1 - fx) + decodePixel(blocks, ix + 1, iy, sourceY, tileCount) * fx;
    const b = decodePixel(blocks, ix, iy + 1, sourceY, tileCount) * (1 - fx) + decodePixel(blocks, ix + 1, iy + 1, sourceY, tileCount) * fx;
    return a * (1 - fy) + b * fy;
  }

  function sourcePosition(lon,lat,level){
    const wrappedLon = ((lon + 180) % 360 + 360) % 360 - 180, n = 2 ** level;
    const tileX = (wrappedLon + 180) / 360 * n;
    const tileY = Math.max(0, Math.min(n, (1 - Math.asinh(Math.tan(lat * DEG)) / Math.PI) / 2 * n));
    const x = Math.min(n - 1, Math.floor(tileX)), y = Math.min(n - 1, Math.floor(tileY));
    return {wrappedLon,n,tileX,tileY,x,y};
  }
  /** Samples the source pixels directly, independently of the 65² render mesh. */
  async function sampleHeight(lon, lat, { level = 12 } = {}) {
    if (disposed) throw disposedError();
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) throw new TypeError('Finite longitude and latitude are required');
    if (Math.abs(lat) > MAX_LATITUDE) throw new RangeError(`No Terrarium coverage beyond ±${MAX_LATITUDE}° latitude`);
    if (!Number.isInteger(level) || level < 0 || level > MAX_LEVEL) throw new RangeError(`Terrain source level must be 0–${MAX_LEVEL}`);
    const {wrappedLon,n,tileX,tileY,x,y}=sourcePosition(lon,lat,level);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const cached = sampleCachedHeight(lon, lat);
      if (Number.isFinite(cached)) return cached;
      const fallback = await archive.cameraHeight(lon, lat, Math.min(level, 8));
      return blendLocal(Number.isFinite(fallback) ? fallback : 0, wrappedLon, lat);
    }
    const px = (tileX - x) * 256, py = (tileY - y) * 256;
    const east = px >= 255, south = py >= 255 && y < n - 1;
    const blocks = await Promise.all([getImage(level,x,y), east && getImage(level,x+1,y),
      south && getImage(level,x,y+1), east && south && getImage(level,x+1,y+1)]);
    if (disposed) throw disposedError();
    const height = sampleBlocks(blocks, px, py, y, n);
    return blendLocal(height, wrappedLon, lat);
  }
  // Read existing decoded source samples while the render mesh changes LOD.
  // No request, synthetic height or extra raster copy; ownership/eviction is
  // exactly the source cache's. Unknown remains undefined.
  function sampleCachedHeight(lon,lat){
    if(disposed||!Number.isFinite(lon)||!Number.isFinite(lat)||Math.abs(lat)>MAX_LATITUDE)return undefined;
    for(let level=MAX_LEVEL;level>=0;level--){
      const {wrappedLon,n,tileX,tileY,x,y}=sourcePosition(lon,lat,level);
      const blocks=[[x,y],[x+1,y],[x,y+1],[x+1,y+1]].map(([sx,sy])=>decodedCache.get(sourceKey(level,sx,sy)));
      if(blocks.every(Boolean))return blendLocal(sampleBlocks(blocks,(tileX-x)*256,(tileY-y)*256,y,n),wrappedLon,lat);
    }
    return undefined;
  }
  function validTile(x, y, level) {
    return Number.isInteger(level) && level >= 0 && level <= MAX_RENDER_LEVEL
      && Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < 2 ** level && y < 2 ** level
      && (level<=MAX_LEVEL||detailRanges.get(level).some(([west,north,east,south])=>x>=west&&x<=east&&y>=north&&y<=south));
  }
  function instantiateTerrain(heights, level, x, y) {
    if (disposed) throw disposedError();
    // Cesium consumes HeightmapTerrainData._buffer when it creates a mesh.
    // Cache immutable source samples, never a mutable SDK terrain instance.
    const childTileMask=level<MAX_LEVEL?15:[[0,1,1],[1,1,2],[0,0,4],[1,0,8]].reduce((mask,[dx,dy,bit])=>validTile(x*2+dx,y*2+dy,level+1)?mask|bit:mask,0);
    return new C.HeightmapTerrainData({ buffer: heights.slice(), width: WIDTH, height: WIDTH, childTileMask });
  }
  // Orbit packs keep exactly the every-fourth source pixel used by the
  // original 65x65 mesh. These vertices are not fine collision samples.
  function orbitLevel(level) {
    if (!orbitLevels.has(level)) {
      const span = (WIDTH - 1) * 2 ** level;
      const job = fetch(new URL(`world/orbit/terrain-${level}.rgb`, root), {signal:sourceAbort.signal})
        .then(async response => {
          if (!response.ok) throw new Error(`Orbit terrain HTTP ${response.status}`);
          const pixels = new Uint8Array(await response.arrayBuffer());
          if (pixels.length !== span * (span + 1) * 3) throw new Error('Invalid orbit terrain length');
          return pixels;
        }).catch(error => { orbitLevels.delete(level); throw error; });
      orbitLevels.set(level, job);
    }
    return orbitLevels.get(level);
  }
  async function orbitGeometry(level, x, y) {
    const pixels = await orbitLevel(level);
    if (disposed) throw disposedError();
    const n = 2 ** level, step = WIDTH - 1, span = step * n;
    const out = new Float32Array(WIDTH * WIDTH);
    for (let row = 0; row < WIDTH; row++) {
      const gy = y * step + row, lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * gy / span))) / DEG;
      for (let col = 0; col < WIDTH; col++) {
        const gx = x * step + col, i = (gy * span + gx % span) * 3;
        const height = pixels[i] * 256 + pixels[i + 1] + pixels[i + 2] / 256 - 32768;
        out[row * WIDTH + col] = blendLocal(height, gx / span * 360 - 180, lat);
      }
    }
    stats.orbitGeometryLoaded++;
    return out;
  }
  // Outside installed sites, all children share the outcome of one source request.
  // A late/missing optional patch cannot change a border. Its measured residual
  // tapers to the parent field at the edges, where neighbours may lack data.
  const remoteGrids=new Map(), acceptedRemote=new Set(), unavailableRemote=new Set();
  function remoteGrid(level,x,y) {
    if(typeof navigator!=='undefined'&&navigator.onLine===false)return null;
    const key=sourceKey(level,x,y);
    if(unavailableRemote.has(key))return null;
    const cached=remoteGrids.get(key);
    if(cached){remoteGrids.delete(key);remoteGrids.set(key,cached);return cached;}
    if(!acceptedRemote.has(key)&&queue.length>=geometryConcurrency*2){
      unavailableRemote.add(key);return null;
    }
    const count=level===8?65:129,span=count-1;
    const source=getBlocks(level,x,y).then(blocks=>{
      if(disposed)throw disposedError();
      if(unavailableRemote.has(key))return null;
      const samples=new Float32Array(count*count);
      for(let j=0;j<count;j++)for(let i=0;i<count;i++)
        samples[j*count+i]=sampleBlocks(blocks,i/span*256,j/span*256,y,2**level);
      return {samples,count};
    });
    // Availability is decided once per source, never once per render tile.
    // If a previously accepted patch was evicted, retry its real source.
    let timer;
    const job=(acceptedRemote.has(key)?source:Promise.race([source,new Promise(resolve=>{
      timer=setTimeout(()=>resolve(null),1200);
    })])).then(result=>{
      if(result)acceptedRemote.add(key);else unavailableRemote.add(key);
      return result;
    }).catch(error=>{
      if(disposed||acceptedRemote.has(key)){remoteGrids.delete(key);throw error;}
      unavailableRemote.add(key);return null;
    }).finally(()=>clearTimeout(timer));
    remoteGrids.set(key,job);
    // Retain in-flight promises. Evict only an already accepted/declined source.
    if(remoteGrids.size>96)for(const old of remoteGrids.keys()){
      if(acceptedRemote.has(old)||unavailableRemote.has(old)){remoteGrids.delete(old);break;}
    }
    return job;
  }
  async function offsiteGeometry(x,y,level){
    const layers=[8,12,14].filter(z=>z<=level);
    const entries=await Promise.all(layers.map(async z=>{
      const factor=2**(level-z),grid=await remoteGrid(z,Math.floor(x/factor),Math.floor(y/factor));
      return grid&&{...grid,factor};
    }));
    const base=await archive.geometry(x,y,level,WIDTH,h=>h);
    const active=entries.filter(Boolean),n=2**level,span=WIDTH-1;
    for(let row=0;row<WIDTH;row++){
      const v=row/span,lat=Math.atan(Math.sinh(Math.PI*(1-2*(y+v)/n)))/DEG;
      for(let col=0;col<WIDTH;col++){
        const u=col/span;let h=base[row*WIDTH+col];
        for(const {samples,count,factor} of active){
          const sx=(x%factor+u)/factor,sy=(y%factor+v)/factor;
          const edge=smooth(Math.min(sx,1-sx,sy,1-sy)*(count-1)/3);
          if(edge<=0)continue;
          const xx=sx*(count-1),yy=sy*(count-1),i=Math.min(count-2,Math.floor(xx)),j=Math.min(count-2,Math.floor(yy));
          const dx=xx-i,dy=yy-j,k=j*count+i;
          const fine=(samples[k]*(1-dx)+samples[k+1]*dx)*(1-dy)+(samples[k+count]*(1-dx)+samples[k+count+1]*dx)*dy;
          h+=(fine-h)*edge;
        }
        base[row*WIDTH+col]=blendLocal(h,(x+u)/n*360-180,lat);
      }
    }
    return base;
  }
  function requestTileGeometry(x, y, level) {
    if (disposed || !validTile(x, y, level)) return undefined;
    const key = `${level}/${x}/${y}`;
    if (geometryCache.has(key)) return geometryCache.get(key).then(heights => instantiateTerrain(heights, level, x, y));
    // Cesium retries an undefined response under its normal throttling contract.
    if (geometryInFlight >= geometryConcurrency) return undefined;
    geometryInFlight++;
    stats.geometryRequested++;
    const job = (async () => {
      await survey.ready(x,y,level);
      if(level>=8&&massif.near(x,y,level))await massif.load();
      if (level <= 2) {
        try { return await orbitGeometry(level, x, y); }
        catch (error) { if (disposed) throw error; } // Missing pack uses the original online source.
      }
      // A registered site has one installed elevation field at every zoom.
      // Requests on the two sides of a shared border must never race the network.
      const source=archiveForTile(x,y,level);
      const installed=async()=>{
        const heights=await archive.geometry(x,y,level,WIDTH,blendLocal);
        if(disposed)throw disposedError();
        stats.archiveGeometryLoaded++;return heights;
      };
      if(level<=7 || source?.level>=8)return installed();
      return offsiteGeometry(x,y,level);
    })().then(out => {
      stats.geometryLoaded++;
      stats.maxLevel = Math.max(stats.maxLevel, level);
      notifyStats();
      return out;
    }).catch(error => {
      // Rejected promises must never poison a future retry. Cesium itself reports
      // these rejections through errorEvent, avoiding duplicate error events.
      if (geometryCache.get(key) === job) geometryCache.delete(key);
      throw error;
    }).finally(() => { geometryInFlight--; notifyStats(); });
    geometryCache.set(key, job);
    trim(geometryCache, GEOMETRY_CACHE_LIMIT);
    return job.then(heights => instantiateTerrain(heights, level, x, y));
  }
  function dispose() {
    if (disposed) return;
    disposed = stats.disposed = true;
    if (statsTimer !== null) clearTimeout(statsTimer);
    statsTimer = null;
    // Already-started requests may finish; their results are discarded. Pending
    // work is rejected now, and no new network work is started after disposal.
    for (const job of queue.splice(0)) job.reject(disposedError());
    sourceAbort.abort();
    archive.dispose();
    orbitLevels.clear();
    remoteGrids.clear();acceptedRemote.clear();unavailableRemote.clear();
    imageCache.clear();
    decodedCache.clear();
    geometryCache.clear();
    dem = null;
    syncStats();
  }
  const geometricError = C.TerrainProvider.getEstimatedLevelZeroGeometricErrorForAHeightmap(C.Ellipsoid.WGS84, WIDTH, 1);
  const provider = {
    errorEvent: new C.Event(),
    credit: new C.Credit('Mapzen Terrain Tiles / USGS / NASA / NOAA; Paris: IGN RGE ALTI, Licence Ouverte 2.0; local Everest DEM ODbL 1.0'),
    tilingScheme, availability, hasWaterMask: false, hasVertexNormals: false,
    getLevelMaximumGeometricError: level => geometricError / 2 ** level,
    getTileDataAvailable: (x, y, level) => !disposed && validTile(x, y, level),
    loadTileDataAvailability: () => undefined,
    requestTileGeometry, sampleLocal, sampleHeight, sampleCachedHeight, stats, dispose,
    async navigationHeight(lon,lat,minimumLevel=8){
      const base=await archive.cameraHeight(lon,lat,minimumLevel);
      if(!Number.isFinite(base))return base;
      const t=sourcePosition(lon,lat,12);
      await survey.ready(t.x,t.y,12);
      return survey.blend(base,lon,lat);
    },
    cachedNavigationHeight(lon,lat){
      const base=archive.cachedCameraHeight(lon,lat);
      return Number.isFinite(base)?survey.blend(base,lon,lat):base;
    },
    setWorkBudget({sourceConcurrency:source=4,geometryConcurrency:geometry=8}={}){sourceConcurrency=Math.max(1,Math.min(6,source));geometryConcurrency=Math.max(1,Math.min(12,geometry));runQueue();},
    description: DESCRIPTION+'; render-only subdivisions in registered aerial imagery windows use the same source samples', sourceDescription: DESCRIPTION,
  };
  notifyStats();
  return provider;
}
