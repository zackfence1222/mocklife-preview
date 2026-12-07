import {warmOrbitEntry} from './orbit-warmup.mjs';
import {getTrailCover,preferredTrail} from './national-trails.mjs';
// Ask for resources the player will use, using the same URLs and fetch modes
// as the eventual consumer. Never make a speculative request gate navigation.
function preload(path,type,priority){
 const url=new URL(path,import.meta.url).href;
 if(globalThis.performance?.getEntriesByName?.(url).some(entry=>entry.initiatorType==='img'&&entry.responseEnd>0))return;
 if(!document.head||document.head.querySelector(`link[rel="preload"][href="${url}"]`))return;
 const link=document.createElement('link');
 link.rel='preload';link.as=type;link.href=url;link.fetchPriority=priority;
 if(type==='fetch')link.crossOrigin='anonymous';
 document.head.append(link);
}
export function warmWorldBoot(){ warmOrbitEntry(); }
function preloadPreviewModule(path){
 const href=new URL(path,import.meta.url).href;
 if(document.head.querySelector(`link[rel="modulepreload"][href="${href}"]`))return;
 const link=document.createElement('link');
 link.rel='modulepreload';link.href=href;link.fetchPriority='low';
 document.head.append(link);
}
let timer,serial=0;
export function cancelPlaceWarmup(){serial++;clearTimeout(timer);}
export function warmSelectedPlace(place,{preferStill=false}={}){
 cancelPlaceWarmup();
 if(!place||typeof document==='undefined'||!document.head||document.hidden||navigator.connection?.saveData)return;
 const ticket=serial;
 // Do not download all 131 previews, or every card a user scrolls past.
 timer=setTimeout(async()=>{
  try{
   const cover=getTrailCover(preferredTrail(place.id));
   if(cover){
    if(ticket===serial&&!document.hidden)preload(cover.largePath,'image','low');
    return;
   }
   const {activityPreviewFor,previewMediaPath}=await import('./activity-preview-model.mjs?build=khumbu-field-30');
   if(ticket!==serial||document.hidden)return;
   if(place.id==='everest'){preload('./assets/photography/everest.webp','image','low');return;}
   const preview=activityPreviewFor(place);
   const item=(preferStill&&preview.panoramaStill)||preview.media||preview.atlas;
   const url=previewMediaPath(item);
   if(url)preload(url,'image','low');
   // Put the small observation controls and reading index in the module map
   // during the flight. The next tap can mount them without another import chain.
   preloadPreviewModule('./activity-preview.mjs?build=field-stories-55');
   preloadPreviewModule('./place-readings.mjs?build=v21.2-20261105-route-stories');
  }catch{/* The normal preview owns its own errors and retry action. */}
 },240);
}

// At the equipment stop the next place is known. Reuse the normal expedition URLs;
// the world, catalog and people who decline prefetch are unaffected.
export function warmKhumbuWalk(stillPreparing){
 if(document.hidden||navigator.connection?.saveData)return;
 const warm=()=>{if(document.hidden||!stillPreparing())return;
  // The 1:1 walking route uses these exact request URLs, not the old preview's ?v=k6 aliases.
  // These three lower-valley observations are the first view from base camp.
  // Warm only a committed Everest trip; browsing the globe never fetches them.
  preload('./khumbu-valley-ridges.bin.gz?build=khumbu-field-30','fetch','low');
  preload('./khumbu-historical-faces.webp?build=khumbu-field-30','fetch','low');
  preload('./khumbu-valley-observation-lite.webp?build=khumbu-field-30','fetch','low');
  preload('./assets/massif/fine.u16','fetch','low');
  preload('./assets/cwm/cwm-survey.json','fetch','low');
  preload('./assets/traverse-ground/boot-microstructure.webp?build=khumbu-field-30','fetch','low');
 };
 if(window.requestIdleCallback)window.requestIdleCallback(warm,{timeout:650});else setTimeout(warm,260);
}
