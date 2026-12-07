import { icon, esc } from '../design-system/icons.mjs';
import { showToast } from '../design-system/lightbox.mjs';
import { defineDestination } from '../registries/destination-registry.mjs';

const STORAGE_KEY = 'mocklife.v3.world_creator_tasks';
const STYLE_ID = 'v3-world-creator-style';

export const CREATOR_STAGES = Object.freeze([
  { id: 'draft', step: 1, shortLabel: '填信息', title: '填写地点与实拍图' },
  { id: 'building', step: 2, shortLabel: '云端生成', title: '正在生成 3D 场景' },
  { id: 'preview', step: 3, shortLabel: '预览微调', title: '预览效果与提出修改' },
  { id: 'review', step: 4, shortLabel: '提交审核', title: '等待平台审核发布' },
  { id: 'published', step: 5, shortLabel: '发布共创', title: '已上线 · 全员可进入' },
]);

const STAGE_INDEX = Object.freeze({
  draft: 0,
  building: 1,
  preview: 2,
  review: 3,
  published: 4,
});

const REGION_OPTIONS = Object.freeze([
  ['asia', '亚洲'],
  ['europe', '欧洲'],
  ['north-america', '北美洲'],
  ['south-america', '南美洲'],
  ['africa', '非洲'],
  ['oceania', '大洋洲'],
  ['polar', '极地'],
]);

const CATEGORY_OPTIONS = Object.freeze([
  ['culture', '古迹与人文'],
  ['city', '城市漫步'],
  ['mountain', '高山与雪线'],
  ['island', '海岛与珊瑚礁'],
  ['diving', '深潜与水域'],
  ['hiking', '国家步道'],
  ['wilderness', '旷野自然'],
  ['polar', '极地冰川'],
]);

const REVISION_TAGS = Object.freeze([
  '光照/色调偏暗',
  '地面悬浮或穿模',
  '补充地标细节',
  '清理前景杂物/路人',
  '微调初始进入视角',
]);

const BUILD_MILESTONES = Object.freeze([
  { id: 'align', threshold: 35, label: '对齐多角度实拍视角' },
  { id: 'splat', threshold: 75, label: '构建三维实景空间与光影' },
  { id: 'qa', threshold: 100, label: '校准画质与行走路线' },
]);

export const CREATOR_DEMO_PRESETS = Object.freeze([
  {
    id: 'preset-kyoto-uji',
    badge: '示例 1 · 东亚人文',
    name: '京都 · 宇治平等院凤凰堂',
    region: 'asia',
    category: 'culture',
    lat: 34.8893,
    lon: 135.8077,
    tagline: '平安时代木构凤凰堂倒映在阿字池静水里，晨光掠过飞檐与红枫。',
    photos: [
      { id: 'p-kyoto-1', name: '平等院凤凰堂正立面实拍', url: './assets/curated-200/anime-euphonium-uji.webp' },
      { id: 'p-kyoto-2', name: '古寺朱红木塔角度参考', url: './scene-visits/covers/osaka-shitennoji.webp' },
    ],
    previewSceneUrl: './scene-visits/landmarks/index.html?scene=osaka&embedded=1&preview=clean',
    previewCoverUrl: './assets/curated-200/anime-euphonium-uji.webp',
  },
  {
    id: 'preset-petra-siq',
    badge: '示例 2 · 世界奇观',
    name: '佩特拉 · 玫瑰峡谷蛇道口',
    region: 'asia',
    category: 'culture',
    lat: 30.3222,
    lon: 35.4516,
    tagline: '穿过 80 米高砂岩窄峡的最后一弯，玫瑰色神殿立面突然撞进视野。',
    photos: [
      { id: 'p-petra-1', name: '蛇道出口远景实拍', url: './scene-visits/covers/petra-treasury.webp' },
      { id: 'p-petra-2', name: '立面石雕细节参考', url: './scene-visits/covers/rome-colosseum.webp' },
    ],
    previewSceneUrl: './scene-visits/landmarks/index.html?scene=petra&embedded=1&preview=clean',
    previewCoverUrl: './scene-visits/covers/petra-treasury.webp',
  },
]);

function inferSiteKey(task) {
  const urlMatch = String(task?.previewSceneUrl || '').match(/[?&]scene=([a-z0-9_-]+)/i);
  if (urlMatch?.[1]) return urlMatch[1].toLowerCase();
  const text = `${task?.name || ''} ${task?.region || ''} ${task?.category || ''}`.toLowerCase();
  if (/日本|京都|大阪|东京|鸟居|寺|神社/.test(text)) return 'osaka';
  if (/佩特拉|峡谷|沙漠|约旦|埃及|神殿/.test(text)) return 'petra';
  if (/柏林|德国|广场|城门/.test(text)) return 'berlin';
  return 'rome';
}

function inferPreviewScene(task, { clean = true } = {}) {
  const raw = task?.previewSceneUrl || `./scene-visits/landmarks/index.html?scene=${inferSiteKey(task)}&embedded=1`;
  if (!clean) return raw.replace(/[&?]preview=clean/g, '');
  return raw.includes('preview=clean') ? raw : `${raw}${raw.includes('?') ? '&' : '?'}preview=clean`;
}

function inferPreviewCover(task) {
  if (task?.photos?.[0]?.url) return task.photos[0].url;
  if (task?.previewCoverUrl) return task.previewCoverUrl;
  return './scene-visits/covers/rome-colosseum.webp';
}

function formatCoord(lat, lon) {
  const nLat = Number(lat);
  const nLon = Number(lon);
  if (!Number.isFinite(nLat) || !Number.isFinite(nLon)) return '未填写坐标';
  const ns = nLat >= 0 ? 'N' : 'S';
  const ew = nLon >= 0 ? 'E' : 'W';
  return `${Math.abs(nLat).toFixed(4)}°${ns} · ${Math.abs(nLon).toFixed(4)}°${ew}`;
}

function makeShortId() {
  return Math.random().toString(36).slice(2, 6).toUpperCase() + Date.now().toString(36).slice(-3).toUpperCase();
}

function regionLabelOf(code) {
  return REGION_OPTIONS.find(([k]) => k === code)?.[1] || '全球';
}

function categoryLabelOf(code) {
  return CATEGORY_OPTIONS.find(([k]) => k === code)?.[1] || '古迹与人文';
}

export function buildDestinationFromCreatorTask(task) {
  const placeId = task.publishedPlaceId || `ugc-${String(task.id || makeShortId()).toLowerCase()}`;
  const coverUrl = inferPreviewCover(task);
  const sceneUrl = inferPreviewScene(task, { clean: false });
  const siteKey = inferSiteKey(task);
  const cleanName = String(task.name || '社区共创地点').trim();
  const cleanTagline = String(task.tagline || '').trim() || `社区探索者共创的开放 3D 现场（${formatCoord(task.lat, task.lon)}）。`;
  return defineDestination({
    id: placeId,
    name: cleanName,
    shortName: cleanName,
    lat: Number(task.lat) || 0,
    lon: Number(task.lon) || 0,
    region: task.region || 'asia',
    country: 'UGC',
    countryName: '社区共创',
    area: `${regionLabelOf(task.region)} · 共创坐标`,
    category: task.category || 'culture',
    categoryLabel: `${categoryLabelOf(task.category)} · 共创`,
    elevationM: 120,
    teaser: cleanTagline,
    description: `${cleanTagline} 现已面向所有用户开放 3D 漫游与打卡共创。`,
    hero: {
      url: coverUrl,
      thumb: coverUrl,
      position: '50% 45%',
      alt: cleanName,
      credit: 'MockLife 社区共创者实拍',
    },
    experiences: [
      {
        id: `ugc-exp-${String(task.id || 'scene').toLowerCase()}`,
        driver: 'landmark-roam',
        siteKey,
        title: `${cleanName} · 共创 3D 现场`,
        shortTitle: cleanName,
        entryLabel: '进入共创 3D 现场',
        vistaLabel: `漫游 ${cleanName}`,
        entryUrl: sceneUrl,
        elevationM: 120,
      },
    ],
  });
}

function readImageAsCompressedDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('图片读取失败'));
    reader.onload = () => {
      const src = String(reader.result || '');
      if (typeof Image === 'undefined' || typeof document === 'undefined') {
        resolve(src);
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const maxSide = 640;
          const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round((img.width || 320) * scale));
          const h = Math.max(1, Math.round((img.height || 240) * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, w, h);
          const out = canvas.toDataURL('image/jpeg', 0.78);
          resolve(out || src);
        } catch {
          resolve(src);
        }
      };
      img.onerror = () => resolve(src);
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

function injectStylesOnce() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
.v3-wc-backdrop {
  position: fixed; inset: 0; z-index: 36;
  display: flex; align-items: flex-end; justify-content: center;
  background: rgba(6, 8, 12, 0.72);
  backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
  animation: ml-fade-in 160ms ease;
}
.v3-wc-sheet {
  width: 100%; max-width: 680px; height: min(92dvh, 840px); max-height: 92dvh;
  display: flex; flex-direction: column; overflow: hidden;
  border-radius: 26px 26px 0 0;
  background: #0d1015;
  color: var(--v3-cinema-ink-1, #f5f3ee);
  border-top: 0;
  box-shadow: 0 -20px 64px rgba(0, 0, 0, 0.68), inset 0 0.5px 0 rgba(255, 255, 255, 0.16);
  animation: ml-slide-up 240ms var(--v3-ease-camera-push, cubic-bezier(0.22, 1, 0.36, 1));
}
.v3-wc-sheet::before {
  content: ''; width: 34px; height: 3.5px; border-radius: 999px;
  background: rgba(250, 249, 246, 0.22); margin: 9px auto 0; flex: none;
}
@media (min-width: 820px) {
  .v3-wc-backdrop { align-items: center; padding: 20px; }
  .v3-wc-sheet {
    height: min(86dvh, 780px); border-radius: 22px;
    box-shadow: 0 24px 68px rgba(0, 0, 0, 0.68), inset 0 0.5px 0 rgba(255, 255, 255, 0.16), 0 0 0 0.5px rgba(255, 255, 255, 0.08);
  }
  .v3-wc-sheet::before { display: none; }
}
.v3-wc-head {
  flex: none; padding: 12px 18px 14px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.075);
  display: flex; flex-direction: column; gap: 13px;
}
.v3-wc-head-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.v3-wc-title-block h2 { font-family: var(--v3-font-serif, serif); font-size: 20px; font-weight: 600; letter-spacing: 0.02em; line-height: 1.25; color: #f7f5f0; margin: 0; }
.v3-wc-title-block p { margin: 4px 0 0; font-size: 12px; color: rgba(245, 243, 238, 0.54); }
.v3-wc-close {
  position: relative;
  flex: none; width: 36px; height: 36px; border-radius: 999px;
  display: grid; place-items: center; color: rgba(245, 243, 238, 0.76);
  background: rgba(255, 255, 255, 0.065);
  box-shadow: inset 0 0.5px 0 rgba(255, 255, 255, 0.14);
  transition: background 140ms ease, transform 140ms var(--v3-spring-snappy, ease);
}
.v3-wc-close::after { content: ''; position: absolute; inset: -4px; border-radius: 50%; }
.v3-wc-close:hover { background: rgba(255, 255, 255, 0.12); color: #fff; }
.v3-wc-close:active { transform: scale(0.93); }
.v3-wc-stepper {
  display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 4px;
}
.v3-wc-step {
  position: relative; display: flex; flex-direction: column; align-items: center; gap: 5px;
  text-align: center; font-size: 11px; color: rgba(245, 243, 238, 0.36);
}
.v3-wc-step::before {
  content: ''; position: absolute; top: 11px; left: calc(-50% + 13px); right: calc(50% + 13px);
  height: 1px; background: rgba(255, 255, 255, 0.10);
}
.v3-wc-step:first-child::before { display: none; }
.v3-wc-step.is-done::before, .v3-wc-step.is-active::before { background: rgba(229, 183, 118, 0.52); }
.v3-wc-step-num {
  position: relative; z-index: 1; width: 22px; height: 22px; border-radius: 999px;
  display: grid; place-items: center; font-family: var(--v3-font-mono, monospace); font-size: 11px; font-weight: 600;
  background: rgba(255, 255, 255, 0.05); border: 0.5px solid rgba(255, 255, 255, 0.14); color: rgba(245, 243, 238, 0.45);
}
.v3-wc-step.is-done { color: rgba(229, 183, 118, 0.85); }
.v3-wc-step.is-done .v3-wc-step-num { background: rgba(229, 183, 118, 0.16); border-color: rgba(229, 183, 118, 0.58); color: #e5b776; }
.v3-wc-step.is-active { color: #faf9f6; font-weight: 600; }
.v3-wc-step.is-active .v3-wc-step-num {
  background: var(--v3-portal-gradient, linear-gradient(180deg, #fcf9f2 0%, #ebe0cc 100%));
  border-color: transparent; color: #14120f;
  box-shadow: 0 0 0 3px rgba(229, 183, 118, 0.22);
}
.v3-wc-task-bar {
  display: flex; align-items: center; gap: 6px; overflow-x: auto; scrollbar-width: none; padding-top: 2px;
}
.v3-wc-task-bar::-webkit-scrollbar { display: none; }
.v3-wc-task-chip {
  flex: none; min-height: 32px; padding: 0 11px; border-radius: 999px;
  display: inline-flex; align-items: center; gap: 6px; font-size: 11.5px;
  background: rgba(255, 255, 255, 0.05); border: 0.5px solid rgba(255, 255, 255, 0.10); color: rgba(245, 243, 238, 0.72);
}
.v3-wc-task-chip.is-current { background: rgba(229, 183, 118, 0.14); border-color: rgba(229, 183, 118, 0.42); color: #f7f5f0; }
.v3-wc-body {
  flex: 1 1 auto; min-height: 0; overflow-y: auto; -webkit-overflow-scrolling: touch;
  padding: 16px 18px; display: flex; flex-direction: column; gap: 14px;
}
.v3-wc-foot {
  flex: none; padding: 12px 18px calc(14px + var(--v3-safe-bottom, 0px));
  border-top: 1px solid rgba(255, 255, 255, 0.075);
  display: flex; align-items: center; gap: 10px; background: rgba(13, 16, 21, 0.96);
}
.v3-wc-btn {
  min-height: 46px; padding: 0 18px; border-radius: 999px;
  display: inline-flex; align-items: center; justify-content: center; gap: 7px;
  font-size: 13.5px; font-weight: 600; letter-spacing: 0.02em; cursor: pointer;
  transition: transform 140ms var(--v3-spring-snappy, ease), filter 140ms ease, opacity 140ms ease, background 140ms ease;
}
.v3-wc-btn:active { transform: scale(0.97); }
.v3-wc-btn:disabled { opacity: 0.42; cursor: not-allowed; }
.v3-wc-btn-primary {
  flex: 1 1 auto;
  background: var(--v3-portal-gradient, linear-gradient(180deg, #fcf9f2 0%, #ebe0cc 100%));
  color: var(--v3-portal-ink, #14120f);
  box-shadow: var(--v3-portal-rim, inset 0 1px 0 rgba(255,255,255,0.9)), 0 10px 26px rgba(0, 0, 0, 0.36);
}
.v3-wc-btn-primary svg { color: var(--v3-signal-bronze, #9a6b2f); }
.v3-wc-btn-primary:hover:not(:disabled) { filter: brightness(1.03); }
.v3-wc-btn-secondary { background: rgba(255, 255, 255, 0.075); color: #f5f3ee; border: 0.5px solid rgba(255, 255, 255, 0.12); }
.v3-wc-btn-secondary:hover:not(:disabled) { background: rgba(255, 255, 255, 0.12); }
.v3-wc-btn-ghost { min-height: 32px; padding: 0 11px; font-size: 11.5px; color: #e5b776; background: rgba(229, 183, 118, 0.10); border: 0.5px solid rgba(229, 183, 118, 0.28); }
.v3-wc-presets { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; }
.v3-wc-preset {
  padding: 10px 10px; border-radius: 13px; text-align: left;
  background: rgba(255, 255, 255, 0.04); border: 0.5px solid rgba(255, 255, 255, 0.09);
  display: flex; flex-direction: column; gap: 4px; cursor: pointer;
  transition: border-color 160ms ease, background 160ms ease;
}
.v3-wc-preset:hover { border-color: rgba(229, 183, 118, 0.42); background: rgba(229, 183, 118, 0.08); }
.v3-wc-preset small { font-size: 10.5px; color: #e5b776; font-family: var(--v3-font-mono, monospace); }
.v3-wc-preset strong { font-size: 12.2px; font-weight: 600; color: #f5f3ee; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.v3-wc-field { display: flex; flex-direction: column; gap: 6px; }
.v3-wc-field-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.v3-wc-label { font-size: 12px; font-weight: 600; letter-spacing: 0.03em; color: rgba(245, 243, 238, 0.78); }
.v3-wc-req { color: #e5b776; margin-left: 2px; }
.v3-wc-grid2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.v3-wc-input, .v3-wc-select, .v3-wc-textarea {
  width: 100%; border-radius: 12px; padding: 11px 13px; font-size: 13.5px;
  background: rgba(255, 255, 255, 0.048); border: 0.5px solid rgba(255, 255, 255, 0.10);
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.18);
  color: #f7f5f0; outline: none; font-family: inherit;
  transition: border-color 150ms ease, background 150ms ease;
}
.v3-wc-select {
  appearance: none; -webkit-appearance: none;
  padding-right: 34px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='rgba(245,243,238,0.62)' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 12px center;
}
.v3-wc-select option { background: #141820; color: #f7f5f0; }
.v3-wc-input:focus, .v3-wc-select:focus, .v3-wc-textarea:focus { border-color: rgba(229, 183, 118, 0.65); background: rgba(255, 255, 255, 0.075); }
.v3-wc-textarea { resize: vertical; min-height: 68px; line-height: 1.5; }
.v3-wc-error { font-size: 12px; color: #f39a86; background: rgba(243, 154, 134, 0.10); border: 0.5px solid rgba(243, 154, 134, 0.30); padding: 8px 11px; border-radius: 10px; }
.v3-wc-photos { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 8px; }
.v3-wc-photo-item {
  position: relative; aspect-ratio: 4 / 3; border-radius: 10px; overflow: hidden;
  background: rgba(255, 255, 255, 0.06); border: 0.5px solid rgba(255, 255, 255, 0.10);
}
.v3-wc-photo-item img { width: 100%; height: 100%; object-fit: cover; display: block; }
.v3-wc-photo-del {
  position: absolute; top: 4px; right: 4px; width: 24px; height: 24px; border-radius: 999px;
  display: grid; place-items: center; background: rgba(10, 12, 15, 0.78); color: #fff;
}
.v3-wc-photo-del::after { content: ''; position: absolute; inset: -10px; }
.v3-wc-upload-tile {
  aspect-ratio: 4 / 3; border-radius: 10px; border: 1px dashed rgba(229, 183, 118, 0.42);
  background: rgba(229, 183, 118, 0.06); color: #e5b776;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px;
  font-size: 11.5px; cursor: pointer;
}
.v3-wc-card {
  padding: 14px; border-radius: 14px;
  background: rgba(255, 255, 255, 0.04); border: 0.5px solid rgba(255, 255, 255, 0.09);
  display: flex; flex-direction: column; gap: 10px;
}
.v3-wc-summary-row { display: flex; align-items: center; gap: 12px; }
.v3-wc-thumb { width: 64px; height: 48px; border-radius: 10px; object-fit: cover; flex: none; background: rgba(255, 255, 255, 0.07); }
.v3-wc-mono { font-family: var(--v3-font-mono, monospace); font-size: 11.5px; color: rgba(245, 243, 238, 0.56); }
.v3-wc-progress-track { height: 7px; border-radius: 999px; background: rgba(255, 255, 255, 0.09); overflow: hidden; }
.v3-wc-progress-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #c99449, #f2cf97); transition: width 260ms ease; }
.v3-wc-milestones { display: flex; flex-direction: column; gap: 8px; }
.v3-wc-milestone { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: rgba(245, 243, 238, 0.45); }
.v3-wc-milestone.is-done { color: rgba(229, 183, 118, 0.92); }
.v3-wc-milestone.is-now { color: #f7f5f0; font-weight: 600; }
.v3-wc-preview-stage {
  position: relative; aspect-ratio: 16 / 9; border-radius: 14px; overflow: hidden;
  background: #06080b; border: 0.5px solid rgba(255, 255, 255, 0.12);
}
.v3-wc-preview-stage img, .v3-wc-preview-stage iframe { width: 100%; height: 100%; object-fit: cover; border: 0; display: block; }
.v3-wc-preview-overlay {
  position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: space-between; padding: 12px;
  background: linear-gradient(180deg, rgba(8, 10, 14, 0.58) 0%, rgba(8, 10, 14, 0.22) 48%, rgba(8, 10, 14, 0.78) 100%);
}
.v3-wc-pill-row { display: flex; flex-wrap: wrap; gap: 6px; }
.v3-wc-metric-chip {
  flex: none; white-space: nowrap; padding: 4px 9px; border-radius: 999px; font-size: 11px; font-family: var(--v3-font-mono, monospace);
  background: rgba(10, 12, 15, 0.74); border: 0.5px solid rgba(255, 255, 255, 0.14); color: #f5f3ee;
}
.v3-wc-tag-chip {
  min-height: 34px; padding: 0 11px; border-radius: 999px; font-size: 12px;
  background: rgba(255, 255, 255, 0.06); border: 0.5px solid rgba(255, 255, 255, 0.12); color: rgba(245, 243, 238, 0.76);
  cursor: pointer; transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
}
.v3-wc-tag-chip[aria-pressed="true"] { background: rgba(229, 183, 118, 0.18); border-color: #e5b776; color: #f7f5f0; font-weight: 600; }
.v3-wc-notice {
  padding: 10px 12px; border-radius: 12px; font-size: 12.5px; line-height: 1.5;
  background: rgba(229, 183, 118, 0.10); border: 0.5px solid rgba(229, 183, 118, 0.26); color: #f4dfbe;
}
.v3-wc-notice.is-warn { background: rgba(235, 118, 96, 0.11); border-color: rgba(235, 118, 96, 0.34); color: #f8c6ba; }
.v3-wc-demo-box {
  padding: 12px; border-radius: 12px; border: 1px dashed rgba(229, 183, 118, 0.34);
  background: rgba(229, 183, 118, 0.05); display: flex; flex-direction: column; gap: 8px;
}
.v3-wc-check-row {
  display: flex; align-items: flex-start; justify-content: space-between; gap: 10px;
  padding: 8px 0; border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}
.v3-wc-check-row:last-child { border-bottom: 0; padding-bottom: 0; }
.v3-wc-published-hero {
  position: relative; border-radius: 16px; overflow: hidden;
  border: 0.5px solid rgba(229, 183, 118, 0.38);
  background: linear-gradient(145deg, rgba(229, 183, 118, 0.16), rgba(255, 255, 255, 0.03));
  padding: 16px; display: flex; flex-direction: column; gap: 12px;
}
`;
  document.head.appendChild(style);
}

function createEmptyDraft({ prefillName = '', prefillPose = null } = {}) {
  return {
    id: makeShortId(),
    status: 'draft', // 'draft' | 'building' | 'preview' | 'review' | 'published'
    version: 1,
    progress: 0,
    name: prefillName || '',
    region: 'asia',
    category: 'culture',
    lat: prefillPose && Number.isFinite(prefillPose.lat) ? Number(prefillPose.lat.toFixed(4)) : '',
    lon: prefillPose && Number.isFinite(prefillPose.lon) ? Number(prefillPose.lon.toFixed(4)) : '',
    tagline: '',
    photos: [],
    previewSceneUrl: '',
    previewCoverUrl: '',
    qaScore: 89,
    fileSizeMb: 18.4,
    walkableAreaM2: 420,
    revisions: [],
    activeRevisionText: '',
    reviewTicketId: '',
    reviewNote: '',
    publishedPlaceId: '',
    updatedAt: Date.now(),
  };
}

export function createWorldCreatorController({
  destinationRegistry,
  getLivePose,
  onStateChange,
  onPublishedPlace,
  onFocusPublishedPlace,
} = {}) {
  let tasks = [];
  let activeTaskId = null;
  let draftForm = createEmptyDraft();
  let backdropEl = null;
  let buildTicker = 0;
  let formError = '';
  let previewMode = 'cover'; // 'cover' | '3d' | 'photos'
  let selectedRevTags = new Set();
  let customRevNote = '';
  let keydownBound = null;

  function loadTasks() {
    try {
      const raw = typeof window !== 'undefined' && window.localStorage?.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveTasks() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks.slice(0, 12)));
      }
    } catch {
      // Ignore storage quota errors cleanly
    }
    onStateChange?.(getHudSummary());
  }

  function getTaskById(id) {
    return tasks.find((t) => t.id === id) || null;
  }

  function getCurrentTask() {
    if (activeTaskId) {
      const found = getTaskById(activeTaskId);
      if (found) return found;
    }
    return draftForm;
  }

  function upsertTask(task) {
    task.updatedAt = Date.now();
    const idx = tasks.findIndex((t) => t.id === task.id);
    if (idx >= 0) tasks[idx] = task;
    else tasks.unshift(task);
    activeTaskId = task.id;
    saveTasks();
  }

  function registerPublishedPlace(task) {
    if (!task || !destinationRegistry?.register) return null;
    const dest = buildDestinationFromCreatorTask(task);
    destinationRegistry.register(dest);
    task.publishedPlaceId = dest.id;
    return dest;
  }

  function hydratePublishedPlaces() {
    tasks = loadTasks();
    // Auto-finish any building task that was left running while away
    let mutated = false;
    for (const t of tasks) {
      if (t.status === 'building' && Date.now() - (t.updatedAt || 0) > 6000) {
        t.progress = 100;
        t.status = 'preview';
        mutated = true;
      }
      if (t.status === 'published') {
        registerPublishedPlace(t);
      }
    }
    if (mutated) saveTasks();
    ensureBuildTicker();
    onStateChange?.(getHudSummary());
    return tasks.filter((t) => t.status === 'published');
  }

  function getHudSummary() {
    const building = tasks.find((t) => t.status === 'building');
    const preview = tasks.find((t) => t.status === 'preview');
    const review = tasks.find((t) => t.status === 'review');
    const publishedCount = tasks.filter((t) => t.status === 'published').length;
    if (building) {
      return {
        label: `生成中 ${Math.round(building.progress || 0)}%`,
        shortLabel: `生成 ${Math.round(building.progress || 0)}%`,
        tone: 'building',
        hasAttention: true,
        activeTaskId: building.id,
        publishedCount,
      };
    }
    if (preview) {
      return {
        label: '场景待预览',
        shortLabel: '待预览',
        tone: 'preview',
        hasAttention: true,
        activeTaskId: preview.id,
        publishedCount,
      };
    }
    if (review) {
      return {
        label: '审核中',
        shortLabel: '审核中',
        tone: 'review',
        hasAttention: true,
        activeTaskId: review.id,
        publishedCount,
      };
    }
    return {
      label: '共创世界',
      shortLabel: '共创',
      tone: 'idle',
      hasAttention: false,
      activeTaskId: null,
      publishedCount,
    };
  }

  function updateBuildingProgressDom(task) {
    if (!backdropEl) return;
    const current = getCurrentTask();
    if (!current || current.id !== task.id || current.status !== 'building') return;
    const pct = Math.min(100, Math.round(task.progress || 0));
    const fill = backdropEl.querySelector('[data-wc-progress-fill]');
    const pctEl = backdropEl.querySelector('[data-wc-progress-pct]');
    if (fill) fill.style.width = `${pct}%`;
    if (pctEl) pctEl.textContent = `${pct}%`;
    const rows = backdropEl.querySelectorAll('[data-wc-milestone]');
    rows.forEach((row, idx) => {
      const m = BUILD_MILESTONES[idx];
      const prevThreshold = idx === 0 ? 0 : BUILD_MILESTONES[idx - 1].threshold;
      row.classList.toggle('is-done', pct >= m.threshold);
      row.classList.toggle('is-now', pct >= prevThreshold && pct < m.threshold);
    });
  }

  function finishBuild(task) {
    if (!task || task.status !== 'building') return;
    task.progress = 100;
    task.status = 'preview';
    task.previewSceneUrl = inferPreviewScene(task, { clean: true });
    task.previewCoverUrl = inferPreviewCover(task);
    // Slight realistic polish gain after user-guided revisions
    task.qaScore = Math.min(96, 89 + (task.version - 1) * 3);
    task.fileSizeMb = Number((18.4 + (task.version - 1) * 1.3).toFixed(1));
    task.walkableAreaM2 = 420 + (task.version - 1) * 45;
    saveTasks();
    if (backdropEl && getCurrentTask()?.id === task.id) {
      previewMode = 'cover';
      renderModal();
    } else {
      showToast(`「${task.name}」v${task.version} 场景已生成，可从右上角预览`);
    }
    ensureBuildTicker();
  }

  function ensureBuildTicker() {
    const hasBuilding = tasks.some((t) => t.status === 'building');
    if (!hasBuilding) {
      if (buildTicker) {
        clearInterval(buildTicker);
        buildTicker = 0;
      }
      return;
    }
    if (buildTicker) return;
    buildTicker = setInterval(() => {
      let stillBuilding = false;
      for (const task of tasks) {
        if (task.status !== 'building') continue;
        stillBuilding = true;
        task.progress = Math.min(100, (task.progress || 0) + 7.5);
        if (task.progress >= 100) {
          finishBuild(task);
        } else {
          task.updatedAt = Date.now();
          updateBuildingProgressDom(task);
          onStateChange?.(getHudSummary());
        }
      }
      if (!stillBuilding) {
        clearInterval(buildTicker);
        buildTicker = 0;
      }
    }, 360);
  }

  function renderStepperHtml(status) {
    const activeIdx = STAGE_INDEX[status] ?? 0;
    return `
      <div class="v3-wc-stepper" role="list" aria-label="共创世界五步流程">
        ${CREATOR_STAGES.map((st, idx) => {
          const cls = idx < activeIdx ? 'is-done' : (idx === activeIdx ? 'is-active' : '');
          const mark = idx < activeIdx ? icon('check', 12) : st.step;
          return `
            <div class="v3-wc-step ${cls}" role="listitem" aria-current="${idx === activeIdx ? 'step' : 'false'}">
              <span class="v3-wc-step-num">${mark}</span>
              <span>${esc(st.shortLabel)}</span>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderTaskBarHtml(current) {
    if (!tasks.length) return '';
    const statusText = {
      draft: '草稿',
      building: '生成中',
      preview: '待预览',
      review: '审核中',
      published: '已发布',
    };
    return `
      <div class="v3-wc-task-bar" aria-label="我的共创任务">
        <button type="button" class="v3-wc-task-chip${!activeTaskId ? ' is-current' : ''}" data-wc-new-task>
          ${icon('plus', 12)}
          <span>新建地点</span>
        </button>
        ${tasks.map((t) => `
          <button type="button" class="v3-wc-task-chip${current.id === t.id && activeTaskId ? ' is-current' : ''}" data-wc-switch-task="${esc(t.id)}">
            <span>${esc(t.name || '未命名')}</span>
            <span class="v3-wc-mono" style="color:#e5b776">${esc(statusText[t.status] || '')}</span>
          </button>
        `).join('')}
      </div>
    `;
  }

  function renderDraftStage(task) {
    const body = `
      <div class="v3-wc-field">
        <div class="v3-wc-field-head">
          <span class="v3-wc-label">快速体验示例</span>
        </div>
        <div class="v3-wc-presets">
          ${CREATOR_DEMO_PRESETS.map((p) => `
            <button type="button" class="v3-wc-preset" data-wc-preset="${esc(p.id)}">
              <small>${esc(p.badge)}</small>
              <strong>${esc(p.name)}</strong>
            </button>
          `).join('')}
        </div>
      </div>

      ${formError ? `<div class="v3-wc-error" role="alert">${esc(formError)}</div>` : ''}

      <div class="v3-wc-field">
        <label class="v3-wc-label" for="wc-name">地点名称<span class="v3-wc-req">*</span></label>
        <input id="wc-name" class="v3-wc-input" type="text" data-wc-input="name" maxlength="40"
          placeholder="如：京都 · 伏见稻荷千本鸟居" value="${esc(task.name)}">
      </div>

      <div class="v3-wc-grid2">
        <div class="v3-wc-field">
          <label class="v3-wc-label" for="wc-region">所在大洲</label>
          <select id="wc-region" class="v3-wc-select" data-wc-input="region">
            ${REGION_OPTIONS.map(([val, label]) => `<option value="${val}" ${task.region === val ? 'selected' : ''}>${esc(label)}</option>`).join('')}
          </select>
        </div>
        <div class="v3-wc-field">
          <label class="v3-wc-label" for="wc-category">主题分类</label>
          <select id="wc-category" class="v3-wc-select" data-wc-input="category">
            ${CATEGORY_OPTIONS.map(([val, label]) => `<option value="${val}" ${task.category === val ? 'selected' : ''}>${esc(label)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="v3-wc-field">
        <div class="v3-wc-field-head">
          <span class="v3-wc-label">经纬度坐标<span class="v3-wc-req">*</span></span>
          <button type="button" class="v3-wc-btn v3-wc-btn-ghost" data-wc-pick-globe>
            ${icon('pin', 13)}
            <span>拾取当前地球中心</span>
          </button>
        </div>
        <div class="v3-wc-grid2">
          <input class="v3-wc-input" type="number" step="0.0001" min="-90" max="90" data-wc-input="lat"
            placeholder="纬度（如 34.9671）" aria-label="纬度" value="${esc(task.lat)}">
          <input class="v3-wc-input" type="number" step="0.0001" min="-180" max="180" data-wc-input="lon"
            placeholder="经度（如 135.7727）" aria-label="经度" value="${esc(task.lon)}">
        </div>
      </div>

      <div class="v3-wc-field">
        <div class="v3-wc-field-head">
          <span class="v3-wc-label">实拍图片<span class="v3-wc-req">*</span></span>
          <span class="v3-wc-mono">已选 ${task.photos.length} 张</span>
        </div>
        <div class="v3-wc-photos">
          ${task.photos.map((ph, i) => `
            <div class="v3-wc-photo-item">
              <img src="${esc(ph.url)}" alt="${esc(ph.name || `参考图 ${i + 1}`)}">
              <button type="button" class="v3-wc-photo-del" data-wc-del-photo="${i}" aria-label="移除这张图片">${icon('close', 12)}</button>
            </div>
          `).join('')}
          <label class="v3-wc-upload-tile">
            ${icon('upload', 16)}
            <span>上传实拍图</span>
            <input type="file" accept="image/*" multiple data-wc-upload hidden>
          </label>
        </div>
      </div>

      <div class="v3-wc-field">
        <label class="v3-wc-label" for="wc-tagline">一句话看点（选填）</label>
        <textarea id="wc-tagline" class="v3-wc-textarea" data-wc-input="tagline" maxlength="120"
          placeholder="为什么值得走进这里？">${esc(task.tagline)}</textarea>
      </div>
    `;

    const foot = `
      <button type="button" class="v3-wc-btn v3-wc-btn-primary" data-wc-submit-build>
        ${icon('sparkles', 15)}
        <span>提交生成 3D 场景</span>
      </button>
    `;
    return { body, foot };
  }

  function renderBuildingStage(task) {
    const pct = Math.min(100, Math.round(task.progress || 0));
    const cover = inferPreviewCover(task);
    const body = `
      <div class="v3-wc-card">
        <div class="v3-wc-summary-row">
          <img class="v3-wc-thumb" src="${esc(cover)}" alt="">
          <div style="min-width:0;flex:1">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
              <strong style="font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(task.name)}</strong>
              <span class="v3-wc-mono" style="color:#e5b776;white-space:nowrap;flex:none">v${task.version}</span>
            </div>
            <div class="v3-wc-mono" style="margin-top:3px">${esc(formatCoord(task.lat, task.lon))} · ${task.photos.length} 张实拍</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-top:4px">
          <span style="font-size:13px;font-weight:600">${task.version > 1 ? `按修改意见重出 v${task.version} 中…` : '正在生成 3D 场景…'}</span>
          <span class="v3-wc-mono" style="color:#e5b776;font-weight:600" data-wc-progress-pct>${pct}%</span>
        </div>
        <div class="v3-wc-progress-track">
          <div class="v3-wc-progress-fill" data-wc-progress-fill style="width:${pct}%"></div>
        </div>
        <div class="v3-wc-milestones">
          ${BUILD_MILESTONES.map((m, idx) => {
            const prev = idx === 0 ? 0 : BUILD_MILESTONES[idx - 1].threshold;
            const cls = pct >= m.threshold ? 'is-done' : (pct >= prev ? 'is-now' : '');
            return `
              <div class="v3-wc-milestone ${cls}" data-wc-milestone="${m.id}">
                ${icon(pct >= m.threshold ? 'check' : 'cube3d', 14)}
                <span>0${idx + 1} · ${esc(m.label)}</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      ${task.activeRevisionText ? `
        <div class="v3-wc-notice">
          <strong>本轮修改：</strong>${esc(task.activeRevisionText)}
        </div>
      ` : ''}

      <div class="v3-wc-notice">
        你可以先收起窗口继续逛地球，生成完毕后右上角会自动提醒。
      </div>
    `;

    const foot = `
      <button type="button" class="v3-wc-btn v3-wc-btn-secondary" data-wc-bg-close>后台生成</button>
      <button type="button" class="v3-wc-btn v3-wc-btn-primary" data-wc-instant-finish>
        <span>直接查看预览</span>
        ${icon('chevronRight', 15)}
      </button>
    `;
    return { body, foot };
  }

  function renderPreviewStage(task) {
    const cover = inferPreviewCover(task);
    const sceneUrl = inferPreviewScene(task, { clean: true });
    const canSubmitRevision = selectedRevTags.size > 0 || Boolean(customRevNote.trim());
    const body = `
      ${task.reviewNote ? `
        <div class="v3-wc-notice is-warn">
          <strong>审核修改建议：</strong>${esc(task.reviewNote)}
        </div>
      ` : ''}

      <div class="v3-wc-card" style="padding:12px">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
          <div>
            <strong style="font-size:14.5px">${esc(task.name)}</strong>
            <div class="v3-wc-mono" style="margin-top:2px">三维场景预览 v${task.version} · ${esc(formatCoord(task.lat, task.lon))}</div>
          </div>
          <div style="display:flex;gap:6px">
            ${previewMode === 'cover' ? '' : `
              <button type="button" class="v3-wc-tag-chip" data-wc-preview-mode="cover" aria-pressed="false">返回封面</button>
            `}
            ${previewMode === 'photos' ? `
              <button type="button" class="v3-wc-tag-chip" data-wc-preview-mode="3d" aria-pressed="false">3D 预览</button>
            ` : ''}
            <button type="button" class="v3-wc-tag-chip" data-wc-preview-mode="photos" aria-pressed="${previewMode === 'photos'}">实拍图 (${task.photos.length})</button>
          </div>
        </div>

        ${previewMode === 'photos' ? `
          <div class="v3-wc-photos">
            ${task.photos.map((ph, i) => `
              <div class="v3-wc-photo-item">
                <img src="${esc(ph.url)}" alt="${esc(ph.name || `实拍图 ${i + 1}`)}">
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="v3-wc-preview-stage">
            ${previewMode === '3d' ? `
              <iframe src="${esc(sceneUrl)}" title="${esc(task.name)} 3D 场景预览" allow="fullscreen; accelerometer; gyroscope"></iframe>
            ` : `
              <img src="${esc(cover)}" alt="${esc(task.name)} 场景预览">
              <div class="v3-wc-preview-overlay">
                <div class="v3-wc-pill-row">
                  <span class="v3-wc-metric-chip">版本 v${task.version} 就绪</span>
                  <span class="v3-wc-metric-chip">可行走 ${task.walkableAreaM2} m²</span>
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
                  <span class="v3-wc-mono" style="color:rgba(247,245,240,0.84)">点击加载交互式 3D 空间检查</span>
                  <button type="button" class="v3-wc-btn v3-wc-btn-primary" style="flex:none;min-height:38px;padding:0 14px;font-size:12.5px" data-wc-preview-mode="3d">
                    ${icon('cube3d', 14)}
                    <span>进入 3D 预览</span>
                  </button>
                </div>
              </div>
            `}
          </div>
        `}
        <div class="v3-wc-mono" style="color:rgba(245,243,238,0.52)">当前为交互式 3D 空间演示示例，正式重建将按你的实拍图生成专属地标。</div>
      </div>

      <div class="v3-wc-card">
        <div class="v3-wc-field-head">
          <span class="v3-wc-label">不满意？提出修改要求</span>
          <span class="v3-wc-mono">重出 v${task.version + 1}</span>
        </div>
        <div class="v3-wc-pill-row" role="group" aria-label="快捷修改标签">
          ${REVISION_TAGS.map((tag) => `
            <button type="button" class="v3-wc-tag-chip" data-wc-rev-tag="${esc(tag)}" aria-pressed="${selectedRevTags.has(tag)}">${esc(tag)}</button>
          `).join('')}
        </div>
        <textarea class="v3-wc-textarea" data-wc-rev-note maxlength="180"
          placeholder="补充具体修改意见（如：提亮石阶阴影、清理画面边缘路障）…">${esc(customRevNote)}</textarea>
        <div style="display:flex;justify-content:flex-end">
          <button type="button" class="v3-wc-btn v3-wc-btn-secondary" data-wc-request-revision ${canSubmitRevision ? '' : 'disabled'}>
            ${icon('sparkles', 14)}
            <span>重新生成 v${task.version + 1}</span>
          </button>
        </div>
      </div>

      ${task.revisions.length ? `
        <div class="v3-wc-card" style="gap:6px">
          <span class="v3-wc-label">修改记录（${task.revisions.length}）</span>
          ${task.revisions.map((rev) => `
            <div class="v3-wc-mono" style="color:rgba(245,243,238,0.74);line-height:1.5">
              v${rev.fromVersion} → v${rev.toVersion} · ${esc(rev.summary)}
            </div>
          `).join('')}
        </div>
      ` : ''}
    `;

    const foot = `
      <button type="button" class="v3-wc-btn v3-wc-btn-secondary" data-wc-back-draft>修改资料</button>
      <button type="button" class="v3-wc-btn v3-wc-btn-primary" data-wc-submit-review>
        ${icon('shield', 15)}
        <span>满意，提交审核</span>
      </button>
    `;
    return { body, foot };
  }

  function renderReviewStage(task) {
    const cover = inferPreviewCover(task);
    const body = `
      <div class="v3-wc-card">
        <div class="v3-wc-summary-row">
          <img class="v3-wc-thumb" src="${esc(cover)}" alt="">
          <div style="min-width:0;flex:1">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
              <strong style="font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(task.name)}</strong>
              <span class="v3-wc-metric-chip" style="color:#e5b776;border-color:rgba(229,183,118,0.45)">审核中</span>
            </div>
            <div class="v3-wc-mono" style="margin-top:4px">版本 v${task.version} · 预计 1–2 小时完成</div>
          </div>
        </div>
      </div>

      <div class="v3-wc-card" style="gap:2px">
        <span class="v3-wc-label" style="margin-bottom:4px">审核项目</span>
        <div class="v3-wc-check-row">
          <div>
            <div style="font-size:13px;font-weight:600">1. 地理坐标与地标一致</div>
            <div class="v3-wc-mono">${esc(formatCoord(task.lat, task.lon))} · ${esc(regionLabelOf(task.region))}</div>
          </div>
          <span class="v3-wc-mono" style="color:#e5b776;white-space:nowrap;flex:none">已通过</span>
        </div>
        <div class="v3-wc-check-row">
          <div>
            <div style="font-size:13px;font-weight:600">2. 画面清晰度与漫游流畅度</div>
            <div class="v3-wc-mono">三维场景 v${task.version} · 自检达标</div>
          </div>
          <span class="v3-wc-mono" style="color:#e5b776;white-space:nowrap;flex:none">已达标</span>
        </div>
        <div class="v3-wc-check-row">
          <div>
            <div style="font-size:13px;font-weight:600">3. 隐私脱敏与开放合规</div>
            <div class="v3-wc-mono">${task.photos.length} 张实拍参考图</div>
          </div>
          <span class="v3-wc-mono" style="white-space:nowrap;flex:none">人工复核中</span>
        </div>
      </div>

      <div class="v3-wc-demo-box">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
          <span style="font-size:12.5px;font-weight:600;color:#e5b776">体验审核流程</span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="v3-wc-btn v3-wc-btn-primary" data-wc-sim-approve>
            ${icon('check', 15)}
            <span>通过并发布</span>
          </button>
          <button type="button" class="v3-wc-btn v3-wc-btn-secondary" data-wc-sim-reject>
            <span>退回修改</span>
          </button>
        </div>
      </div>
    `;

    const foot = `
      <button type="button" class="v3-wc-btn v3-wc-btn-secondary" style="flex:1" data-wc-bg-close>收起等待审核</button>
    `;
    return { body, foot };
  }

  function renderPublishedStage(task) {
    const cover = inferPreviewCover(task);
    const body = `
      <div class="v3-wc-published-hero">
        <div style="display:flex;align-items:center;gap:8px;color:#e5b776;font-size:12.5px;font-weight:600">
          ${icon('globe', 16)}
          <span>审核通过 · 已发布到地球</span>
        </div>
        <div class="v3-wc-summary-row">
          <img class="v3-wc-thumb" style="width:84px;height:62px" src="${esc(cover)}" alt="">
          <div style="min-width:0;flex:1">
            <strong style="font-size:16.5px;font-family:var(--v3-font-serif,serif)">${esc(task.name)}</strong>
            <div class="v3-wc-mono" style="margin-top:4px">${esc(formatCoord(task.lat, task.lon))} · ${esc(categoryLabelOf(task.category))}</div>
            <div class="v3-wc-mono" style="margin-top:2px;color:#e5b776">由你共创 · 全员开放进入</div>
          </div>
        </div>
        <p style="margin:0;font-size:13px;line-height:1.55;color:rgba(245,243,238,0.82)">
          该地点已同步落在三维地球上。其他人现在可以搜索并飞抵这里，进入 3D 现场漫游打卡。
        </p>
      </div>
    `;

    const foot = `
      <button type="button" class="v3-wc-btn v3-wc-btn-secondary" data-wc-new-task>再共创一个</button>
      <button type="button" class="v3-wc-btn v3-wc-btn-primary" data-wc-view-world>
        ${icon('compass', 15)}
        <span>去「地球」查看并进入</span>
      </button>
    `;
    return { body, foot };
  }

  let lastRenderKey = '';

  function renderModal() {
    if (!backdropEl) return;
    const task = getCurrentTask();
    const renderKey = `${task.id}:${task.status}`;
    const prevBody = backdropEl.querySelector('.v3-wc-body');
    const savedScrollTop = (prevBody && lastRenderKey === renderKey) ? prevBody.scrollTop : 0;
    lastRenderKey = renderKey;

    const stageMeta = CREATOR_STAGES[STAGE_INDEX[task.status] ?? 0];
    let stageContent;
    if (task.status === 'building') stageContent = renderBuildingStage(task);
    else if (task.status === 'preview') stageContent = renderPreviewStage(task);
    else if (task.status === 'review') stageContent = renderReviewStage(task);
    else if (task.status === 'published') stageContent = renderPublishedStage(task);
    else stageContent = renderDraftStage(task);

    backdropEl.innerHTML = `
      <div class="v3-wc-sheet" role="dialog" aria-modal="true" aria-label="共创世界">
        <div class="v3-wc-head">
          <div class="v3-wc-head-row">
            <div class="v3-wc-title-block">
              <h2>共创世界</h2>
              <p>${esc(stageMeta.title)}</p>
            </div>
            <button type="button" class="v3-wc-close" data-wc-close aria-label="关闭共创世界">${icon('close', 18)}</button>
          </div>
          ${renderStepperHtml(task.status)}
          ${renderTaskBarHtml(task)}
        </div>
        <div class="v3-wc-body">${stageContent.body}</div>
        <div class="v3-wc-foot">${stageContent.foot}</div>
      </div>
    `;

    if (savedScrollTop > 0) {
      const nextBody = backdropEl.querySelector('.v3-wc-body');
      if (nextBody) nextBody.scrollTop = savedScrollTop;
    }

    bindModalEvents();
  }

  function bindModalEvents() {
    if (!backdropEl) return;
    const task = getCurrentTask();

    backdropEl.onclick = (e) => {
      if (e.target === backdropEl || e.target.closest('[data-wc-close]')) {
        close();
        return;
      }
      if (e.target.closest('[data-wc-bg-close]')) {
        close();
        if (task.status === 'building') {
          showToast('已在后台继续生成，完成后右上角会提醒你');
        }
        return;
      }
      if (e.target.closest('[data-wc-new-task]')) {
        activeTaskId = null;
        draftForm = createEmptyDraft();
        formError = '';
        previewMode = 'cover';
        selectedRevTags = new Set();
        customRevNote = '';
        renderModal();
        return;
      }
      const switchBtn = e.target.closest('[data-wc-switch-task]');
      if (switchBtn) {
        activeTaskId = switchBtn.dataset.wcSwitchTask;
        formError = '';
        previewMode = 'cover';
        selectedRevTags = new Set();
        customRevNote = '';
        renderModal();
        return;
      }
      const presetBtn = e.target.closest('[data-wc-preset]');
      if (presetBtn) {
        const preset = CREATOR_DEMO_PRESETS.find((p) => p.id === presetBtn.dataset.wcPreset);
        if (preset) {
          task.name = preset.name;
          task.region = preset.region;
          task.category = preset.category;
          task.lat = preset.lat;
          task.lon = preset.lon;
          task.tagline = preset.tagline;
          task.photos = preset.photos.map((ph) => ({ ...ph }));
          task.previewSceneUrl = preset.previewSceneUrl;
          task.previewCoverUrl = preset.previewCoverUrl;
          formError = '';
          renderModal();
        }
        return;
      }
      if (e.target.closest('[data-wc-pick-globe]')) {
        const pose = getLivePose?.();
        if (pose && Number.isFinite(pose.lat) && Number.isFinite(pose.lon)) {
          task.lat = Number(pose.lat.toFixed(4));
          task.lon = Number(pose.lon.toFixed(4));
          const latEl = backdropEl.querySelector('[data-wc-input="lat"]');
          const lonEl = backdropEl.querySelector('[data-wc-input="lon"]');
          if (latEl) latEl.value = String(task.lat);
          if (lonEl) lonEl.value = String(task.lon);
          showToast(`已拾取当前地球中心：${formatCoord(task.lat, task.lon)}`);
        }
        return;
      }
      const delPhotoBtn = e.target.closest('[data-wc-del-photo]');
      if (delPhotoBtn) {
        const idx = Number(delPhotoBtn.dataset.wcDelPhoto);
        if (Number.isInteger(idx) && idx >= 0) {
          task.photos.splice(idx, 1);
          renderModal();
        }
        return;
      }
      if (e.target.closest('[data-wc-submit-build]')) {
        const name = String(task.name || '').trim();
        const lat = Number(task.lat);
        const lon = Number(task.lon);
        if (!name) {
          formError = '请先填写地点名称（也可点击上方示例一键填入）。';
          renderModal();
          return;
        }
        if (task.lat === '' || task.lon === '' || !Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
          formError = '请填写有效的经纬度坐标（或点击「拾取当前地球中心」自动填入）。';
          renderModal();
          return;
        }
        if (!task.photos.length) {
          formError = '请至少上传 1 张实拍参考图片（或点击上方示例体验）。';
          renderModal();
          return;
        }
        formError = '';
        task.name = name;
        task.lat = Number(lat.toFixed(4));
        task.lon = Number(lon.toFixed(4));
        task.status = 'building';
        task.progress = 12;
        task.activeRevisionText = '';
        task.reviewNote = '';
        upsertTask(task);
        ensureBuildTicker();
        renderModal();
        return;
      }
      if (e.target.closest('[data-wc-instant-finish]')) {
        finishBuild(task);
        return;
      }
      const modeBtn = e.target.closest('[data-wc-preview-mode]');
      if (modeBtn) {
        const nextMode = modeBtn.dataset.wcPreviewMode;
        if (nextMode === 'cover' || nextMode === '3d' || nextMode === 'photos') {
          previewMode = (previewMode === nextMode && nextMode !== 'cover') ? 'cover' : nextMode;
          renderModal();
        }
        return;
      }
      const revTagBtn = e.target.closest('[data-wc-rev-tag]');
      if (revTagBtn) {
        const tag = revTagBtn.dataset.wcRevTag;
        if (selectedRevTags.has(tag)) selectedRevTags.delete(tag);
        else selectedRevTags.add(tag);
        revTagBtn.setAttribute('aria-pressed', String(selectedRevTags.has(tag)));
        const reqBtn = backdropEl.querySelector('[data-wc-request-revision]');
        if (reqBtn) reqBtn.disabled = !(selectedRevTags.size > 0 || Boolean(customRevNote.trim()));
        return;
      }
      if (e.target.closest('[data-wc-request-revision]')) {
        const parts = [...selectedRevTags];
        if (customRevNote.trim()) parts.push(customRevNote.trim());
        if (!parts.length) return;
        const summary = parts.join(' · ');
        const fromV = task.version;
        task.version = fromV + 1;
        task.revisions.unshift({ fromVersion: fromV, toVersion: task.version, summary, at: Date.now() });
        task.activeRevisionText = summary;
        task.reviewNote = '';
        task.status = 'building';
        task.progress = 15;
        selectedRevTags = new Set();
        customRevNote = '';
        previewMode = 'cover';
        upsertTask(task);
        ensureBuildTicker();
        renderModal();
        return;
      }
      if (e.target.closest('[data-wc-back-draft]')) {
        task.status = 'draft';
        saveTasks();
        renderModal();
        return;
      }
      if (e.target.closest('[data-wc-submit-review]')) {
        task.status = 'review';
        task.reviewNote = '';
        task.reviewTicketId = task.reviewTicketId || `REV-${task.id}`;
        upsertTask(task);
        renderModal();
        return;
      }
      if (e.target.closest('[data-wc-sim-reject]')) {
        task.status = 'preview';
        task.reviewNote = '入口朝向与定位坐标存在约 15 米偏差，建议勾选「微调初始进入视角」重新生成后再提交审核。';
        saveTasks();
        renderModal();
        return;
      }
      if (e.target.closest('[data-wc-sim-approve]')) {
        task.status = 'published';
        task.reviewNote = '';
        const dest = registerPublishedPlace(task);
        upsertTask(task);
        if (dest) onPublishedPlace?.(dest, task);
        renderModal();
        return;
      }
      if (e.target.closest('[data-wc-view-world]')) {
        const dest = registerPublishedPlace(task);
        close();
        if (dest) {
          onFocusPublishedPlace?.(dest, task);
        }
      }
    };

    backdropEl.querySelectorAll('[data-wc-input]').forEach((el) => {
      const key = el.dataset.wcInput;
      const evt = el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(evt, () => {
        task[key] = el.value;
      });
    });

    const revNoteEl = backdropEl.querySelector('[data-wc-rev-note]');
    revNoteEl?.addEventListener('input', () => {
      customRevNote = revNoteEl.value;
      const reqBtn = backdropEl.querySelector('[data-wc-request-revision]');
      if (reqBtn) reqBtn.disabled = !(selectedRevTags.size > 0 || Boolean(customRevNote.trim()));
    });

    const uploadInput = backdropEl.querySelector('[data-wc-upload]');
    uploadInput?.addEventListener('change', async () => {
      const files = [...(uploadInput.files || [])].slice(0, 8);
      if (!files.length) return;
      for (const file of files) {
        try {
          const dataUrl = await readImageAsCompressedDataUrl(file);
          task.photos.push({ id: makeShortId(), name: file.name, url: dataUrl });
        } catch {}
      }
      formError = '';
      renderModal();
    });
  }

  function open({ prefillName = '', prefillPose = null, taskId = null } = {}) {
    injectStylesOnce();
    if (!tasks.length) tasks = loadTasks();
    formError = '';
    previewMode = 'cover';
    selectedRevTags = new Set();
    customRevNote = '';

    if (taskId && getTaskById(taskId)) {
      activeTaskId = taskId;
    } else if (prefillName) {
      activeTaskId = null;
      draftForm = createEmptyDraft({ prefillName, prefillPose: prefillPose || getLivePose?.() });
    } else {
      const inProgress = tasks.find((t) => t.status === 'building' || t.status === 'preview' || t.status === 'review');
      if (inProgress) {
        activeTaskId = inProgress.id;
      } else {
        activeTaskId = null;
        draftForm = createEmptyDraft({ prefillPose: prefillPose || null });
      }
    }

    if (!backdropEl) {
      backdropEl = document.createElement('div');
      backdropEl.className = 'v3-wc-backdrop';
      document.body.appendChild(backdropEl);
    }
    if (!keydownBound) {
      keydownBound = (e) => {
        if (e.key === 'Escape' && backdropEl) {
          e.preventDefault();
          e.stopImmediatePropagation();
          close();
        }
      };
      window.addEventListener('keydown', keydownBound, true);
    }
    renderModal();
  }

  function close() {
    if (keydownBound) {
      window.removeEventListener('keydown', keydownBound, true);
      keydownBound = null;
    }
    backdropEl?.remove();
    backdropEl = null;
  }

  function destroy() {
    close();
    if (buildTicker) {
      clearInterval(buildTicker);
      buildTicker = 0;
    }
  }

  return {
    hydratePublishedPlaces,
    getHudSummary,
    open,
    close,
    destroy,
  };
}
