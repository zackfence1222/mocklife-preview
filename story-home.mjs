import {warmAfterCover} from './orbit-warmup.mjs';
import {locationGlobe} from './field-atlas/ui/location-globe.mjs';
import {bindPhotoZoom} from './field-atlas/ui/photo-zoom.mjs';
import {mainTabBar} from './field-atlas/design/global-editorial.mjs';
// The app owns navigation and the remembered story ID. This view owns only
// the current cover, its media, and the two temporary reading/browsing views.
import {creators,searchWords} from './interest-edition.mjs';
import {savedStory,toggleSavedStory} from './story-saves.mjs';
export const node = (tag, classes, content) => {
  const el = document.createElement(tag);
  if (classes) el.className = classes;
  if (content != null) el.textContent = content;
  return el;
};

const glyphs = {
  earth: 'earth', my: 'user-round',
  next: 'chevron-right', back: 'arrow-left', out: 'arrow-up-right',
  info: 'book-open', pin: 'map-pin', play: 'play', pause: 'pause', retry: 'rotate-ccw', select: 'sliders-horizontal',
  scene:'footprints', map:'map-pin', bookmark:'bookmark', close:'x', expand:'expand',
};
function icon(name) {
  const mark = node('span', 'icon sh-icon sh-icon-' + name);
  mark.setAttribute('aria-hidden', 'true');
  mark.style.setProperty('--icon', 'url("./assets/icons/' + glyphs[name] + '.svg")');
  return mark;
}

export function button(label, classes, action, glyph, iconOnly = false) {
  const el = node('button', 'sh-button ' + classes);
  el.type = 'button';
  if (glyph) el.append(icon(glyph));
  if (iconOnly) {
    el.setAttribute('aria-label', label);
    el.title = label;
  } else {
    el.append(node('span', null, label));
  }
  el.addEventListener('click', action);
  return el;
}

export function sceneDock(canEnter,onEnter,onMap,visitLabel) {
  const dock=node('footer','story-explore-dock');
  const action=button(canEnter?(visitLabel||'进入 3D 场景'):'看地点地图','story-explore-scene',canEnter?onEnter:onMap,canEnter?'scene':'map');
  dock.append(action);
  if(!canEnter){
    dock.dataset.mapOnly='';
    dock.append(node('span','story-explore-state','3D 暂未开放'));
  }
  return dock;
}

export function placeInfo(label,onOpen) {
  const link=button(label,'story-place-info',onOpen,'pin');
  link.append(icon('next'));
  link.setAttribute('aria-label','查看地点详情 · '+label);
  return link;
}

function safeURL(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value, document.baseURI);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

export function credit(source) {
  const url = safeURL(source?.url);
  const name = source?.name || source?.title || (url && new URL(url).hostname);
  if (!name) return null;
  if (!url) return node('span', '', name);
  const link = node('a', 'sh-link', name);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.append(icon('out'));
  return link;
}

export function picture(container, path, description, { lazy = false, position, priority = 'auto' } = {}) {
  const url = safeURL(path);
  const image = node('img', 'sh-photo');
  image.alt = description || '';
  image.decoding = 'async';
  image.loading = lazy ? 'lazy' : 'eager';
  image.fetchPriority = priority;
  image.draggable = false;
  if (typeof position === 'string' && CSS.supports('object-position', position)) {
    image.style.objectPosition = position;
  }
  const failure = node('div', 'sh-image-error');
  failure.setAttribute('role', 'status');
  function failed() {
    image.hidden = true;
    failure.replaceChildren(node('span', '', '图片暂未载入'));
    if (url) {
      failure.append(button('重试', 'sh-retry', () => {
        failure.hidden = true;
        image.hidden = false;
        image.src = url;
      }, 'retry'));
    }
    failure.hidden = false;
  }
  image.addEventListener('error', failed);
  image.addEventListener('load', () => {
    failure.hidden = true;
    image.hidden = false;
    if (image.naturalWidth < 900 && !new URL(url).pathname.endsWith('.svg')) {
      container.dataset.limitedPhoto = '';
      container.style.setProperty('--photo-width', image.naturalWidth + 'px');
      container.style.setProperty('--photo-height', image.naturalHeight + 'px');
    }
    container.dataset.shape = image.naturalWidth >= image.naturalHeight ? 'wide' : 'tall';
  });
  failure.hidden = true;
  container.append(image, failure);
  if (url) image.src = url;
  else failed();
  return image;
}

// These are the signatures of the stories. Photo and archive credits belong
// to the individual frames and are displayed separately in each reader.
export function storyAuthor(story) {
  if (story.communityAuthor) return {...story.communityAuthor, isDemo: true};
  const id = Object.hasOwn(creators, story.creator) ? story.creator : 'desk';
  return {id, name: creators[id].name, bio: creators[id].about, isDemo: id !== 'desk'};
}

function authorMark(author) {
  const mark = node('span', 'sh-author-mark', Array.from(author.name)[0]);
  mark.dataset.author = author.id;
  mark.setAttribute('aria-hidden', 'true');
  return mark;
}

export function authorSignature(story, onOpen) {
  const author = storyAuthor(story);
  const signature = button('', 'sh-signature', () => onOpen(author.id));
  signature.setAttribute('aria-label', '看' + author.name + '的作品');
  signature.replaceChildren(authorMark(author), node('span', 'sh-author-name', author.name), icon('next'));
  return signature;
}

export function samePlacePerspective(story, stories) {
  const by = storyAuthor(story).id;
  const eligible = stories.filter(other => other.placeId === story.placeId && other.id !== story.id
    && (story.communityPost || other.communityPost) && by !== storyAuthor(other).id);
  const cover = item => item.feedFrames?.[0]?.image || item.image;
  return eligible.find(other => other.communityPost && cover(other) !== cover(story))
    || eligible.find(other => cover(other) !== cover(story)) || eligible[0];
}
export function saveButton(story) {
  const control=button('收藏这篇','sh-save',()=> {toggleSavedStory(story.id);sync();},'bookmark',true);
  function sync() {
    const saved=savedStory(story.id);
    const label=saved?'取消收藏':'收藏这篇';
    control.setAttribute('aria-pressed',String(saved));
    control.setAttribute('aria-label',label);control.title=label;
  }
  sync();return control;
}

// Ocean and polar sites use a physical region when the catalogue groups them by country.
function geographicContext(place) {
  const maritime = {hawaii:'中太平洋', saolourenco:'北大西洋', svalbard:'北极', 'antarctic-peninsula':'南极洲'};
  return maritime[place.id] || place.continentName || '';
}
export function mountStoryHome(host, {
  stories, initialId, initialView, initialScroll, initialState,
  onSelect, onGlobe, onProfile, onExplore, onViewChange, onOpenWork, onEnterScene, canEnterScene, returnReader,
  onOpenAuthor, onChooseWork, returnLibrary, returnLibraryLabel, onReadRelated, returnReaderLabel,
}) {
  const root = node('section', 'story-home');
  root.setAttribute('aria-label', '寰行地点故事');
  root.tabIndex = -1;
  host.replaceChildren(root);
  const abort = new AbortController();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const savedId = initialId ?? initialState?.storyId;
  const restoredId = savedId === 'crissy-returning-tide' ? 'b-crissy-inlet' : savedId;
  const found = stories.findIndex(item => item.id === restoredId);
  let index = Math.max(0, found);
  let view = 'cover';
  let announcedView = null;
  function notifyView() {
    if (announcedView === view) return;
    announcedView = view;
    onViewChange?.(view);
  }
  const presentations = new WeakMap();
  const memories = new Map();
  if (found >= 0 && initialState?.media) {
    const saved = initialState.media;
    memories.set(stories[found].id, {frame: Number(saved.frame) || 0, offered: !!saved.offered,
      ended: !!saved.ended, time: Number.isFinite(saved.time) ? Math.max(0, saved.time) : 0});
  }
  let activeVideo = null;
  let filmTimer = 0;
  let foreground = true;
  let pointer = null;
  let deck = null;
  let suppressedClickUntil = 0;
  let settleAnimation = null;
  let wheelTimer = 0;
  let wheelDelta = 0;
  let lastWheel = -Infinity;
  let wheelUsed = false;
  let category = initialState?.category && stories.some(item => item.category === initialState.category) ? initialState.category : null;
  let query = typeof initialState?.query === 'string' ? initialState.query : '';
  const authors = new Map(stories.map(story => {
    const author = storyAuthor(story);
    return [author.id, author];
  }));
  let author = authors.has(initialState?.author) ? initialState.author : null;
  let beforeAuthor = null;
  let savedOnly = Boolean(initialState?.savedOnly);
  let cancelRestore = null;
  let thumbnailObserver = null;
  let destroyed = false;

  function stopVideo() {
    if (!activeVideo) return;
    const video = activeVideo;
    activeVideo = null;
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.remove();
  }

  function begin(name) {
    cancelRestore?.();
    thumbnailObserver?.disconnect();
    thumbnailObserver = null;
    activePresentation()?.leave();
    clearTimeout(filmTimer);
    stopVideo();
    resetMotion();
    deck = null;
    view = name;
    root.dataset.view = name;
    root.replaceChildren();
  }

  function activePresentation() {
    return deck && presentations.get(deck.cards.get(index));
  }

  function allowedToPlay() {
    return deck && foreground && !document.hidden && !deck.viewport.hasAttribute('data-moving');
  }

  function scheduleFilm() {
    clearTimeout(filmTimer);
    if (!allowedToPlay() || reduced.matches || navigator.connection?.saveData) return;
    const current = activePresentation();
    if (!current?.mayStart()) return;
    filmTimer = setTimeout(() => {
      if (allowedToPlay() && current === activePresentation() && current.mayStart()) current.play();
    }, 230);
  }

  function suspendFilm() {
    clearTimeout(filmTimer);
    activePresentation()?.suspend();
  }

  function coverCard(cardIndex) {
    const story = stories[cardIndex];
    const stage = node('div', 'sh-stage');
    stage.toggleAttribute('data-edition', Boolean(story.articleCaptions) && !story.newPhotoNote);
    stage.toggleAttribute('data-photo-note', Boolean(story.newPhotoNote));
    stage.toggleAttribute('data-interest-edition',story.editionKind==='interest');
    // The photographer's image includes these subjects with room to crop on either side.
    stage.toggleAttribute('data-focal-photo',['a-totem-family','c-still-water','riffelsee-two-mountain-outlines'].includes(story.id));
    const frame = node('figure', 'sh-frame');
    const copy = node('div', 'sh-cover-copy');
    const byline = node('div','sh-cover-byline');
    const locator = node('figure', 'sh-location-inset');
    let locatedPlace = null;
    const place = node('p', 'sh-location');
    const locationName = node('span', '', story.placeName);
    place.append(icon('pin'), locationName);
    const title = node('h1', 'sh-cover-title');
    title.tabIndex = -1;
    const actions = node('div', 'sh-cover-actions');
    const frames = story.feedFrames?.length ? story.feedFrames : [
      {image: story.image, imageAlt: story.imageAlt, text: story.title, position: story.imagePosition}
    ];
    const film = story.feedFilm === true && safeURL(story.video);
    stage.toggleAttribute('data-cover-film',Boolean(film));
    stage.toggleAttribute('data-captioned', Boolean(film && story.filmCaptioned));
    let memory = memories.get(story.id);
    if (!memory) {
      memory = {frame: 0, offered: false, ended: false, time: 0};
      memories.set(story.id, memory);
    }
    let displayed = film ? 0 : Math.max(0, Math.min(frames.length - 1, memory.frame));
    let requested = displayed;
    let shot = null;
    let pending = null;
    let resume = false;
    let playingRequested = false;
    let movie = null;
    let toggle = null;
    let frameCounter = null;
    let previousFrame = null;
    let followingFrame = null;
    let frameRetry = null;
    const message = node('span', 'sh-film-status');
    message.setAttribute('role', 'status');

    const visitLabel = '看故事';
    const detail = button(visitLabel, 'sh-visit', () => {
      if (story.editionKind === 'interest') onOpenWork(story);
      else openReader();
    }, 'info');

    function caption(i) {
      const point = frames[i].coverPlace || story.coverPlace;
      if (point !== locatedPlace) {
        locatedPlace = point;
        const globe = locationGlobe(point);
        locator.replaceChildren();
        locator.hidden = !globe;
        if (globe) {
          locator.dataset.placeId = point.id;
          const position = button('在世界定位'+(point.shortName||point.name||story.placeName), 'sh-locate', () => onGlobe(point.id), null, true);
          position.innerHTML = globe;
          locator.append(position);
          const scope = geographicContext(point);
          if (scope) locator.append(node('figcaption', '', scope));
        }
      }
      stage.style.setProperty('--interest-focus',frames[i].position || story.imagePosition || '50% 50%');
      detail.setAttribute('aria-label', visitLabel+' · '+story.title);
      title.textContent = story.title;
      if (story.articleCaptions) {
        const scope = frames[i].image?.endsWith('.svg') ? '编辑示意' : i===0 && !story.photoLead ? '地点环境' : '';
        locationName.textContent = frames[i].frameLabel || [story.placeName, scope].filter(Boolean).join(' · ');
      }
      if(frameCounter) {
        frameCounter.textContent=(i+1)+' / '+frames.length;
        previousFrame.disabled=i===0;
        followingFrame.disabled=i===frames.length-1;
      }
    }

    function showFrame(i, initial = false) {
      if (i < 0 || i >= frames.length) return;
      if (!initial && i === requested) return;
      requested = i;
      pending?.remove();
      pending = null;
      if(frameRetry)frameRetry.hidden=true;
      if (!initial && i === displayed) return;
      const data = frames[i];
      const layer = node('div', 'sh-shot');
      if (story.articleCaptions && !story.newPhotoNote) layer.dataset.editorial = 'true';
      if (data.image?.endsWith('.svg')) layer.dataset.plate = 'true';
      frame.prepend(layer);
      const image = picture(layer, data.image || story.image, data.imageAlt || story.imageAlt || story.placeName, {
        position: data.position || (i === 0 ? story.imagePosition : null), priority: cardIndex === index ? 'high' : 'low'
      });
      if (initial) {
        if (cardIndex === index) warmAfterCover(image, abort.signal);
        shot = layer;
        caption(i);
        image.addEventListener('load', () => setFrameShape(image,layer), {once: true});
        return;
      }
      layer.setAttribute('aria-hidden','true');
      pending = layer;
      // Keep the current photo and its caption together until the next
      // photograph can be painted, including during a slow decode.
      image.addEventListener('error', () => {
        if (pending !== layer) return;
        pending.remove();
        pending=null;
        requested=displayed;
        frameRetry.hidden=false;
        frameRetry.onclick=()=>showFrame(i);
      });
      image.addEventListener('load', async () => {
        if (image.decode) {
          try { await image.decode(); } catch { if (!image.naturalWidth) return; }
        }
        if (pending !== layer) return;
        const previous=shot, direction=Math.sign(i-displayed);
        shot = layer;
        previous.remove();
        shot.removeAttribute('aria-hidden');
        if(!reduced.matches)shot.animate([
          {transform:'translateX('+(direction*28)+'px)',opacity:.55},{transform:'none',opacity:1}
        ],{duration:190,easing:'cubic-bezier(.2,.75,.2,1)'});
        pending = null;
        setFrameShape(image,layer);
        displayed = memory.frame = i;
        caption(i);
        if (activePresentation() === controller) onSelect(story.id);
      }, {once: true});
    }

    function setFrameShape(image,layer) {
      frame.dataset.shape=layer.dataset.shape||'wide';
      frame.style.setProperty('--frame-ratio',String(image.naturalWidth/Math.max(1,image.naturalHeight)));
    }
    function nextFrame(direction) {
      if (!film && frames.length > 1) showFrame(requested+direction);
    }
    function panFrame(dx) {
      if(!shot)return;
      const atEdge=(displayed===0&&dx>0)||(displayed===frames.length-1&&dx<0);
      const offset=Math.max(-72,Math.min(72,dx*(atEdge?0.12:0.4)));
      shot.style.transform=dx&&!reduced.matches?'translateX('+offset+'px)':'';
      frame.toggleAttribute('data-dragging',!!dx);
    }

    function filmLabel(label, glyph) {
      toggle.setAttribute('aria-label', label);
      toggle.title = label;
      toggle.replaceChildren(icon(glyph));
    }

    function leave() {
      delete stage.dataset.filmPlaying;
      resume = false;
      playingRequested = false;
      if (movie && movie === activeVideo) {
        if (Number.isFinite(movie.currentTime)) memory.time = movie.currentTime;
        stopVideo();
      }
      movie = null;
      if (toggle) filmLabel(memory.ended ? '重播片段' : '播放片段', memory.ended ? 'retry' : 'play');
    }

    function suspend() {
      if (!movie || movie !== activeVideo) return;
      if (playingRequested && !movie.ended) resume = true;
      playingRequested = false;
      delete stage.dataset.filmPlaying;
      if (!memory.ended) filmLabel('继续播放', 'play');
      movie.pause();
    }

    function play() {
      if (!film || !allowedToPlay() || activePresentation() !== controller) return;
      resume = false;
      playingRequested = true;
      memory.offered = true;
      message.textContent = '';
      if (!movie) {
        const player = node('video', 'sh-video');
        movie = activeVideo = player;
        player.playsInline = true;
        player.muted = true;
        player.defaultMuted = true;
        player.setAttribute('aria-label', story.videoLabel || story.title);
        player.style.objectPosition = story.filmCaptioned ? 'center' : frames[0].position || story.imagePosition || 'center';
        player.style.opacity = '0';
        if (memory.time && !memory.ended) {
          player.addEventListener('loadedmetadata', () => {
            if (player === activeVideo && memory.time < player.duration) player.currentTime = memory.time;
          }, {once: true});
        }
        player.addEventListener('playing', () => {
          if (player !== activeVideo) return;
          if (!playingRequested || !allowedToPlay() || activePresentation() !== controller) {
            player.pause();
            return;
          }
          player.style.opacity = '1';
          stage.dataset.filmPlaying = '';
          filmLabel('暂停片段', 'pause');
        });
        player.addEventListener('pause', () => {
          if (player !== activeVideo || !player.paused) return;
          delete stage.dataset.filmPlaying;
          if (!memory.ended) filmLabel('继续播放', 'play');
        });
        player.addEventListener('ended', () => {
          if (player !== activeVideo) return;
          memory.ended = true;
          delete stage.dataset.filmPlaying;
          playingRequested = false;
          filmLabel('重播片段', 'retry');
        });
        player.addEventListener('error', () => failed(player));
        frame.append(player);
        player.src = safeURL(story.video);
      }
      if (memory.ended) {
        memory.ended = false;
        memory.time = 0;
        movie.currentTime = 0;
      }
      const player = movie;
      filmLabel('暂停片段', 'pause');
      player.play().catch(error => {
        if (player !== activeVideo || error.name === 'AbortError') return;
        if (error.name === 'NotAllowedError') {
          leave();
          return;
        }
        failed(player);
      });
    }

    function failed(player) {
      if (player !== activeVideo) return;
      leave();
      message.textContent = '片段暂未载入';
      filmLabel('重试播放片段', 'retry');
    }

    const controller = {play, suspend, leave, nextFrame, panFrame,
      placeId:()=>frames[displayed].coverPlace?.id||story.placeId,
      mayStart: () => film && (!memory.offered || resume)};
    presentations.set(stage, controller);
    if (!film && frames.length > 1) {
      frame.dataset.multi='';
      const progress = node('div', 'sh-frame-progress');
      progress.setAttribute('role', 'group');
      progress.setAttribute('aria-label', '本篇照片');
      previousFrame = button('上一张照片','sh-frame-prev',()=>nextFrame(-1),'next',true);
      followingFrame = button('下一张照片','sh-frame-next',()=>nextFrame(1),'next',true);
      frameCounter = node('span','sh-frame-count');
      frameCounter.setAttribute('role','status');
      frameRetry=button('重试照片','sh-frame-retry',()=>{},'retry',true);
      frameRetry.hidden=true;
      progress.append(previousFrame,frameCounter,followingFrame,frameRetry);
      byline.append(progress);
    }
    if (film) {
      toggle = button('播放片段', 'sh-film sh-icon-action', () => {
        clearTimeout(filmTimer);
        if (playingRequested) {
          suspend();
          resume = false;
        } else play();
      }, 'play', true);
      if (memory.ended) filmLabel('重播片段', 'retry');
      actions.append(message);
    }
    actions.append(detail);
    if (toggle) actions.append(toggle);
    actions.append(saveButton(story));
    byline.prepend(authorSignature(story,browseAuthor));
    copy.append(byline, title, place, actions);
    stage.append(frame, copy, locator);
    showFrame(displayed, true);
    return stage;
  }

  function show(selectedIndex, focusTarget) {
    index = Math.max(0, Math.min(stories.length - 1, selectedIndex));
    begin('cover');
    const bar = node('header', 'sh-bar');
    const browse = button('选篇', 'sh-nav ge-browse', () => {author=null;openLibrary();}, 'select');
    const tools = node('div', 'sh-bar-tools');
    tools.append(browse);
    bar.append(node('span', 'sh-wordmark', '寰行'), tools);
    root.append(bar);
    if (!stories.length) {
      root.append(node('div', 'sh-empty', '暂时没有可阅读的篇目。'), button('我的', 'sh-empty-profile', onProfile, 'my'));
      notifyView();
      return;
    }
    const viewport = node('div', 'sh-viewport');
    viewport.setAttribute('role', 'region');
    viewport.setAttribute('aria-label', '地点故事封面');
    const track = node('div', 'sh-track');
    const preview = button('', 'sh-preview', () => turn(1, 'preview'));
    const previous = button('上一篇', 'sh-access-previous', () => turn(-1, 'previous'));
    viewport.append(track, preview, previous);
    const tabs = document.createElement('template');
    tabs.innerHTML = mainTabBar('story');
    const footer = tabs.content.firstElementChild;
    footer.querySelector('[data-main-tab=globe]').onclick = () => onGlobe(activePresentation()?.placeId()||stories[index]?.placeId);
    footer.querySelector('[data-main-tab=profile]').onclick = onProfile;
    root.append(viewport, footer);
    deck = {viewport, track, preview, previous, browse, cards: new Map(), offset: 0};
    syncCards(focusTarget);
    notifyView();
  }

  // Keep the visible neighbours decoded and reuse the incoming card on arrival.
  // During a drag the only changing element is their common track.
  function syncCards(focusTarget) {
    for (const [i, card] of deck.cards) {
      if (Math.abs(i - index) <= 1) continue;
      card.remove();
      deck.cards.delete(i);
    }
    for (const i of [index, index - 1, index + 1]) {
      if (!stories[i]) continue;
      let card = deck.cards.get(i);
      if (!card) {
        card = coverCard(i);
        deck.track.append(card);
        deck.cards.set(i, card);
      }
      card.style.top = (i - index) * 100 + '%';
      card.toggleAttribute('data-active', i === index);
      card.toggleAttribute('data-last', i === stories.length - 1);
      card.inert = i !== index;
      card.setAttribute('aria-hidden', String(i !== index));
    }
    const next = stories[index + 1];
    deck.preview.hidden = !next;
    deck.previous.hidden = index === 0;
    if (next) {
      const who = storyAuthor(next);
      deck.preview.setAttribute('aria-label', '下一篇，' + who.name + '的' + next.title);
    }
    if (focusTarget) {
      const active = deck.cards.get(index);
      const target = {read: active.querySelector('.sh-visit'), author: active.querySelector('.sh-signature'), browse: deck.browse,
        preview: next && deck.preview, previous: index > 0 && deck.previous}[focusTarget];
      (target || active.querySelector('h1')).focus({preventScroll: true});
    }
    scheduleFilm();
  }

  function select(nextIndex, focusTarget = 'title') {
    if (!stories[nextIndex]) return;
    onSelect(stories[nextIndex].id);
    show(nextIndex, focusTarget);
  }

  function resetMotion() {
    clearTimeout(wheelTimer);
    wheelUsed = false;
    lastWheel = -Infinity;
    pointer = null;
    if (settleAnimation) {
      settleAnimation.onfinish = null;
      settleAnimation.cancel();
      settleAnimation = null;
    }
    if (deck) {
      deck.offset = 0;
      deck.track.style.transform = '';
      delete deck.viewport.dataset.moving;
    }
  }

  function moveTrack(distance) {
    if (!deck.viewport.hasAttribute('data-moving')) suspendFilm();
    const height = deck.track.offsetHeight;
    deck.offset = Math.max(stories[index + 1] ? -height : 0, Math.min(stories[index - 1] ? height : 0, distance));
    deck.track.style.transform = 'translate3d(0,' + deck.offset + 'px,0)';
    deck.viewport.dataset.moving = '';
  }

  function settle(delta, focusTarget) {
    if (!deck || settleAnimation) return;
    if (!stories[index + delta]) delta = 0;
    if (delta) suspendFilm();
    const end = -delta * deck.track.offsetHeight;
    const transform = y => 'translate3d(0,' + y + 'px,0)';
    function finish() {
      if (settleAnimation) {
        settleAnimation.onfinish = null;
        settleAnimation.cancel();
        settleAnimation = null;
      }
      deck.track.style.transform = '';
      deck.offset = 0;
      delete deck.viewport.dataset.moving;
      if (!delta) { scheduleFilm(); return; }
      activePresentation()?.leave();
      index += delta;
      syncCards(focusTarget);
      onSelect(stories[index].id);
    }
    const remaining = Math.abs(end - deck.offset);
    if (reduced.matches || remaining < 1) {
      finish();
      return;
    }
    deck.viewport.dataset.moving = '';
    const duration = 140 + 140 * Math.min(1, remaining / deck.track.offsetHeight);
    settleAnimation = deck.track.animate(
      [{transform: transform(deck.offset)}, {transform: transform(end)}],
      {duration, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards'}
    );
    settleAnimation.onfinish = finish;
  }

  function turn(delta, focusTarget = 'title') {
    if (!deck || pointer) return;
    // A fresh discrete command advances from the preceding command's destination.
    if (settleAnimation) {
      settleAnimation.finish();
      settleAnimation.onfinish?.();
    }
    if (stories[index + delta]) settle(delta, focusTarget);
  }

  function innerBar(backLabel, goBack, context) {
    const bar = node('header', 'sh-inner-bar');
    bar.append(button(backLabel, 'sh-back', goBack, 'back'), node('span', 'sh-context', context));
    return bar;
  }

  function openReader(event, restored) {
    const story = stories[index];
    if (!restored) onSelect(story.id);
    begin('reader');
    const page = node('div', 'sh-reader-scroll');
    const selectedFrame = story.feedFrames?.[memories.get(story.id)?.frame || 0];
    const destination = selectedFrame?.placeId || story.placeId;
    const label = selectedFrame?.destinationName || story.libraryPlace || story.placeName;
    const bar = innerBar(returnReader ? returnReaderLabel || '返回地点' : '返回封面', () => back(), label);
    bar.lastElementChild.replaceWith(placeInfo(label, () => onExplore(destination, story.id)));
    const article = node('article', 'sh-article');
    const title = node('h1', 'sh-reader-title', story.title);
    title.tabIndex = -1;
    const byline = authorSignature(story, id => openAuthorFromPage(story, id));
    article.append(title, byline);
    if (story.dek) article.append(node('p', 'sh-intro', story.dek));
    // Inspect the same credited source at its native aspect ratio, including the crop edges.
    function enlarge(figure,media,url,alt) {
      const dialog = node('dialog','sh-photo-dialog');
      dialog.setAttribute('aria-label',alt || '完整照片');
      const close = button('收起照片','sh-photo-close',()=>dialog.close(),'close',true);
      const large = node('img','sh-full-photo');
      large.alt = alt || '';
      const view=node('div','sh-photo-canvas');
      view.append(large);
      const reset=bindPhotoZoom(view,large,abort.signal);
      dialog.append(view,close);
      dialog.addEventListener('close',reset);
      dialog.addEventListener('click',e=>{ if(e.target===dialog)dialog.close(); });
      const open = button('查看完整照片','sh-full-photo-button',()=>{
        if(!large.src)large.src=safeURL(url);
        dialog.showModal();
      },'expand',true);
      media.append(open);
      figure.append(dialog);
    }
    const depth = node('details', 'sh-story-depth');
    const deeper = {'c-still-water':'哪一站下车，怎么走到湖边','a-totem-family':'谁雕了这根柱子，现在去哪看'};
    depth.append(node('summary', '', deeper[story.id] || '展开故事细节'));
    depth.open = Boolean(restored?.depthOpen);
    if (story.authorNote && story.authorNote !== story.dek) depth.append(node('p','sh-author-note',story.authorNote));
    if (story.newPhotoNote) {
      article.dataset.photoNote = '';
      const photo = node('figure', 'sh-note-photo');
      picture(photo, story.image, story.imageAlt, {priority:'high', position:story.imagePosition});
      enlarge(photo,photo,story.image,story.imageAlt);
      article.append(photo);
    }
    for (const [i, beat] of (story.newPhotoNote ? [] : story.beats || []).entries()) {
      const chapter = node('section', 'sh-chapter');
      if (beat.title) chapter.append(node('h2', '', beat.title));
      if (beat.image || (i === 0 && story.image)) {
        const ownImage = Boolean(beat.image);
        const figure = node('figure', 'sh-figure');
        const media = node('div', 'sh-reader-media');
        figure.append(media);
        picture(media, beat.image || story.image, beat.imageAlt || beat.caption || story.imageAlt || story.placeName, { lazy: i > 0 });
        const caption = ownImage ? beat.caption : story.imageCaption || story.visualHint || story.imageAlt || story.imageKind;
        if (caption) figure.append(node('figcaption', '', caption));
        if (i === 0 && !(story.fieldVisit && safeURL(story.video)) && !/[.]svg(?:[?#]|$)/i.test(beat.image || story.image))
          enlarge(figure,media,beat.image || story.image,beat.imageAlt || story.imageAlt);
        if (i === 0 && story.fieldVisit && safeURL(story.video)) {
          const label = story.videoLabel || '看现场片段';
          const slot = node('div', 'sh-clip-slot');
          slot.id = 'sh-first-clip';
          slot.hidden = true;
          media.append(slot);
          const message = node('span', 'sh-film-status');
          message.setAttribute('role', 'status');
          const toggle = button(label, 'sh-clip-toggle', () => setClip(slot.hidden, true), 'play');
          toggle.setAttribute('aria-controls', slot.id);
          function setClip(open, play) {
            slot.hidden = !open;
            media.toggleAttribute('data-show-clip',open);
            toggle.setAttribute('aria-expanded', String(open));
            toggle.replaceChildren(...(open ? [] : [icon('play')]), node('span', '', open ? '收起片段' : label));
            message.textContent = '';
            if (!open) {
              if (activeVideo && slot.contains(activeVideo)) stopVideo();
              return;
            }
            const clip = node('video', 'sh-reader-clip');
            clip.controls = true;
            clip.playsInline = true;
            clip.preload = 'metadata';
            clip.poster=safeURL(beat.image||story.image)||'';
            clip.setAttribute('aria-label', label);
            clip.addEventListener('error', () => {
              if (clip !== activeVideo) return;
              setClip(false);
              message.textContent = '片段暂时无法播放，可重试。';
            });
            clip.src = safeURL(story.video);
            activeVideo = clip;
            slot.append(clip);
            if (play) clip.play().catch(() => {});
          }
          setClip(Boolean(restored?.clipOpen), false);
          figure.append(toggle, message);
        }
        (i === 0 ? article : chapter).append(figure);
      }
      for (const paragraph of String(beat.text || '').split(/\n+/).filter(Boolean)) {
        chapter.append(node('p', '', paragraph));
      }
      if (chapter.childElementCount) depth.append(chapter);
    }
    if (depth.childElementCount > 1) article.append(depth);
    const related = samePlacePerspective(story, stories);
    if (related && onReadRelated) {
      const other = node('aside', 'sh-related-note');
      const choose = button('', 'sh-related-link', () => onReadRelated(related));
      const thumbnail = node('img', 'sh-related-photo');
      thumbnail.alt = '';
      thumbnail.loading = 'lazy';
      thumbnail.src = safeURL(related.thumbnail) || safeURL(related.image) || '';
      thumbnail.onerror = () => thumbnail.remove();
      const label = node('span', 'sh-related-label');
      label.append(node('strong', '', related.title), node('small', '', storyAuthor(related).name));
      choose.replaceChildren(thumbnail, label, icon('next'));
      other.append(node('h2', '', '附近的另一篇'), choose);
      article.append(other);
    }
    const credits = node('details', 'sh-credits');
    credits.append(node('summary', '', '资料与图源'));
    const sources = node('dl', 'sh-source-list');
    function addSource(label, detail, source) {
      const link = credit(source);
      if (!detail && !link) return;
      const description = node('dd', '', detail);
      if (link) description.append(link);
      sources.append(node('dt', '', label), description);
    }
    addSource('资料', '', story.source);
    if (story.newPhotoNote) addSource('照片说明', story.imageCaption);
    addSource('封面', [story.imageKind, story.imageCredit].filter(Boolean).join(' · '), story.imageSource);
    addSource('封面许可', '', story.imageLicense);
    for (const beat of story.newPhotoNote ? [] : story.beats || []) {
      addSource(beat.title || '配图', beat.imageCredit, beat.imageSource);
    }
    if (sources.children.length) {
      credits.append(sources);
      credits.open = Boolean(restored?.creditsOpen);
      article.append(credits);
    }
    page.append(article);
    root.append(bar, page, sceneDock(canEnterScene(destination), () => onEnterScene(destination,story.id), () => onExplore(destination,story.id),
      destination===story.placeId?story.fieldVisit?.actionLabel:undefined));
    title.focus({ preventScroll: true });
    restoreScroll(page, article, restored);
    notifyView();
  }

  function browseAuthor(id) {
    author = id;
    category = null;
    savedOnly = false;
    query = '';
    openLibrary();
  }

  function openAuthorFromPage(story, id) {
    if (onOpenAuthor) onOpenAuthor(story, id);
    else {
      beforeAuthor = getState();
      browseAuthor(id);
    }
  }

  function openLibrary(event, restored) {
    begin('library');
    const creator = authors.get(author);
    const shelf = stories.filter(story => !creator || storyAuthor(story).id === author);
    const backLabel = creator && returnLibrary ? returnLibraryLabel || '返回故事'
      : beforeAuthor?.view === 'library' ? '返回选篇' : beforeAuthor ? '返回故事' : '返回封面';
    const bar = innerBar(backLabel, back, shelf.length + ' 篇');
    const countLabel = bar.querySelector('.sh-context');
    const box = node('div', 'sh-library');
    const title = node('h1', 'sh-library-title', creator?.name || '选篇');
    title.tabIndex = -1;
    const search = node('input', 'sh-search');
    search.type = 'search';
    search.setAttribute('aria-label', '搜索兴趣、作者或地点');
    search.placeholder = '搜索兴趣、作者或地点';
    search.value = query;
    const filters = node('div', 'sh-filterbar');
    const topics = node('select','sh-topic-select');
    topics.setAttribute('aria-label','按兴趣选篇');
    const savedFilter = button('已收藏','sh-saved-filter',()=>{savedOnly=!savedOnly;results();},'bookmark');
    const list = node('ul', 'sh-list');
    const searchIndex=new Map(shelf.map(story=>{
      const words=searchWords(story)+' '+storyAuthor(story).name.toLocaleLowerCase();
      return [story.id,words+' '+words.replace(/\s+/gu,'')];
    }));
    if ('IntersectionObserver' in window) {
      thumbnailObserver = new IntersectionObserver((entries, observer) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || !list.contains(entry.target)) continue;
          const image = entry.target;
          observer.unobserve(image);
          image.src = image.dataset.src;
        }
      }, { root: list, rootMargin: '120px 0px' });
    }
    function thumbnail(story,firstRow) {
      const url = safeURL(story.thumbnail) || safeURL(story.image);
      if (!url) return null;
      const image = node('img', 'sh-thumb');
      image.alt = '';
      image.loading = firstRow?'eager':'lazy';
      image.decoding = 'async';
      if (story.imagePosition) image.style.objectPosition = story.imagePosition;
      image.addEventListener('error', () => {
        const fallback = safeURL(story.image);
        if (fallback && image.src !== fallback) image.src = fallback;
        else image.remove();
      });
      if (thumbnailObserver && !firstRow) {
        image.dataset.src = url;
        thumbnailObserver.observe(image);
      } else image.src = url;
      return image;
    }
    const status = node('span', 'sh-sr-only');
    status.setAttribute('role', 'status');
    function results() {
      thumbnailObserver?.disconnect();
      const searchTerm = query.trim().toLocaleLowerCase();
      const fragment = document.createDocumentFragment();
      let count = 0;
      stories.forEach((story, i) => {
        const byline = storyAuthor(story);
        if (author && byline.id !== author || savedOnly && !savedStory(story.id)) return;
        if (category && story.category !== category) return;
        if (searchTerm && !searchTerm.split(/\s+/u).every(term=>searchIndex.get(story.id)?.includes(term.normalize('NFKC').replace(/^@/,'')))) return;
        const entry = node('li');
        const choose = button('', 'sh-entry', () => onChooseWork ? onChooseWork(story) : select(i));
        choose.dataset.storyId=story.id;
        const label = node('span', 'sh-entry-label');
        label.append(node('small', 'sh-entry-place', story.libraryPlace || story.placeName), node('strong', '', story.title));
        const image = thumbnail(story,count<10);
        choose.replaceChildren(...(image ? [image, label] : [label]));
        if (i === index) choose.setAttribute('aria-current', 'true');
        entry.append(choose);
        if (!creator) {
          const authorButton = authorSignature(story, id => openAuthorFromPage(story, id));
          authorButton.classList.add('sh-entry-author');
          entry.append(authorButton);
        }
        fragment.append(entry);
        count++;
      });
      list.replaceChildren(fragment);
      if (!count) list.append(node('li', 'sh-no-results', savedOnly?'这里还没有对应的收藏。点作品上的书签，就能留到下次看。':'没有找到这一篇，试试其他地点或兴趣。'));
      savedFilter.setAttribute('aria-pressed', String(savedOnly));
      countLabel.textContent = count + ' 篇';
      status.textContent = '找到' + count + '篇';
      list.scrollTop = 0;
    }
    for (const theme of [null, ...new Set(shelf.map(story => story.category))]) {
      const option=node('option',null,theme || '全部兴趣');option.value=theme || '';topics.append(option);
    }
    topics.value=category || '';
    topics.onchange=()=>{category=topics.value || null;results();};
    filters.append(topics,savedFilter);
    search.addEventListener('input', () => {
      query = search.value;
      results();
    });
    if (creator) {
      const identity = node('div', 'sh-profile-identity');
      identity.append(authorMark(creator), title);
      box.append(identity, node('p', 'sh-author-bio', creator.bio),
        node('small', 'sh-author-credit', creator.isDemo ? '演示创作者 · 寰行制作' : '寰行原创编辑作品'));
    } else box.append(title);
    if(!author || shelf.length>12)box.append(search,filters);
    box.append(status, list);
    root.append(bar, box);
    results();
    title.focus({ preventScroll: true });
    if (restored) {
      list.scrollTop = Number(restored.scroll) || 0;
      if(restored.focusStoryId)Array.from(list.querySelectorAll('.sh-entry')).find(b=>b.dataset.storyId===restored.focusStoryId)?.focus({preventScroll:true});
      const active = filters.querySelector('[aria-pressed="true"]');
      if (active) {
        const item = active.getBoundingClientRect();
        const strip = filters.getBoundingClientRect();
        if (item.right > strip.right) filters.scrollLeft += item.right - strip.right;
        else if (item.left < strip.left) filters.scrollLeft += item.left - strip.left;
      }
    }
    notifyView();
  }

  function back() {
    if (destroyed || view === 'cover') return false;
    if (view === 'library' && author) {
      if (returnLibrary) { returnLibrary(); return true; }
      if (beforeAuthor) {
        const state = beforeAuthor;
        beforeAuthor = null;
        author = state.author;
        category = state.category;
        query = state.query;
        savedOnly = state.savedOnly;
        if (state.view === 'reader') openReader(null, state);
        else openLibrary(null, state);
        return true;
      }
      show(index, 'author');
      return true;
    }
    if (view === 'reader' && returnReader) { returnReader(); return true; }
    show(index, view === 'reader' ? 'read' : 'browse');
    return true;
  }

  function getState() {
    const scroller = root.querySelector('.sh-reader-scroll, .sh-list');
    const memory = memories.get(stories[index]?.id);
    const media = memory && {...memory};
    if (media && activeVideo?.classList.contains('sh-video')) media.time = activeVideo.currentTime || 0;
    return {
      storyId: stories[index]?.id, view, media, scroll: scroller?.scrollTop || 0,
      creditsOpen: Boolean(root.querySelector('.sh-credits')?.open),
      depthOpen: Boolean(root.querySelector('.sh-story-depth')?.open),
      clipOpen: root.querySelector('.sh-clip-toggle')?.getAttribute('aria-expanded') === 'true', category, query, author, savedOnly,
    };
  }

  function restoreScroll(scroller, article, saved) {
    const position = Number(saved?.scroll);
    if (!(position > 0) || !Number.isFinite(position)) return;
    // Media can finish decoding after navigation. Reapply the original offset
    // when the article grows, until the reader next interacts or leaves it.
    const observer = new ResizeObserver(() => { scroller.scrollTop = position; });
    const pending = new AbortController();
    cancelRestore = () => {
      observer.disconnect();
      pending.abort();
      cancelRestore = null;
    };
    for (const event of ['wheel', 'pointerdown', 'keydown']) {
      root.addEventListener(event, cancelRestore, { capture: true, passive: true, signal: pending.signal });
    }
    observer.observe(article);
    scroller.scrollTop = position;
  }

  const listen = (target, type, callback, options = {}) =>
    target.addEventListener(type, callback, { ...options, signal: abort.signal });

  listen(document, 'keydown', event => {
    if (!root.isConnected || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (!root.contains(event.target) && event.target !== document.body) return;
    if (event.key === 'Escape' && view !== 'cover') {
      if (event.target.matches('input[type=search]') && event.target.value) return;
      event.preventDefault();
      back();
      return;
    }
    if (view !== 'cover' || !stories.length) return;
    const frameDirection = {ArrowLeft: -1, ArrowRight: 1}[event.key];
    if (frameDirection) {
      event.preventDefault();
      if (!event.repeat && !pointer && !settleAnimation) activePresentation()?.nextFrame(frameDirection);
      return;
    }
    const delta = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[event.key];
    if (delta) {
      event.preventDefault();
      if (!event.repeat) turn(delta);
    }
  });

  listen(root, 'click', event => {
    if (event.detail && performance.now() < suppressedClickUntil) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, {capture: true});

  listen(root, 'pointerdown', event => {
    if (!deck || !deck.viewport.contains(event.target) || !event.isPrimary || event.button !== 0) return;
    suppressedClickUntil = 0;
    clearTimeout(wheelTimer);
    // A new drag can catch a moving cover exactly where the finger lands.
    if (settleAnimation) {
      const transform = getComputedStyle(deck.track).transform;
      const offset = transform === 'none' ? deck.offset : new DOMMatrixReadOnly(transform).m42;
      settleAnimation.onfinish = null;
      settleAnimation.cancel();
      settleAnimation = null;
      moveTrack(offset);
    }
    const photo=event.target.closest('.sh-frame[data-multi]');
    pointer = {id: event.pointerId, x: event.clientX, y: event.clientY, start: deck.offset,
      presentation:photo&&!event.target.closest('button')?activePresentation():null,
      sampleY: event.clientY, sampleTime: event.timeStamp, velocity: 0, axis: null};
  });
  listen(window, 'pointermove', event => {
    if (!pointer || pointer.id !== event.pointerId || !deck) return;
    const dy = event.clientY - pointer.y;
    const dx = event.clientX - pointer.x;
    if (!pointer.axis) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 5) return;
      if (Math.abs(dy) < Math.abs(dx) * 1.1) {
        pointer.axis=pointer.presentation?'photo':'ignored';
      } else pointer.axis='feed';
      if(pointer.axis!=='ignored')deck.viewport.setPointerCapture(event.pointerId);
    }
    if(pointer.axis==='photo'){pointer.presentation.panFrame(dx);return;}
    if(pointer.axis!=='feed')return;
    const elapsed = event.timeStamp - pointer.sampleTime;
    if (elapsed > 0) {
      pointer.velocity = (event.clientY - pointer.sampleY) / elapsed;
      pointer.sampleTime = event.timeStamp;
      pointer.sampleY = event.clientY;
    }
    moveTrack(pointer.start + dy);
  });
  function release(event, cancelled) {
    if (!pointer || pointer.id !== event.pointerId || !deck) return;
    const drag = pointer;
    pointer = null;
    if (drag.axis) suppressedClickUntil = performance.now() + 350;
    if(drag.axis==='photo'){
      drag.presentation.panFrame(0);
      const dx=event.clientX-drag.x;
      if(!cancelled&&Math.abs(dx)>=42)drag.presentation.nextFrame(-Math.sign(dx));
    }
    if (cancelled || drag.axis!=='feed') { settle(0); return; }
    const offset = deck.offset;
    const velocity = event.timeStamp - drag.sampleTime < 100 ? drag.velocity : 0;
    const flick = Math.abs(velocity) > .4 && Math.abs(offset) >= 25 && Math.sign(velocity) === Math.sign(offset);
    const commit = flick || Math.abs(offset) >= deck.track.offsetHeight * .22;
    settle(commit ? -Math.sign(offset) : 0, 'title');
  }
  listen(window, 'pointerup', event => release(event, false));
  listen(window, 'pointercancel', event => release(event, true));
  listen(root, 'lostpointercapture', event => {
    // Touch's implicit capture may transfer from the photo to our viewport.
    if (event.target === deck?.viewport) release(event, true);
  });
  listen(root, 'wheel', event => {
    if (!deck || pointer || event.ctrlKey || Math.abs(event.deltaY) < Math.abs(event.deltaX)) return;
    event.preventDefault();
    const now = performance.now();
    if (now - lastWheel > 170) { wheelDelta = 0; wheelUsed = false; }
    lastWheel = now;
    if (wheelUsed || settleAnimation) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? deck.track.offsetHeight : 1;
    wheelDelta += event.deltaY * unit;
    moveTrack(-wheelDelta);
    clearTimeout(wheelTimer);
    if (Math.abs(wheelDelta) >= 80) {
      wheelUsed = true;
      settle(Math.sign(wheelDelta), 'title');
    } else {
      wheelTimer = setTimeout(() => settle(0), 140);
    }
  }, { passive: false });

  function pauseMedia() {
    suspendFilm();
    resetMotion();
    activeVideo?.pause();
  }
  listen(document, 'visibilitychange', () => { if (document.hidden) pauseMedia(); else scheduleFilm(); });
  listen(window, 'pagehide', pauseMedia);
  listen(window, 'blur', () => { foreground = false; pauseMedia(); });
  listen(window, 'focus', () => { foreground = true; scheduleFilm(); });
  listen(window, 'pageshow', scheduleFilm);
  listen(window, 'resize', () => { if (pointer || settleAnimation) { resetMotion(); scheduleFilm(); } });
  listen(reduced, 'change', () => { if (reduced.matches) pauseMedia(); else scheduleFilm(); });
  const startView = initialView ?? initialState?.view;
  const restored = { ...initialState, scroll: initialScroll ?? initialState?.scroll ?? 0 };
  if (startView === 'reader' && stories.length && (found !== -1 || !restoredId)) openReader(null, restored);
  else if (startView === 'library' && stories.length) openLibrary(null, restored);
  else show(index);
  return {
    getState,
    back,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      clearTimeout(filmTimer);
      activePresentation()?.leave();
      resetMotion();
      abort.abort();
      thumbnailObserver?.disconnect();
      cancelRestore?.();
      stopVideo();
      root.remove();
    },
  };
}
