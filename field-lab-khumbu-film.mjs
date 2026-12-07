import {mountRoutePlate} from './field-lab-route-plate.mjs?build=alpine-field-20261105-r5';
import routeData from './field-lab-khumbu-routes.mjs?build=alpine-field-20261105-r5';
const base = new URL('./media/icefall/', import.meta.url);
const image = new URL('poster.webp', base).href;
const movie = new URL('route.mp4', base).href;

let warmedPoster;
export function warmFilmPoster() {
  if (!warmedPoster) {
    warmedPoster = new Image();
    warmedPoster.src = image;
    warmedPoster.decode?.().catch(()=>{});
  }
}

export function filmMarkup() {
  return `<figure class="ee-history-film" data-film-state="poster">
    <div class="ee-film-frame">
      <img src="${image}" decoding="sync" width="960" height="848" alt="实景山面上的昆布路线，大本营至一号营地">
      <video playsinline preload="none" hidden aria-label="昆布冰瀑历史路线短片"></video>
      <button class="ee-film-start" type="button" aria-label="播放昆布冰瀑路线短片，22秒">
        <span class="ee-film-play" aria-hidden="true">▶</span>
        <span class="ee-film-duration" aria-hidden="true">0:22</span>
      </button>
    </div>
    <figcaption role="status" hidden>短片暂时无法播放，下方图解可查看两条线。</figcaption>
  </figure>`;
}

export function enableFilm(panel, isMuted) {
  const film = panel.querySelector('.ee-history-film');
  if (!film) return null;
  const button = film.querySelector('button');
  const icon = button.querySelector('.ee-film-play');
  const video = film.querySelector('video');
  const poster = film.querySelector('img');
  let active = true;
  const labels = {playing:['暂停短片','Ⅱ'],paused:['继续播放短片','▶'],ended:['重播短片','↻']};
  function setState(state) {
    film.dataset.filmState = state;
    if (labels[state]) {
      button.setAttribute('aria-label', labels[state][0]);
      icon.textContent = labels[state][1];
    }
  }
  function failed() {
    if (!active) return;
    setState('error');
    video.pause();
    film.querySelector('.ee-film-frame').hidden = true;
    film.querySelector('figcaption').hidden = false;
    const notes = panel.querySelector('.ee-film-notes');
    if (notes) {
      notes.open = true;
    }
  }
  function toggle() {
    if (!active || document.hidden) return;
    if (!video.paused && !video.ended) { video.pause(); return; }
    video.muted = isMuted();
    if (!video.getAttribute('src')) video.src = movie;
    if (video.ended) video.currentTime = 0;
    video.hidden = false;
    video.play().catch(error => { if (error.name !== 'AbortError') failed(); });
  }
  const events = new AbortController();
  let unmountPlate,scrollFrame=0;
  const oldFigure=panel.querySelector('.ee-film-notes .ee-route-sketch figure');
  if(oldFigure){unmountPlate=mountRoutePlate(oldFigure,routeData);oldFigure.parentElement.querySelector('dl')?.remove();}
  const notes=panel.querySelector('.ee-film-notes'),reader=panel.querySelector('.ee-story-page');
  notes?.addEventListener('toggle',()=>{
    cancelAnimationFrame(scrollFrame);
    if(notes.open)scrollFrame=requestAnimationFrame(()=>{if(reader?.isConnected&&notes.open)
      reader.scrollTop+=notes.getBoundingClientRect().top-reader.getBoundingClientRect().top;});
  },{signal:events.signal});
  const opt = {signal:events.signal};
  button.addEventListener('click',toggle,opt);
  video.addEventListener('playing',()=>{poster.hidden=true;setState('playing');},opt);
  video.addEventListener('pause',()=>{
    if (!video.ended && film.dataset.filmState!=='error') setState('paused');
  },opt);
  video.addEventListener('ended',()=>setState('ended'),opt);
  video.addEventListener('error',failed,opt);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)video.pause();},opt);
  return () => {
    active=false;
    events.abort();cancelAnimationFrame(scrollFrame);unmountPlate?.();
    video.pause();
    if (video.hasAttribute('src')) {
      video.removeAttribute('src');
      video.load();
    }
  };
}
