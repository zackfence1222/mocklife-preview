// Build-time only. Freeze the exact request bodies the world viewer may reuse.
// Only visited assets occupy CacheStorage. The entire eligible universe is
// bounded as well, so concurrent requests cannot race past the byte limit.
export const WORLD_ASSET_BUDGET = 48 * 1024 * 1024;
const MI_B = 1024 * 1024;
const priorities = [
 /^assets\/(?:cesium\/Cesium\.js|cesium\/Workers\/[\w.-]+\.js|cesium\/ThirdParty\/[\w./-]+\.wasm|everest-heights-v8\.bin)$/,
 /^assets\/world\/(?:orbit\/(?:terrain-[012]\.rgb|everest-feather\.webp|(?:eox|fiji)\/[012]\/\d+\/\d+\.jpg)|orbital-imagery\/(?:opening\.webp|(?:-[12]|0)\/\d+\/\d+\.webp)|elevation\/2\/\d+\/\d+\.i16)$/,
 /^assets\/editorial-covers\/(?:china|global|sport)\/(?![\w-]+(?:-wide|-1120|-scene)\.webp$)[\w-]+\.webp$/,
 /^assets\/(?:place-atlases\/[\w-]+\.webp|world\/places\/[\w-]+\.webp)$/,
 /^assets\/world\/orbital-imagery\/[12]\/\d+\/\d+\.webp$/,
 /^assets\/world\/elevation\/(?:8|12)\/\d+\/\d+\.i16$/,
 /^assets\/(?:photography|activity-preview(?:\/scans)?)\/[\w.-]+\.(?:jpg|webp)$/,
 /^assets\/editorial-covers\/(?:china|global|sport)\/[\w-]+\.webp$/,
];
export function stampWorldAssetWorker(source,build,files) {
 if(!/^[\w.-]{1,120}$/.test(build))throw Error('Invalid world asset release');
 const ranked=[];
 for(const file of files){
  const priority=priorities.findIndex(rule=>rule.test(file.path));
  if(priority<0||!Number.isSafeInteger(file.bytes)||file.bytes<=0||file.bytes>8*MI_B)continue;
  if(!/^[0-9a-f]{64}$/.test(file.sha256))throw Error('Missing world asset hash: '+file.path);
  ranked.push({file,priority});
 }
 ranked.sort((a,b)=>a.priority-b.priority||a.file.path.localeCompare(b.file.path,'en'));
 const assets={};let bytes=0;
 for(const {file} of ranked){
  if(bytes+file.bytes>WORLD_ASSET_BUDGET)continue;
  assets[file.path]=[file.bytes,file.sha256];bytes+=file.bytes;
 }
 const marker=/^const ASSET_INDEX = .*; \/\/ @freeze-world-assets$/gm;
 if([...source.matchAll(marker)].length!==1)throw Error('Missing or ambiguous world asset index');
 return source.replace(marker,()=>`const ASSET_INDEX = ${JSON.stringify({release:build,assets,bytes})}; // @freeze-world-assets`);
}
