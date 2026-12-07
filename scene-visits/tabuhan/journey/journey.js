const byId = id => document.getElementById(id);
const cinema = byId('cinema');
const video = byId('film');
const scene = byId('scene');
const scenes = {
  villa: '水屋',
  dive: '珊瑚礁',
};
const chapters = {
  arrival: {source:'arrival', chapter:0, place:'马尔代夫 · 礁湖', title:'抵达水屋'},
  departure: {source:'departure', chapter:2, place:'从礁湖到外海', title:'乘船出发'},
  sunset: {source:'sunset', chapter:4, place:'夕阳 · 归航', title:'回到礁湖'},
};
let stage = 'welcome';
let playing = null;
let slot = null;
let waitTimer = null;
let equipment = null;
let score = null;
let pending = null;

function updateChapter(index) {
  [...byId('chapters').children].forEach((item,i) => {
    if (i === index) item.setAttribute('aria-current','step');
    else item.removeAttribute('aria-current');
  });
}

function notice(text='', retry=null) {
  byId('waiting').hidden = !text;
  byId('wait-message').textContent = text;
  byId('retry').hidden = !retry;
  byId('retry').textContent = '重新加载';
  byId('retry').onclick = retry;
}

function clearScene() {
  clearTimeout(waitTimer);
  pending = null;
  slot?.element.remove();
  slot = null;
}

function prepare(kind) {
  if (slot?.kind === kind) return slot;
  clearScene();
  const element = document.createElement('iframe');
  element.title = scenes[kind];
  element.tabIndex = -1;
  const embedded = new URLSearchParams({journey:'1'});
  if (kind === 'villa') {
    element.src = './villa/index.html?'+embedded;
  } else {
    embedded.set('play','1');
    for (const [key,value] of Object.entries(equipment)) embedded.set(key,String(value));
    element.src = '../index.html?'+embedded;
  }
  slot = {element,kind,ready:false};
  scene.append(element);
  return slot;
}

function activate() {
  if (!pending || !slot?.ready) return;
  clearTimeout(waitTimer);
  pending = null;
  notice();
  byId('film-caption').hidden = true;
  playing = null;
  video.pause();
  slot.element.classList.add('active');
  slot.element.tabIndex = 0;
  cinema.classList.add('cover-cleared');
  cinema.inert = true;
  slot.element.contentWindow.focus();
  slot.element.contentWindow.postMessage({type:'reef-journey:play'},location.origin);
}

function enter(kind) {
  stage = kind;
  updateChapter(kind === 'villa' ? 1 : 3);
  const expected = prepare(kind);
  pending = kind;
  if (expected.ready) {
    activate();
  } else {
    byId('skip').hidden = true;
    notice('正在进入'+scenes[kind]+'…');
    waitTimer = setTimeout(() => {
      if (slot !== expected || !pending) return;
      notice(scenes[kind]+'载入时间较长。',() => {
        clearScene();
        enter(kind);
      });
    },22000);
  }
}

function showFilm(key, next) {
  stage = key;
  playing = {key,next,advancing:false};
  const film = chapters[key];
  updateChapter(film.chapter);
  cinema.dataset.stage = key;
  cinema.inert = false;
  cinema.classList.remove('cover-cleared');
  byId('welcome').hidden = true;
  byId('closing').hidden = true;
  byId('film-caption').hidden = false;
  byId('film-title').textContent = film.title;
  byId('film-place').textContent = film.place;
  byId('skip').hidden = false;
  notice();
  video.hidden = false;
  video.poster = './media/'+film.source+'.jpg';
  video.src = './media/'+film.source+'.mp4';
  const shot = playing;
  video.play().catch(() => {
    if (playing !== shot || shot.advancing || video.error) return;
    // Graceful autoplay policy fallback: play muted immediately so the aerial lagoon
    // cinema never stalls behind a blocking modal, unlocking audio on next user gesture.
    video.muted = true;
    const restoreSoundOnce = () => {
      try {
        if (localStorage.getItem('mocklife-everest-muted') !== '1' && localStorage.getItem('mocklife-v2-muted') !== '1') {
          video.muted = false;
        }
      } catch {}
    };
    window.addEventListener('pointerdown', restoreSoundOnce, { once: true });
    window.addEventListener('keydown', restoreSoundOnce, { once: true });
    video.play().catch(() => {
      if (playing !== shot || shot.advancing || video.error) return;
      notice('点击播放本段过场',() => {
        notice();
        video.play().catch(() => notice('视频暂时无法播放，可跳过本段。',() => showFilm(key,next)));
      });
      byId('retry').textContent = '播放';
    });
  });
}

function advance() {
  if (!playing || playing.advancing) return;
  playing.advancing = true;
  video.pause();
  playing.next();
}

function finish() {
  stage = 'closed';
  playing = null;
  cinema.dataset.stage = stage;
  byId('film-caption').hidden = true;
  byId('closing').hidden = false;
  byId('finish-summary').textContent = '自由潜生态寻访 · 已记录 '+score.passed+' / '+score.total+' 处珊瑚生态位';
  video.pause();
  byId('restart').focus();
}

function getDefaultEquipment() {
  try {
    const raw = localStorage.getItem('reef-journey-villa-kit');
    if (raw) {
      const parsed = normalizeEquipment(JSON.parse(raw));
      if (parsed) return parsed;
    }
  } catch {}
  return { mask: 'clear', fins: 'cruise', camera: true };
}

function beginDirect(kind = 'dive') {
  clearScene();
  equipment = getDefaultEquipment();
  score = null;
  byId('welcome').hidden = true;
  byId('closing').hidden = true;
  byId('film-caption').hidden = true;
  video.hidden = true;
  video.pause();
  enter(kind === 'villa' ? 'villa' : 'dive');
}

function begin() {
  const params = new URLSearchParams(location.search);
  const startParam = params.get('start') || params.get('chapter');
  if (startParam === 'reef' || startParam === 'dive') {
    beginDirect('dive');
    return;
  }
  if (startParam === 'villa') {
    beginDirect('villa');
    return;
  }
  clearScene();
  equipment = null;
  score = null;
  showFilm('arrival',() => enter('villa'));
  prepare('villa');
}

function normalizeEquipment(value) {
  if (!value || !['clear','tinted'].includes(value.mask) || !['cruise','agile'].includes(value.fins)) return null;
  return {mask:value.mask,fins:value.fins,camera:value.camera===true};
}

window.addEventListener('message', event => {
  if (!slot || event.origin !== location.origin || event.source !== slot.element.contentWindow) return;
  const data = event.data;
  if (data?.type === 'reef-journey:'+slot.kind+'-ready') {
    slot.ready = true;
    activate();
  } else if (slot.kind === 'villa' && stage === 'villa' && !pending && data?.type === 'reef-journey:equipment-confirmed') {
    const selection = normalizeEquipment(data.equipment);
    if (!selection) return;
    equipment = selection;
    clearScene();
    // Keep WebGL startup out of the boat film on slower clients.
    showFilm('departure',() => enter('dive'));
  } else if (slot.kind === 'dive' && stage === 'dive' && !pending && data?.type === 'reef-journey:dive-completed') {
    if (!Number.isFinite(data.elapsed) || data.elapsed < 0 || !Number.isFinite(data.passed) || !Number.isFinite(data.total) || data.passed < 4 || data.total < 4) return;
    score = {mode:data.mode||'ecology',passed:data.passed,total:data.total,elapsed:data.elapsed,calmness:data.calmness,speciesLog:data.speciesLog};
    showFilm('sunset',finish);
    clearScene();
  }
});

video.addEventListener('ended', () => { if (video.ended) advance(); });
video.addEventListener('playing', () => { if (!pending) notice(); });
video.addEventListener('error', () => {
  if (!playing || playing.advancing) return;
  const {key,next} = playing;
  notice('这段视频暂时无法播放，可重试或跳过。',() => showFilm(key,next));
  byId('retry').textContent = '重新加载';
});
byId('skip').onclick = advance;
byId('start').onclick = begin;
byId('restart').onclick = begin;

// Allow clicking any chapter in the top progress bar (抵达 / 水屋 / 出海 / 珊瑚礁 / 日落)
const chapterActions = [
  {
    title: '播放抵达水屋航拍',
    run: () => {
      clearScene();
      score = null;
      showFilm('arrival', () => enter('villa'));
      prepare('villa');
    },
  },
  {
    title: '进入水上别墅酒店',
    run: () => {
      if (stage !== 'villa') beginDirect('villa');
    },
  },
  {
    title: '播放乘船出海前往外礁',
    run: () => {
      clearScene();
      equipment = equipment || getDefaultEquipment();
      score = null;
      showFilm('departure', () => enter('dive'));
    },
  },
  {
    title: '直潜 Tabuhan 珊瑚礁',
    run: () => {
      if (stage !== 'dive') beginDirect('dive');
    },
  },
  {
    title: '播放夕阳归航',
    run: () => {
      clearScene();
      score = score || { mode: 'ecology', passed: 6, total: 6, elapsed: 0 };
      showFilm('sunset', finish);
    },
  },
];
[...byId('chapters').children].forEach((li, i) => {
  const action = chapterActions[i];
  if (!action) return;
  li.style.cursor = 'pointer';
  li.title = action.title;
  li.addEventListener('click', action.run);
});

window.reefJourneyJump = (targetKind) => beginDirect(targetKind);
window.reefJourneyStatus = () => ({stage,equipment,score,playing:playing?.key,waiting:pending,scene:slot?.kind,sceneReady:slot?.ready});

// Auto-launch direct reef/villa fast-path immediately when requested via URL param
(() => {
  const sp = new URLSearchParams(location.search);
  const target = sp.get('start') || sp.get('chapter');
  if (target === 'reef' || target === 'dive') beginDirect('dive');
  else if (target === 'villa') beginDirect('villa');
})();
