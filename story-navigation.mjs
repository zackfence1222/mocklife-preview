// A story and its visit share the same place. Expedition saves belong to the
// original controllers; browser navigation only stores reading position.
import {mountStoryHome} from './story-home.mjs';
import {getStoryFeed} from './story-catalog.mjs';
import {featuresPlace} from './community/feed.mjs';
import {fieldVisitAt} from './story-field-visits.mjs';

export function createStoryNavigation({host, places, beforeHome, beforeHistoryChange, globe, profile, directory, directoryPassport, explore, selectedPlace, captureWorldBookmark}) {
  const browser = window.history;
  const key = 'mocklifeStories';
  const checkpointKey = 'mocklife.story-checkpoint.v1';
  let component = null;
  let entry = null;
  let restoring = false;
  let overrideBack = null;
  function same(a, b) {
    return a?.surface === b?.surface && (a?.surface !== 'story' || a?.reading?.view === b?.reading?.view);
  }
  function persist(next, replace, url) {
    // A browser can snapshot its old history.state before dispatching pagehide.
    // Use a per-entry token to restore the matching tab checkpoint on reload.
    next = {...next, token:replace && browser.state?.[key]?.token || crypto.randomUUID?.() || String(Date.now())+Math.random()};
    const state = {...browser.state, [key]: next};
    if(url) browser[replace ? 'replaceState' : 'pushState'](state, '', url);
    else browser[replace ? 'replaceState' : 'pushState'](state, '');
    entry = next;
  }
  function capture() {
    return component?.getState() || entry?.reading || {};
  }
  function show(reading = {}) {
    component?.destroy();
    component = null;
    beforeHome();
    const stories = getStoryFeed(places());
    if (!stories.some(s => s.id === reading.storyId)) reading = {};
    const preferred = reading.storyId || stories[0]?.id;
    let chosen = preferred;
    let mounted = false;
    component = mountStoryHome(host, {
      stories, initialId: preferred, initialState: reading,
      onSelect(id) {
        chosen = id;
        if (mounted && entry?.surface === 'story') {
          persist({...entry, reading:{...capture(),storyId:id}}, true);
        }
      },
      onViewChange(view) {
        if (!mounted || restoring) return;
        const next = {surface:'story', reading:{...capture(), storyId:chosen, view}};
        if (same(entry, next)) return;
        if (view === 'cover' && entry?.parent === 'cover') {
          return backTo(next);
        }
        next.parent = entry?.reading?.view;
        persist(next, false);
      },
      onGlobe(id) { visit('globe', id); },
      onProfile() { visit('profile'); },
      onExplore(id,storyId) { visit('place',id,storyId); },
      onOpenWork(story) { visit('work',story.placeId,story.id); },
      onChooseWork: openLibraryWork,
      onEnterScene(id, storyId) { if(canEnterScene(id)) visit('trail-scene',id,storyId); },
      canEnterScene,
      onOpenAuthor: (story,author) => showAuthor(story.id,author),
      onReadRelated: work => readNext(work),
      returnLibrary: entry?.parent==='author-origin' ? () => browser.back() : null,
      returnLibraryLabel: entry?.returnTo || '返回故事',
      returnReader: ['place','related','library'].includes(entry?.parent) ? () => browser.back() : null,
      returnReaderLabel: ({related:'返回上一篇',place:'返回地点',library:'返回选篇'})[entry?.parent],
    });
    mounted = true;
    const current = component.getState();
    persist({surface:'story', reading:current, parent:current.view !== 'cover' ? entry?.parent : undefined,
      ...(current.view==='library' && entry?.returnTo ? {returnTo:entry.returnTo} : {})}, true);
  }
  function rememberOrigin(scroll) {
    if(entry?.surface==='story') persist({...entry,reading:capture()},true);
    else if(entry) persist({...entry,scroll:scroll ?? entry.scroll ?? 0},true);
  }
  function showAuthor(storyId,author,scroll) {
    const backLabel = entry?.surface==='story' && capture().view==='library' ? '返回选篇' : '返回故事';
    rememberOrigin(scroll);
    const reading = {view:'library',storyId,author};
    persist({surface:'story',reading,parent:'author-origin',returnTo:backLabel},false);
    show(reading);
  }
  function openLibraryWork(work) {
    const reading = {...capture(), focusStoryId:work.id};
    persist({...entry,reading},true);
    if (work.editionKind === 'interest') {
      persist({surface:'work',workId:work.id,placeId:work.placeId,reading,returnTo:'选篇'},false);
      openVisit(entry);
    } else {
      const next = {view:'reader',storyId:work.id,media:reading.storyId === work.id ? reading.media : undefined};
      persist({surface:'story',reading:next,parent:'library'},false);
      show(next);
    }
  }
  function readNext(work,scroll) {
    rememberOrigin(scroll);
    if(work.editionKind==='interest') {
      persist({surface:'work',placeId:work.placeId,workId:work.id,reading:entry?.reading,returnTo:'上一篇'},false);
      openVisit(entry);
    } else {
      const reading={view:'reader',storyId:work.id};
      persist({surface:'story',reading,parent:'related'},false);
      show(reading);
    }
  }
  function canEnterScene(id) {
    return places().some(p=>p.id===id && p.visible!==false && p.playable);
  }
  function visit(surface, id, workId) {
    const reading = capture();
    persist({...entry, surface:'story', reading}, true);
    component?.destroy();
    component = null;
    const next = {surface, placeId:id, workId, reading, parent:reading.view,
      ...(surface==='work' ? {returnTo:'封面'} : {}),
      ...(surface==='trail-scene' ? {sceneFrom:'story'} : {})};
    persist(next, false);
    openVisit(entry);
  }
  function openVisit(item) {
    if (item.surface === 'globe') globe(item.placeId,item.worldBookmark);
    else if (item.surface === 'directory') directory(item);
    else if (item.surface === 'directory-passport') directoryPassport();
    else if (item.surface === 'profile') profile();
    else {
      const fromStory=item.surface!=='place' || !['地球','地点目录','上一地点','首页'].includes(item.returnTo);
      const storyId=item.workId || (fromStory ? item.reading?.storyId : null);
      const story = storyId && getStoryFeed(places()).find(s => s.id === storyId && featuresPlace(s,item.placeId));
      const localRoute = story?.placeId===item.placeId ? story : null;
      const routeId = item.routeId || localRoute?.fieldVisit?.routeId || localRoute?.routeId;
      const target = item.visitPointId ? fieldVisitAt(item.placeId,item.visitPointId) :
        item.surface === 'trail-scene' && item.sceneFrom !== 'story' ? null : localRoute?.fieldVisit;
      const visit = target?.routeId === routeId ? target : undefined;
      explore(item.placeId, {
        routeId, storyId:story?.id,frameIndex:item.reading?.storyId===storyId ? item.reading?.media?.frame : undefined,
        returnTo:item.returnTo || '作品', scroll:item.scroll || 0,round:item.round || 0,depthOpen:!!item.depthOpen,
        fieldVisit: visit && {...visit, token:(item.visitToken || item.token)+(item.visitPointId?'/'+item.visitPointId:'')},
        sceneFromStory: item.sceneFrom==='story', startInScene: item.surface === 'trail-scene', workOnly:item.surface==='work',
        archiveOnly:!!item.archiveOnly, atlasState:item.atlasState,
      });
    }
  }
  function backTo(next) {
    // While changing browser entries the current UI has already handled its tap.
    if (overrideBack) return;
    overrideBack = next;
    browser.back();
  }
  function returnHome() {
    const reading = entry?.reading || {};
    if (entry && entry.surface !== 'story') {
      backTo({surface:'story', reading});
    } else {
      show(reading);
    }
  }
  function checkpoint() {
    if (component && entry?.surface === 'story') {
      const saved = {...entry, reading:capture()};
      try { sessionStorage.setItem(checkpointKey,JSON.stringify(saved)); } catch {}

    }
  }
  // iOS may reclaim a background tab before it receives pagehide.
  window.addEventListener('pagehide', checkpoint);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) checkpoint();
  });
  window.addEventListener('popstate', event => {
    const next = overrideBack || event.state?.[key];
    overrideBack = null;
    if (!next) return;
    restoring = true;
    try {
      beforeHistoryChange?.();
      component?.destroy();
      component = null;
      entry = next;
      if (next.surface === 'story') show(next.reading);
      else openVisit(next);
    } finally { restoring = false; }
  });
  return {
    openWorldDirectory(placeId) {
      this.rememberWorldSelection(placeId);
      persist({...entry,surface:'directory',directoryView:{search:'',y:0}},false,'?view=directory');
      openVisit(entry);
    },
    directoryView(snapshot, push=false) {
      if(entry?.surface!=='directory')return;
      const params=new URLSearchParams(snapshot.search);
      params.set('view','directory');
      persist({...entry,directoryView:snapshot},!push,'?'+params);
      if(push)openVisit(entry);
    },
    visitFromDirectory(placeId) {
      if(entry?.surface!=='directory')return;
      const dest=placeId?{surface:'place',placeId,returnTo:'地点目录',reading:entry.reading}:{surface:'directory-passport'};
      persist(dest,false,placeId?'?destination='+encodeURIComponent(placeId):'?view=passport');
      openVisit(entry);
    },
    inDirectoryPassport() {return entry?.surface==='directory-passport';},
    openPlace(id) {
      if(browser.state?.[key]){this.start();return;}
      const last=document.referrer?new URL(document.referrer):null;
      const fromDirectory=last?.origin===location.origin && last.pathname.replace(/[.]html$/,'').endsWith('/field-atlas/directory');
      if(fromDirectory){
        persist({surface:'place',placeId:id,reading:{view:'cover'},returnTo:'地点目录'},true);
      }else{
        persist({surface:'story',reading:{view:'cover'}},true);
        persist({surface:'place',placeId:id,reading:entry.reading,returnTo:'首页'},false);
      }
      openVisit(entry);
    },
    openFromAtlas(id,snapshot) {
      persist({...entry,atlasState:snapshot},true);
      persist({surface:'place',placeId:id,reading:entry.reading,returnTo:'上一地点'},false);openVisit(entry);
    },
    saveAtlas(snapshot){if(entry?.surface==='place')persist({...entry,atlasState:snapshot},true);},
    canEnterScene,
    fromStoryScene(){return entry?.surface==='trail-scene' && entry.sceneFrom==='story';},
    openWorkAuthor: showAuthor,
    openWorkPlace(scroll){
      if(entry?.surface!=='work')return;
      persist({...entry,scroll},true);
      persist({surface:'place',placeId:entry.placeId,workId:entry.workId,returnTo:'故事',reading:entry.reading},false);
      openVisit(entry);
    },
    enterWorkScene(scroll){
      if(entry?.surface!=='work' || !canEnterScene(entry.placeId))return;
      persist({...entry,scroll},true);
      persist({...entry,surface:'trail-scene',sceneFrom:'story'},false);
      openVisit(entry);
    },
    openWork(id,snapshot){
      const work=getStoryFeed(places()).find(s=>s.id===id);if(!work)return;
      this.saveAtlas(snapshot);
      if(work.editionKind==='interest'){
       persist({surface:'work',placeId:work.placeId,workId:id,reading:entry.reading,returnTo:'地点'},false);openVisit(entry);
      }else{
       const reading={storyId:id,view:'reader'};
       persist({surface:'story',reading,parent:'place'},false);show(reading);
      }
    },
    rememberWorldSelection(placeId) {
      const worldBookmark=captureWorldBookmark?.({leavingDocument:true});
      if (entry?.surface === 'globe') persist({...entry,placeId,worldBookmark},true);
      else persist({surface:'globe',placeId,reading:capture(),worldBookmark},true);
    },
    startGlobe() {
      if(browser.state?.[key]){this.start();return;}
      persist({surface:'story',reading:{view:'cover'}},true);
      persist({surface:'globe',reading:entry.reading},false);
      openVisit(entry);
    },
    start(id) {
      let current = browser.state?.[key];
      try {
        const saved = JSON.parse(sessionStorage.getItem(checkpointKey));
        if (current?.token && saved?.token === current.token && saved.surface === 'story') current = saved;
      } catch {}

      if (current) {
        entry = current;
        if (current.surface !== 'story') { openVisit(current); return; }
      }
      if(!current && id){
        const story=getStoryFeed(places()).find(work=>work.id===id && work.editionKind==='interest');
        if(story){
          const reading={storyId:id,view:'cover'};
          persist({surface:'story',reading},true);
          persist({surface:'work',reading,placeId:story.placeId,workId:id,returnTo:'封面'},false);
          openVisit(entry);
          return;
        }
      }
      show(current?.reading || (id ? {storyId:id,view:'reader'} : {}));
    },
    selectMainTab(surface) {
      if (!['story','globe','profile'].includes(surface)) return;
      const reading = {...capture(),view:'cover'};
      const next = {surface, reading, placeId:selectedPlace()};
      component?.destroy();
      component = null;
      persist(next, false);
      if (surface === 'story') show(reading);
      else openVisit(entry);
    },
    fromGlobe() { returnHome(); },
    inProfile() { return entry?.surface === 'profile'; },
    fromStoryPlace() { return ['work','place','trail-scene'].includes(entry?.surface); },
    placeReturnLabel() { return entry?.surface==='place' ? entry.returnTo||'故事' : '世界'; },
    atEverestRoute() { return entry?.surface==='place' && entry.placeId==='everest' && !entry.archiveOnly; },
    atEverestScene() { return entry?.surface==='trail-scene' && entry.placeId==='everest'; },
    openEverestArchive() {
      persist({surface:'place',placeId:'everest',returnTo:'珠峰路线',archiveOnly:true},false);
      openVisit(entry);
    },
    visitFromGlobe(placeId) {
      if (entry?.surface !== 'globe') return false;
      persist({...entry,placeId,worldBookmark:captureWorldBookmark?.()}, true);
      persist({surface:'place',placeId,returnTo:'地球',reading:entry.reading}, false);
      openVisit(entry);
      return true;
    },
    readRelated(work, scroll) {
      if (!['work','place'].includes(entry?.surface)) return;
      readNext(work,scroll);
    },
    rememberDepth(open){
      if(entry?.surface==='work' && !!entry.depthOpen!==open)persist({...entry,depthOpen:open},true);
    },
    rememberRound(round){if(['work','place'].includes(entry?.surface))persist({...entry,round},true);},
    selectTrail(routeId) {
      if (entry?.surface !== 'place') return;
      persist({...entry,routeId}, true);
      openVisit(entry);
    },
    enterTrail(routeId,visitPointId) {
      if (entry?.surface !== 'place') return;
      persist({...entry,surface:'trail-scene',routeId,visitPointId}, false);
      openVisit(entry);
    },
    leavePlace() {
      if (!['work','place','trail-scene'].includes(entry?.surface)) return false;
      browser.back();
      return true;
    },
    leaveProfile() {
      if (entry?.surface !== 'profile') return false;
      returnHome();
      return true;
    },
  };
}
