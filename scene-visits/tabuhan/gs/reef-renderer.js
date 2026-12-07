import * as THREE from 'three';
import {createResidentLayer} from './resident.js';
import {CAUSTIC_GLSL, getCausticAtlas} from '../water-optics.js';
import {OCEAN_COLUMN_GLSL} from '../water-column.js';

const PAGE = 65536;
const DEFAULT_MANIFEST = new URL('./manifest.json', import.meta.url);
const GLSL_WATER = `
uniform mat4 reefCameraWorld;
uniform bool reefWaterEnabled;
uniform bool reefCausticsEnabled;
uniform bool photoBaked;
uniform float reefTime;
uniform float reefWaterZ;
` + CAUSTIC_GLSL + OCEAN_COLUMN_GLSL;

export async function createReefRenderer(canvas, {
  onStatus = () => {},
  manifestUrl = DEFAULT_MANIFEST,
  splatBudget,
  pageBudget,
  residentPreview = true,
  streamMode = false,
} = {}) {
  const photoBaked = true;
  const skipThroughWaterOnSplats = true; // Probe 09: photo-baked 3DGS never multiplies near-field water absorption twice
  const url = new URL(manifestUrl, location.href);
  const manifest = streamMode
    ? { tiles: [], detailManifest: url.href }
    : await fetch(url, {cache:'no-cache'}).then(response => {
        if (!response.ok) throw new Error('Gaussian manifest HTTP '+response.status);
        return response.json();
      });
  const detailUrl = manifest.tiles.length ? url : manifest.detailManifest && new URL(manifest.detailManifest, url);
  const detailManifest = streamMode
    ? null
    : (manifest.tiles.length ? Promise.resolve(manifest) :
      detailUrl ? fetch(detailUrl).then(response => response.ok ? response.json() : null).catch(() => null) : Promise.resolve(null));
  const renderer = new THREE.WebGLRenderer({canvas, alpha:true, antialias:false, powerPreference:'high-performance'});
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58,1,.03,95);
  const target = new THREE.Vector3();
  const handheld = matchMedia('(pointer:coarse)').matches && navigator.maxTouchPoints>0;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, streamMode ? 1.15 : (handheld ? 1.15 : 1.25)));
  const budget = splatBudget ?? (streamMode ? 180000 : (handheld ? 260000 : 620000));
  const viewVolume = new THREE.Frustum();
  const projectionView = new THREE.Matrix4();
  let activeTiles=0;
  const uniforms = {
    reefCameraWorld:{value:camera.matrixWorld},
    reefWaterEnabled:{value:true},
    reefCausticsEnabled:{value:false},
    reefAbsorptionEnabled:{value:true},
    reefFogEnabled:{value:true},
    reefCaptureRangeM:{value:5.5},
    photoBaked:{value:true},
    reefTime:{value:0},
    reefWaterZ:{value:0},
    reefCausticAtlas:{value:null},
  };
  const resident = residentPreview ? createResidentLayer(renderer,uniforms) : null;
  const coarseDone=resident?.ready.catch(error=>console.warn('Resident Gaussians:',error));
  let spark, SplatMesh, disposed=false, showWater=true, gsVisible=true, fineError=null;
  function setupSpark(SparkRenderer) {
    spark = new SparkRenderer({renderer, lodSplatCount:budget,
      maxPagedSplats:(pageBudget ?? (handheld?36:68))*PAGE, pagedExtSplats:true,
      numLodFetchers:handheld?2:3, behindFoveate:.002,coneFov0:78,coneFov:116,coneFoveate:.15,
      extraUniforms:uniforms});
    const original = spark.material.vertexShader;
    const marker='vRgba = rgba;';
    if (!original.includes(marker)) throw new Error('Spark vertex shader changed');
    spark.material.vertexShader=GLSL_WATER+'\n'+original.replace(marker,`
    if(reefWaterEnabled){
      vec3 reefWorld=(reefCameraWorld*vec4(viewCenter,1.0)).xyz;
      float rayLength=length(viewCenter);
      if(reefCausticsEnabled) rgba.rgb=reefWaterLight(rgba.rgb,reefWorld,rayLength,reefTime,reefWaterZ);
      vec3 ray=normalize(mat3(reefCameraWorld)*viewCenter);
      // Photo-baked 3DGS: skip near-field water absorption inside reefCaptureRangeM (5.5m)
      if(!photoBaked||rayLength>reefCaptureRangeM) rgba.rgb=throughWater(rgba.rgb,rayLength,ray);
    }
    vRgba=rgba;`);
    spark.material.needsUpdate=true;
    scene.add(spark);
  }
  const atlas=getCausticAtlas(THREE);
  uniforms.reefCausticAtlas.value=atlas;
  const tiles=new Map();
  let loadingDistant=0;
  function ensureTileMesh(tile){
    if(tile.mesh||!SplatMesh)return tile.mesh;
    const {record}=tile;
    const mesh=new SplatMesh({url:new URL(record.url,detailUrl).href,paged:Boolean(record.paged)});
    mesh.name='Tabuhan '+record.id;
    if(record.upAxis==='Y') mesh.rotation.x=Math.PI/2;
    mesh.visible=Boolean(record.entryBlock);
    scene.add(mesh);
    tile.mesh=mesh;
    tile.loading=!record.entryBlock;
    if(!record.entryBlock)loadingDistant++;
    mesh.initialized?.then(()=>{
      if(tile.loading){tile.loading=false;loadingDistant=Math.max(0,loadingDistant-1);}
    }).catch(()=>{
      if(tile.loading){tile.loading=false;loadingDistant=Math.max(0,loadingDistant-1);}
    });
    return mesh;
  }
  function addRecords(records){
    for(const record of records) {
      if(tiles.has(record.id)) continue;
      const [left,bottom,right,top]=record.bounds;
      const [floor,ceiling]=record.zBounds??[-9,-2];
      const box=new THREE.Box3(new THREE.Vector3(left-.65,bottom-.65,floor),
        new THREE.Vector3(right+.65,top+.65,ceiling));
      const exitDistM=Number.isFinite(record.exitDistM)?record.exitDistM:12.0;
      const enterDistM=Number.isFinite(record.enterDistM)?record.enterDistM:0.85*exitDistM;
      const tile={mesh:null,record,box,center:box.getCenter(new THREE.Vector3()),enterDistM,exitDistM,active:Boolean(record.entryBlock),loading:false};
      tiles.set(record.id,tile);
      if(record.entryBlock)ensureTileMesh(tile);
    }
  }
  if(streamMode){
    // Focal-first stream: render 1.2MB resident reef first, then sharpen the 2 exact front-facing focal SPZ tiles!
    coarseDone?.then(()=>{
      if(disposed)return;
      setTimeout(async()=>{
        if(disposed)return;
        try{
          const detail=await fetch(url,{cache:'force-cache'}).then(r=>r.ok?r.json():null);
          if(disposed||!detail?.tiles?.length)return;
          const module=await import('./vendor/spark.module.min.js');
          if(disposed)return;
          SplatMesh=module.SplatMesh;
          setupSpark(module.SparkRenderer);
          const focalIds=new Set(['tile_-2_-1','tile_-2_0']);
          const focalTiles=detail.tiles.filter(t=>focalIds.has(t.id));
          addRecords(focalTiles.length?focalTiles:detail.tiles.filter(t=>t.entryBlock).slice(0,2));
        }catch(error){fineError=error.message;}
      },120);
    });
  }else{
    detailManifest?.then(async detail=>{
      if(disposed||!detail?.tiles.length)return;
      const [module]=await Promise.all([import('./vendor/spark.module.min.js'),coarseDone]);
      if(disposed)return;
      SplatMesh=module.SplatMesh;
      setupSpark(module.SparkRenderer);
      addRecords(detail.tiles);
    }).catch(error=>{fineError=error.message;console.error('Paged Gaussians:',error)});
  }
  let stats={},lastReport=-Infinity,baseDrawn=false,firstBase=null,firstFine=null,firstFineAt=0,settledAt=0,entryRevealed=false;
  const movingEye=new THREE.Vector3(Infinity,Infinity,Infinity),movingDir=new THREE.Vector3();
  const tileDirection=new THREE.Vector3(),viewDirection=new THREE.Vector3();
  const start=performance.now();
  function readStats(){
    const visible=spark?.activeSplats||0;
    const pager=spark?.pager;
    const pages=pager?.pageToSplatsChunk?.filter(Boolean).length??0;
    const pending=(pager?.fetchers?.length??0)+loadingDistant;
    let nonPagedLoaded=0,entryTilesTotal=0,entryTilesReady=0,distantTilesLoaded=0;
    for(const t of tiles.values()){
      const n=t.mesh?.packedSplats?.numSplats??0;
      if(!t.record.paged)nonPagedLoaded+=n;
      if(t.record.entryBlock){entryTilesTotal++;if(n>0)entryTilesReady++;}
      else if(n>0)distantTilesLoaded++;
    }
    const entryBlockReady=entryTilesTotal===0||(entryTilesReady>=entryTilesTotal&&visible>0);
    const ready=(visible>0&&entryBlockReady)||(entryTilesTotal===0&&baseDrawn);
    return {phase:!ready?'loading':!visible?'preview':pending?'streaming':'ready',ready,
      loadedSplats:pages*PAGE+nonPagedLoaded,visibleSplats:visible,pending,
      residentSplats:resident?.count??0,residentDrawn:baseDrawn,firstBaseMs:firstBase,firstFineMs:firstFine,fineError,
      progress:ready?1:0,tileCount:tiles.size,activeTiles,pages,splatBudget:budget,
      entryBlockReady,entryTilesReady,entryTilesTotal,distantTilesLoaded,
      photoBaked,skipThroughWaterOnSplats,
      message:ready?'珊瑚高斯已载入':'正在读取珊瑚高斯'};
  }
  function render(view,timeSeconds=0){
    if(disposed)return;
    if(!gsVisible){
      renderer.clear();
      return;
    }
    camera.position.fromArray(view.eye);
    camera.up.fromArray(view.up);
    target.fromArray(view.forward).add(camera.position);
    camera.lookAt(target);
    const fov=THREE.MathUtils.radToDeg(view.fovY);
    if(fov!==camera.fov||view.near!==camera.near||view.far!==camera.far){
      camera.fov=fov;camera.near=view.near??.03;camera.far=view.far??95;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    projectionView.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    viewVolume.setFromProjectionMatrix(projectionView);
    const now=performance.now();
    viewDirection.fromArray(view.forward).normalize();
    if(movingEye.distanceToSquared(camera.position)>.0016||movingDir.dot(viewDirection)<.9998){
      settledAt=now;movingEye.copy(camera.position);movingDir.copy(viewDirection);
    }
    activeTiles=0;
    const needed=[];
    for(const tile of tiles.values()){
      const {mesh,box,center,record,enterDistM,exitDistM}=tile;
      const distance=box.distanceToPoint(camera.position);
      // Probe 08 hysteresis (d_enter = 0.85 * d_exit); entry_block tiles stay resident for zero pop-in
      const withinHysteresis=record.entryBlock?true:(tile.active?distance<=exitDistM:distance<=enterDistM);
      tile.active=withinHysteresis;
      const inView=distance<2.0||(withinHysteresis&&viewVolume.intersectsBox(box));
      if(!mesh){
        if(entryRevealed&&(now-firstFineAt>1200)&&inView&&withinHysteresis&&loadingDistant<1)ensureTileMesh(tile);
        continue;
      }
      const hasRoot=!record.paged||spark?.lodIds?.get(mesh.paged)?.rootPage!==undefined||Boolean(mesh.packedSplats?.numSplats);
      mesh.visible=(inView||(!entryRevealed&&record.entryBlock))&&(!resident?.count||hasRoot||record.entryBlock);
      if(mesh.visible)activeTiles++;
      else if(inView){
        tileDirection.copy(center).sub(camera.position);
        const length=tileDirection.length()||1;
        tile.priority=distance+.12*length+2.5*(1-tileDirection.dot(viewDirection)/length);
        needed.push(tile);
      }
    }
    needed.sort((a,b)=>a.priority-b.priority);
    for(const tile of needed.slice(0,handheld?2:3)){
      if(tile.mesh){tile.mesh.visible=true;activeTiles++;}
    }
    uniforms.reefTime.value=timeSeconds;
    uniforms.reefWaterZ.value=view.waterZ??0;
    uniforms.reefWaterEnabled.value=showWater && view.water!==false;
    uniforms.reefCausticsEnabled.value=!!atlas.image?.width && view.caustics!==false;
    if(view.absorption!==undefined)uniforms.reefAbsorptionEnabled.value=!!view.absorption;
    if(view.fog!==undefined)uniforms.reefFogEnabled.value=!!view.fog;
    renderer.render(scene,camera);
    const detailed=spark?.activeSplats||0;
    if(firstFine===null&&detailed)firstFine=now-start;
    const hasEntryTiles=[...tiles.values()].some(t=>t.record.entryBlock);
    if(detailed>1000&&!entryRevealed){entryRevealed=true;firstFineAt=now;}
    const fineSettled=(hasEntryTiles&&detailed>1000)||(detailed>10000&&!needed.length&&now-settledAt>850);
    baseDrawn=!fineSettled&&!!resident?.render(camera);
    if(firstBase===null&&baseDrawn)firstBase=now-start;
    stats=readStats();
    if(now-lastReport>350){lastReport=now;onStatus(stats)}
  }
  function resize(w,h){
    renderer.setSize(w,h,false);
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
  }
  function dispose(){
    disposed=true;
    for(const {mesh} of tiles.values())mesh?.dispose?.();
    resident?.dispose();spark?.dispose();renderer.dispose();
  }
  let fullReefExpandPromise = null;
  function expandFullReef() {
    if (!streamMode || disposed) return Promise.resolve({ alreadyFull: true });
    if (fullReefExpandPromise) return fullReefExpandPromise;
    fullReefExpandPromise = (async () => {
      try {
        await coarseDone;
        if (disposed) return;
        const detail = await fetch(url, { cache: 'force-cache' }).then(r => r.ok ? r.json() : null);
        if (disposed || !detail?.tiles?.length) return;
        if (!SplatMesh || !spark) {
          const module = await import('./vendor/spark.module.min.js');
          if (disposed) return;
          SplatMesh = module.SplatMesh;
          if (!spark) setupSpark(module.SparkRenderer);
        }
        for (const record of detail.tiles) {
          if (disposed) return;
          if (tiles.has(record.id)) continue;
          addRecords([record]);
          if (record.entryBlock) {
            await new Promise((r) => setTimeout(r, 220));
          }
        }
      } catch (error) {
        fineError = error?.message || fineError;
      }
    })();
    return fullReefExpandPromise;
  }
  stats=readStats();onStatus(stats);
  return {
    THREE,scene,camera,renderer,render,resize,dispose,getStats:()=>stats,
    expandFullReef,
    setWater(v){showWater=!!v;},
    setVisible(v){gsVisible=!!v;canvas.style.opacity=gsVisible?'1':'0';},
    setProbe09({absorption,caustics,fog,gsLayer}={}){
      if(absorption!==undefined)uniforms.reefAbsorptionEnabled.value=!!absorption;
      if(caustics!==undefined)uniforms.reefCausticsEnabled.value=!!caustics&&!!atlas.image?.width;
      if(fog!==undefined)uniforms.reefFogEnabled.value=!!fog;
      if(gsLayer!==undefined){gsVisible=!!gsLayer;canvas.style.opacity=gsVisible?'1':'0';}
    },
  };
}

