// The provider's published live playlist is read directly by the viewer.
let decoderPromise;
function loadDecoder() {
  if (!decoderPromise) decoderPromise = new Promise((resolve,reject) => {
    const script = document.createElement('script');
    script.src = new URL('./vendor/hls-1.6.19.light.min.js',import.meta.url).href;
    script.onload = () => resolve(window.Hls);
    script.onerror = () => {script.remove();reject(new Error('加载播放器失败'));};
    document.head.append(script);
  }).catch(e => {decoderPromise = null;throw e;});
  return decoderPromise;
}

export async function playLiveCamera(screen, camera, signal, show, unavailable) {
  const video = document.createElement('video');
  video.autoplay = true;
  video.muted = true;
  video.playsInline = true;
  video.controls = true;
  video.setAttribute('aria-label', camera.title);
  let decoder, timer, ended = false, hasPlayed = false;
  const clear = () => clearTimeout(timer);
  function dispose() {
    clear();decoder?.destroy();decoder = null;
    video.pause();video.removeAttribute('src');video.load();video.remove();
  }
  function fail() {
    if (ended || signal.aborted) return;
    ended = true;dispose();unavailable('机位暂时无信号');
  }
  function waitForFrames() {
    if (signal.aborted || ended) return;
    show(hasPlayed ? '正在恢复机位信号…' : '正在连接机位…', false);
    clear();timer = setTimeout(fail, 2500);
  }
  signal.addEventListener('abort', () => {if (!ended) {ended=true;dispose();}}, {once:true});
  const listen = (name, fn) => video.addEventListener(name,fn,{signal});
  listen('error',fail);listen('ended',fail);
  listen('waiting',waitForFrames);
  listen('playing',() => {if (!ended) {hasPlayed=true;clear();show(camera.context,false);}});
  listen('pause',() => {if (!ended && !signal.aborted && hasPlayed) {clear();show('已暂停',false);}});
  function startPlayback() {
    video.play().catch(e=>{
      if(signal.aborted||ended||e.name==='AbortError')return;
      if(e.name==='NotAllowedError'){clear();show('点播放键看现场',false);}
      else fail();
    });
  }
  screen.append(video);waitForFrames();
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    fail();
    return;
  }
  const nativeHls = Boolean(video.canPlayType('application/vnd.apple.mpegurl'));
  function startNative() {
    video.src = camera.source;
    startPlayback();
  }
  try {
    // Keep WebKit's inline HLS and AirPlay. Elsewhere MSE reads manifests as
    // playlists, avoiding native media-cache Range resumes on a changed playlist.
    if (nativeHls && (typeof video.webkitShowPlaybackTargetPicker === 'function' || !window.MediaSource)) {
      startNative();return;
    }
    const Hls=await loadDecoder();
    if(signal.aborted || ended)return;
    if(!Hls?.isSupported()){if(nativeHls)startNative();else fail();return;}
    decoder=new Hls({backBufferLength:12,maxBufferLength:15,manifestLoadingTimeOut:2500,levelLoadingTimeOut:2500,fragLoadingTimeOut:2500});
    decoder.on(Hls.Events.ERROR,(_,e)=>{
      if(!e.fatal || ended || signal.aborted)return;
      if(!hasPlayed && nativeHls){
        decoder.destroy();decoder=null;startNative();
      } else fail();
    });
    decoder.on(Hls.Events.MANIFEST_PARSED,startPlayback);
    decoder.loadSource(camera.source);decoder.attachMedia(video);
  } catch {
    if(signal.aborted || ended)return;
    if(nativeHls && !decoder)startNative();else fail();
  }
}
