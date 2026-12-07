import {MEDIA_BY_PLACE} from '../media-index.mjs?build=place-media-70';

export function filmForPlace(id) {
  if (!Object.hasOwn(MEDIA_BY_PLACE, id)) return null;
  const film = MEDIA_BY_PLACE[id];
  return !film.rightsEnd || Date.parse(film.rightsEnd)>Date.now() ? film : null;
}

// The host calls the returned close function on navigation. Each attempt releases
// its media element, pending timeout and listeners together, including after a retry.
export function openPlaceFilm(hero, film, {url, icon, trigger}) {
  // Safari on iPhone promotes this provider’s player to the system video surface.
  const phoneSafari = /iPhone/.test(navigator.userAgent) && /Version\/[\d.]+.*Safari\//.test(navigator.userAgent);
  const live = film.kind === 'live';
  const mediaName = live ? '现场' : '短片';
  const caption = (phoneSafari && film.iPhoneContext) || film.context;
  const panel = document.createElement('section');
  panel.className = 'pa-film-player';
  panel.setAttribute('aria-label', film.title);
  panel.innerHTML = '<header class="pa-film-bar"><div><strong></strong><small role="status"></small></div>' +
    '<button type="button" data-film-retry title="重新载入短片" aria-label="重新载入短片" hidden>' + icon('reload',17) + '</button>' +
    '<button type="button" data-film-close title="收起短片" aria-label="收起短片">' + icon('close',20) + '</button></header>' +
    '<div class="pa-film-screen"></div>';
  panel.querySelector('strong').textContent = film.title;
  const screen = panel.querySelector('.pa-film-screen');
  const status = panel.querySelector('[role="status"]');
  const retry = panel.querySelector('[data-film-retry]');
  const collapse = panel.querySelector('[data-film-close]');
  for (const [control,label] of [[retry,'重新载入'+mediaName],[collapse,'收起'+mediaName]]) {
    control.title=label;control.setAttribute('aria-label',label);
  }
  const session = new AbortController();
  const events = {signal: session.signal};
  let attempt = null;
  let timer;

  function release() {
    clearTimeout(timer);
    attempt?.abort();
    const video = screen.querySelector('video');
    if (video) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
    screen.replaceChildren();
  }

  function close(restoreFocus = true) {
    if (session.signal.aborted) return;
    session.abort();
    release();
    panel.remove();
    hero.classList.remove('pa-film-active');
    if (restoreFocus && trigger.isConnected) trigger.focus({preventScroll:true});
  }

  function feedback(message, canRetry) {
    clearTimeout(timer);
    status.textContent = message || caption;
    retry.hidden = !canRetry;
  }

  function showSourceUnavailable(message) {
    feedback(message, true);
    retry.textContent = '重试';
    collapse.textContent = '收起';
    const photo = hero.querySelector('.pa-hero-image');
    if (photo) {
      const cover = photo.cloneNode(false);
      cover.alt = '地点封面照片';
      screen.replaceChildren(cover);
    }
  }

  async function load() {
    release();
    const current = new AbortController();
    attempt = current;
    const mediaEvents = {signal: current.signal};
    retry.innerHTML = icon('reload',17);
    collapse.innerHTML = icon('close',20);
    if (film.player === 'live') {
      feedback('正在连接机位…', false);
      try {
        const {playLiveCamera} = await import('./live-camera.mjs?build=place-media-70');
        if (!current.signal.aborted) await playLiveCamera(screen,film,current.signal,feedback,showSourceUnavailable);
      } catch {
        if (!current.signal.aborted) showSourceUnavailable('机位暂时无信号');
      }
      return;
    }
    feedback('正在载入'+mediaName+'…', false);
    const failed = () => showSourceUnavailable(mediaName+'暂时无法载入');
    const watchLoad = () => setTimeout(() => feedback('载入较慢，可以继续等待。', true), 9000);
    if (film.player === 'embed') {
      if (!navigator.onLine) {
        showSourceUnavailable('联网后可播放这段短片。');
        return;
      }
      // A cross-origin frame can fire load even for a browser-generated error page.
      // This opaque HEAD checks connectivity only. Playback remains with NPS.
      timer = setTimeout(() => {
        current.abort();
        showSourceUnavailable('连接超时 · 地点照片');
      }, 2500);
      try {
        await fetch(film.source, {
          method:'HEAD', mode:'no-cors', cache:'no-store', credentials:'omit',
          referrerPolicy:'no-referrer', signal:current.signal
        });
      } catch {
        if (!current.signal.aborted) showSourceUnavailable('未连上片源 · 地点照片');
        return;
      }
      if (current.signal.aborted) return;
      clearTimeout(timer);
      timer = watchLoad();
      const frame = document.createElement('iframe');
      frame.title = film.title + ' · '+(film.attributionName || '来源播放器');
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      frame.allowFullscreen = true;
      frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
      // Cross-origin load includes error pages. Keep a local retry available.
      frame.addEventListener('load', () => feedback('', true), mediaEvents);
      frame.addEventListener('error', failed, mediaEvents);
      frame.src = film.source;
      screen.append(frame);
      return;
    }
    timer = watchLoad();
    const video = document.createElement('video');
    video.controls = true;
    video.playsInline = true;
    video.setAttribute('aria-label', film.title);
    video.poster = url(film.poster);
    video.addEventListener('loadeddata', () => feedback('', false), mediaEvents);
    video.addEventListener('error', failed, mediaEvents);
    video.src = url(film.source);
    screen.append(video);
    video.play().catch(error => {
      if (mediaEvents.signal.aborted || error.name === 'AbortError') return;
      if (error.name === 'NotAllowedError') feedback('点播放键开始。', false);
      else failed();
    });
  }

  collapse.addEventListener('click', () => close(), events);
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !document.fullscreenElement) {
      event.stopPropagation();
      close();
    }
  }, events);
  retry.addEventListener('click', load, events);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) close(false);
  }, events);
  if (film.player === 'live' || film.player === 'embed') {
    window.addEventListener('offline', () => {
      release();
      showSourceUnavailable(live ? '联网后可查看现场' : '联网后可播放这段短片。');
    }, events);
  }
  window.addEventListener('pagehide', () => close(false), events);
  hero.classList.add('pa-film-active');
  hero.append(panel);
  collapse.focus({preventScroll:true});
  load();
  return close;
}
