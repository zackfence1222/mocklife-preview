// Per-view, bounded network/cache lifetime. No bulk/offline prefetching.
const abortError=()=>Object.assign(new Error('请求已取消'),{name:'AbortError'});
export function createRegionalBroker({fetcher=globalThis.fetch,resolveUrl=url=>url,maxParallel=4,maxEntries=96,maxBytes=24*1024*1024,timeoutMs=2500,onProgress=()=>{}}={}){
 const cache=new Map(),queue=[],active=new Set();let destroyed=false,paused=false;
 const stats={active:0,queued:0,peak:0,requests:0,errors:0,cancelled:0,cacheHits:0,cacheBytes:0,cacheEntries:0,downloadBytes:0};
 const report=()=>{Object.assign(stats,{active:active.size,queued:queue.length,cacheEntries:cache.size});onProgress({...stats});};
 const remember=(url,data)=>{if(data.byteLength>maxBytes)return;if(cache.has(url)){stats.cacheBytes-=cache.get(url).byteLength;cache.delete(url);}cache.set(url,data);stats.cacheBytes+=data.byteLength;while(cache.size>maxEntries||stats.cacheBytes>maxBytes){const [key,value]=cache.entries().next().value;cache.delete(key);stats.cacheBytes-=value.byteLength;}};
 function pump(){if(destroyed||paused)return;while(active.size<maxParallel&&queue.length){const task=queue.shift();if(task.signal?.aborted){task.cancel();continue;}active.add(task);stats.requests++;stats.peak=Math.max(stats.peak,active.size);report();task.run();}}
 function request(url,{signal,json=false}={}){
  if(destroyed||paused||signal?.aborted||(typeof navigator!=='undefined'&&navigator.onLine===false))return Promise.reject(abortError());
  if(cache.has(url)){const data=cache.get(url);cache.delete(url);cache.set(url,data);stats.cacheHits++;report();return Promise.resolve(json?JSON.parse(new TextDecoder().decode(data)):data.slice(0));}
  return new Promise((resolve,reject)=>{
   const controller=new AbortController();let settled=false,timer=null;
   const task={signal,controller,cancel(){if(settled)return;controller.abort();finish(abortError());},async run(){
    timer=setTimeout(()=>{controller.abort();finish(Object.assign(new Error('地图资源响应超时'),{name:'TimeoutError'}));},timeoutMs);
    try{const response=await fetcher(resolveUrl(url),{signal:controller.signal,cache:'force-cache',credentials:'omit',mode:'cors'});if(!response.ok)throw Object.assign(new Error(`地图资源暂不可用（${response.status}）`),{status:response.status,url});const data=await response.arrayBuffer();if(settled||destroyed||paused)return;const result=json?JSON.parse(new TextDecoder().decode(data)):data.slice(0);stats.downloadBytes+=data.byteLength;remember(url,data);finish(null,result);}
    catch(error){finish(error);}
   }};
   function finish(error,value){if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',task.cancel);const index=queue.indexOf(task);if(index>=0)queue.splice(index,1);active.delete(task);if(error){if(error.name==='AbortError')stats.cancelled++;else stats.errors++;reject(error);}else resolve(value);report();pump();}
   signal?.addEventListener('abort',task.cancel,{once:true});queue.push(task);report();pump();
  });
 }
 function suspend(){paused=true;for(const task of [...queue,...active])task.cancel();report();}
 return {request,stats,pause:suspend,resume(){if(destroyed)return;paused=false;pump();},destroy(){if(destroyed)return;destroyed=true;suspend();cache.clear();stats.cacheBytes=0;report();}};
}
