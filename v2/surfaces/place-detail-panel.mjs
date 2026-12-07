import { createDisposableScope } from '../core/disposable.mjs';
import { icon, esc } from '../design-system/icons.mjs';
import { openPhotoLightbox, showToast } from '../design-system/lightbox.mjs';
import {
  renderProgressiveVeil,
  renderNakedTabRail,
  renderLiquidPill,
  renderEtchedMetaLine,
} from '../design-system/v3/v3-primitives.mjs';
import { describeAlpineLoadout, describeDiveLoadout } from '../domain/loadout-model.mjs';
import { sanitizeEditorialCopy } from '../registries/destination-registry.mjs';
import { openWardrobeSheet } from './wardrobe-sheet.mjs';
import { mountPlaceMap } from '../../field-atlas/maps/place-map.mjs';
import { mountSceneComparison } from '../../field-atlas/ui/scene-comparison.mjs';
import { PLACE_INSPIRATION_V3 } from '../registries/content-curation-v3.mjs';
import * as sceneReadinessMod from '../destinations/scene-readiness.mjs';

const EXACT_MAP_LABEL_ZH = Object.freeze({
  'photo spot': '摄影机位',
  'postcard picture': '明信片取景点',
  'free view point': '开放观景台',
  'free viewpoint': '开放观景台',
  viewpoint: '观景台',
  'view point': '观景台',
  lookout: '瞭望点',
  'lookout hill': '瞭望山丘',
  overlook: '观景台',
  'overlook over the east': '东向观景台',
  'northwest overlook': '西北观景台',
  'southeast overlook': '东南观景台',
  parking: '停车场',
  'parking lot': '停车场',
  'parking area': '停车区',
  'car park': '停车场',
  trailhead: '步道起点',
  'trail head': '步道起点',
  information: '游客问询处',
  'tourist information': '游客问询处',
  'tourist information office': '游客问询处',
  'tourist information, rest area': '问询与休息区',
  'travel information': '旅行问询处',
  'information booth': '问询亭',
  'visitor center': '访客中心',
  'visitor centre': '访客中心',
  waterfront: '滨水岸线',
  restroom: '公共洗手间',
  restrooms: '公共洗手间',
  toilet: '公共洗手间',
  toilets: '公共洗手间',
  campground: '露营地',
  campsite: '露营地',
  'picnic area': '野餐休息区',
  entrance: '入口',
});

export function localizeMapPointName(rawName) {
  const s = String(rawName || '').trim();
  if (!s || /[\u4e00-\u9fff]/.test(s)) return s;
  const lower = s.toLowerCase().replace(/\s+/g, ' ');
  if (EXACT_MAP_LABEL_ZH[lower]) return EXACT_MAP_LABEL_ZH[lower];
  const photoNum = s.match(/^photo\s*spot\s*#?\s*(\d+)$/i);
  if (photoNum) return `摄影机位 #${photoNum[1]}`;
  return s
    .replace(/\bTourist Information Office\b/gi, '游客问询处')
    .replace(/\bInformation Booth\b/gi, '问询亭')
    .replace(/\bVisitor Cent(?:er|re)\b/gi, '访客中心')
    .replace(/\bFree View\s*Point\b/gi, '开放观景台')
    .replace(/\bView\s*Point\b/gi, '观景台')
    .replace(/\bViewpoint\b/gi, '观景台')
    .replace(/\bOverlook\b/gi, '观景台')
    .replace(/\bFire Lookout\b/gi, '山火瞭望台')
    .replace(/\bLookout\b/gi, '瞭望点')
    .replace(/\bParking Lot\b/gi, '停车场')
    .replace(/\bParking Area\b/gi, '停车区')
    .replace(/\bTrailhead\b/gi, '步道起点')
    .replace(/\bCampground\b/gi, '露营地');
}

export function buildCleanLocationMeta(place, shownTitle = '') {
  const country = String(place.countryName || '').trim();
  const titleHasCountry = Boolean(country && String(shownTitle || place.name || '').trim().startsWith(country));
  const rawParts = [titleHasCountry ? '' : country, place.area || place.regionLabel]
    .filter(Boolean)
    .flatMap((str) => String(str).split(/\s*[·/|]\s*/))
    .map((s) => s.trim())
    .filter(Boolean)
    .map((token) => {
      if (country && token === country && titleHasCountry) return '';
      if (country && token !== country && token.startsWith(country) && token.length > country.length + 1) {
        return token.slice(country.length).replace(/^[\s·,，、]+/, '').trim();
      }
      return token;
    })
    .filter(Boolean);
  const deduped = [...new Set(rawParts)];
  return deduped.length ? deduped.join(' · ') : (place.regionLabel || place.categoryLabel || country);
}

function normalizeMediaKey(url) {
  return String(url || '').trim().replace(/^\.\//, '').replace(/\?.*$/, '');
}

function formatDistanceMeters(a, b) {
  if (![a?.lat, a?.lon, b?.lat, b?.lon].every(Number.isFinite)) return '';
  const rad = Math.PI / 180;
  const dLat = (a.lat - b.lat) * rad;
  const dLon = (a.lon - b.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  const m = 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
  if (m < 8) return '主坐标';
  if (m < 1000) return `${Math.max(10, Math.round(m / 10) * 10)} m`;
  return `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`;
}

function resolveSoundscapeSpec(place, inspiration) {
  if (inspiration?.soundscapeAudioUrl) {
    return {
      label: inspiration.soundscapeLabel || '现场环境声景',
      notes: inspiration.soundscapeNotes || '戴上耳机先听 10 秒现场风声与空间质感',
      url: inspiration.soundscapeAudioUrl,
    };
  }
  const id = String(place?.id || '');
  const cat = String(place?.category || '');
  if (id === 'paris' || cat === 'city') {
    return {
      label: inspiration?.soundscapeLabel || '滨河微风与高架铁轨回响',
      notes: inspiration?.soundscapeNotes || '塞纳河岸水声伴随头顶轻轨穿过铁桥的低频震动',
      url: './assets/national-trails/sound/rail-bridge.m4a',
    };
  }
  if (cat === 'island' || cat === 'diving' || id.includes('soneva') || id.includes('anacapa') || id.includes('saolourenco')) {
    return {
      label: inspiration?.soundscapeLabel || '潮汐拍岸与珊瑚礁水声',
      notes: inspiration?.soundscapeNotes || '海浪贴过浅滩岩壁，水下折射出温柔低鸣',
      url: './assets/national-trails/sound/surf.flac',
    };
  }
  if (id.includes('yosemite') || id.includes('milford') || id.includes('muirwoods')) {
    return {
      label: inspiration?.soundscapeLabel || '山谷溪水与飞瀑水雾',
      notes: inspiration?.soundscapeNotes || '融雪跌落岩阶的水声铺满整片林间空气',
      url: './assets/national-trails/sound/falls.m4a',
    };
  }
  if (cat === 'mountain' || cat === 'polar' || id.includes('everest') || id.includes('riffelsee')) {
    return {
      label: inspiration?.soundscapeLabel || '高海拔垭口山风',
      notes: inspiration?.soundscapeNotes || '稀薄空气擦过冰碛石脊与经幡的呼啸声',
      url: './assets/audio/wind-field.flac',
    };
  }
  return {
    label: inspiration?.soundscapeLabel || '林间溪流与户外风声',
    notes: inspiration?.soundscapeNotes || '先听一段原地收录的自然背景底噪，再决定站哪个机位',
    url: './assets/national-trails/sound/creek.m4a',
  };
}

function buildSensoryKitPhrase(wardrobeKind, profile) {
  if (wardrobeKind === 'dive') {
    const info = describeDiveLoadout(profile?.diveLoadout);
    const maskText = info.loadout.mask === 'tinted' ? '柔光护眼' : '高透视野';
    const finsText = info.loadout.fins === 'cruise' ? '长距滑行' : '深潜灵活';
    const camText = info.loadout.camera ? '微单就绪' : '空手轻潜';
    return `${finsText} · ${maskText} · ${camText}`;
  }
  const info = describeAlpineLoadout(profile);
  const { weightKg, insulation, iceGripBonus } = info.evaluation.totals;
  const wPhrase = weightKg <= 9.5 ? '轻装长距' : weightKg <= 12.2 ? '负重均衡' : '重装稳行';
  const warmPhrase = insulation >= 82 ? '高寒锁温' : insulation >= 65 ? '抗风充裕' : '轻暖防风';
  const gripPhrase = iceGripBonus >= 12 ? '冰壁咬合强' : '稳步抓地';
  return `${warmPhrase} · ${wPhrase} · ${gripPhrase}`;
}

function resolveReadinessForPlace(place, expId = null) {
  if (!place?.has3DScene) {
    return { ready: false, show3DBadge: false, statusLabel: '实景图鉴', discoveryPoints: [] };
  }
  if (String(place.id || '').startsWith('ugc-') || String(expId || '').startsWith('ugc-')) {
    return { ready: true, show3DBadge: true, statusLabel: '共创 3D 现场', qaScore: 91, effectiveDriver: 'landmark-roam', discoveryPoints: [] };
  }
  try {
    if (expId && sceneReadinessMod?.getSceneReadiness) {
      return sceneReadinessMod.getSceneReadiness(expId);
    }
    if (sceneReadinessMod?.getSceneReadinessForPlace) {
      return sceneReadinessMod.getSceneReadinessForPlace(place.id);
    }
  } catch {}
  return { ready: false, show3DBadge: false, statusLabel: '3D 制作中', discoveryPoints: [] };
}

/**
 * Editorial Place Detail: 「目的地灵感志 × 现场通行证」.
 * Preserves `buildCleanLocationMeta` & `localizeMapPointName` named exports.
 */
export function renderPlaceDetailIntoSheet({
  headerSlot,
  bodySlot,
  place,
  destinationRegistry,
  storyRegistry,
  storage,
  backLabel = null,
  onBackToList,
  onSelectNearbyPlace,
  onEnterExperience,
  onOpenStory,
} = {}) {
  const scope = createDisposableScope();
  let selectedExpIndex = 0;
  let activeCompIndex = 0;
  let activeCompCtrl = null;
  let mapCtrl = null;
  let pendingMapFocusId = null;
  let knownAnchors = [];
  let richPlaceData = null;
  let soundPlayer = null;
  let isSoundPlaying = false;

  headerSlot.innerHTML = '';

  const inspiration = storyRegistry?.getPlaceInspiration?.(place.id)
    || PLACE_INSPIRATION_V3[place.id]
    || null;
  const isWished = storage.loadWishlist().includes(place.id);
  const stories = storyRegistry.getByPlace(place.id, storage) || [];
  const heroCredit = String(inspiration?.heroCreditOverride || place.hero?.credit || '').trim();
  let activeHero = { ...place.hero, credit: heroCredit };
  const initialHeroKey = normalizeMediaKey(place.hero.url);
  const initialHeroSourceKey = normalizeMediaKey(place.hero.sourceUrl || place.hero.source);

  function stopSoundscape() {
    if (soundPlayer) {
      try {
        soundPlayer.pause();
        soundPlayer.currentTime = 0;
      } catch {}
    }
    isSoundPlaying = false;
    const btn = bodySlot.querySelector('[data-toggle-soundscape]');
    if (btn) {
      btn.classList.remove('is-playing');
      btn.setAttribute('aria-pressed', 'false');
      const iconHost = btn.querySelector('[data-sound-icon]');
      if (iconHost) iconHost.innerHTML = icon('play', 15);
    }
  }
  scope.add(() => {
    stopSoundscape();
    soundPlayer = null;
  });

  function getActiveExp() {
    return place.experiences[selectedExpIndex] || place.primaryExperience || null;
  }

  function getMergedComparisons() {
    const baseList = Array.isArray(place.comparisons) ? place.comparisons : [];
    const extraList = Array.isArray(richPlaceData?.comparisons) ? richPlaceData.comparisons : [];
    const seen = new Set();
    const out = [];
    for (const c of [...baseList, ...extraList]) {
      if (!c) continue;
      const key = `${c.anchorId || ''}|${c.title || ''}|${c.work?.src || ''}|${c.real?.src || ''}`;
      if (seen.has(key)) continue;
      const realUrlKey = normalizeMediaKey(c.real?.src || c.real?.url);
      const realSrcKey = normalizeMediaKey(c.real?.source || c.real?.sourceUrl);
      if (!c.work?.src && ((realUrlKey && realUrlKey === initialHeroKey) || (realSrcKey && realSrcKey === initialHeroSourceKey))) continue;
      seen.add(key);
      out.push(c);
    }
    return out;
  }

  function syncDeduplicatedHeroMedia() {
    const heroEl = bodySlot.querySelector('.ml-detail-hero');
    const heroImg = bodySlot.querySelector('[data-hero-zoom]');
    if (!heroEl) return;
    const mergedComps = getMergedComparisons();
    const compRealKeys = new Set(
      mergedComps
        .flatMap((c) => [
          normalizeMediaKey(c.real?.src || c.real?.url),
          normalizeMediaKey(c.real?.source || c.real?.sourceUrl),
        ])
        .filter(Boolean),
    );
    const heroCollides = (initialHeroKey && compRealKeys.has(initialHeroKey))
      || (initialHeroSourceKey && compRealKeys.has(initialHeroSourceKey));
    if (!heroCollides) {
      heroEl.classList.remove('is-editorial-masthead');
      if (heroImg) heroImg.hidden = false;
      return;
    }
    const candidates = [
      ...knownAnchors.filter((a) => /山|盆地|展望|全景|湖|海岸|神社|寺|祭/.test(a.name || '')).map((a) => a.photo),
      ...knownAnchors.map((a) => a.photo),
      ...(Array.isArray(richPlaceData?.observations) ? richPlaceData.observations.map((o) => o.photo) : []),
    ]
      .map((p) => (typeof p === 'string' ? { url: p } : p))
      .filter((p) => {
        if (!p?.url) return false;
        const uKey = normalizeMediaKey(p.url);
        const sKey = normalizeMediaKey(p.sourceUrl || p.source);
        return !compRealKeys.has(uKey) && (!sKey || !compRealKeys.has(sKey));
      });

    if (candidates.length > 0 && heroImg) {
      const altPhoto = candidates[0];
      activeHero = {
        ...activeHero,
        url: altPhoto.url,
        alt: altPhoto.alt || place.name,
        position: altPhoto.position || '50% 50%',
        credit: altPhoto.credit || activeHero.credit,
        sourceUrl: altPhoto.sourceUrl || activeHero.sourceUrl,
      };
      heroImg.src = activeHero.url;
      heroImg.alt = activeHero.alt;
      heroImg.style.objectPosition = activeHero.position;
      heroImg.hidden = false;
      heroEl.classList.remove('is-editorial-masthead');
    } else {
      heroEl.classList.add('is-editorial-masthead');
      if (heroImg) heroImg.hidden = true;
    }
  }

  function renderReadinessEtchedLine() {
    const activeExp = getActiveExp();
    const readiness = resolveReadinessForPlace(place, activeExp?.id);
    if (!place.has3DScene) {
      return renderEtchedMetaLine([place.categoryLabel || '风物图鉴', buildCleanLocationMeta(place, displayName)]);
    }
    if (readiness.ready) {
      return `<span class="v3-etched-meta-line"><span class="v3-portal-dot"></span><span>${esc(readiness.statusLabel || '3D 现场')}</span><span class="v3-etched-sep" aria-hidden="true">·</span><span>${esc(buildCleanLocationMeta(place, displayName))}</span></span>`;
    }
    return renderEtchedMetaLine(['3D 制作中', buildCleanLocationMeta(place, displayName)]);
  }

  function isReady3DNow() {
    const activeExp = getActiveExp();
    return Boolean(place.has3DScene && activeExp && resolveReadinessForPlace(place, activeExp.id).ready);
  }

  function buildStickyCtaHtml() {
    const activeExp = getActiveExp();
    const readiness = resolveReadinessForPlace(place, activeExp?.id);
    if (!place.has3DScene || !activeExp || !readiness.ready) {
      const wishedNow = storage.loadWishlist().includes(place.id);
      return `
        <button type="button" class="v3-wish-reminder-btn" data-wish-cta aria-pressed="${wishedNow}">
          ${icon(wishedNow ? 'heartFilled' : 'heart', 16)}
          <span>${wishedNow ? '已收藏 · 3D 上线提醒' : '收藏，3D 上线提醒'}</span>
        </button>
      `;
    }
    const label = (['published-scene', 'sharp-photo'].includes(activeExp.driver) || place.experiences.length > 1
      ? activeExp.entryLabel
      : null)
      || inspiration?.ctaLabel
      || stories[0]?.primaryExperienceLabel
      || activeExp.entryLabel
      || '进入 3D 现场';
    return renderLiquidPill({
      label,
      iconHtml: icon('cube3d', 16),
      attrs: 'data-launch-exp',
      portal: true,
    });
  }

  function buildPrepControlsHtml() {
    const activeExp = getActiveExp();
    if (!place.has3DScene || !activeExp) return '';
    return place.experiences.length > 1
      ? renderNakedTabRail({
          items: place.experiences.map((exp, idx) => ({
            id: String(idx),
            label: exp.shortTitle || exp.title,
            attrs: `data-select-exp="${idx}"`,
          })),
          activeId: String(selectedExpIndex),
        })
      : '';
  }

  function buildDiscoveryPoints() {
    const activeExp = getActiveExp();
    const readiness = resolveReadinessForPlace(place, activeExp?.id);
    const curated = Array.isArray(inspiration?.discoveryPoints) && inspiration.discoveryPoints.length
      ? inspiration.discoveryPoints
      : (Array.isArray(readiness?.discoveryPoints) && readiness.discoveryPoints.length ? readiness.discoveryPoints : []);
    if (curated.length) {
      return curated.slice(0, 5).map((pt, idx) => ({
        indexLabel: String(idx + 1).padStart(2, '0'),
        title: pt.title || pt.name || pt.label || `发现点 ${idx + 1}`,
        clue: pt.clue || pt.description || pt.hint || pt.subtitle || '',
        fieldVisit: pt.fieldVisit || null,
        anchorId: pt.anchorId || null,
      }));
    }

    const derived = [];
    const seenTitles = new Set();
    for (const st of stories) {
      if (st.fieldVisit && !seenTitles.has(st.title)) {
        seenTitles.add(st.title);
        derived.push({
          title: st.spotCheats?.[0]?.label || st.primaryExperienceLabel || st.placeName,
          clue: st.voiceNote || st.dek,
          fieldVisit: st.fieldVisit,
          anchorId: null,
        });
      }
      if (derived.length >= 3) break;
    }
    for (const c of getMergedComparisons()) {
      const t = c.anchorName || c.title;
      if (t && !seenTitles.has(t)) {
        seenTitles.add(t);
        derived.push({
          title: t,
          clue: c.caption || '对照实拍与作品视角的定格角度。',
          fieldVisit: null,
          anchorId: c.anchorId || null,
        });
      }
      if (derived.length >= 4) break;
    }
    const nodes = Array.isArray(richPlaceData?.guide?.nodes) ? richPlaceData.guide.nodes : [];
    for (const n of nodes) {
      const label = localizeMapPointName(n.label);
      if (label && !seenTitles.has(label)) {
        seenTitles.add(label);
        const matchedAnchor = knownAnchors.find((a) => a.name === label || a.rawName === n.label);
        derived.push({
          title: label,
          clue: n.value || n.description || (Number.isFinite(n.elevation) ? `海拔 ${n.elevation} m 观察点` : '沿途值得一停的观察点。'),
          fieldVisit: null,
          anchorId: matchedAnchor?.id || null,
        });
      }
      if (derived.length >= 5) break;
    }
    for (const a of knownAnchors) {
      if (a.name && !seenTitles.has(a.name) && a.id !== place.id && a.id !== 'home') {
        seenTitles.add(a.name);
        derived.push({
          title: a.name,
          clue: a.description || a.hint || '路线上的实测坐标地标。',
          fieldVisit: null,
          anchorId: a.id,
        });
      }
      if (derived.length >= 4) break;
    }
    return derived.slice(0, 5).map((pt, idx) => ({
      ...pt,
      indexLabel: String(idx + 1).padStart(2, '0'),
    }));
  }

  function renderDiscoveryPointsSection() {
    const sec = bodySlot.querySelector('[data-discovery-points-section]');
    if (!sec) return;
    const points = buildDiscoveryPoints();
    if (!points.length) {
      sec.hidden = true;
      return;
    }
    sec.hidden = false;
    sec.innerHTML = `
      <span class="ml-section-heading">必看机位（${points.length}）</span>
      <div class="v3-discovery-list">
        ${points.map((pt, idx) => `
          <div class="v3-discovery-card" data-discovery-point="${esc(pt.id || `dp-${idx + 1}`)}">
            <span class="v3-discovery-idx">${esc(pt.indexLabel)}</span>
            <div class="v3-discovery-body">
              <strong>${esc(pt.title)}</strong>
              ${pt.clue ? `<p>${esc(pt.clue)}</p>` : ''}
              ${pt.fieldVisit && place.has3DScene && resolveReadinessForPlace(place, getActiveExp()?.id).ready ? `
                <button type="button" class="v3-discovery-jump" data-jump-spot="${idx}">
                  <span>站去这个机位</span>
                  ${icon('arrowUpRight', 13)}
                </button>
              ` : pt.anchorId ? `
                <button type="button" class="v3-discovery-jump" data-focus-anchor="${esc(pt.anchorId)}">
                  <span>在路线图标出</span>
                  ${icon('pin', 12)}
                </button>
              ` : ''}
            </div>
          </div>
        `).join('')}
      </div>
    `;
    sec._points = points;
  }

  function renderMomentsStrip() {
    const sec = bodySlot.querySelector('[data-moments-section]');
    if (!sec) return;
    const userJournals = (storage.loadJournals?.() || []).filter((j) => j.placeId === place.id);
    const moments = [];

    for (const st of stories) {
      const thumb = st.frames?.[0]?.url || st.media?.[0]?.posterUrl || st.media?.[0]?.url || '';
      if (!thumb) continue;
      moments.push({
        kind: 'story',
        id: st.id,
        thumb,
        title: st.title,
        author: st.authorName || '同行摄影者',
      });
    }
    for (const j of userJournals) {
      const thumb = j.imageDataUrl || j.coverUrl || '';
      if (!thumb) continue;
      moments.push({
        kind: 'journal',
        id: j.id,
        thumb,
        title: j.title,
        author: '我的现场拍立得',
        caption: j.summary,
      });
    }

    if (!moments.length) {
      sec.hidden = true;
      return;
    }

    sec.hidden = false;
    sec.innerHTML = `
      <span class="ml-section-heading">现场笔记</span>
      <div class="v3-moments-strip" data-polaroid-strip data-place-moments>
        ${moments.slice(0, 12).map((m) => m.kind === 'story' ? `
          <button type="button" class="v3-moment-card" data-open-story="${esc(m.id)}">
            <div class="v3-moment-thumb"><img src="${esc(m.thumb)}" alt="${esc(m.title)}" loading="lazy"></div>
            <strong>${esc(m.title)}</strong>
            <small>${esc(m.author)}</small>
          </button>
        ` : `
          <button type="button" class="v3-moment-card" data-zoom-src="${esc(m.thumb)}" data-zoom-caption="${esc(m.title)}">
            <div class="v3-moment-thumb"><img src="${esc(m.thumb)}" alt="${esc(m.title)}" loading="lazy"></div>
            <strong>${esc(m.title)}</strong>
            <small>${esc(m.author)}</small>
          </button>
        `).join('')}
      </div>
    `;
  }

  function renderSoundAndWardrobeRow() {
    const slot = bodySlot.querySelector('[data-sound-wardrobe-slot]');
    if (!slot) return;
    const activeExp = getActiveExp();
    const spec = resolveSoundscapeSpec(place, inspiration);
    const hasWardrobe = Boolean(activeExp && (activeExp.wardrobeKind === 'alpine' || activeExp.wardrobeKind === 'dive'));
    const profile = storage.loadProfile();
    const kitPhrase = hasWardrobe ? buildSensoryKitPhrase(activeExp.wardrobeKind, profile) : '';

    slot.innerHTML = `
      <div class="v3-soundscape-bar">
        <button type="button" class="v3-soundscape-btn${isSoundPlaying ? ' is-playing' : ''}" data-toggle-soundscape data-sound-url="${esc(spec.url)}" aria-pressed="${isSoundPlaying}" aria-label="试听现场声景 · ${esc(spec.label)}">
          <span data-sound-icon>${icon(isSoundPlaying ? 'pause' : 'play', 15)}</span>
          <span style="min-width:0;display:flex;flex-direction:column;gap:1px">
            <strong style="font-size:13px;font-weight:600">声景 · ${esc(spec.label)}</strong>
            <small style="font-size:11.5px;color:var(--v3-ink-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(spec.notes)}</small>
          </span>
        </button>
        ${hasWardrobe ? `
          <button type="button" class="v3-wardrobe-link" data-open-wardrobe="${esc(activeExp.wardrobeKind)}" title="${esc(kitPhrase)}">
            <span>试衣出发</span>
            ${icon('chevronRight', 13)}
          </button>
        ` : ''}
      </div>
    `;
  }

  const prefixSepMatch = place.countryName
    ? place.name.match(new RegExp(`^${place.countryName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*[·/|]\\s*(.+)$`))
    : null;
  const displayName = prefixSepMatch ? prefixSepMatch[1].trim() : place.name;

  const soulTagline = String(
    inspiration?.soulTagline
    || stories[0]?.voiceNote
    || place.teaser
    || sanitizeEditorialCopy(place.description)
    || '有些风景在地图上只是坐标，站进去才听得出风向。'
  ).trim();

  const initialReady3D = isReady3DNow();

  bodySlot.innerHTML = `
    <div class="ml-place-detail">
      <figure class="ml-detail-hero ml-media-frame is-loaded">
        ${place.hero.url ? `<img src="${esc(place.hero.url)}" alt="${esc(place.hero.alt)}" draggable="false" style="object-position:${esc(place.hero.position)};opacity:1;cursor:zoom-in;user-select:none;-webkit-user-drag:none" data-hero-zoom>` : ''}
        ${renderProgressiveVeil({ position: 'top', heightPx: 48 })}
        <figcaption class="ml-detail-hero-scrim" style="pointer-events:none">
          <div class="v3-detail-hero-actions" style="pointer-events:auto">
            <button type="button" class="v3-optical-action-glyph is-over-media v3-hero-disc-btn${backLabel ? ' is-return-pill' : ''}" data-back-list aria-label="${esc(backLabel || '返回地点列表')}">
              ${icon('back', backLabel ? 16 : 18)}
              ${backLabel ? `<span>${esc(backLabel)}</span>` : ''}
            </button>
            <button type="button" class="v3-optical-action-glyph is-over-media v3-hero-disc-btn is-heart${isWished ? ' is-liked' : ''}" data-toggle-wish aria-pressed="${isWished}" aria-label="${isWished ? '移出心愿单' : '加入探索心愿单'}"${initialReady3D ? '' : ' hidden'}>
              ${icon(isWished ? 'heartFilled' : 'heart', 18)}
            </button>
          </div>
          <div class="v3-detail-hero-bottom">
            <h2>${esc(displayName)}</h2>
          </div>
        </figcaption>
      </figure>

      <div style="display:flex;flex-direction:column;gap:8px">
        <div data-readiness-line>${renderReadinessEtchedLine()}</div>
        <p class="v3-detail-soul-tagline" data-detail-intro>${esc(soulTagline)}</p>
        <div data-prep-controls>${buildPrepControlsHtml()}</div>
        <div class="v3-detail-sticky-cta" data-sticky-cta-slot>
          ${buildStickyCtaHtml()}
        </div>
      </div>

      <section class="ml-section-block" data-discovery-points-section hidden></section>

      <section class="ml-section-block" data-moments-section></section>

      <div data-sound-wardrobe-slot></div>

      <section class="ml-section-block" data-comparison-section hidden>
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">
          <span class="ml-section-heading">原画与实景对照</span>
          <small data-comparison-count style="font:var(--v3-type-etched);color:var(--v3-ink-3)"></small>
        </div>
        <div data-comparison-tabs hidden></div>
        <div data-comparison-locator></div>
        <div data-comparison-host></div>
      </section>

      <section class="ml-section-block" data-guide-section hidden></section>

      <section class="ml-section-block" data-map-section>
        <span class="ml-section-heading">路线与方位</span>
        <div class="ml-map-box" data-place-map-host>
          <div style="height:100%;display:grid;place-items:center;color:var(--v3-ink-3);font-size:12.5px">正在铺开周边路线底图…</div>
        </div>
        <div data-map-selected-point hidden></div>
        <div class="v3-naked-tab-rail" data-map-points-strip hidden></div>
      </section>

      <section class="ml-section-block" data-related-places-section hidden></section>

      <div data-archive-slot>
        <details class="ml-archive-details">
          <summary>
            <span>坐标与档案</span>
            ${icon('chevronDown', 14)}
          </summary>
          <div class="ml-archive-body">
            <dl class="ml-facts-grid">
              <div><dt>经纬坐标</dt><dd>${Math.abs(place.lat).toFixed(3)}°${place.lat >= 0 ? 'N' : 'S'} · ${Math.abs(place.lon).toFixed(3)}°${place.lon >= 0 ? 'E' : 'W'}</dd></div>
              ${place.elevationLabel ? `<div><dt>参考海拔</dt><dd>${esc(place.elevationLabel)}</dd></div>` : ''}
            </dl>
            ${activeHero.credit ? `
              <div>封面摄影：${activeHero.sourceUrl ? `<a href="${esc(activeHero.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(activeHero.credit)} ↗</a>` : esc(activeHero.credit)}</div>
            ` : ''}
          </div>
        </details>
      </div>
    </div>
  `;

  bodySlot.scrollTop = 0;

  // Render initial sections before async pack finishes
  syncDeduplicatedHeroMedia();
  renderDiscoveryPointsSection();
  renderMomentsStrip();
  renderSoundAndWardrobeRow();
  renderComparisons(false);
  scope.add(() => activeCompCtrl?.destroy?.());

  // Probe scene-readiness.json if needed so UI updates cleanly once loaded
  const readinessProbe = sceneReadinessMod?.loadSceneReadinessIndex
    ? sceneReadinessMod.loadSceneReadinessIndex().catch(() => null)
    : (typeof fetch === 'function'
        ? fetch('./scene-visits/scene-readiness.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)
        : Promise.resolve(null));
  Promise.resolve(readinessProbe).then(() => {
    if (scope.disposed) return;
    const readyNow = isReady3DNow();
    const rSlot = bodySlot.querySelector('[data-readiness-line]');
    if (rSlot) rSlot.innerHTML = renderReadinessEtchedLine();
    const pSlot = bodySlot.querySelector('[data-prep-controls]');
    if (pSlot) pSlot.innerHTML = buildPrepControlsHtml();
    const ctaSlot = bodySlot.querySelector('[data-sticky-cta-slot]');
    if (ctaSlot) ctaSlot.innerHTML = buildStickyCtaHtml();
    const heroWishBtn = bodySlot.querySelector('[data-toggle-wish]');
    if (heroWishBtn) heroWishBtn.hidden = !readyNow;
    renderDiscoveryPointsSection();
  });

  function focusAnchorOnMap(anchorId, scrollToMap = false) {
    if (!anchorId) return;
    if (mapCtrl?.focus) {
      mapCtrl.focus(anchorId);
    } else {
      pendingMapFocusId = anchorId;
    }
    const anchorObj = knownAnchors.find((a) => a.id === anchorId);
    if (anchorObj) renderSelectedMapPoint(anchorObj);
    if (scrollToMap) {
      bodySlot.querySelector('[data-place-map-host]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function renderComparisons(focusMapOnSwitch = false) {
    const list = getMergedComparisons();
    const section = bodySlot.querySelector('[data-comparison-section]');
    const countEl = bodySlot.querySelector('[data-comparison-count]');
    const tabsEl = bodySlot.querySelector('[data-comparison-tabs]');
    const locatorEl = bodySlot.querySelector('[data-comparison-locator]');
    const compHost = bodySlot.querySelector('[data-comparison-host]');
    if (!section || !compHost) return;

    activeCompCtrl?.destroy?.();
    activeCompCtrl = null;

    if (!list.length) {
      section.hidden = true;
      return;
    }

    section.hidden = false;
    activeCompIndex = Math.max(0, Math.min(list.length - 1, activeCompIndex));
    const entry = list[activeCompIndex];

    if (countEl) {
      countEl.textContent = list.length > 1 ? `${list.length} 处机位` : '';
    }

    if (tabsEl) {
      if (list.length > 1) {
        tabsEl.hidden = false;
        tabsEl.innerHTML = renderNakedTabRail({
          items: list.map((c, idx) => ({
            id: String(idx),
            label: c.anchorName || c.title || `机位 ${idx + 1}`,
            attrs: `data-comp-idx="${idx}"`,
          })),
          activeId: String(activeCompIndex),
        });
      } else {
        tabsEl.hidden = true;
        tabsEl.innerHTML = '';
      }
    }

    if (locatorEl) {
      const canLocate = entry.anchorId && (knownAnchors.some((a) => a.id === entry.anchorId) || list.length > 1);
      locatorEl.innerHTML = canLocate ? `
        <button type="button" class="v3-discovery-jump" data-focus-anchor="${esc(entry.anchorId)}">
          ${icon('map', 13)}
          <span>${esc(entry.anchorName || '当前对照机位')} · 在路线图标出</span>
        </button>
      ` : '';
    }

    try {
      const activeHeroKey = normalizeMediaKey(activeHero.url);
      const entryToRender = { ...entry };
      if (entry.work?.src && normalizeMediaKey(entry.real?.src) === activeHeroKey && list.length === 1 && entry.work?.type !== 'image') {
        entryToRender.real = { ...entry.real, src: '' };
      }
      activeCompCtrl = mountSceneComparison(compHost, entryToRender, {
        url: (u) => u || '',
        photo: (p) => openPhotoLightbox({ src: p.url, caption: p.caption, credit: p.credit, sourceUrl: p.sourceUrl }),
        icon: (name, sz) => {
          const mapped = name === 'up' ? 'arrowUpRight' : name === 'play' ? 'play' : name === 'frame' ? 'frame' : 'camera';
          return icon(mapped, sz || 15);
        },
      });
      if (focusMapOnSwitch && entry.anchorId) {
        focusAnchorOnMap(entry.anchorId, false);
      }
    } catch {}
  }

  function renderSelectedMapPoint(pt) {
    const box = bodySlot.querySelector('[data-map-selected-point]');
    const strip = bodySlot.querySelector('[data-map-points-strip]');
    if (!box || !pt) return;

    if (strip) {
      for (const btn of strip.querySelectorAll('[data-map-point]')) {
        const active = btn.dataset.mapPoint === pt.id;
        btn.setAttribute('aria-pressed', String(active));
        btn.classList.toggle('is-active', active);
      }
    }

    const isHome = pt.id === place.id || pt.id === 'home' || pt.id === 'center' || pt.id === 'place';
    if (isHome) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }

    const compIdx = getMergedComparisons().findIndex((c) => c.anchorId === pt.id);
    if (compIdx >= 0 && compIdx !== activeCompIndex) {
      activeCompIndex = compIdx;
      renderComparisons(false);
    }

    const dist = formatDistanceMeters(place, pt);
    const note = pt.description || pt.hint || '';
    const thumb = typeof pt.photo === 'string' ? pt.photo : pt.photo?.url || '';
    const canJumpPlace = pt.destinationId && destinationRegistry?.getById?.(pt.destinationId);

    box.hidden = false;
    box.className = 'ml-map-point-card';
    box.innerHTML = `
      ${thumb && normalizeMediaKey(thumb) !== normalizeMediaKey(activeHero.url) ? `
        <button type="button" class="ml-map-point-thumb" data-zoom-src="${esc(thumb)}" data-zoom-caption="${esc(pt.name)}">
          <img src="${esc(thumb)}" alt="${esc(pt.name)}" loading="lazy">
        </button>
      ` : ''}
      <div style="min-width:0;flex:1">
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">
          <strong style="font-size:13px;color:var(--v3-ink-1)">${esc(pt.name)}</strong>
          ${dist ? `<small style="font:var(--v3-type-etched);color:var(--v3-signal-3d)">${esc(dist)}</small>` : ''}
        </div>
        ${note ? `<p style="font-size:12px;color:var(--v3-ink-2);margin-top:3px;line-height:1.5">${esc(note)}</p>` : ''}
        ${canJumpPlace ? `
          <button type="button" class="v3-discovery-jump" data-jump-nearby="${esc(pt.destinationId)}">
            <span>前往「${esc(canJumpPlace.shortName)}」</span>
            ${icon('chevronRight', 13)}
          </button>
        ` : ''}
      </div>
    `;
  }

  function renderRichAtlasSections(rich) {
    if (!rich || scope.disposed) return;

    // Guide Nodes & Interactive Surveyed Route Elevation Profile
    const guideSec = bodySlot.querySelector('[data-guide-section]');
    const rawNodes = Array.isArray(rich.guide?.nodes) && rich.guide.nodes.length
      ? rich.guide.nodes
      : (Array.isArray(rich.facts)
          ? rich.facts.filter((f) => f?.label && f?.value && !/经度|纬度|坐标|国家|可用状态|3D/.test(f.label)).slice(0, 6)
          : []);
    const routeProfile = Array.isArray(rich.route?.elevationProfile)
      ? rich.route.elevationProfile.filter((pt) => Number.isFinite(pt?.elevationM))
      : [];

    if (guideSec && (rawNodes.length || routeProfile.length >= 2)) {
      guideSec.hidden = false;
      let elevSvg = '';

      if (routeProfile.length >= 2) {
        const elevs = routeProfile.map((v) => v.elevationM);
        const lo = Math.min(...elevs);
        const hi = Math.max(...elevs);
        const span = Math.max(4, hi - lo);
        const mid = (lo + hi) / 2;
        const viewLo = mid - span / 2;
        const maxDist = Math.max(1, Number(rich.route?.lengthM) || Number(routeProfile.at(-1)?.distanceM) || routeProfile.length);
        let gainM = 0;
        for (let k = 1; k < elevs.length; k++) {
          const d = elevs[k] - elevs[k - 1];
          if (d > 0.15) gainM += d;
        }
        const pts = routeProfile.map((pt, idx) => {
          const distRatio = Number.isFinite(pt.distanceM)
            ? Math.min(1, Math.max(0, pt.distanceM / maxDist))
            : idx / Math.max(1, routeProfile.length - 1);
          return {
            x: 8 + 284 * distRatio,
            y: 50 - 38 * ((pt.elevationM - viewLo) / span),
          };
        });
        const poly = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
        const area = `8,56 ${poly} ${pts.at(-1).x.toFixed(1)},56`;
        const distLabel = maxDist >= 1000 ? `${(maxDist / 1000).toFixed(2)} km` : `${Math.round(maxDist)} m`;
        const gainText = gainM >= 2 ? ` · 累计爬升 +${Math.round(gainM)} m` : '';
        elevSvg = `
          <div class="ml-elev-profile">
            <svg viewBox="0 0 300 60" preserveAspectRatio="none" aria-label="路线沿途实测高程剖面">
              <defs>
                <linearGradient id="mlElevAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="rgba(229, 183, 118, 0.28)"/>
                  <stop offset="100%" stop-color="rgba(229, 183, 118, 0.0)"/>
                </linearGradient>
              </defs>
              <polygon points="${area}" fill="url(#mlElevAreaGrad)"/>
              <polyline points="${poly}" fill="none" stroke="var(--v3-signal-3d)" stroke-width="1.85" vector-effect="non-scaling-stroke"/>
              <circle cx="${pts[0].x.toFixed(1)}" cy="${pts[0].y.toFixed(1)}" r="3.1" fill="var(--v3-signal-3d)"/>
              <circle cx="${pts.at(-1).x.toFixed(1)}" cy="${pts.at(-1).y.toFixed(1)}" r="3.1" fill="var(--v3-cinema-ink-1)"/>
            </svg>
            <small class="ml-tabular">路线长度 ${distLabel} · 高程 ${Math.round(lo).toLocaleString('en-US')} – ${Math.round(hi).toLocaleString('en-US')} m${gainText}</small>
          </div>
        `;
      } else {
        const measured = rawNodes.flatMap((n, i) => (Number.isFinite(n.elevation) ? [{ i, e: n.elevation }] : []));
        if (measured.length >= 2) {
          const lo = Math.min(...measured.map((v) => v.e));
          const hi = Math.max(...measured.map((v) => v.e));
          const pts = measured.map(({ i, e }) => ({
            i,
            x: 10 + (280 * i) / Math.max(1, rawNodes.length - 1),
            y: 52 - (40 * (e - lo)) / Math.max(1, hi - lo),
          }));
          const poly = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
          elevSvg = `
            <div class="ml-elev-profile">
              <svg viewBox="0 0 300 60" preserveAspectRatio="none" aria-label="路线沿途实测海拔剖面">
                <polyline points="${poly}" fill="none" stroke="var(--v3-signal-3d)" stroke-width="1.8" vector-effect="non-scaling-stroke"/>
                ${pts.map((p, idx) => `<circle data-elev-dot="${p.i}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${idx === 0 ? '3.5' : '2.6'}" fill="${idx === 0 ? 'var(--v3-signal-3d)' : 'var(--v3-ink-2)'}"/>`).join('')}
              </svg>
              <small class="ml-tabular">实测路标高程 · ${lo.toLocaleString('en-US')} – ${hi.toLocaleString('en-US')} m</small>
            </div>
          `;
        }
      }

      const heading = rich.guide?.title || (routeProfile.length >= 2 ? (rich.route?.label ? `高程剖面 · ${rich.route.label}` : '实测路线高程剖面') : '沿途地标与节奏');
      guideSec.innerHTML = `
        <span class="ml-section-heading">${esc(heading)}</span>
        ${elevSvg}
        ${rawNodes.length ? `
          <div class="v3-naked-tab-rail" data-guide-nodes>
            ${rawNodes.map((n, i) => `
              <button type="button" class="v3-naked-tab${i === 0 ? ' is-active' : ''}" data-guide-idx="${i}" aria-pressed="${i === 0}">
                <span>${esc(localizeMapPointName(n.label))}</span>
                ${Number.isFinite(n.elevation) ? `<small style="opacity:0.62;font-family:var(--v3-font-mono);font-size:11px">${n.elevation}m</small>` : ''}
              </button>
            `).join('')}
          </div>
          <div class="ml-guide-readout" data-guide-readout></div>
        ` : ''}
      `;

      if (rawNodes.length) {
        const updateGuideReadout = (idx) => {
          const node = rawNodes[idx];
          if (!node) return;
          for (const b of guideSec.querySelectorAll('[data-guide-idx]')) {
            const active = Number(b.dataset.guideIdx) === idx;
            b.setAttribute('aria-pressed', String(active));
            b.classList.toggle('is-active', active);
          }
          for (const c of guideSec.querySelectorAll('[data-elev-dot]')) {
            const active = Number(c.dataset.elevDot) === idx;
            c.setAttribute('r', active ? '3.8' : '2.5');
            c.setAttribute('fill', active ? 'var(--v3-signal-3d)' : 'var(--v3-ink-2)');
          }
          const readout = guideSec.querySelector('[data-guide-readout]');
          const txt = [
            Number.isFinite(node.elevation) ? `海拔 ${node.elevation.toLocaleString('en-US')} m` : '',
            node.value || node.description || '',
          ].filter(Boolean).join(' · ');
          if (readout) {
            readout.textContent = txt;
            readout.hidden = !txt;
          }
          const matchedAnchor = knownAnchors.find((a) => a.name === localizeMapPointName(node.label) || a.rawName === node.label);
          if (matchedAnchor && idx > 0) {
            focusAnchorOnMap(matchedAnchor.id, false);
          }
        };
        updateGuideReadout(0);
        guideSec.addEventListener('click', (ev) => {
          const btn = ev.target.closest('[data-guide-idx]');
          if (btn) updateGuideReadout(Number(btn.dataset.guideIdx) || 0);
        });
      }
    }

    // Related Destinations (`rich.nearby` + `rich.related`)
    const relSec = bodySlot.querySelector('[data-related-places-section]');
    if (relSec && destinationRegistry?.getById) {
      const seenRel = new Set([place.id]);
      const recs = [];
      const rawRecs = [
        ...(Array.isArray(rich.nearby) ? rich.nearby.map((x) => ({ ...x, isNearby: true })) : []),
        ...(Array.isArray(rich.related) ? rich.related.map((x) => ({ ...x, isNearby: false })) : []),
      ];
      for (const item of rawRecs) {
        if (!item?.id || seenRel.has(item.id)) continue;
        const dest = destinationRegistry.getById(item.id);
        if (!dest) continue;
        seenRel.add(item.id);
        recs.push({ dest, reason: item.reason || (item.isNearby ? '周边坐标' : dest.categoryLabel), distanceKm: item.distanceKm, isNearby: item.isNearby });
        if (recs.length >= 4) break;
      }
      if (recs.length) {
        const hasNearby = recs.some((r) => r.isNearby);
        relSec.hidden = false;
        relSec.innerHTML = `
          <span class="ml-section-heading">${hasNearby ? '顺路还可以去看看' : '气息相近的下一站'}</span>
          <div class="ml-place-list">
            ${recs.map(({ dest, reason, distanceKm, isNearby }) => {
              const distTag = Number.isFinite(distanceKm) && (isNearby || distanceKm < 180)
                ? `相距 ${distanceKm < 10 ? distanceKm.toFixed(1) : Math.round(distanceKm)} km`
                : dest.countryName || dest.regionLabel;
              const relReadiness = dest.has3DScene ? resolveReadinessForPlace(dest) : null;
              const isReady3D = Boolean(dest.has3DScene && relReadiness?.ready && relReadiness?.isFull3DScene !== false && dest.primaryExperience?.driver !== 'sharp-photo');
              return `
                <button type="button" class="ml-place-row" data-jump-nearby="${esc(dest.id)}">
                  ${dest.hero.thumb ? `<div class="ml-place-row-thumb ml-media-frame is-loaded"><img src="${esc(dest.hero.thumb)}" alt="" style="opacity:1" loading="lazy"></div>` : ''}
                  <div class="ml-place-row-info">
                    <div class="ml-place-row-title">
                      <strong>${esc(dest.shortName)}</strong>
                      ${isReady3D ? `<span class="v3-portal-dot"></span>` : ''}
                    </div>
                    <span class="ml-place-row-sub">${esc([distTag, reason, dest.teaser].filter(Boolean).join(' · '))}</span>
                  </div>
                  <span style="color:var(--v3-ink-3);flex:none">${icon('chevronRight', 15)}</span>
                </button>
              `;
            }).join('')}
          </div>
        `;
      } else {
        relSec.hidden = true;
      }
    }

    // Bottom Default-Collapsed Drawer: Lat/Lon, Elevation, Facts, Observations & Provenance Credits
    const archiveSlot = bodySlot.querySelector('[data-archive-slot]');
    const facts = (Array.isArray(rich.facts) ? rich.facts : []).filter((f) => f?.label && f?.value);
    const sources = Array.isArray(rich.sources) ? rich.sources.filter((s) => s?.label || s?.name || s?.url) : [];
    const reading = Array.isArray(rich.reading) ? rich.reading.filter((r) => r?.title || r?.label) : [];
    const obsList = (Array.isArray(rich.observations) ? rich.observations : [])
      .filter((o) => o && (o.title || o.text || o.description));
    const cleanIntro = sanitizeEditorialCopy(rich.intro);

    if (archiveSlot) {
      archiveSlot.innerHTML = `
        <details class="ml-archive-details">
          <summary>
            <span>坐标与档案</span>
            ${icon('chevronDown', 14)}
          </summary>
          <div class="ml-archive-body">
            ${cleanIntro && cleanIntro !== place.name ? `<p style="line-height:1.58;color:var(--v3-ink-2)">${esc(cleanIntro)}</p>` : ''}
            <dl class="ml-facts-grid">
              <div><dt>经纬坐标</dt><dd>${Math.abs(place.lat).toFixed(3)}°${place.lat >= 0 ? 'N' : 'S'} · ${Math.abs(place.lon).toFixed(3)}°${place.lon >= 0 ? 'E' : 'W'}</dd></div>
              ${place.elevationLabel ? `<div><dt>参考海拔</dt><dd>${esc(place.elevationLabel)}</dd></div>` : ''}
              ${facts.slice(0, 6).map((f) => `<div><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join('')}
            </dl>
            ${obsList.length ? `
              <div style="display:flex;flex-direction:column;gap:8px;margin-top:4px">
                ${obsList.slice(0, 3).map((o) => `
                  <div>
                    ${o.title ? `<strong style="display:block;color:var(--v3-ink-2);font-size:12px">${esc(o.title)}</strong>` : ''}
                    <p style="margin-top:2px;line-height:1.5">${esc(o.text || o.description || '')}</p>
                  </div>
                `).join('')}
              </div>
            ` : ''}
            ${reading.length ? `
              <div style="display:flex;flex-direction:column;gap:4px">
                ${reading.slice(0, 3).map((r) => r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.title || r.label)} ↗</a>` : `<span>${esc(r.title || r.label)}</span>`).join('')}
              </div>
            ` : ''}
            ${sources.length ? `
              <div style="display:flex;flex-wrap:wrap;gap:8px">
                ${sources.slice(0, 5).map((s) => s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label || s.name || '资料来源')} ↗</a>` : `<span>${esc(s.label || s.name)}</span>`).join(' · ')}
              </div>
            ` : ''}
            ${activeHero.credit ? `
              <div>封面摄影：${activeHero.sourceUrl ? `<a href="${esc(activeHero.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(activeHero.credit)} ↗</a>` : esc(activeHero.credit)}</div>
            ` : ''}
          </div>
        </details>
      `;
    }
  }

  // Load packed `./field-atlas/content/places/<id>.json` (skip static pack fetch for UGC & curated virtual places)
  const mapHost = bodySlot.querySelector('[data-place-map-host]');
  const mapSection = bodySlot.querySelector('[data-map-section]');
  const isCommunityPlace = String(place.id || '').startsWith('ugc-');
  const isVirtualWithoutAtlasPack = isCommunityPlace || String(place.id || '').startsWith('curated-');
  const richPromise = isVirtualWithoutAtlasPack || place.atlasUrl === false
    ? Promise.resolve(null)
    : fetch(place.atlasUrl || `./field-atlas/content/places/${encodeURIComponent(place.id)}.json`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
  richPromise.then((rich) => {
      if (scope.disposed) return;
      if (place.id === 'everest' && Array.isArray(rich?.guide?.nodes)) {
        for (const node of rich.guide.nodes) {
          if (node && node.elevation === 5364) node.elevation = 5256;
        }
      }
      richPlaceData = rich;
      knownAnchors = Array.isArray(rich?.anchors)
        ? rich.anchors.map((a) => ({
            ...a,
            rawName: a.name,
            name: localizeMapPointName(a.name),
            source: a.source || a.sourceUrl,
          }))
        : [];

      syncDeduplicatedHeroMedia();
      renderDiscoveryPointsSection();
      renderComparisons(false);
      renderRichAtlasSections(rich);

      if (!mapHost) return;
      if (isVirtualWithoutAtlasPack) {
        if (mapSection) mapSection.hidden = true;
        return;
      }
      const mapPlace = {
        ...place,
        group: rich?.group || place.group,
        kind: rich?.activity || place.kind,
      };

      mountPlaceMap(mapHost, {
        place: mapPlace,
        anchors: knownAnchors,
        route: rich?.route || null,
        onSelect(pt) {
          if (!scope.disposed) renderSelectedMapPoint(pt);
        },
        onPoints(pts) {
          if (scope.disposed) return;
          const strip = bodySlot.querySelector('[data-map-points-strip]');
          if (!strip) return;
          const filtered = (pts || []).filter(
            (p) => p?.id && p?.name && p.id !== place.id && p.id !== 'home' && p.id !== 'place' && p.name !== place.shortName,
          );
          if (!filtered.length) {
            strip.hidden = true;
            return;
          }
          strip.hidden = false;
          strip.innerHTML = filtered.slice(0, 10).map((p) => `
            <button type="button" class="v3-naked-tab" data-map-point="${esc(p.id)}" aria-pressed="false">
              <span>${esc(localizeMapPointName(p.name))}</span>
            </button>
          `).join('');
        },
      })
        .then((ctrl) => {
          if (scope.disposed) {
            ctrl?.destroy?.();
            return;
          }
          mapCtrl = ctrl;
          if (ctrl) scope.add(ctrl);
          if (pendingMapFocusId) {
            const fid = pendingMapFocusId;
            pendingMapFocusId = null;
            ctrl?.focus?.(fid);
          }
        })
        .catch(() => {
          if (!scope.disposed && mapHost.isConnected) {
            mapHost.innerHTML = `
              <div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:16px;text-align:center;color:var(--v3-ink-2);font-size:12.5px">
                ${icon('globe', 20)}
                <span>已锚定坐标 · 拖动地球可环视该区域地形</span>
              </div>
            `;
          }
        });
    });

  function syncWishlistUI(added) {
    const topBtn = bodySlot.querySelector('[data-toggle-wish]');
    if (topBtn) {
      topBtn.setAttribute('aria-pressed', String(added));
      topBtn.setAttribute('aria-label', added ? '移出心愿单' : '加入探索心愿单');
      topBtn.classList.toggle('is-liked', added);
      topBtn.innerHTML = icon(added ? 'heartFilled' : 'heart', 18);
    }
    const ctaSlot = bodySlot.querySelector('[data-sticky-cta-slot]');
    if (ctaSlot && !isReady3DNow()) {
      ctaSlot.innerHTML = buildStickyCtaHtml();
    }
    showToast(added ? `已收藏「${place.shortName}」` : '已取消收藏');
  }

  scope.listen(bodySlot, 'click', (e) => {
    if (e.target.closest('[data-back-list]')) {
      onBackToList?.();
      return;
    }
    if (e.target.closest('[data-toggle-wish]') || e.target.closest('[data-wish-cta]')) {
      const { added } = storage.toggleWishlist(place.id);
      syncWishlistUI(added);
      return;
    }
    if (e.target.closest('[data-hero-zoom]') && activeHero.url && !e.target.closest('[data-hero-zoom]').hidden) {
      openPhotoLightbox({
        src: activeHero.url,
        caption: `${activeHero.alt || place.name} · ${place.teaser || place.area}`,
        credit: activeHero.credit,
        sourceUrl: activeHero.sourceUrl,
      });
      return;
    }
    const zoomEl = e.target.closest('[data-zoom-src]');
    if (zoomEl) {
      openPhotoLightbox({
        src: zoomEl.dataset.zoomSrc,
        caption: zoomEl.dataset.zoomCaption || place.name,
      });
      return;
    }
    const soundBtn = e.target.closest('[data-toggle-soundscape]');
    if (soundBtn) {
      const url = soundBtn.dataset.soundUrl;
      if (isSoundPlaying) {
        stopSoundscape();
      } else if (url) {
        try {
          if (!soundPlayer || soundPlayer.datasetUrl !== url) {
            stopSoundscape();
            soundPlayer = new Audio(url);
            soundPlayer.loop = true;
            soundPlayer.volume = 0.45;
            soundPlayer.datasetUrl = url;
          }
          const p = soundPlayer.play();
          isSoundPlaying = true;
          soundBtn.classList.add('is-playing');
          soundBtn.setAttribute('aria-pressed', 'true');
          const iconHost = soundBtn.querySelector('[data-sound-icon]');
          if (iconHost) iconHost.innerHTML = icon('pause', 15);
          if (p && typeof p.catch === 'function') {
            p.catch(() => {
              stopSoundscape();
              showToast('轻点一次即可开启声景试听');
            });
          }
        } catch {
          stopSoundscape();
        }
      }
      return;
    }
    const jumpSpotBtn = e.target.closest('[data-jump-spot]');
    if (jumpSpotBtn) {
      const sec = bodySlot.querySelector('[data-discovery-points-section]');
      const pt = sec?._points?.[Number(jumpSpotBtn.dataset.jumpSpot)];
      const activeExp = getActiveExp();
      const readiness = resolveReadinessForPlace(place, activeExp?.id);
      if (pt?.fieldVisit && place.has3DScene && readiness.ready) {
        stopSoundscape();
        onEnterExperience?.(place.id, activeExp?.id || null, null, pt.fieldVisit, {
          mediaUrl: activeHero.url || '',
          focalPoint: activeHero.position || '50% 44%',
          entryMode: 'direct-match',
          originCardSelector: '.ml-detail-hero',
        });
      } else {
        showToast('该处 3D 现场正在制作中');
      }
      return;
    }
    const compTab = e.target.closest('[data-comp-idx]');
    if (compTab) {
      activeCompIndex = Number(compTab.dataset.compIdx) || 0;
      renderComparisons(true);
      return;
    }
    const focusBtn = e.target.closest('[data-focus-anchor]');
    if (focusBtn) {
      focusAnchorOnMap(focusBtn.dataset.focusAnchor, true);
      return;
    }
    const mapPtBtn = e.target.closest('[data-map-point]');
    if (mapPtBtn) {
      focusAnchorOnMap(mapPtBtn.dataset.mapPoint, false);
      return;
    }
    const jumpNearby = e.target.closest('[data-jump-nearby]');
    if (jumpNearby) {
      onSelectNearbyPlace?.(jumpNearby.dataset.jumpNearby);
      return;
    }
    const expSelect = e.target.closest('[data-select-exp]');
    if (expSelect) {
      selectedExpIndex = Number(expSelect.dataset.selectExp) || 0;
      const rLine = bodySlot.querySelector('[data-readiness-line]');
      if (rLine) rLine.innerHTML = renderReadinessEtchedLine();
      const prepCtrl = bodySlot.querySelector('[data-prep-controls]');
      if (prepCtrl) {
        prepCtrl.innerHTML = buildPrepControlsHtml();
        prepCtrl.querySelector('.v3-naked-tab.is-active, [aria-selected="true"], [aria-pressed="true"]')?.scrollIntoView?.({
          behavior: 'smooth',
          inline: 'center',
          block: 'nearest',
        });
      }
      const ctaSlot = bodySlot.querySelector('[data-sticky-cta-slot]');
      if (ctaSlot) ctaSlot.innerHTML = buildStickyCtaHtml();
      renderSoundAndWardrobeRow();
      return;
    }
    const wardrobeBtn = e.target.closest('[data-open-wardrobe]');
    if (wardrobeBtn) {
      const activeExp = getActiveExp();
      openWardrobeSheet({
        kind: wardrobeBtn.dataset.openWardrobe,
        allowKitSwitch: false,
        storage,
        onSaveOnly() {
          renderSoundAndWardrobeRow();
        },
        onConfirmDepart(loadoutSnapshot) {
          stopSoundscape();
          onEnterExperience?.(place.id, activeExp?.id || null, loadoutSnapshot);
        },
      });
      return;
    }
    if (e.target.closest('[data-launch-exp]')) {
      const activeExp = getActiveExp();
      if (!resolveReadinessForPlace(place, activeExp?.id).ready) {
        showToast('该处 3D 现场正在制作中');
        return;
      }
      stopSoundscape();
      const latestProfile = storage.loadProfile();
      const snapshot = activeExp?.wardrobeKind === 'alpine'
        ? describeAlpineLoadout(latestProfile).loadout
        : activeExp?.wardrobeKind === 'dive'
          ? describeDiveLoadout(latestProfile.diveLoadout).loadout
          : null;
      onEnterExperience?.(place.id, activeExp?.id || null, snapshot);
      return;
    }
    const storyBtn = e.target.closest('[data-open-story]');
    if (storyBtn) {
      onOpenStory?.(storyBtn.dataset.openStory);
    }
  });

  return {
    destroy() {
      scope.dispose();
    },
  };
}
