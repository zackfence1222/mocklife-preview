// This module is loaded asynchronously on a frozen page. No cache operation is
// awaited by the app, the boot preload or the world renderer.
const here=new URL(import.meta.url),build=here.searchParams.get('build');
let requestControl=()=>Promise.resolve(false);
export function waitForWorldAssetControl(){return requestControl();}
if(/^[\w.-]{1,120}$/.test(build||'')&&globalThis.isSecureContext&&'serviceWorker' in navigator){
 const worker=new URL('world-asset-cache-worker.js',here);worker.searchParams.set('build',build);
 const scope=new URL('./',here);
 const managed=w=>w&&new URL(w.scriptURL).pathname===worker.pathname;
 const box=navigator.serviceWorker;
 let settle;
 // Zero cold-load stall: if no active ServiceWorker controller is already attached,
 // let direct HTTP / field-pack proceed immediately while registering in background.
 const firstAttempt=new Promise(resolve=>{settle=resolve;});
 const timeout=setTimeout(()=>settle(false),60);
 function finish(value){clearTimeout(timeout);settle(value);}
 requestControl=()=>box.controller?.scriptURL===worker.href?Promise.resolve(true):(!box.controller?Promise.resolve(false):firstAttempt);
 function hello(w){if(managed(w))w.postMessage({type:'mocklife-world-assets/client',build});}
 box.addEventListener('message',event=>{
  if(event.data?.type==='mocklife-world-assets/build?'&&managed(event.source))event.ports[0]?.postMessage({build});
 });
 const observed=new Set();let timer=null,handle=null;
 function consider(entries){
  for(const entry of entries){
   const url=new URL(entry.name,scope);
   if(url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname+'assets/'))continue;
   // The worker consults the frozen manifest, byte budget, and HTTP cache.
   // Reserve the few bridge slots for the engine and startup terrain/imagery.
   const path=url.pathname.slice(scope.pathname.length);
   if(!/^assets\/(?:cesium\/Cesium\.js|everest-heights-v8\.bin|world\/orbit\/terrain-[012]\.rgb|world\/orbital-imagery\/(?:opening\.webp|-[12]\/\d+\/\d+\.webp))$/.test(path))continue;
   if(observed.size<20)observed.add(url.href);
  }
  if(!observed.size||timer!==null)return;
  timer=setTimeout(()=>{
   timer=null;const target=box.controller||handle?.active;
   if(!managed(target))return;
   const urls=[...observed].sort((a,b)=>Number(b.includes('/Cesium.js'))-Number(a.includes('/Cesium.js')));
   target.postMessage({type:'mocklife-world-assets/prime',build,urls:urls.slice(0,8)});
   observed.clear();
  },150);
 }
 function reconcile(){
  if(box.controller?.scriptURL===worker.href)finish(true);
  hello(box.controller||handle?.active);
  consider(performance.getEntriesByType('resource'));
 }
 hello(box.controller);
 box.addEventListener('controllerchange',reconcile);
 if(typeof PerformanceObserver==='function'){
  try{new PerformanceObserver(list=>consider(list.getEntries())).observe({type:'resource',buffered:true});}catch{}
 }
 async function register(){
  const existing=await box.getRegistration(scope);
  if(existing&&[existing.installing,existing.waiting,existing.active].some(w=>w&&!managed(w))){finish(false);return;}
  const current=[existing?.installing,existing?.waiting,existing?.active].find(w=>w?.scriptURL===worker.href);
  handle=current?existing:await box.register(worker,{scope:scope.href,updateViaCache:'none'});
  reconcile();
 }
 register().catch(()=>finish(false)); // HTTPS/private mode, WebView policy and quota may differ by client.
}
