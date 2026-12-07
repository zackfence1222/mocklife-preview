/**
 * Everest 5-Act Grandeur Ascent HUD (everest-ascent-hud.mjs)
 * Build: everest-ascent-110 — MockLife V3 Optical Ink & Carbon Cinema Integration
 *
 * Philosophy:
 * - 96% unobstructed Himalayan mountain: ZERO bottom button dock, ZERO pill chips, ZERO radio choice buttons
 * - Pure borderless typographic Act sub-line tucked seamlessly beneath .cwm-head
 * - ONE borderless Contextual Whisper (.asc-whisper) — 100% invisible during 95% of normal walking,
 *   surfacing only for genuine physical moments in strict 5-tier priority order
 * - Faster 2.2s Breathe-Away immersion (.is-immersed) + 100% pure cinema Opening / 2.39:1 Crest / Flyover states
 * - Preserves Masterpiece Overlays & Modals: Opening Title, 2.39:1 Crest Bars + Track Card, Wonder Field-Journal,
 *   Borderless Film-Subtitle Sherpa Radio, Spatial Echo Toast, Summit Flag Modal, National-Geo Expedition Poster PNG
 * - Synchronous ResizeObserver layout vars guaranteeing 0.0 px² HUD overlap (Desktop 1280x720 & iPhone 15 390x844)
 */

const NUM_FMT = new Intl.NumberFormat('zh-CN');

const DEFAULT_ACT_TITLES = Object.freeze([
  '大本营启程',
  '西冰斗',
  '洛子壁',
  '南坳星夜',
  '日出金顶',
]);

const FLYOVER_DEST_MAP = Object.freeze({
  act1a: { actNum: 1, label: '大本营启程' },
  act1b: { actNum: 1, label: '昆布冰瀑' },
  act2: { actNum: 2, label: '西冰斗' },
  act3: { actNum: 3, label: '洛子壁' },
  act4: { actNum: 4, label: '南坳星夜' },
  act5: { actNum: 5, label: '日出金顶' },
});

const DEFAULT_PACK_ITEMS = Object.freeze([
  {
    id: 'extra-o2',
    name: '高流备氧双瓶',
    tag: '死亡带续航',
    desc: '氧气容量与携氧 +260L，高流供氧续航更久且供氧恢复更快',
  },
  {
    id: 'speed-crampons',
    name: '竞速前齿冰爪',
    tag: '蓝冰提速',
    desc: '冰爪抓地 +20，蓝冰与陡坡移速 +14%，打滑失稳风险减半',
  },
  {
    id: 'ginger-thermos',
    name: '保温热姜茶壶',
    tag: '瞬时回暖',
    desc: '3 次热姜茶补给，每次瞬时恢复 +45% 体力并驱散 -38% 严寒',
  },
  {
    id: 'piton-rack',
    name: '加长安全冰锥组',
    tag: '绝壁锚定',
    desc: '随身安全冰锥 +2（共 5 支），洛子壁与风脊可更从容打锚卸载',
  },
]);

const SUMMIT_FLAG_TEMPLATES = Object.freeze([
  '云海在脚下翻涌，这一步走了整座喜马拉雅。',
  '8,848 米的风很冷，但看见洛子峰的那刻滚烫。',
  '向所有在这条山脊上互相照亮过的山友致敬。',
  '登顶不是终点，待会儿滑雪飞回大本营！',
]);

const CAIRN_FLAG_TEMPLATES = Object.freeze([
  '前路风急，岩石背风处可歇脚，祝顺登！',
  '踏稳每一步呼吸，蓝冰之上终会见日出。',
  '在这里留下一块玛尼石，愿后来者平安抵顶。',
  '喝口热姜茶再出发，南坳就在云层之上。',
]);

const CREST_TRACK_MAP = Object.freeze({
  'crest-icefall': { track: 'Khumbu Seracs · 冰塔回响', place: '昆布冰瀑 · 5,710 m' },
  'crest-cwm': { track: 'Silent Cwm · 沉默之谷', place: '西冰斗 · 6,375 m' },
  'crest-southcol': { track: 'Headlamp River · 头灯星河', place: '南坳死亡带 · 7,892 m' },
  'crest-star-river': { track: 'Headlamp River · 头灯星河', place: '南坳死亡带 · 7,892 m' },
  'crest-dawn': { track: 'Cloud Sea Apotheosis · 云海加冕', place: '东南破晓脊 · 8,745 m' },
  'crest-dawn-ridge': { track: 'Cloud Sea Apotheosis · 云海加冕', place: '东南破晓脊 · 8,745 m' },
  'crest-summit': { track: 'Cloud Sea Apotheosis · 云海加冕', place: '世界之巅 · 8,848.86 m' },
  'summit-triumph': { track: 'Cloud Sea Apotheosis · 云海加冕', place: '世界之巅 · 8,848.86 m' },
});

// 1:1 South Col Elevation Profile Milestones (m)
const ELEV_PROFILE_NODES = Object.freeze([
  { id: 'ebc', actNum: 1, label: '大本营', altM: 5256, x: 26, y: 90 },
  { id: 'icefall', actNum: 1, label: '冰瀑', altM: 5707, x: 96, y: 78 },
  { id: 'cwm', actNum: 2, label: '西冰斗', altM: 6365, x: 168, y: 60 },
  { id: 'lhotse', actNum: 3, label: '洛子壁', altM: 6762, x: 236, y: 49 },
  { id: 'southcol', actNum: 4, label: '南坳', altM: 7892, x: 308, y: 26 },
  { id: 'summit', actNum: 5, label: '顶峰', altM: 8848.86, x: 376, y: 10 },
  { id: 'return', actNum: 6, label: '归营', altM: 5256, x: 462, y: 90 },
]);

// Crisp inline alpine iconography (used inside Expedition Postcard / Modals only)
const ICONS = Object.freeze({
  pack: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6V5a3 3 0 0 1 6 0v1"/><rect x="5" y="6" width="14" height="15" rx="3"/><path d="M9 11h6M9 15h6"/></svg>',
  piton: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="6.5" r="2.5"/><path d="m9.5 8.5 9.5 9.5-3.5 1.5L7.5 11.5M14 10l4-4"/></svg>',
  thermos: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6v3H9z"/><rect x="7" y="6" width="10" height="14" rx="2.5"/><path d="M10 11.5c.8-1 1.6-1 2.2 0s1.4 1 2.2 0"/></svg>',
  o2: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3h4M12 3v3"/><rect x="8" y="6" width="8" height="14" rx="4"/><path d="M10.5 13h3M12 11.5v3"/></svg>',
  download: '<svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m0 0-4-4m4 4 4-4M4 18v1a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1"/></svg>',
  crampon: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14h16l-2-5H7l-3 5Zm2 0v4m4-4v4m4-4v4m4-4v4"/></svg>',
});

function escHtml(v) {
  return String(v ?? '').replace(/[&<>"']/g, (ch) => (
    ch === '&' ? '&amp;' :
    ch === '<' ? '&lt;' :
    ch === '>' ? '&gt;' :
    ch === '"' ? '&quot;' : '&#39;'
  ));
}

function fmtInt(n) {
  return NUM_FMT.format(Math.round(Number(n) || 0));
}

function fmtDistance(m) {
  const val = Math.max(0, Number(m) || 0);
  if (val >= 1000) return `${(val / 1000).toFixed(2)} km`;
  return `${Math.round(val)} m`;
}

function fmtDuration(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function defaultClock(solarHour) {
  const raw = Number.isFinite(solarHour) ? solarHour : 7.5;
  const wrapped = ((raw % 24) + 24) % 24;
  const hh = Math.floor(wrapped);
  const mm = Math.floor((wrapped - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function smootherstep01(x) {
  const t = Math.max(0, Math.min(1, Number(x) || 0));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerpSolarForward(h0, h1, t) {
  const a = ((Number.isFinite(h0) ? h0 : 7.5) % 24 + 24) % 24;
  const b = ((Number.isFinite(h1) ? h1 : 7.5) % 24 + 24) % 24;
  let delta = (b - a + 24) % 24;
  if (delta > 16) delta -= 24;
  return (((a + delta * Math.max(0, Math.min(1, t))) % 24) + 24) % 24;
}

function isFullMode(mode) {
  const m = String(mode || '').toLowerCase();
  return m === 'realistic' || m === 'full' || m === 'full-1to1' || m === '1:1' || m === 'endurance';
}

function normalizePackItems(packItems) {
  const list = Array.isArray(packItems) && packItems.length ? packItems : DEFAULT_PACK_ITEMS;
  return list.map((item, idx) => ({
    id: String(item.id ?? `item-${idx}`),
    name: String(item.name ?? item.title ?? item.label ?? `装备 ${idx + 1}`),
    tag: String(item.tag ?? item.badge ?? item.category ?? '远征装备'),
    desc: String(item.summary ?? item.desc ?? item.description ?? item.subtitle ?? item.effect ?? ''),
  }));
}

function packIconFor(item) {
  const id = String(typeof item === 'string' ? item : (item?.id || item?.name || '')).toLowerCase();
  if (id.includes('o2') || id.includes('氧')) return ICONS.o2;
  if (id.includes('crampon') || id.includes('冰爪')) return ICONS.crampon;
  if (id.includes('thermos') || id.includes('姜茶')) return ICONS.thermos;
  if (id.includes('piton') || id.includes('冰锥')) return ICONS.piton;
  return ICONS.pack;
}

function formatEchoText(echo) {
  if (!echo) return '';
  if (typeof echo === 'string') return echo;
  if (echo.text || echo.message || echo.line) {
    return String(echo.text || echo.message || echo.line);
  }
  if (echo.title && echo.subtitle) return `${echo.title} · ${echo.subtitle}`;
  return String(echo.title || echo.subtitle || '');
}

function buildElevationSvg(conqueredCount, summitReached, hasDescent) {
  const maxAct = summitReached ? 5 : Math.max(1, Math.min(5, conqueredCount || 1));
  const ascentPts = ELEV_PROFILE_NODES.slice(0, 6);
  const returnPt = ELEV_PROFILE_NODES[6];
  const fullPath = ascentPts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
  const activePts = ascentPts.filter((p) => p.actNum <= maxAct);
  const activePath = activePts.length > 1
    ? activePts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ')
    : `M${ascentPts[0].x},${ascentPts[0].y} L${ascentPts[1].x},${ascentPts[1].y}`;
  const lastActive = activePts[activePts.length - 1] || ascentPts[1];
  const areaPath = `${activePath} L${lastActive.x},96 L${ascentPts[0].x},96 Z`;
  const descentPath = `M${ascentPts[5].x},${ascentPts[5].y} Q424,38 ${returnPt.x},${returnPt.y}`;

  const dotsMarkup = ELEV_PROFILE_NODES.map((n, idx) => {
    const isSummitNode = n.id === 'summit';
    const isReturnNode = n.id === 'return';
    const lit = isReturnNode ? hasDescent : (isSummitNode ? summitReached : n.actNum <= maxAct);
    const fill = isSummitNode && lit ? '#fff5d4' : lit ? '#f2cf8b' : '#4a6170';
    const r = isSummitNode ? 4.2 : 2.9;
    const labelY = isSummitNode ? n.y + 15 : n.y > 72 ? 110 : n.y - 8;
    const altLabel = isSummitNode ? '8,848.86m' : `${fmtInt(n.altM)}m`;
    const showAlt = idx === 0 || idx === 2 || idx === 4 || idx === 5 || idx === 6;
    return (
      `<g class="asc-elev-node${lit ? ' is-lit' : ''}">` +
        (isSummitNode && lit ? `<circle cx="${n.x}" cy="${n.y}" r="8" fill="rgba(242,207,139,0.22)"/>` : '') +
        `<circle cx="${n.x}" cy="${n.y}" r="${r}" fill="${fill}" stroke="#08131d" stroke-width="1.4"/>` +
        `<text x="${n.x}" y="${labelY}" text-anchor="middle" fill="${lit ? '#f6e7c4' : '#8da0a8'}" font-size="8.5" font-weight="${isSummitNode ? '700' : '500'}">${n.label}</text>` +
        (showAlt ? `<text x="${n.x}" y="121" text-anchor="middle" fill="rgba(201,213,216,0.68)" font-size="7.5">${altLabel}</text>` : '') +
      '</g>'
    );
  }).join('');

  return (
    '<svg class="asc-elev-svg" viewBox="0 0 490 128" role="img" aria-label="珠峰南坡 5,256m 至 8,848.86m 1:1 海拔剖面曲线">' +
      '<defs>' +
        '<linearGradient id="ascElevFill" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="#f2cf8b" stop-opacity="0.34"/>' +
          '<stop offset="100%" stop-color="#f2cf8b" stop-opacity="0.02"/>' +
        '</linearGradient>' +
        '<linearGradient id="ascElevLine" x1="0" y1="0" x2="1" y2="0">' +
          '<stop offset="0%" stop-color="#7ce8ff"/>' +
          '<stop offset="55%" stop-color="#f2cf8b"/>' +
          '<stop offset="100%" stop-color="#fff4d2"/>' +
        '</linearGradient>' +
      '</defs>' +
      '<line x1="20" y1="96" x2="472" y2="96" stroke="rgba(226,236,240,0.16)" stroke-width="1"/>' +
      '<line x1="20" y1="54" x2="472" y2="54" stroke="rgba(226,236,240,0.08)" stroke-dasharray="3 4" stroke-width="1"/>' +
      '<line x1="20" y1="14" x2="472" y2="14" stroke="rgba(242,207,139,0.14)" stroke-dasharray="3 4" stroke-width="1"/>' +
      `<path d="${fullPath}" fill="none" stroke="rgba(160,184,196,0.34)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="${areaPath}" fill="url(#ascElevFill)"/>` +
      `<path d="${activePath}" fill="none" stroke="url(#ascElevLine)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="${descentPath}" fill="none" stroke="${hasDescent ? '#7ce8ff' : 'rgba(124,232,255,0.28)'}" stroke-width="${hasDescent ? '2.2' : '1.4'}" stroke-dasharray="4 4" stroke-linecap="round"/>` +
      dotsMarkup +
    '</svg>'
  );
}

function wrapCanvasText(ctx, text, maxWidth, maxLines = 3) {
  const chars = Array.from(String(text || ''));
  const lines = [];
  let line = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line.length > 0) {
      lines.push(line);
      line = ch;
      if (lines.length >= maxLines - 1) {
        let rest = line + chars.slice(i + 1).join('');
        while (rest.length > 1 && ctx.measureText(rest + '…').width > maxWidth) {
          rest = rest.slice(0, -1);
        }
        lines.push(rest.length < (line + chars.slice(i + 1).join('')).length ? `${rest}…` : rest);
        return lines;
      }
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function loadImageSafe(src, timeoutMs = 1800) {
  return new Promise((resolve) => {
    if (!src || typeof Image !== 'function') {
      resolve(null);
      return;
    }
    let settled = false;
    const done = (val) => {
      if (settled) return;
      settled = true;
      clearTimeout(tid);
      resolve(val);
    };
    const tid = setTimeout(() => done(null), timeoutMs);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => done(img.naturalWidth > 0 ? img : null);
    img.onerror = () => done(null);
    img.src = src;
  });
}

async function generateExpeditionPosterPng(data) {
  const W = 1080;
  const H = 1620;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const serif = '"Songti SC", "STSong", "Noto Serif SC", Georgia, serif';
  const sans = 'system-ui, -apple-system, "PingFang SC", "Hiragino Sans GB", sans-serif';

  // 1. Deep Alpine Paper Backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#07121c');
  bg.addColorStop(0.55, '#0b1925');
  bg.addColorStop(1, '#060e16');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 2. Hero Summit Photo Banner (1080 x 700)
  const heroH = 700;
  const img = await loadImageSafe(data.posterPhoto);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, heroH);
  ctx.clip();
  if (img) {
    const scale = Math.max(W / img.naturalWidth, heroH / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, (W - dw) * 0.5, (heroH - dh) * 0.5, dw, dh);
  } else {
    const sky = ctx.createLinearGradient(0, 0, 0, heroH);
    sky.addColorStop(0, '#0c2038');
    sky.addColorStop(0.42, '#2b4766');
    sky.addColorStop(0.72, '#b97856');
    sky.addColorStop(1, '#122231');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, heroH);

    const sun = ctx.createRadialGradient(W * 0.68, heroH * 0.52, 12, W * 0.68, heroH * 0.52, 360);
    sun.addColorStop(0, 'rgba(255, 240, 198, 0.72)');
    sun.addColorStop(0.4, 'rgba(242, 184, 112, 0.28)');
    sun.addColorStop(1, 'rgba(242, 184, 112, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, W, heroH);

    ctx.fillStyle = '#182b3d';
    ctx.beginPath();
    ctx.moveTo(0, heroH);
    ctx.lineTo(0, 460);
    ctx.lineTo(185, 340);
    ctx.lineTo(355, 420);
    ctx.lineTo(570, 210);
    ctx.lineTo(745, 365);
    ctx.lineTo(920, 295);
    ctx.lineTo(W, 430);
    ctx.lineTo(W, heroH);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(248, 206, 140, 0.34)';
    ctx.beginPath();
    ctx.moveTo(570, 210);
    ctx.lineTo(745, 365);
    ctx.lineTo(615, 480);
    ctx.lineTo(540, 355);
    ctx.closePath();
    ctx.fill();
  }

  const scrim = ctx.createLinearGradient(0, 0, 0, heroH);
  scrim.addColorStop(0, 'rgba(5, 13, 22, 0.42)');
  scrim.addColorStop(0.45, 'rgba(6, 15, 24, 0.14)');
  scrim.addColorStop(0.78, 'rgba(7, 17, 26, 0.68)');
  scrim.addColorStop(1, '#08141f');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, W, heroH);
  ctx.restore();

  // Outer editorial hairline frame
  ctx.strokeStyle = 'rgba(242, 207, 139, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 32, W - 64, H - 64);

  // Top-left National Geographic gold signature bar & eyebrow
  ctx.fillStyle = '#f2cf8b';
  ctx.fillRect(68, 68, 6, 44);
  ctx.fillStyle = '#ffefc8';
  ctx.font = `600 20px ${sans}`;
  ctx.fillText('MOUNT EVEREST · SOUTH COL', 90, 88);
  ctx.fillStyle = 'rgba(218, 232, 238, 0.84)';
  ctx.font = `500 17px ${sans}`;
  ctx.fillText(`1:1 实景远征纪念海报 · ${data.modeLabel}`, 90, 112);

  // Top-right Editorial GPS Coordinates & Summit Verification Stamp (V3 Carbon Cinema)
  ctx.save();
  ctx.textAlign = 'right';
  ctx.fillStyle = '#e5b776';
  ctx.font = `600 18px ${sans}`;
  ctx.fillText("27°59'17\"N  86°55'31\"E", W - 68, 86);
  ctx.fillStyle = 'rgba(250, 249, 246, 0.78)';
  ctx.font = `500 15px ${sans}`;
  ctx.fillText(data.summitReached ? 'SUMMITTED · 8,848.86 M' : 'EVEREST SOUTH COL LOG', W - 68, 112);
  ctx.restore();

  // Bottom-left Hero Crest Typography
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff9eb';
  ctx.font = `600 60px ${serif}`;
  ctx.fillText(`EVEREST · ${data.summitAlt}`, 68, 616);
  ctx.fillStyle = 'rgba(242, 207, 139, 0.92)';
  ctx.font = `500 24px ${sans}`;
  ctx.fillText(data.headline || '从 5,256m 攀登至 8,848.86m 世界之巅', 68, 660);

  // 3. 1:1 Elevation Profile Curve Section (y: 724..1026)
  const cardX = 68;
  const cardW = W - 136;
  drawRoundedRect(ctx, cardX, 720, cardW, 296, 20);
  ctx.fillStyle = 'rgba(13, 28, 41, 0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 207, 139, 0.26)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#f2cf8b';
  ctx.font = `600 19px ${sans}`;
  ctx.fillText('1:1 南坡海拔剖面 · 5,256 m → 8,848.86 m → 5,256 m', cardX + 28, 758);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#7ce8ff';
  ctx.font = `600 19px ${sans}`;
  ctx.fillText(`${data.actsConquered} / ${data.totalActs} 幕征服`, cardX + cardW - 28, 758);
  ctx.textAlign = 'left';

  const plotLeft = cardX + 46;
  const plotW = cardW - 92;
  const plotTop = 804;
  const plotH = 144;
  const mapX = (nx) => plotLeft + ((nx - 26) / (462 - 26)) * plotW;
  const mapY = (ny) => plotTop + ((ny - 10) / (90 - 10)) * plotH;

  ctx.strokeStyle = 'rgba(226, 236, 240, 0.12)';
  ctx.lineWidth = 1;
  [plotTop, plotTop + plotH * 0.5, plotTop + plotH].forEach((gy) => {
    ctx.beginPath();
    ctx.moveTo(plotLeft, gy);
    ctx.lineTo(plotLeft + plotW, gy);
    ctx.stroke();
  });

  const maxAct = data.summitReached ? 5 : Math.max(1, Math.min(5, data.actsConquered || 1));
  const ascentPts = ELEV_PROFILE_NODES.slice(0, 6);
  const activePts = ascentPts.filter((p) => p.actNum <= maxAct);

  ctx.beginPath();
  ascentPts.forEach((p, idx) => {
    const px = mapX(p.x);
    const py = mapY(p.y);
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.strokeStyle = 'rgba(155, 180, 194, 0.34)';
  ctx.lineWidth = 4;
  ctx.stroke();

  if (activePts.length > 1) {
    ctx.beginPath();
    activePts.forEach((p, idx) => {
      const px = mapX(p.x);
      const py = mapY(p.y);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    const lastPt = activePts[activePts.length - 1];
    ctx.lineTo(mapX(lastPt.x), plotTop + plotH + 8);
    ctx.lineTo(mapX(activePts[0].x), plotTop + plotH + 8);
    ctx.closePath();
    const areaGrad = ctx.createLinearGradient(0, plotTop, 0, plotTop + plotH + 8);
    areaGrad.addColorStop(0, 'rgba(242, 207, 139, 0.36)');
    areaGrad.addColorStop(1, 'rgba(242, 207, 139, 0.02)');
    ctx.fillStyle = areaGrad;
    ctx.fill();

    const lineGrad = ctx.createLinearGradient(plotLeft, 0, plotLeft + plotW, 0);
    lineGrad.addColorStop(0, '#7ce8ff');
    lineGrad.addColorStop(0.6, '#f2cf8b');
    lineGrad.addColorStop(1, '#fff4d2');
    ctx.beginPath();
    activePts.forEach((p, idx) => {
      const px = mapX(p.x);
      const py = mapY(p.y);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  const summitPt = ELEV_PROFILE_NODES[5];
  const returnPt = ELEV_PROFILE_NODES[6];
  ctx.save();
  ctx.setLineDash([10, 9]);
  ctx.beginPath();
  ctx.moveTo(mapX(summitPt.x), mapY(summitPt.y));
  ctx.quadraticCurveTo(mapX(424), mapY(38), mapX(returnPt.x), mapY(returnPt.y));
  ctx.strokeStyle = data.hasDescent ? '#7ce8ff' : 'rgba(124, 232, 255, 0.32)';
  ctx.lineWidth = data.hasDescent ? 4 : 2.5;
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = 'center';
  ELEV_PROFILE_NODES.forEach((n) => {
    const px = mapX(n.x);
    const py = mapY(n.y);
    const isSummitNode = n.id === 'summit';
    const isReturnNode = n.id === 'return';
    const lit = isReturnNode ? data.hasDescent : (isSummitNode ? data.summitReached : n.actNum <= maxAct);
    if (isSummitNode && lit) {
      ctx.beginPath();
      ctx.arc(px, py, 16, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(242, 207, 139, 0.25)';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(px, py, isSummitNode ? 8 : 5.5, 0, Math.PI * 2);
    ctx.fillStyle = isSummitNode && lit ? '#fff5d4' : lit ? '#f2cf8b' : '#4a6170';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#08131d';
    ctx.stroke();

    ctx.fillStyle = lit ? '#f8ebd0' : '#8da0a8';
    ctx.font = `${isSummitNode ? '700' : '500'} 16px ${sans}`;
    ctx.fillText(n.label, px, isSummitNode ? py + 28 : py > plotTop + plotH - 22 ? plotTop + plotH + 30 : py - 14);
    ctx.fillStyle = 'rgba(201, 213, 216, 0.68)';
    ctx.font = `500 13px ${sans}`;
    ctx.fillText(isSummitNode ? '8,848.86m' : `${fmtInt(n.altM)}m`, px, plotTop + plotH + 52);
  });
  ctx.textAlign = 'left';

  // 4. Four Primary Editorial Telemetry Metrics (V3 Carbon Cinema)
  const metrics = [
    { label: '累计爬升', val: `+${fmtInt(data.elevGain)} m` },
    { label: '攀登耗时', val: data.ascentTime },
    { label: '速降极速', val: data.topSpeed > 0 ? `${fmtInt(data.topSpeed)} km/h` : '--' },
    { label: '垂直落差', val: data.vDrop >= 25 ? `-${fmtInt(data.vDrop)} m` : '--' },
  ];
  const mGap = 18;
  const mW = (cardW - mGap * 3) / 4;
  metrics.forEach((m, idx) => {
    const mx = cardX + idx * (mW + mGap);
    drawRoundedRect(ctx, mx, 1044, mW, 118, 16);
    ctx.fillStyle = 'rgba(20, 24, 30, 0.86)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(250, 249, 246, 0.62)';
    ctx.font = `500 18px ${sans}`;
    ctx.fillText(m.label, mx + 22, 1082);
    ctx.fillStyle = '#faf9f6';
    ctx.font = `700 32px ${sans}`;
    ctx.fillText(m.val, mx + 22, 1134);
  });

  ctx.fillStyle = 'rgba(250, 249, 246, 0.72)';
  ctx.font = `500 19px ${sans}`;
  ctx.fillText(
    `致谢山友 ${fmtInt(data.cairnsLiked)} 次   ·   高原风物 ${fmtInt(data.relicsFound)} / 26   ·   空间回响 ${fmtInt(data.echoes)} 处   ·   ${data.descentLabel}`,
    cardX + 4,
    1204
  );

  // 5. Personal Summit Flag Quote Card
  drawRoundedRect(ctx, cardX, 1234, cardW, 198, 18);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#e5b776';
  ctx.fillRect(cardX, 1258, 5, 150);

  ctx.fillStyle = '#faf9f6';
  ctx.font = `500 30px ${serif}`;
  const quoteLines = wrapCanvasText(ctx, `「${data.flagQuote}」`, cardW - 68, 2);
  quoteLines.forEach((ln, idx) => {
    ctx.fillText(ln, cardX + 34, 1300 + idx * 46);
  });
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(250, 249, 246, 0.68)';
  ctx.font = `500 21px ${sans}`;
  ctx.fillText(`— ${data.flagAuthor || '珠峰攀登者'}  ·  ${data.summitAlt}`, cardX + cardW - 30, 1404);
  ctx.textAlign = 'left';

  // 6. Editorial Footer (zero un-earned loadout clutter)

  ctx.strokeStyle = 'rgba(226, 236, 240, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cardX, 1516);
  ctx.lineTo(cardX + cardW, 1516);
  ctx.stroke();

  const today = new Date();
  const dateStr = `${today.getFullYear()}.${String(today.getMonth() + 1).padStart(2, '0')}.${String(today.getDate()).padStart(2, '0')}`;
  ctx.fillStyle = '#9bb0ba';
  ctx.font = `600 17px ${sans}`;
  ctx.fillText('寰行 MOCKLIFE  ·  EVEREST SOUTH COL 1:1 EXPEDITION', cardX, 1554);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f2cf8b';
  ctx.font = `600 17px ${sans}`;
  ctx.fillText(dateStr, cardX + cardW, 1554);

  return new Promise((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((blob) => {
        if (blob) {
          const url = URL.createObjectURL(blob);
          resolve({ url, revoke: () => URL.revokeObjectURL(url) });
        } else {
          try {
            resolve({ url: canvas.toDataURL('image/png'), revoke: () => {} });
          } catch {
            resolve(null);
          }
        }
      }, 'image/png');
    } else {
      try {
        resolve({ url: canvas.toDataURL('image/png'), revoke: () => {} });
      } catch {
        resolve(null);
      }
    }
  });
}

/**
 * Attach Everest 5-Act Minimalist Ascent HUD layers & interactive modals inside `root`.
 *
 * @param {object} opts
 * @param {HTMLElement} opts.root - Container element (typically `.cwm-walk.sc-trail`)
 * @param {(cmd: string, payload?: object) => any} [opts.onCommand] - Delegated command callback
 * @param {(solarHour: number) => string} [opts.clock] - Solar hour formatter
 */
export function attachAscentHud({ root, onCommand, clock } = {}) {
  if (!root) {
    return {
      refresh() {},
      tickBeat() {},
      openPackModal() {},
      openFlagModal() {},
      openExpeditionCard() {},
      closeModal() { return false; },
      closeAscentModal() { return false; },
      isModalOpen() { return false; },
      isAscentModalOpen() { return false; },
      showRadio() {},
      showEchoToast() {},
      showWonderStory() {},
      wake() {},
      dispose() {},
      destroy() {},
    };
  }

  const formatClock = typeof clock === 'function' ? clock : defaultClock;
  const emit = (cmd, payload) => {
    if (typeof onCommand === 'function') return onCommand(cmd, payload);
    return undefined;
  };

  function isTouchLayout() {
    const w = root.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1280);
    if (w > 0 && w <= 700) return true;
    try {
      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        if (window.matchMedia('(hover: none) and (pointer: coarse)').matches) return true;
      }
    } catch {
      // ignore matchMedia error
    }
    return false;
  }

  // Root overlay container
  const hud = document.createElement('div');
  hud.className = 'asc-hud';

  // 1a. Death Zone Hypoxia Diegetic Vignette (z-index: 2)
  const hypoxiaEl = document.createElement('div');
  hypoxiaEl.className = 'asc-hypoxia-vignette asc-walk-only';
  hypoxiaEl.setAttribute('aria-hidden', 'true');
  hypoxiaEl.hidden = true;

  // 1b. Storm Gust Wind-Edge Frost Vignette (z-index: 2, replaces heavy boxy banner)
  const gustVignetteEl = document.createElement('div');
  gustVignetteEl.className = 'asc-gust-vignette asc-walk-only';
  gustVignetteEl.setAttribute('aria-hidden', 'true');
  gustVignetteEl.hidden = true;

  // 1c. Opening Live-3D Title Overlay (z-index: 5, zero dark backdrop, zero click blocking)
  const openingTitleEl = document.createElement('div');
  openingTitleEl.className = 'asc-opening-title';
  openingTitleEl.setAttribute('aria-hidden', 'true');
  openingTitleEl.hidden = true;
  openingTitleEl.innerHTML =
    '<i class="asc-opening-rule" aria-hidden="true"></i>' +
    '<h2 class="asc-opening-main" data-asc-open-title>EVEREST · 8,848.86 m</h2>' +
    '<p class="asc-opening-sub" data-asc-open-sub>珠穆朗玛峰南坡 · 1:1 实景远征</p>';

  // 1d. 2.39:1 Crest Reveal & Summit Triumph Cinema Letterbox Bars + Low-Roar Track Card
  const cinemaTopBar = document.createElement('div');
  cinemaTopBar.className = 'asc-cinema-bar asc-cinema-bar-top';
  cinemaTopBar.setAttribute('aria-hidden', 'true');

  const cinemaBotBar = document.createElement('div');
  cinemaBotBar.className = 'asc-cinema-bar asc-cinema-bar-bot';
  cinemaBotBar.setAttribute('aria-hidden', 'true');

  const trackCardEl = document.createElement('aside');
  trackCardEl.className = 'asc-track-card';
  trackCardEl.setAttribute('aria-live', 'polite');
  trackCardEl.hidden = true;
  trackCardEl.innerHTML =
    '<div class="asc-track-head">' +
      '<span class="asc-eq-bars" aria-hidden="true"><i></i><i></i><i></i></span>' +
      '<span class="asc-track-eyebrow">♪ NOW PLAYING</span>' +
    '</div>' +
    '<strong class="asc-track-title" data-asc-track-title>Silent Cwm · 沉默之谷</strong>' +
    '<span class="asc-track-place" data-asc-track-place>西冰斗 · 6,375 m</span>';

  // 1e. Wonder / Relic Film-Frame Field-Journal Story Card (z-index: 5)
  const wonderCardEl = document.createElement('article');
  wonderCardEl.className = 'asc-wonder-card asc-walk-only';
  wonderCardEl.setAttribute('role', 'status');
  wonderCardEl.setAttribute('aria-live', 'polite');
  wonderCardEl.hidden = true;
  wonderCardEl.innerHTML =
    '<div class="asc-wonder-head">' +
      '<span class="asc-wonder-eyebrow" data-asc-wonder-eyebrow>FIELD JOURNAL · 遗迹档案</span>' +
      '<span class="asc-wonder-stamp" data-asc-wonder-stamp></span>' +
      '<button type="button" class="asc-wonder-close" data-asc-wonder-close aria-label="关闭遗迹档案">×</button>' +
    '</div>' +
    '<div class="asc-wonder-photo-wrap" data-asc-wonder-photo-wrap hidden>' +
      '<img class="asc-wonder-photo" data-asc-wonder-photo alt="" />' +
    '</div>' +
    '<h3 class="asc-wonder-title" data-asc-wonder-title></h3>' +
    '<p class="asc-wonder-story" data-asc-wonder-story></p>';

  // 2. Pure Borderless Typographic Top-Left Act Sub-Line + Clickable Field Journal Trigger (z-index: 4)
  const actBar = document.createElement('div');
  actBar.className = 'asc-act-bar asc-walk-only';
  actBar.setAttribute('aria-label', '珠峰五幕攀登进度与风物志');
  actBar.hidden = true;
  actBar.innerHTML =
    '<span class="asc-act-line" data-asc-act-line>第 1/5 幕 · 大本营启程</span>' +
    `<button type="button" class="asc-journal-trigger" data-asc-journal-open hidden title="${isTouchLayout() ? '打开珠峰南坡风物志' : '打开珠峰南坡风物志 (J)'}"></button>`;

  // 2b. Act 4 Death Zone Survival Pills (O2 2L/4L Flow + Wind Brace, visible at >= 7,300m on Walk)
  const dzBar = document.createElement('div');
  dzBar.className = 'asc-dz-bar asc-walk-only';
  dzBar.setAttribute('aria-label', '死亡带供氧与抗风控制');
  dzBar.hidden = true;
  dzBar.innerHTML =
    '<button type="button" class="asc-dz-btn" data-cmd="ascent-o2" data-asc-dz-o2 aria-pressed="false">氧气 · 2L</button>' +
    '<button type="button" class="asc-dz-btn" data-cmd="ascent-brace" data-asc-dz-brace aria-pressed="false">伏低抗风</button>';

  // 3. Pure Borderless Film-Subtitle Sherpa Radio Strip (z-index: 4, ZERO choice pills)
  const radioEl = document.createElement('aside');
  radioEl.className = 'asc-radio asc-walk-only';
  radioEl.setAttribute('role', 'status');
  radioEl.setAttribute('aria-live', 'polite');
  radioEl.hidden = true;
  radioEl.innerHTML =
    '<div class="asc-radio-head">' +
      '<span class="asc-vhf-bars" aria-hidden="true"><i></i><i></i><i></i></span>' +
      '<span class="asc-radio-speaker" data-asc-radio-speaker>丹增 · VHF</span>' +
    '</div>' +
    '<p class="asc-radio-line" data-asc-radio-line></p>';

  // 4. Single Borderless Bottom-Center Contextual Whisper (z-index: 4, invisible during 95% normal walking)
  const whisperEl = document.createElement('button');
  whisperEl.type = 'button';
  whisperEl.className = 'asc-whisper asc-walk-only';
  whisperEl.hidden = true;
  whisperEl.innerHTML =
    '<span class="asc-whisper-text" data-asc-whisper-text></span>' +
    '<i class="asc-whisper-line" aria-hidden="true"></i>';

  // 5. Pure Cinema 3D Live Ridge Flyover Overlay (z-index: 6, borderless top title + subtle bottom-right skip whisper)
  const flyoverEl = document.createElement('section');
  flyoverEl.className = 'asc-flyover-bar';
  flyoverEl.setAttribute('aria-label', '3D 实景掠山推进');
  flyoverEl.hidden = true;
  flyoverEl.innerHTML =
    '<div class="asc-flyover-top-scrim" aria-hidden="true"></div>' +
    '<header class="asc-flyover-head">' +
      '<h2 class="asc-flyover-title" data-asc-fly-title>前往第 2/5 幕 · 西冰斗 · 6,365 m</h2>' +
      '<div class="asc-flyover-progress" aria-hidden="true"><i data-asc-fly-bar></i></div>' +
      '<p class="asc-flyover-sub" data-asc-fly-sub>0.0 km / 15.5 km · 08:40</p>' +
    '</header>' +
    '<button type="button" class="asc-flyover-skip" data-cmd="ascent-skip-flyover">轻触或按 Enter 跳过</button>';

  // 6. Descent Spatial Echo Toast — Visible during Ski / Paraglide (z-index: 4)
  const echoToast = document.createElement('div');
  echoToast.className = 'asc-echo-toast';
  echoToast.setAttribute('role', 'status');
  echoToast.setAttribute('aria-live', 'polite');
  echoToast.hidden = true;
  echoToast.innerHTML =
    '<span class="asc-echo-tag">✦ 空间回响</span>' +
    '<span class="asc-echo-text" data-asc-echo-text></span>';

  // 7. Interactive Modal Backdrop & Dialog Container (z-index: 7)
  const modalBackdrop = document.createElement('div');
  modalBackdrop.className = 'asc-modal-backdrop';
  modalBackdrop.hidden = true;
  const modalDialog = document.createElement('div');
  modalDialog.className = 'asc-modal';
  modalDialog.setAttribute('role', 'dialog');
  modalDialog.setAttribute('aria-modal', 'true');
  modalBackdrop.append(modalDialog);

  hud.append(
    hypoxiaEl,
    gustVignetteEl,
    cinemaTopBar,
    cinemaBotBar,
    openingTitleEl,
    trackCardEl,
    wonderCardEl,
    actBar,
    dzBar,
    radioEl,
    whisperEl,
    flyoverEl,
    echoToast,
    modalBackdrop,
  );
  root.append(hud);

  // Direct leaf references (zero querySelector calls during refresh!)
  const refs = {
    openTitle: openingTitleEl.querySelector('[data-asc-open-title]'),
    openSub: openingTitleEl.querySelector('[data-asc-open-sub]'),
    trackTitle: trackCardEl.querySelector('[data-asc-track-title]'),
    trackPlace: trackCardEl.querySelector('[data-asc-track-place]'),

    wonderEyebrow: wonderCardEl.querySelector('[data-asc-wonder-eyebrow]'),
    wonderStamp: wonderCardEl.querySelector('[data-asc-wonder-stamp]'),
    wonderPhotoWrap: wonderCardEl.querySelector('[data-asc-wonder-photo-wrap]'),
    wonderPhoto: wonderCardEl.querySelector('[data-asc-wonder-photo]'),
    wonderTitle: wonderCardEl.querySelector('[data-asc-wonder-title]'),
    wonderStory: wonderCardEl.querySelector('[data-asc-wonder-story]'),

    actLine: actBar.querySelector('[data-asc-act-line]'),
    journalTrigger: actBar.querySelector('[data-asc-journal-open]'),
    dzO2: dzBar.querySelector('[data-asc-dz-o2]'),
    dzBrace: dzBar.querySelector('[data-asc-dz-brace]'),

    radioSpeaker: radioEl.querySelector('[data-asc-radio-speaker]'),
    radioLine: radioEl.querySelector('[data-asc-radio-line]'),

    whisperText: whisperEl.querySelector('[data-asc-whisper-text]'),

    flyTitle: flyoverEl.querySelector('[data-asc-fly-title]'),
    flySub: flyoverEl.querySelector('[data-asc-fly-sub]'),
    flyBar: flyoverEl.querySelector('[data-asc-fly-bar]'),

    echoText: echoToast.querySelector('[data-asc-echo-text]'),
  };

  // Layout clearance observer (runs ONLY on resize or visibility transitions — zero reflow during steady refresh!)
  const vars = {
    belowHead: '',
    headLeft: '',
    actBottom: '',
    upperClear: '',
    taskBottom: '',
    noteBottom: '',
    radioBottom: '',
  };
  const headEl = root.querySelector('.cwm-head');
  const headLeftEl = headEl?.firstElementChild || headEl;
  const footEl = root.querySelector('.cwm-foot');
  const instEl = root.querySelector('.sc-instrument');
  const taskEl = root.querySelector('.sc-task');
  const cueEl = root.querySelector('.sc-cue');
  const noteEl = root.querySelector('.cwm-note');
  const fieldToolsEl = root.querySelector('.sc-field-tools');

  function setVarIfChanged(el, prop, val, key) {
    if (vars[key] !== val) {
      if (val) el.style.setProperty(prop, val);
      else el.style.removeProperty(prop);
      vars[key] = val;
    }
  }

  function syncMeasuredOffsets() {
    if (!root.isConnected || typeof root.getBoundingClientRect !== 'function') return;
    const rootRect = root.getBoundingClientRect();
    const isMobile = rootRect.width > 0 && rootRect.width <= 700;
    const isEmbedded = root.classList.contains('is-shell-embedded');
    let belowHeadPx = isMobile ? (isEmbedded ? 54 : 48) : (isEmbedded ? 58 : 60);

    const measuredHead = (headLeftEl && !headEl?.hidden) ? headLeftEl : headEl;
    if (measuredHead && !headEl?.hidden && typeof measuredHead.getBoundingClientRect === 'function') {
      const hr = measuredHead.getBoundingClientRect();
      if (hr.height > 0) {
        belowHeadPx = Math.max(24, Math.ceil(hr.bottom - rootRect.top + 3));
        setVarIfChanged(hud, '--asc-below-head', `${belowHeadPx}px`, 'belowHead');
        const hl = Math.max(10, Math.round(hr.left - rootRect.left));
        setVarIfChanged(hud, '--asc-head-left', `${hl}px`, 'headLeft');
      }
    }

    let actBottomPx = belowHeadPx;
    if (!actBar.hidden && typeof actBar.getBoundingClientRect === 'function') {
      const ar = actBar.getBoundingClientRect();
      if (ar.height > 0) {
        actBottomPx = Math.ceil(ar.bottom - rootRect.top);
        setVarIfChanged(root, '--asc-act-bottom', `${actBottomPx}px`, 'actBottom');
      }
    }

    let instBottomPx = belowHeadPx;
    if (instEl && !instEl.hidden && typeof instEl.getBoundingClientRect === 'function') {
      const ir = instEl.getBoundingClientRect();
      if (ir.height > 0) {
        instBottomPx = Math.ceil(ir.bottom - rootRect.top);
      }
    }

    const upperClearPx = Math.max(actBottomPx, isMobile ? instBottomPx : actBottomPx, belowHeadPx) + 8;
    setVarIfChanged(hud, '--asc-upper-clear', `${upperClearPx}px`, 'upperClear');

    // Bottom clearance stack: single Contextual Whisper -> secure task / field tools -> cue / note -> Desktop radio subtitles
    let whisperTop = rootRect.bottom - (isEmbedded && isMobile ? 84 : 20);
    let hasWhisper = false;
    if (!whisperEl.hidden && cache.whisperVisible && typeof whisperEl.getBoundingClientRect === 'function') {
      const wr = whisperEl.getBoundingClientRect();
      if (wr.height > 0) {
        hasWhisper = true;
        whisperTop = wr.top;
      }
    }

    const taskBottomPx = hasWhisper
      ? Math.max(isMobile ? 76 : 74, Math.ceil(rootRect.bottom - whisperTop + 10))
      : (isMobile ? (isEmbedded ? 86 : 26) : 26);
    setVarIfChanged(root, '--asc-task-bottom', `${taskBottomPx}px`, 'taskBottom');

    let highestControlTop = hasWhisper ? whisperTop : (rootRect.bottom - (isEmbedded && isMobile ? 84 : 20));
    if (taskEl && !taskEl.hidden && typeof taskEl.getBoundingClientRect === 'function') {
      const tr = taskEl.getBoundingClientRect();
      if (tr.height > 0 && tr.top < highestControlTop) highestControlTop = tr.top;
    }
    if (fieldToolsEl && !fieldToolsEl.hidden && typeof fieldToolsEl.getBoundingClientRect === 'function') {
      const fr = fieldToolsEl.getBoundingClientRect();
      if (fr.height > 0 && fr.top < highestControlTop) highestControlTop = fr.top;
    }
    if (isMobile && footEl && !footEl.hidden && typeof footEl.getBoundingClientRect === 'function') {
      const sr = footEl.getBoundingClientRect();
      if (sr.height > 0 && sr.top < highestControlTop) highestControlTop = sr.top;
    }

    const baseNoteMin = isMobile ? (isEmbedded ? 168 : 108) : 34;
    const noteBottomPx = (hasWhisper || highestControlTop < rootRect.bottom - 24)
      ? Math.max(baseNoteMin, Math.ceil(rootRect.bottom - highestControlTop + 10))
      : baseNoteMin;
    setVarIfChanged(root, '--asc-note-bottom', `${noteBottomPx}px`, 'noteBottom');

    if (!isMobile) {
      let highestMsgTop = rootRect.bottom - (hasWhisper || highestControlTop < rootRect.bottom - 24 ? noteBottomPx : 28);
      if (cueEl && !cueEl.hidden && typeof cueEl.getBoundingClientRect === 'function') {
        const cr = cueEl.getBoundingClientRect();
        if (cr.height > 0 && cr.top < highestMsgTop) highestMsgTop = cr.top;
      }
      if (noteEl && !noteEl.hidden && typeof noteEl.getBoundingClientRect === 'function') {
        const nr = noteEl.getBoundingClientRect();
        if (nr.height > 0 && nr.top < highestMsgTop) highestMsgTop = nr.top;
      }
      const radioBasePx = Math.max(38, Math.ceil(rootRect.bottom - highestMsgTop + 10));
      setVarIfChanged(hud, '--asc-radio-bottom', `${radioBasePx}px`, 'radioBottom');
    } else {
      setVarIfChanged(hud, '--asc-radio-bottom', '', 'radioBottom');
    }
  }

  let ro = null;
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(syncMeasuredOffsets);
    ro.observe(root);
    if (headEl) ro.observe(headEl);
    if (headLeftEl && headLeftEl !== headEl) ro.observe(headLeftEl);
    if (footEl) ro.observe(footEl);
    if (instEl) ro.observe(instEl);
    if (taskEl) ro.observe(taskEl);
    if (cueEl) ro.observe(cueEl);
    if (noteEl) ro.observe(noteEl);
    if (fieldToolsEl) ro.observe(fieldToolsEl);
    ro.observe(actBar);
    ro.observe(whisperEl);
  }

  // Timers & transient overlay state
  const timers = new Set();
  function schedule(fn, ms) {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
    return id;
  }
  function cancelTimer(id) {
    if (id != null) {
      clearTimeout(id);
      timers.delete(id);
    }
  }

  // --- Auto-Fade Immersion (.is-immersed after 2.2s continuous walking) ---
  let lastRefreshMs = performance.now();
  let lastInteractAt = performance.now();
  let walkingQuietSec = 0;
  let lastPlayerPos = null;
  let immersed = false;

  function setImmersed(next) {
    const val = Boolean(next);
    if (val === immersed) return;
    immersed = val;
    root.classList.toggle('is-immersed', immersed);
  }

  function wakeHud() {
    lastInteractAt = performance.now();
    walkingQuietSec = 0;
    if (immersed) setImmersed(false);
  }

  // --- Opening Title, Crest Cinema & Track Card State ---
  let openingHideTimer = null;
  let openingVisible = false;

  let trackFadeTimer = null;
  let trackHideTimer = null;
  let trackMinUntilMs = 0;
  let trackHeldByCrest = false;
  let summitCinemaTimer = null;
  let summitCinemaUntilMs = 0;
  let summitTriumphFired = false;
  let summitCinemaActive = false;
  let lastCrestKey = '';
  let lastCrestActive = false;
  let crestCinemaOn = false;

  function setCrestCinema(active) {
    const on = Boolean(active);
    if (on === crestCinemaOn) return;
    crestCinemaOn = on;
    root.classList.toggle('is-crest-cinema', on);
  }

  function hideTrackCardImmediate() {
    cancelTimer(trackFadeTimer);
    cancelTimer(trackHideTimer);
    trackFadeTimer = null;
    trackHideTimer = null;
    trackMinUntilMs = 0;
    trackHeldByCrest = false;
    lastCrestActive = false;
    trackCardEl.hidden = true;
    trackCardEl.classList.remove('is-leaving');
  }

  function fadeOutTrackCard() {
    cancelTimer(trackFadeTimer);
    trackFadeTimer = null;
    if (trackCardEl.hidden) return;
    trackCardEl.classList.add('is-leaving');
    cancelTimer(trackHideTimer);
    trackHideTimer = schedule(() => {
      trackHideTimer = null;
      trackCardEl.hidden = true;
      trackCardEl.classList.remove('is-leaving');
    }, 620);
  }

  function maybeFadeTrackCard() {
    trackFadeTimer = null;
    if (trackCardEl.hidden) return;
    if (trackHeldByCrest) return;
    const remMs = trackMinUntilMs - performance.now();
    if (remMs > 40) {
      trackFadeTimer = schedule(maybeFadeTrackCard, Math.ceil(remMs) + 40);
      return;
    }
    fadeOutTrackCard();
  }

  function showTrackCard(trackTitle, placeText, holdMs = 7000) {
    cancelTimer(trackFadeTimer);
    cancelTimer(trackHideTimer);
    trackFadeTimer = null;
    trackHideTimer = null;
    const minHold = Math.max(6500, Number(holdMs) || 7000);
    trackMinUntilMs = performance.now() + minHold;
    refs.trackTitle.textContent = trackTitle;
    refs.trackPlace.textContent = placeText;
    trackCardEl.classList.remove('is-leaving');
    trackCardEl.hidden = false;
    trackFadeTimer = schedule(maybeFadeTrackCard, minHold + 60);
  }

  // --- Wonder / Relic Field-Journal Story Card State ---
  let wonderFadeTimer = null;
  let wonderHideTimer = null;
  let wonderImperative = null;
  let lastWonderKey = '';
  let wonderDismissedKey = '';
  let inspectedWonderId = null;

  function fadeOutWonder() {
    cancelTimer(wonderFadeTimer);
    wonderFadeTimer = null;
    if (wonderCardEl.hidden) return;
    wonderCardEl.classList.add('is-leaving');
    cancelTimer(wonderHideTimer);
    wonderHideTimer = schedule(() => {
      wonderHideTimer = null;
      wonderCardEl.hidden = true;
      wonderCardEl.classList.remove('is-leaving');
      hud.classList.remove('has-wonder');
      wonderImperative = null;
    }, 280);
  }

  function showWonderStory(wonder, fromEngine = false) {
    if (!wonder) {
      fadeOutWonder();
      return;
    }
    const title = String(wonder.title || wonder.name || '高原历史遗迹');
    const story = String(wonder.story || wonder.description || wonder.fact || wonder.text || '').trim();
    const stamp = String(
      wonder.subtitle ||
      wonder.altLabel ||
      (Number.isFinite(wonder.altM) ? `${fmtInt(wonder.altM)} m` : '') ||
      wonder.year ||
      ''
    ).trim();
    const kind = String(wonder.kind || '').toLowerCase();
    const eyebrow =
      kind === 'memorial' ? 'SILENT TRIBUTE · 敬献前行者' :
      kind === 'blocked' ? 'HAZARD ROUTE · 封闭旧道勘察' :
      kind === 'weather' ? 'ALPINE TELEMETRY · 极地气象站' :
      kind === 'wildlife' ? 'HIMALAYAN ECOLOGY · 高原生态' :
      kind === 'overlook' ? 'VISTA OVERLOOK · 脊顶视野' :
      kind === 'relic' ? 'FIELD JOURNAL · 历史遗迹档案' :
      kind === 'spectacle' ? 'ALPINE PHENOMENON · 冰川奇观' :
      'FIELD JOURNAL · 珠峰风物手记';
    if (!title && !story) return;

    const key = `${wonder.id ?? ''}:${title}:${story}`;
    if (fromEngine && key === wonderDismissedKey) return;

    cancelTimer(wonderFadeTimer);
    cancelTimer(wonderHideTimer);
    wonderFadeTimer = null;
    wonderHideTimer = null;

    refs.wonderEyebrow.textContent = eyebrow;
    refs.wonderStamp.textContent = stamp;
    refs.wonderStamp.hidden = !stamp;
    if (refs.wonderPhotoWrap && refs.wonderPhoto) {
      const wid = wonder.id ? String(wonder.id) : '';
      if (wid) {
        refs.wonderPhotoWrap.hidden = false;
        refs.wonderPhoto.alt = title;
        refs.wonderPhoto.onerror = () => { refs.wonderPhotoWrap.hidden = true; };
        refs.wonderPhoto.src = `./assets/everest-wonders/${wid}.webp`;
      } else {
        refs.wonderPhotoWrap.hidden = true;
      }
    }
    refs.wonderTitle.textContent = title;
    refs.wonderStory.textContent = story || stamp;
    wonderCardEl.classList.remove('is-leaving');
    wonderCardEl.hidden = false;
    hud.classList.add('has-wonder');
    lastWonderKey = key;
    const isExplicit = Boolean(wonder._explicitInspect || wonder.explicitInspect);
    if (wonder.id != null && isExplicit) {
      inspectedWonderId = String(wonder.id);
    }
    if (!fromEngine) {
      wonderDismissedKey = '';
      wonderImperative = { ...wonder, _key: key };
    }
    wakeHud();

    const durMs = Number.isFinite(wonder.durationMs)
      ? wonder.durationMs
      : Number.isFinite(wonder.durationSec)
        ? wonder.durationSec * 1000
        : (isExplicit ? 7600 : 5400);
    if (durMs > 0) {
      wonderFadeTimer = schedule(() => {
        wonderFadeTimer = null;
        wonderDismissedKey = key;
        fadeOutWonder();
      }, Math.max(3000, durMs));
    }
  }

  // --- Pure Borderless Film-Subtitle Radio & Echo State ---
  let radioFadeTimer = null;
  let radioHideTimer = null;
  let radioImperative = null;
  let radioDismissedKey = '';

  let echoFadeTimer = null;
  let echoHideTimer = null;
  let echoImperative = null;
  let lastEchoKey = '';

  // --- Single Contextual Whisper State ---
  let whisperHideTimer = null;
  let activeWhisper = null; // { key, kind, text, cmd, payload, passive, bracing }
  let whisperBracing = false;
  let whisperBracePointerId = null;
  let localPitonCooldownUntilMs = 0;
  let optimisticLikedCairnId = null;

  function releaseWhisperBrace() {
    if (!whisperBracing) return;
    whisperBracing = false;
    const pid = whisperBracePointerId;
    whisperBracePointerId = null;
    if (pid != null && whisperEl.hasPointerCapture?.(pid)) {
      try { whisperEl.releasePointerCapture(pid); } catch { /* ignore */ }
    }
    whisperEl.classList.remove('is-bracing');
    if (activeWhisper?.kind === 'gust') {
      refs.whisperText.textContent = isTouchLayout() ? '按住 · 迎风伏低' : '按住 C · 迎风伏低';
    }
    cache.whisperKey = '';
    emit('ascent-brace', { active: false });
  }

  function hideWhisper(immediate = false) {
    releaseWhisperBrace();
    cancelTimer(whisperHideTimer);
    whisperHideTimer = null;
    const wasVisible = cache.whisperVisible;
    cache.whisperVisible = false;
    cache.whisperKey = '';
    activeWhisper = null;
    whisperEl.classList.remove('is-visible', 'is-bracing');
    if (immediate) {
      whisperEl.hidden = true;
      if (wasVisible) syncMeasuredOffsets();
      return;
    }
    if (wasVisible) {
      syncMeasuredOffsets();
      whisperHideTimer = schedule(() => {
        whisperHideTimer = null;
        if (!cache.whisperVisible) {
          whisperEl.hidden = true;
        }
      }, 280);
    } else if (!whisperEl.hidden) {
      whisperEl.hidden = true;
    }
  }

  function applyWhisper(spec) {
    if (!spec) {
      hideWhisper(false);
      return;
    }
    if (whisperBracing && spec.kind !== 'gust') {
      releaseWhisperBrace();
    }
    cancelTimer(whisperHideTimer);
    whisperHideTimer = null;

    const becomingVisible = !cache.whisperVisible || whisperEl.hidden;
    const keyChanged = spec.key !== cache.whisperKey;

    activeWhisper = spec;
    cache.whisperVisible = true;

    if (becomingVisible) {
      whisperEl.hidden = false;
    }
    if (keyChanged || becomingVisible) {
      const classes = ['asc-whisper', 'asc-walk-only', 'is-visible', `is-${spec.kind}`];
      if (spec.passive) classes.push('is-passive');
      if (spec.bracing || whisperBracing) classes.push('is-bracing');
      if (spec.sheltered) classes.push('is-sheltered');
      whisperEl.className = classes.join(' ');
      if (spec.cmd) whisperEl.dataset.cmd = spec.cmd;
      else delete whisperEl.dataset.cmd;
      whisperEl.setAttribute('aria-disabled', spec.passive ? 'true' : 'false');
      whisperEl.tabIndex = spec.passive ? -1 : 0;
      refs.whisperText.textContent = spec.text;
      cache.whisperKey = spec.key;
      syncMeasuredOffsets();
    }
  }

  function invokeWonderInspect(payload) {
    const wonder = payload?.wonder || null;
    if (wonder) {
      showWonderStory({ ...wonder, _explicitInspect: true }, false);
    }
    const res = emit('ascent-inspect-wonder', { ...payload });
    if (!res) {
      emit('ascent-inspect-relic', { ...payload });
    }
  }

  // Modal state & last submitted flag memory (fallback for Expedition Card & Field Journal)
  let modalState = null; // { type: 'pack'|'flag'|'expedition'|'journal', ... }
  let plantedFlagMemory = null; // { isSummit, message, author }
  let lastKnownFullMode = false;
  let lastWondersCatalog = [];
  let lastActiveActId = 'act1a';

  // Zero-reflow state cache
  let detectedZeroBasedAct = false;
  const cache = {
    hudHidden: null,
    flyoverClass: false,
    openingClass: false,
    hasDescentDock: false,
    walkVisible: null,
    actBarVisible: null,
    hypoxiaOn: false,
    gustVigMode: 'off',
    lastTaskHidden: null,
    lastCueHidden: null,
    lastNoteHidden: null,

    actLineText: '',
    journalTriggerText: '',
    journalTriggerVisible: false,

    radioKey: '',
    radioVisible: false,

    whisperKey: '',
    whisperVisible: false,

    flyVisible: false,
    flyTitle: '',
    flySub: '',
    flyProgress: '',
  };

  // --- Radio helpers (Pure Borderless Film-Subtitle Style, ZERO choices) ---
  function fadeOutRadio() {
    cancelTimer(radioFadeTimer);
    radioFadeTimer = null;
    if (radioEl.hidden) return;
    radioEl.classList.add('is-leaving');
    cancelTimer(radioHideTimer);
    radioHideTimer = schedule(() => {
      radioHideTimer = null;
      radioEl.hidden = true;
      radioEl.classList.remove('is-leaving');
      cache.radioVisible = false;
      radioImperative = null;
    }, 260);
  }

  function renderRadioObject(radio, key) {
    cancelTimer(radioHideTimer);
    radioHideTimer = null;
    cancelTimer(radioFadeTimer);
    radioFadeTimer = null;

    const prompt = radio.prompt && typeof radio.prompt === 'object' ? radio.prompt : null;
    const rawSpeaker = String(prompt?.speaker || radio.speaker || radio.sender || '丹增 · VHF');
    const speaker = rawSpeaker.includes('VHF') ? rawSpeaker : (rawSpeaker.includes('丹增') ? '丹增 · VHF' : `${rawSpeaker} · VHF`);
    const line = String(prompt?.text || radio.text || radio.line || radio.message || '');
    const warm = radio.tone === 'warm' || radio.tone === 'gold' || radio.urgent === true;

    refs.radioSpeaker.textContent = speaker;
    refs.radioLine.textContent = line;
    radioEl.classList.toggle('is-warm', warm);
    radioEl.classList.remove('is-leaving');

    radioEl.hidden = false;
    cache.radioVisible = true;
    cache.radioKey = key;
    syncMeasuredOffsets();

    const hasEngineTimer = Number.isFinite(radio.timer) && radio.timer > 0;
    const durMs = Number.isFinite(radio.durationMs)
      ? radio.durationMs
      : Number.isFinite(radio.durationSec)
        ? radio.durationSec * 1000
        : (hasEngineTimer ? Math.min(7200, Math.max(4600, radio.timer * 1000)) : 5800);
    if (durMs > 0) {
      radioFadeTimer = schedule(() => {
        radioFadeTimer = null;
        radioDismissedKey = key;
        fadeOutRadio();
      }, durMs);
    }
  }

  function showRadio(radio) {
    const line = radio?.prompt?.text || radio?.text || radio?.line || radio?.message;
    if (!radio || !line) {
      fadeOutRadio();
      return;
    }
    const key = `imp:${radio.id ?? ''}:${line}`;
    radioDismissedKey = '';
    radioImperative = { ...radio, _key: key };
    renderRadioObject(radioImperative, key);
  }

  // --- Spatial Echo Toast helpers ---
  function fadeOutEcho() {
    cancelTimer(echoFadeTimer);
    echoFadeTimer = null;
    if (echoToast.hidden) return;
    echoToast.classList.add('is-leaving');
    cancelTimer(echoHideTimer);
    echoHideTimer = schedule(() => {
      echoHideTimer = null;
      echoToast.hidden = true;
      echoToast.classList.remove('is-leaving');
      echoImperative = null;
    }, 280);
  }

  function triggerEchoToast(echo) {
    const text = formatEchoText(echo);
    if (!text) return;
    cancelTimer(echoHideTimer);
    echoHideTimer = null;
    cancelTimer(echoFadeTimer);
    echoFadeTimer = null;

    refs.echoText.textContent = text;
    echoToast.classList.remove('is-leaving');
    echoToast.hidden = false;

    const durMs = Number.isFinite(echo?.durationMs)
      ? echo.durationMs
      : Number.isFinite(echo?.durationSec)
        ? echo.durationSec * 1000
        : 4600;
    echoFadeTimer = schedule(fadeOutEcho, Math.max(1800, durMs));
  }

  function showEchoToast(echo) {
    if (!echo) {
      fadeOutEcho();
      return;
    }
    const text = formatEchoText(echo);
    if (!text) return;
    echoImperative = { text, durationMs: echo.durationMs };
    lastEchoKey = `imp:${echo.id ?? ''}:${text}`;
    triggerEchoToast(echo);
  }

  // Preserved safe no-op for 60fps rAF callers in traverse-hud.mjs
  function tickBeat() {}

  // --- Modal Management ---
  function closeModal(emitCloseCmd) {
    if (!modalState && modalBackdrop.hidden) return false;
    const prevType = modalState?.type;
    modalState = null;
    modalBackdrop.hidden = true;
    modalDialog.innerHTML = '';
    modalDialog.classList.remove('is-wide', 'is-poster');
    if (emitCloseCmd && prevType === 'expedition') {
      emit('ascent-expedition-close', {});
    }
    emit('ascent-modal-closed', { type: prevType });
    try { refs.journalTrigger?.blur?.(); } catch {}
    return true;
  }

  function isModalOpen() {
    return !modalBackdrop.hidden && modalState !== null;
  }

  function renderPackModalBody() {
    if (!modalState || modalState.type !== 'pack') return;
    const { items, selected, mode, maxSelect } = modalState;
    const selSet = new Set(selected);
    const full = isFullMode(mode);
    const needMore = Math.max(0, maxSelect - selected.length);

    modalDialog.classList.remove('is-wide', 'is-poster');
    modalDialog.setAttribute('aria-label', '大本营远征背包');
    modalDialog.innerHTML =
      '<button type="button" class="asc-modal-close" data-asc-modal-close aria-label="关闭">×</button>' +
      '<span class="asc-modal-eyebrow">BASE CAMP LOADOUT · 大本营远征整备</span>' +
      '<h2 class="asc-modal-title">大本营远征背包 · 4 选 2</h2>' +
      '<p class="asc-modal-sub">高海拔负重有限，挑选两件最趁手的攀登装备，并选择本次珠峰南坡推进节奏。</p>' +
      '<div class="asc-mode-switch" role="radiogroup" aria-label="远征推进模式">' +
        `<button type="button" class="asc-mode-opt${!full ? ' is-selected' : ''}" data-asc-mode="curated" role="radio" aria-checked="${!full}">` +
          '<strong>5 幕精华远征</strong>' +
          '<span>浓缩五幕高光 · 3D 掠山衔接</span>' +
        '</button>' +
        `<button type="button" class="asc-mode-opt${full ? ' is-selected' : ''}" data-asc-mode="full" role="radio" aria-checked="${full}">` +
          '<strong>1:1 全程 15.5km 徒步</strong>' +
          '<span>真实南坡全线 · 逐米攀升</span>' +
        '</button>' +
      '</div>' +
      '<div class="asc-pack-grid">' +
        items.map((item) => {
          const isSel = selSet.has(item.id);
          return (
            `<button type="button" class="asc-pack-card${isSel ? ' is-selected' : ''}" data-asc-pack-item="${escHtml(item.id)}" aria-pressed="${isSel}">` +
              '<div class="asc-pack-top">' +
                `<span class="asc-pack-tag">${escHtml(item.tag)}</span>` +
                `<span class="asc-pack-check" aria-hidden="true">${isSel ? '✓' : ''}</span>` +
              '</div>' +
              `<strong>${escHtml(item.name)}</strong>` +
              `<span>${escHtml(item.desc)}</span>` +
            '</button>'
          );
        }).join('') +
      '</div>' +
      '<div class="asc-pack-status">' +
        `<span>已装配 <b>${selected.length} / ${maxSelect}</b> 件远征装备</span>` +
        `<span>${needMore > 0 ? `再选 ${needMore} 件即可出发` : '点击未选卡片可直接替换'}</span>` +
      '</div>' +
      '<div class="asc-modal-actions">' +
        '<button type="button" class="asc-modal-btn" data-asc-modal-close>暂不调整</button>' +
        `<button type="button" class="asc-modal-btn is-primary" data-cmd="ascent-pack-confirm"${selected.length === 0 ? ' disabled' : ''}>${needMore > 0 ? `确认装配 (${selected.length}/${maxSelect})` : '确认装配 · 出发'}</button>` +
      '</div>';
  }

  function openPackModal(packItems, selectedIds, modeOrOpts) {
    wakeHud();
    const items = normalizePackItems(packItems);
    const maxSelect = Math.min(2, items.length);
    const validIds = new Set(items.map((it) => it.id));
    const initialSel = Array.isArray(selectedIds)
      ? selectedIds.map(String).filter((id) => validIds.has(id)).slice(0, maxSelect)
      : items.slice(0, maxSelect).map((it) => it.id);
    const mode = typeof modeOrOpts === 'string'
      ? modeOrOpts
      : (modeOrOpts?.mode ?? modeOrOpts?.expeditionMode ?? (lastKnownFullMode ? 'full' : 'curated'));

    modalState = {
      type: 'pack',
      items,
      selected: initialSel,
      mode: isFullMode(mode) ? 'full' : 'curated',
      maxSelect,
    };
    renderPackModalBody();
    modalBackdrop.hidden = false;
  }

  function openFlagModal(isSummitOrOpts = false, options = {}) {
    wakeHud();
    const opts = (isSummitOrOpts && typeof isSummitOrOpts === 'object') ? isSummitOrOpts : (options || {});
    const summit = (isSummitOrOpts && typeof isSummitOrOpts === 'object')
      ? Boolean(isSummitOrOpts.isSummit)
      : Boolean(isSummitOrOpts);
    const templates = Array.isArray(opts?.templates) && opts.templates.length
      ? opts.templates.slice(0, 4)
      : (summit ? SUMMIT_FLAG_TEMPLATES : CAIRN_FLAG_TEMPLATES);
    const initialAuthor = String(opts?.author || '');

    modalState = {
      type: 'flag',
      isSummit: summit,
      templates,
      selectedIndex: 0,
      customText: '',
      author: initialAuthor,
    };

    modalDialog.classList.remove('is-wide', 'is-poster');
    modalDialog.setAttribute('aria-label', summit ? '8,848m 登顶插旗' : '留下山友路标');
    modalDialog.innerHTML =
      '<button type="button" class="asc-modal-close" data-asc-modal-close aria-label="关闭">×</button>' +
      `<span class="asc-modal-eyebrow">${summit ? 'MOUNT EVEREST SUMMIT · 8,848.86 m' : 'ALPINE CAIRN · 异步山友路标'}</span>` +
      `<h2 class="asc-modal-title">${summit ? '8,848m 登顶插旗留念' : '留下山友路标'}</h2>` +
      `<p class="asc-modal-sub">${summit ? '你已站上世界之巅。挑选一句登顶宣言或写下心声，插在珠峰东南顶脊。' : '为后来攀登至此的山友堆起一座玛尼石路标，分享前路讯息或一声问候。'}</p>` +
      '<div class="asc-flag-presets" role="radiogroup" aria-label="预设寄语模板">' +
        templates.map((tpl, idx) => (
          `<button type="button" class="asc-flag-preset${idx === 0 ? ' is-selected' : ''}" data-asc-flag-tpl="${idx}" role="radio" aria-checked="${idx === 0}">「${escHtml(tpl)}」</button>`
        )).join('') +
      '</div>' +
      '<div class="asc-field-group">' +
        '<input type="text" class="asc-input" maxlength="48" data-asc-flag-custom placeholder="或自定义寄语（最多 48 字，留空用模板）">' +
        `<input type="text" class="asc-input" maxlength="16" data-asc-flag-author value="${escHtml(initialAuthor)}" placeholder="署名昵称（可选，默认：山友）">` +
      '</div>' +
      '<div class="asc-modal-actions">' +
        '<button type="button" class="asc-modal-btn" data-asc-modal-close>取消</button>' +
        `<button type="button" class="asc-modal-btn is-primary" data-cmd="ascent-flag-submit">${summit ? '插下登顶旗帜' : '堆叠山友路标'}</button>` +
      '</div>';

    modalBackdrop.hidden = false;
  }

  function openExpeditionCard(summary = {}, opts = {}) {
    wakeHud();
    const s = summary || {};
    const ascBlock = s.ascent && typeof s.ascent === 'object' ? s.ascent : {};
    const descBlock = s.descent && typeof s.descent === 'object' ? s.descent : {};

    const totalActs = Math.max(1, Math.min(5, Math.round(s.totalActs ?? 5)));
    let rawConquered = null;
    if (Array.isArray(s.actsConquered)) {
      const distinctNums = new Set(
        s.actsConquered
          .map((item) => (item && typeof item === 'object' ? Number(item.actNum ?? item.number ?? item.num) : NaN))
          .filter((n) => Number.isFinite(n) && n >= 1)
      );
      rawConquered = distinctNums.size > 0 ? distinctNums.size : s.actsConquered.length;
    } else if (Number.isFinite(s.actsConqueredCount)) {
      rawConquered = s.actsConqueredCount;
    } else if (Number.isFinite(s.actsCompleted)) {
      rawConquered = s.actsCompleted;
    } else if (Number.isFinite(s.actsConquered)) {
      rawConquered = s.actsConquered;
    } else {
      rawConquered = totalActs;
    }
    const actsConquered = Math.max(0, Math.min(totalActs, Math.round(rawConquered)));

    const elevGain = Math.max(0, Math.round(s.elevationGainM ?? s.ascentGainM ?? ascBlock.ascentGainM ?? 3592));
    const cairnsLiked = Math.max(0, Math.round(s.cairnsLiked ?? s.likesGiven ?? ascBlock.cairnsLiked ?? 0));
    const relicsFound = Math.max(0, Math.round(s.relicsFound ?? ascBlock.wondersDiscovered ?? 0));
    const ascentTime = fmtDuration(s.ascentTimeSec ?? s.climbTimeSec ?? ascBlock.elapsedSec ?? 0);
    const topSpeed = Math.max(0, Math.round(s.topSpeedKmh ?? s.maxSpeedKmh ?? descBlock.maxSpeedKmh ?? 0));
    const vDrop = Math.max(0, Math.round(s.verticalDropM ?? s.descentDropM ?? descBlock.verticalDropM ?? 0));
    const echoes = Math.max(0, Math.round(
      s.echoesTriggered ??
      s.spatialEchoes ??
      descBlock.echoCount ??
      (Array.isArray(descBlock.echoesTriggered) ? descBlock.echoesTriggered.length : 0)
    ));
    const summitReached = s.summitReached === true;
    const modeLabel = isFullMode(s.mode ?? s.expeditionMode) ? '1:1 全程 15.5km' : '5 幕精华远征';
    const dMode = s.descentMode ?? descBlock.mode;
    const hasDescent = topSpeed > 0 || vDrop > 60 || dMode === 'ski' || dMode === 'glide';
    const descentLabel =
      dMode === 'glide' ? '高空滑翔伞飞降' :
      dMode === 'ski' ? '高山极速滑雪' :
      (hasDescent ? (s.descentLabel || '极限速降返程') : (summitReached ? '已完成珠峰登顶' : '徒步远征进行中'));

    const flagObj =
      (s.summitFlag && typeof s.summitFlag === 'object' ? s.summitFlag : null) ||
      (ascBlock.summitFlag && typeof ascBlock.summitFlag === 'object' ? ascBlock.summitFlag : null) ||
      (s.flag && typeof s.flag === 'object' ? s.flag : null) ||
      null;
    const fallbackQuote = summitReached
      ? SUMMIT_FLAG_TEMPLATES[0]
      : '正沿珠峰南坡稳步攀登，探索昆布冰川与喜马拉雅高海拔风物。';
    const rawHeadline = String(s.headline || '').trim();
    const safeHeadline = (!summitReached && /世界之巅|8,848/.test(rawHeadline)) ? '' : rawHeadline;
    const flagQuote = String(
      flagObj?.message ||
      flagObj?.text ||
      (typeof s.summitFlag === 'string' ? s.summitFlag : '') ||
      s.summitFlagMessage ||
      s.flagMessage ||
      ascBlock.flagMessage ||
      ascBlock.summitFlagMessage ||
      (summitReached ? plantedFlagMemory?.message : '') ||
      safeHeadline ||
      fallbackQuote
    ).trim();
    const flagAuthor = String(
      flagObj?.author ||
      s.summitFlagAuthor ||
      s.flagAuthor ||
      ascBlock.flagAuthor ||
      (summitReached && plantedFlagMemory?.message ? plantedFlagMemory.author : '') ||
      ''
    ).trim();

    const highestAlt = ascBlock.highestAltM ?? s.highestAltM;
    const summitAlt = s.summitAltLabel || (!summitReached && Number.isFinite(highestAlt) ? `${fmtInt(highestAlt)} m` : '8,848.86 m');
    const grade = String(s.grade || (summitReached ? 'A' : 'B')).toUpperCase();
    const badge = String(s.badge || (summitReached ? '8848 登顶者' : '高海拔远征者'));

    let posterPhoto = String(s.posterPhoto || opts?.posterPhoto || '');
    if (!posterPhoto && typeof opts?.capturePosterPhoto === 'function') {
      try {
        posterPhoto = String(opts.capturePosterPhoto() || '');
      } catch {
        posterPhoto = '';
      }
    }

    const rawLoadout = Array.isArray(s.packEquipped) ? s.packEquipped
      : Array.isArray(s.packLoadout) ? s.packLoadout
      : Array.isArray(s.packItems) ? s.packItems
      : Array.isArray(s.packLabels) ? s.packLabels
      : [];
    const loadoutItems = rawLoadout.map((item) => ({
      id: typeof item === 'string' ? item : String(item?.id || ''),
      label: typeof item === 'string' ? item : String(item?.name || item?.title || item?.label || ''),
    })).filter((it) => it.label);
    const loadoutLabels = loadoutItems.map((it) => it.label);

    const posterData = {
      posterPhoto,
      grade,
      badge,
      modeLabel,
      summitAlt,
      summitReached,
      hasDescent,
      headline: String(s.headline || '从昆布冰瀑出发，跨越五幕绝壁登临世界之巅。'),
      actsConquered,
      totalActs,
      elevGain,
      ascentTime,
      topSpeed,
      vDrop,
      cairnsLiked,
      relicsFound,
      echoes,
      descentLabel,
      flagQuote,
      flagAuthor,
      loadoutLabels,
    };

    modalState = { type: 'expedition', summary: s, posterData };
    modalDialog.classList.add('is-wide', 'is-poster');
    modalDialog.setAttribute('aria-label', '珠峰远征纪念海报');

    const heroVisual = posterPhoto
      ? `<img class="asc-poster-img" src="${escHtml(posterPhoto)}" alt="珠峰 8,848.86m 实景登顶纪念照">`
      : '<div class="asc-poster-fallback" aria-hidden="true"></div>';

    modalDialog.innerHTML =
      '<button type="button" class="asc-modal-close is-on-hero" data-cmd="ascent-expedition-close" aria-label="关闭">×</button>' +
      '<div class="asc-poster-hero">' +
        heroVisual +
        '<div class="asc-poster-scrim" aria-hidden="true"></div>' +
        '<div class="asc-poster-top">' +
          '<div class="asc-poster-brand">' +
            '<i class="asc-poster-ngbar" aria-hidden="true"></i>' +
            `<div><span>MOUNT EVEREST · SOUTH COL</span><small>${escHtml(modeLabel)}</small></div>` +
          '</div>' +
          '<div class="asc-poster-gps">' +
            '<b>27°59\'17"N  86°55\'31"E</b>' +
            `<span>${summitReached ? 'SUMMITTED · 8,848.86 M' : 'SOUTH COL LOG'}</span>` +
          '</div>' +
        '</div>' +
        '<div class="asc-poster-title-block">' +
          `<h2 class="asc-poster-crest">EVEREST · ${escHtml(summitAlt)}</h2>` +
          `<p class="asc-poster-sub">${escHtml(posterData.headline)}</p>` +
        '</div>' +
      '</div>' +
      '<div class="asc-poster-body">' +
        '<div class="asc-elev-card">' +
          '<div class="asc-card-sec-head">' +
            '<span class="asc-card-sec-label">1:1 南坡海拔剖面</span>' +
            `<span class="asc-card-sec-badge">${actsConquered} / ${totalActs} 幕征服 · +${fmtInt(elevGain)} m</span>` +
          '</div>' +
          buildElevationSvg(actsConquered, summitReached, hasDescent) +
        '</div>' +
        '<div class="asc-card-grid is-four">' +
          `<div class="asc-card-stat"><small>速降极速</small><strong>${topSpeed > 0 ? `${fmtInt(topSpeed)} km/h` : '--'}</strong></div>` +
          `<div class="asc-card-stat"><small>垂直落差</small><strong>${vDrop >= 25 ? `-${fmtInt(vDrop)} m` : '--'}</strong></div>` +
          `<div class="asc-card-stat"><small>攀登耗时</small><strong>${escHtml(ascentTime)}</strong></div>` +
          `<div class="asc-card-stat"><small>风物 · 致谢</small><strong>${fmtInt(relicsFound)}/26 · ${fmtInt(cairnsLiked)}</strong></div>` +
        '</div>' +
        '<div class="asc-poster-quote-box">' +
          `<blockquote class="asc-summit-quote">「${escHtml(flagQuote)}」${flagAuthor ? `<cite class="asc-summit-author">— ${escHtml(flagAuthor)} · ${escHtml(descentLabel)}</cite>` : `<cite class="asc-summit-author">— 珠峰攀登者 · ${escHtml(descentLabel)}</cite>`}</blockquote>` +
        '</div>' +
        '<div class="asc-modal-actions is-poster-actions">' +
          `<button type="button" class="asc-modal-btn is-primary" data-cmd="ascent-save-poster">${ICONS.download}<span data-asc-save-label>保存纪念海报 (PNG)</span></button>` +
          '<button type="button" class="asc-modal-btn" data-cmd="ascent-expedition-replay">再赴远征</button>' +
          '<button type="button" class="asc-modal-btn is-quiet-btn" data-cmd="ascent-expedition-close">留在珠峰</button>' +
        '</div>' +
      '</div>';

    modalBackdrop.hidden = false;
  }

  const JOURNAL_ACTS = [
    { id: 'act1a', label: '大本营', elev: '5,256 m', hint: '隐于大本营侧翼高坡、冰碛营区或旧道尽头' },
    { id: 'act1b', label: '昆布冰瀑', elev: '5,710 m', hint: '隐于冰瀑侧翼冰塔肩脊或封闭冰隙边缘' },
    { id: 'act2', label: '西冰斗', elev: '6,390 m', hint: '隐于西冰斗营地外缘雪坪或努子峰观景坡' },
    { id: 'act3', label: '洛子壁', elev: '6,820 m', hint: '隐于洛子蓝冰壁侧翼露营台或落石绕行带' },
    { id: 'act4', label: '南坳夜行', elev: '7,950 m', hint: '隐于南坳风口砾石坡或静默避风岩龛' },
    { id: 'act5', label: '东南脊冲顶', elev: '8,848 m', hint: '隐于东南脊刀刃峰脊或黎明高海拔岩台' },
  ];
  const JOURNAL_KIND_META = {
    overlook: { tag: '观景脊', cls: 'is-overlook' },
    wildlife: { tag: '生态', cls: 'is-wildlife' },
    relic: { tag: '遗迹', cls: 'is-relic' },
    blocked: { tag: '封路', cls: 'is-blocked' },
    memorial: { tag: '致敬', cls: 'is-memorial' },
    weather: { tag: '气象', cls: 'is-weather' },
    spectacle: { tag: '奇观', cls: 'is-spectacle' },
    wonder: { tag: '风物', cls: 'is-overlook' },
  };

  function renderJournalModalBody() {
    if (!modalState || modalState.type !== 'journal') return;
    const { catalog, filterActId } = modalState;
    const total = catalog.length;
    const discoveredAll = catalog.filter((w) => w.discovered).length;
    const tributesAll = catalog.filter((w) => w.tributePaid).length;
    const activeEntries = filterActId === 'all'
      ? catalog
      : catalog.filter((w) => w.actId === filterActId);
    const actHintMap = new Map(JOURNAL_ACTS.map((a) => [a.id, a]));

    modalDialog.classList.add('is-wide');
    modalDialog.classList.remove('is-poster');
    modalDialog.setAttribute('aria-label', '珠峰南坡风物志');
    modalDialog.innerHTML =
      '<button type="button" class="asc-modal-close" data-asc-modal-close aria-label="关闭风物志">×</button>' +
      '<span class="asc-modal-eyebrow">EVEREST FIELD JOURNAL · 南坡探索档案</span>' +
      '<h2 class="asc-modal-title">珠峰南坡风物志</h2>' +
      `<p class="asc-modal-sub">已亲历发现 <b>${discoveredAll} / ${total}</b> 处高原风物与历史遗迹${tributesAll > 0 ? ` · 已静默献石致敬 <b>${tributesAll}</b> 处` : ''}。循着侧翼高脊、经幡与红旗竹竿探索每一段雪坡。</p>` +
      '<div class="asc-journal-tabs" role="tablist" aria-label="按幕次筛选风物志">' +
        `<button type="button" class="asc-journal-tab${filterActId === 'all' ? ' is-active' : ''}" data-asc-journal-tab="all" role="tab" aria-selected="${filterActId === 'all'}">全线 ${discoveredAll}/${total}</button>` +
        JOURNAL_ACTS.map((a) => {
          const list = catalog.filter((w) => w.actId === a.id);
          const got = list.filter((w) => w.discovered).length;
          const active = filterActId === a.id;
          return `<button type="button" class="asc-journal-tab${active ? ' is-active' : ''}" data-asc-journal-tab="${a.id}" role="tab" aria-selected="${active}">${a.label} ${got}/${list.length}</button>`;
        }).join('') +
      '</div>' +
      '<div class="asc-journal-list">' +
        activeEntries.map((item) => {
          const km = JOURNAL_KIND_META[item.kind] || JOURNAL_KIND_META.wonder;
          const actMeta = actHintMap.get(item.actId);
          const altLabel = `${fmtInt(item.altM)} m`;
          if (item.discovered) {
            return (
              `<article class="asc-journal-entry is-found ${km.cls}">` +
                '<div class="asc-journal-entry-head">' +
                  `<span class="asc-journal-badge ${km.cls}">${km.tag}</span>` +
                  `<strong>${escHtml(item.title)}</strong>` +
                  `<span class="asc-journal-alt">${escHtml(altLabel)}</span>` +
                '</div>' +
                `<p class="asc-journal-desc">${escHtml(item.description || item.subtitle || '')}</p>` +
                (item.tributePaid ? '<span class="asc-journal-tribute">✦ 已静默献石致敬</span>' : '') +
              '</article>'
            );
          }
          const clueText = String(item.clue || actMeta?.hint || '留心沿途侧翼高坡与前人痕迹，自由偏离主道即可亲历。');
          return (
            `<article class="asc-journal-entry is-locked ${km.cls}">` +
              '<div class="asc-journal-entry-head">' +
                `<span class="asc-journal-badge ${km.cls}">${km.tag}</span>` +
                `<strong>未踏访 · ${escHtml(actMeta?.label || '珠峰南坡')}</strong>` +
                `<span class="asc-journal-alt">${escHtml(altLabel)}</span>` +
              '</div>' +
              `<p class="asc-journal-hint">${escHtml(clueText)}</p>` +
            '</article>'
          );
        }).join('') +
      '</div>';
    requestAnimationFrame(() => {
      modalDialog.querySelector('.asc-journal-tab.is-active')?.scrollIntoView?.({ behavior: 'auto', inline: 'center', block: 'nearest' });
    });
  }

  function openJournalModal(catalogOverride = null, initialActId = null) {
    wakeHud();
    const catalog = Array.isArray(catalogOverride) && catalogOverride.length
      ? catalogOverride
      : lastWondersCatalog;
    if (!catalog || !catalog.length) return;
    modalState = {
      type: 'journal',
      catalog,
      filterActId: initialActId || lastActiveActId || 'act1a',
    };
    renderJournalModalBody();
    modalBackdrop.hidden = false;
  }

  // --- Press-and-Hold Brace Handlers on Contextual Whisper ---
  function onWhisperPointerDown(e) {
    if (!activeWhisper || activeWhisper.kind !== 'gust' || activeWhisper.passive) return;
    e.preventDefault?.();
    e.stopPropagation?.();
    wakeHud();
    whisperBracing = true;
    whisperBracePointerId = e.pointerId;
    whisperEl.setPointerCapture?.(e.pointerId);
    whisperEl.classList.add('is-bracing');
    refs.whisperText.textContent = '伏低抗风中 · 稳住重心';
    emit('ascent-brace', { active: true });
  }

  function onWhisperPointerRelease(e) {
    if (!whisperBracing) return;
    if (whisperBracePointerId != null && e?.pointerId != null && e.pointerId !== whisperBracePointerId) return;
    e?.stopPropagation?.();
    releaseWhisperBrace();
  }

  // --- Delegated Click, Pointer Isolation & Keyboard Handlers ---
  function onHudClick(e) {
    const target = e.target;
    if (!target || typeof target.closest !== 'function') return;
    wakeHud();

    // Open Mountaineer's Field Journal modal from top-left clickable counter
    if (target.closest('[data-asc-journal-open]')) {
      e.stopPropagation?.();
      openJournalModal(lastWondersCatalog, lastActiveActId);
      return;
    }

    // Switch act filter tab inside Field Journal modal
    const jTab = target.closest('[data-asc-journal-tab]');
    if (jTab && modalState?.type === 'journal') {
      e.stopPropagation?.();
      const nextAct = jTab.dataset.ascJournalTab || 'all';
      if (nextAct !== modalState.filterActId) {
        modalState.filterActId = nextAct;
        renderJournalModalBody();
      }
      return;
    }

    // Tap Wonder Story Card or its close button to dismiss cleanly
    if (target.closest('[data-asc-wonder-close]') || target.closest('.asc-wonder-card')) {
      e.stopPropagation?.();
      wonderDismissedKey = lastWonderKey;
      fadeOutWonder();
      return;
    }

    // Clicking dark backdrop outside modal closes modal
    if (target === modalBackdrop) {
      e.stopPropagation?.();
      closeModal(true);
      return;
    }

    // Internal modal close button
    if (target.closest('[data-asc-modal-close]')) {
      e.stopPropagation?.();
      closeModal(false);
      return;
    }

    // Pack modal mode toggle
    const modeBtn = target.closest('[data-asc-mode]');
    if (modeBtn && modalState?.type === 'pack') {
      e.stopPropagation?.();
      const nextMode = modeBtn.dataset.ascMode === 'full' ? 'full' : 'curated';
      if (nextMode !== modalState.mode) {
        modalState.mode = nextMode;
        renderPackModalBody();
      }
      return;
    }

    // Pack modal item 4-choose-2 toggle
    const packCard = target.closest('[data-asc-pack-item]');
    if (packCard && modalState?.type === 'pack') {
      e.stopPropagation?.();
      const id = packCard.dataset.ascPackItem;
      const idx = modalState.selected.indexOf(id);
      if (idx >= 0) {
        modalState.selected.splice(idx, 1);
      } else {
        if (modalState.selected.length >= modalState.maxSelect) {
          modalState.selected.shift();
        }
        modalState.selected.push(id);
      }
      renderPackModalBody();
      return;
    }

    // Flag modal template picker
    const tplBtn = target.closest('[data-asc-flag-tpl]');
    if (tplBtn && modalState?.type === 'flag') {
      e.stopPropagation?.();
      const idx = Number(tplBtn.dataset.ascFlagTpl) || 0;
      modalState.selectedIndex = idx;
      modalDialog.querySelectorAll('[data-asc-flag-tpl]').forEach((btn, i) => {
        const active = i === idx;
        btn.classList.toggle('is-selected', active);
        btn.setAttribute('aria-checked', String(active));
      });
      return;
    }

    // Contextual Whisper click handler (gust is handled via press-and-hold pointerdown/pointerup)
    if (target.closest('.asc-whisper')) {
      e.stopPropagation?.();
      if (!activeWhisper || activeWhisper.passive || activeWhisper.kind === 'gust') return;
      if (activeWhisper.kind === 'piton') {
        localPitonCooldownUntilMs = performance.now() + 6000;
        emit('ascent-piton', { ...activeWhisper.payload });
        hideWhisper(false);
        return;
      }
      if (activeWhisper.kind === 'wonder') {
        const payload = activeWhisper.payload || {};
        if (payload.wonder?.id != null) inspectedWonderId = String(payload.wonder.id);
        invokeWonderInspect(payload);
        hideWhisper(false);
        return;
      }
      if (activeWhisper.kind === 'cairn') {
        const payload = activeWhisper.payload || {};
        if (payload.cairnId != null) optimisticLikedCairnId = String(payload.cairnId);
        emit('ascent-cairn-like', { ...payload });
        hideWhisper(false);
        return;
      }
      return;
    }

    // Delegated data-cmd dispatch (modals & flyover skip)
    const cmdBtn = target.closest('[data-cmd]');
    if (!cmdBtn || cmdBtn.disabled) return;
    const cmd = cmdBtn.dataset.cmd;

    // One-tap Save Expedition Poster PNG (1080x1620)
    if (cmd === 'ascent-save-poster' && modalState?.type === 'expedition') {
      e.stopPropagation?.();
      const lbl = cmdBtn.querySelector('[data-asc-save-label]');
      if (lbl) lbl.textContent = '生成高清海报…';
      cmdBtn.disabled = true;
      generateExpeditionPosterPng(modalState.posterData)
        .then((res) => {
          if (res?.url) {
            const a = document.createElement('a');
            a.href = res.url;
            a.download = 'everest-8848-expedition.png';
            a.rel = 'noopener';
            document.body.append(a);
            a.click();
            a.remove();
            schedule(() => res.revoke?.(), 4000);
            if (lbl) lbl.textContent = '✓ 已保存纪念海报 PNG';
            emit('ascent-poster-saved', { filename: 'everest-8848-expedition.png' });
          } else if (lbl) {
            lbl.textContent = '保存失败，请重试';
          }
        })
        .catch(() => {
          if (lbl) lbl.textContent = '保存失败，请重试';
        })
        .finally(() => {
          schedule(() => {
            if (cmdBtn.isConnected) {
              cmdBtn.disabled = false;
              if (lbl) lbl.textContent = '保存纪念海报 (PNG)';
            }
          }, 2200);
        });
      return;
    }

    e.stopPropagation?.();

    if (cmd === 'ascent-pack-confirm' && modalState?.type === 'pack') {
      const payload = {
        selectedIds: [...modalState.selected],
        mode: modalState.mode,
      };
      closeModal(false);
      emit(cmd, payload);
      return;
    }

    if (cmd === 'ascent-flag-submit' && modalState?.type === 'flag') {
      const customInput = modalDialog.querySelector('[data-asc-flag-custom]');
      const authorInput = modalDialog.querySelector('[data-asc-flag-author]');
      const customMsg = (customInput?.value || '').trim();
      const templateMsg = modalState.templates[modalState.selectedIndex] || modalState.templates[0] || '';
      const author = (authorInput?.value || '').trim() || '山友';
      const payload = {
        isSummit: modalState.isSummit,
        message: customMsg || templateMsg,
        templateIndex: customMsg ? -1 : modalState.selectedIndex,
        author,
      };
      plantedFlagMemory = {
        isSummit: payload.isSummit,
        message: payload.message,
        author: payload.author,
      };
      closeModal(false);
      emit(cmd, payload);
      return;
    }

    if (cmd === 'ascent-expedition-close') {
      closeModal(false);
      emit(cmd, {});
      return;
    }

    if (cmd === 'ascent-expedition-replay') {
      plantedFlagMemory = null;
      summitTriumphFired = false;
      closeModal(false);
      emit(cmd, {});
      return;
    }

    if (cmd === 'ascent-brace' && cmdBtn.closest('.asc-dz-bar')) {
      const nextActive = cmdBtn.getAttribute('aria-pressed') !== 'true';
      emit('ascent-brace', { active: nextActive });
      return;
    }

    emit(cmd, { ...cmdBtn.dataset });
  }

  function stopCanvasBubble(e) {
    const t = e.target;
    if (!t || typeof t.closest !== 'function') return;
    if (
      t.closest('.asc-whisper:not(.is-passive), .asc-wonder-card, .asc-journal-trigger, .asc-dz-bar, .asc-flyover-skip, .asc-modal-backdrop')
    ) {
      wakeHud();
      e.stopPropagation?.();
    }
  }

  function onRootPointerMove(e) {
    // Hovering mouse cursor without dragging wakes immersed HUD instantly
    if (e.pointerType !== 'touch' && e.buttons === 0 && immersed) {
      wakeHud();
    }
  }

  function onRootPointerDown(e) {
    const t = e.target;
    if (t && typeof t.closest === 'function' && t.closest('.cwm-stick')) {
      if (immersed) wakeHud();
      return;
    }
    if (immersed) wakeHud();
  }

  function isTextInput(el) {
    const tag = el?.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA';
  }

  function onKeyDown(e) {
    const k = String(e.key || '').toLowerCase();
    if (!['w', 'a', 's', 'd', 'shift', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k)) {
      wakeHud();
    }

    if (isModalOpen()) {
      if (e.key === 'Escape' || (k === 'j' && modalState?.type === 'journal' && !e.repeat)) {
        e.preventDefault?.();
        e.stopPropagation?.();
        closeModal(true);
        return;
      }
      if (isTextInput(e.target)) {
        e.stopPropagation?.();
      }
      return;
    }

    // Pressing J toggles the Mountaineer's Field Journal (珠峰南坡风物志)
    if (k === 'j' && !e.repeat && !isTextInput(e.target) && cache.walkVisible && lastWondersCatalog.length) {
      e.preventDefault?.();
      e.stopPropagation?.();
      openJournalModal(lastWondersCatalog, lastActiveActId);
      return;
    }

    // Pressing E when the Nearby Wonder whisper is active inspects / pays tribute cleanly instead of spending a piton
    if (k === 'e' && !e.repeat && !isTextInput(e.target) && cache.whisperVisible && activeWhisper?.kind === 'wonder') {
      e.preventDefault?.();
      e.stopPropagation?.();
      const payload = activeWhisper.payload || {};
      if (payload.wonder?.id != null) inspectedWonderId = String(payload.wonder.id);
      invokeWonderInspect(payload);
      hideWhisper(false);
    }
  }

  function onKeyUp(e) {
    if (!isModalOpen()) return;
    if (isTextInput(e.target)) {
      e.stopPropagation?.();
    }
  }

  function onWindowBlur() {
    releaseWhisperBrace();
  }

  whisperEl.addEventListener('pointerdown', onWhisperPointerDown);
  whisperEl.addEventListener('pointerup', onWhisperPointerRelease);
  whisperEl.addEventListener('pointercancel', onWhisperPointerRelease);
  whisperEl.addEventListener('lostpointercapture', onWhisperPointerRelease);
  hud.addEventListener('click', onHudClick);
  hud.addEventListener('pointerdown', stopCanvasBubble);
  hud.addEventListener('wheel', stopCanvasBubble, { passive: true });
  root.addEventListener('pointermove', onRootPointerMove, { passive: true });
  root.addEventListener('pointerdown', onRootPointerDown, { passive: true });
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onWindowBlur);
  }

  // --- Helper: extract Act Number (supports director's act.actNum 1..5, or flat 1..5 / 0..4) ---
  function resolveActNumber(asc) {
    if (Number.isFinite(asc.act?.actNum)) return Math.max(1, Math.min(5, Math.round(asc.act.actNum)));
    if (Number.isFinite(asc.act?.number)) return Math.max(1, Math.min(5, Math.round(asc.act.number)));
    if (Number.isFinite(asc.act?.num)) return Math.max(1, Math.min(5, Math.round(asc.act.num)));
    if (Number.isFinite(asc.actNumber)) return Math.max(1, Math.min(5, Math.round(asc.actNumber)));
    if (Number.isFinite(asc.actNum)) return Math.max(1, Math.min(5, Math.round(asc.actNum)));
    if (Number.isFinite(asc.actIndex)) {
      if (asc.actIndex === 0 || asc.zeroBased) detectedZeroBasedAct = true;
      const raw = detectedZeroBasedAct ? asc.actIndex + 1 : asc.actIndex;
      return Math.max(1, Math.min(5, Math.round(raw)));
    }
    if (Number.isFinite(asc.act)) {
      if (asc.act === 0) detectedZeroBasedAct = true;
      const raw = detectedZeroBasedAct ? asc.act + 1 : asc.act;
      return Math.max(1, Math.min(5, Math.round(raw)));
    }
    return 1;
  }

  // --- Zero-Reflow State Refresh ---
  function refresh(status) {
    if (!status) return;
    const nowMs = performance.now();
    const dtSec = Math.max(0, Math.min(0.5, (nowMs - lastRefreshMs) / 1000));
    lastRefreshMs = nowMs;

    const asc = status.ascent || status;
    const gazeMode = Boolean(status.gazeMode || asc.gazeMode);
    const descentMode = String(status.descentMode || asc.descentMode || 'walk');
    const isWalk = descentMode === 'walk';
    const isDescent = descentMode === 'ski' || descentMode === 'glide';
    const flyover = asc.flyover || status.flyover || null;
    const flyActive = Boolean(flyover?.active) && !gazeMode;
    lastKnownFullMode = isFullMode(asc.expeditionMode ?? asc.mode);

    // 0. Master Gaze Hide & Flyover Cinema Class
    if (gazeMode !== cache.hudHidden) {
      hud.hidden = gazeMode;
      cache.hudHidden = gazeMode;
    }
    if (flyActive !== cache.flyoverClass) {
      root.classList.toggle('is-ascent-flyover', flyActive);
      cache.flyoverClass = flyActive;
      if (flyActive) {
        setImmersed(false);
        hideWhisper(true);
      }
    }
    if (gazeMode) {
      setImmersed(false);
      setCrestCinema(false);
      hideWhisper(true);
      return;
    }

    // 0b. Opening Live-3D Title Overlay
    const openObj = asc.openingTitle?.active
      ? asc.openingTitle
      : (status.openingTitle?.active ? status.openingTitle : (asc.openingTitle || status.openingTitle || null));
    const openActive = Boolean(openObj?.active) && !flyActive;
    if (openActive !== cache.openingClass) {
      root.classList.toggle('is-opening-cinema', openActive);
      cache.openingClass = openActive;
    }
    if (openActive) {
      cancelTimer(openingHideTimer);
      openingHideTimer = null;
      const tMain = String(openObj.title || 'EVEREST · 8,848.86 m');
      const tSub = String(openObj.subtitle || '珠穆朗玛峰南坡 · 1:1 实景远征');
      if (refs.openTitle.textContent !== tMain) refs.openTitle.textContent = tMain;
      if (refs.openSub.textContent !== tSub) refs.openSub.textContent = tSub;
      openingTitleEl.classList.remove('is-leaving');
      if (!openingVisible) {
        openingTitleEl.hidden = false;
        openingVisible = true;
      }
      setImmersed(false);
    } else if (openingVisible) {
      openingVisible = false;
      openingTitleEl.classList.add('is-leaving');
      cancelTimer(openingHideTimer);
      openingHideTimer = schedule(() => {
        openingHideTimer = null;
        openingTitleEl.hidden = true;
        openingTitleEl.classList.remove('is-leaving');
      }, 760);
    }

    const hasDescentDock = Boolean(status.canLaunchDescent && isWalk);
    if (hasDescentDock !== cache.hasDescentDock) {
      hud.classList.toggle('has-descent-dock', hasDescentDock);
      cache.hasDescentDock = hasDescentDock;
      syncMeasuredOffsets();
    }

    const altM = Number(status.altM ?? asc.altM ?? asc.elevationM ?? 5256);
    const solarHour = Number.isFinite(status.solarHour)
      ? status.solarHour
      : Number.isFinite(status.time)
        ? status.time
        : Number.isFinite(asc.solarHour)
          ? asc.solarHour
          : Number.isFinite(asc.recommendedSolarHour)
            ? asc.recommendedSolarHour
            : 7.5;

    // 1. Pure Cinema Flyover Overlay (top borderless poetic title + subtle bottom-right skip whisper)
    if (flyActive !== cache.flyVisible) {
      flyoverEl.hidden = !flyActive;
      cache.flyVisible = flyActive;
      if (flyActive) {
        setCrestCinema(false);
        hideTrackCardImmediate();
        hideWhisper(true);
        lastCrestKey = '';
        summitCinemaActive = false;
        if (cache.actBarVisible !== false) {
          actBar.hidden = true;
          cache.actBarVisible = false;
        }
      } else {
        cache.flyTitle = '';
        cache.flySub = '';
        cache.flyProgress = '';
      }
    }
    if (flyActive) {
      const prog = Math.max(0, Math.min(1, Number(flyover.progress ?? flyover.t ?? 0)));
      const u = smootherstep01(prog);
      const fromAct = asc.act && (!flyover.fromActId || asc.act.id === flyover.fromActId) ? asc.act : null;
      const toAct = asc.nextAct && (!flyover.toActId || asc.nextAct.id === flyover.toActId) ? asc.nextAct : null;
      const destMeta = flyover.toActId ? FLYOVER_DEST_MAP[String(flyover.toActId)] : null;
      const destActNum = Number.isFinite(toAct?.actNum)
        ? Math.max(1, Math.min(5, Math.round(toAct.actNum)))
        : (destMeta?.actNum ?? resolveActNumber(asc));
      const destName = String(
        toAct?.shortTitle ||
        destMeta?.label ||
        toAct?.title ||
        flyover.title ||
        DEFAULT_ACT_TITLES[destActNum - 1]
      );

      let liveAltM = Number.isFinite(flyover.altM) ? flyover.altM : altM;
      if (prog > 0.02 && fromAct && toAct && Number.isFinite(toAct.startAltM)) {
        const depAltM = Number.isFinite(asc.altM)
          ? asc.altM
          : (Number.isFinite(fromAct.goalAltM) ? fromAct.goalAltM : fromAct.startAltM);
        if (Number.isFinite(depAltM) && Math.abs(liveAltM - depAltM) < 3 && Math.abs(toAct.startAltM - depAltM) > 15) {
          liveAltM = depAltM + (toAct.startAltM - depAltM) * u;
        }
      }
      const fAlt = `${fmtInt(liveAltM)} m`;
      const poeticTitle = `前往第 ${destActNum}/5 幕 · ${destName} · ${fAlt}`;
      if (poeticTitle !== cache.flyTitle) {
        refs.flyTitle.textContent = poeticTitle;
        cache.flyTitle = poeticTitle;
      }

      let rawStationM = Number.isFinite(flyover.distanceKm)
        ? flyover.distanceKm * 1000
        : Number.isFinite(flyover.distanceM)
          ? flyover.distanceM
          : Number.isFinite(flyover.stationM)
            ? flyover.stationM
            : NaN;
      if (prog > 0.02 && fromAct && toAct && Number.isFinite(toAct.startM)) {
        const depStationM = Number.isFinite(asc.stationM)
          ? asc.stationM
          : (Number.isFinite(fromAct.goalM) ? fromAct.goalM : fromAct.startM);
        if (!Number.isFinite(rawStationM) || (Number.isFinite(depStationM) && Math.abs(rawStationM - depStationM) < 2 && Math.abs(toAct.startM - depStationM) > 30)) {
          rawStationM = depStationM + (toAct.startM - depStationM) * u;
        }
      }
      const distKm = Number.isFinite(rawStationM) ? rawStationM / 1000 : 0;
      const totalKm = Number.isFinite(flyover.totalKm) ? flyover.totalKm : 15.5;

      let liveSolar = Number.isFinite(flyover.solarHour) ? flyover.solarHour : solarHour;
      if (prog > 0.02 && fromAct && toAct && Number.isFinite(fromAct.solarHour) && Number.isFinite(toAct.solarHour)) {
        if (Math.abs(liveSolar - fromAct.solarHour) < 0.005 && Math.abs(toAct.solarHour - fromAct.solarHour) > 0.05) {
          if (Number.isFinite(status.solarHour) && Math.abs(status.solarHour - fromAct.solarHour) > 0.005) {
            liveSolar = status.solarHour;
          } else {
            const st = Math.max(0, Math.min(1, (prog - 0.08) / 0.84));
            liveSolar = lerpSolarForward(fromAct.solarHour, toAct.solarHour, st * st * (3 - 2 * st));
          }
        }
      }
      const fSub = `${Math.max(0, distKm).toFixed(1)} km / ${totalKm.toFixed(1)} km · ${formatClock(liveSolar)}`;
      if (fSub !== cache.flySub) {
        refs.flySub.textContent = fSub;
        cache.flySub = fSub;
      }

      const progKey = prog.toFixed(3);
      if (progKey !== cache.flyProgress) {
        refs.flyBar.style.transform = `scaleX(${progKey})`;
        cache.flyProgress = progKey;
      }
      return;
    }

    // 2. Descent Spatial Echo Toast (Ski / Paraglide)
    const echo = asc.activeEcho || asc.echo || asc.spatialEcho || status.spatialEcho || null;
    if (isDescent && echo && echo.active !== false) {
      const eText = formatEchoText(echo);
      const eKey = `${echo.id ?? ''}:${eText}`;
      if (eText && eKey !== lastEchoKey) {
        lastEchoKey = eKey;
        triggerEchoToast(echo);
      }
    } else if (!isDescent && !echoImperative && !echoToast.hidden) {
      fadeOutEcho();
    }

    // 3. Walk-Mode Master Gate (hide walk HUD layers cleanly during Ski / Glide)
    const showWalkHud = isWalk && asc.enabled !== false;
    if (showWalkHud !== cache.walkVisible) {
      if (!showWalkHud) {
        actBar.hidden = true;
        cache.actBarVisible = false;
        dzBar.hidden = true;
        hideWhisper(true);
        hypoxiaEl.hidden = true;
        hypoxiaEl.classList.remove('is-active');
        cache.hypoxiaOn = false;
        gustVignetteEl.hidden = true;
        gustVignetteEl.className = 'asc-gust-vignette asc-walk-only';
        cache.gustVigMode = 'off';
        if (!radioEl.hidden) {
          radioEl.hidden = true;
          cache.radioVisible = false;
        }
        if (!wonderCardEl.hidden) {
          wonderCardEl.hidden = true;
          hud.classList.remove('has-wonder');
        }
        setImmersed(false);
        setCrestCinema(false);
        hideTrackCardImmediate();
        lastCrestKey = '';
        summitCinemaActive = false;
      }
      cache.walkVisible = showWalkHud;
      if (showWalkHud) syncMeasuredOffsets();
    }
    if (!showWalkHud) return;

    // 3b. Crest Reveal & Summit Triumph 2.39:1 Cinema Bars + Low-Roar Bottom-Left Track Card
    const actNum = resolveActNumber(asc);
    const totalActs = 5;
    const isSummit =
      status.phase === 'summit' ||
      status.journey?.phase === 'summit' ||
      Boolean(asc.atSummit || asc.isSummit) ||
      (Boolean(asc.summitReached) && (actNum >= 5 || altM >= 8800 || (!status.phase && !asc.act)));

    if (!isSummit && summitTriumphFired && actNum < 5) {
      summitTriumphFired = false;
      summitCinemaActive = false;
      summitCinemaUntilMs = 0;
      cancelTimer(summitCinemaTimer);
      summitCinemaTimer = null;
    }

    const crest = asc.crest || status.crest || null;
    const crestActive = Boolean(crest?.active) && !isModalOpen();
    lastCrestActive = crestActive;
    if (crestActive) {
      const cid = String(crest.id || `act${actNum}`);
      const cKey = `${cid}:${crest.trackTitle || crest.title || ''}`;
      if (cKey !== lastCrestKey) {
        lastCrestKey = cKey;
        const preset = CREST_TRACK_MAP[cid] || null;
        const trackTitle = String(crest.trackTitle || crest.track || preset?.track || crest.title || 'Silent Cwm · 沉默之谷');
        const placeText = String(crest.trackSub || crest.place || preset?.place || crest.subtitle || `${fmtInt(altM)} m`);
        showTrackCard(trackTitle, placeText, 7000);
      } else if (trackCardEl.hidden || trackCardEl.classList.contains('is-leaving')) {
        cancelTimer(trackFadeTimer);
        cancelTimer(trackHideTimer);
        trackFadeTimer = null;
        trackHideTimer = null;
        trackCardEl.classList.remove('is-leaving');
        trackCardEl.hidden = false;
      }
    } else if (!summitCinemaActive) {
      lastCrestKey = '';
    }

    if (isSummit && !summitTriumphFired && !isModalOpen()) {
      summitTriumphFired = true;
      summitCinemaActive = true;
      summitCinemaUntilMs = nowMs + 4200;
      if (!crestActive) {
        const preset = CREST_TRACK_MAP['summit-triumph'];
        showTrackCard(preset.track, preset.place, 4200);
      }
      cancelTimer(summitCinemaTimer);
      summitCinemaTimer = schedule(() => {
        summitCinemaTimer = null;
        summitCinemaActive = false;
        trackHeldByCrest = lastCrestActive;
        if (!lastCrestActive) {
          setCrestCinema(false);
          maybeFadeTrackCard();
        }
      }, 4260);
    } else if (summitCinemaActive && (nowMs >= summitCinemaUntilMs || Number(status.paceCurrent ?? 0) > 0.14)) {
      summitCinemaActive = false;
      cancelTimer(summitCinemaTimer);
      summitCinemaTimer = null;
    }

    const holdTrack = crestActive || summitCinemaActive;
    trackHeldByCrest = holdTrack;
    if (!holdTrack && !trackCardEl.hidden && !trackCardEl.classList.contains('is-leaving')) {
      if (nowMs >= trackMinUntilMs) {
        fadeOutTrackCard();
      } else if (!trackFadeTimer) {
        trackFadeTimer = schedule(maybeFadeTrackCard, Math.ceil(trackMinUntilMs - nowMs) + 40);
      }
    }
    setCrestCinema(holdTrack);

    // 3c. Wonder / Relic Film-Frame Story Card (asc.activeWonderStory)
    const wonderStory = asc.activeWonderStory || status.activeWonderStory || null;
    if (wonderStory && wonderStory.active !== false && (wonderStory.title || wonderStory.story || wonderStory.description || wonderStory.fact)) {
      const wKey = `${wonderStory.id ?? ''}:${wonderStory.title || ''}:${wonderStory.story || wonderStory.description || wonderStory.fact || ''}`;
      if (wKey !== lastWonderKey && wKey !== wonderDismissedKey) {
        showWonderStory(wonderStory, true);
      }
    } else if (!wonderImperative && !wonderCardEl.hidden) {
      lastWonderKey = '';
      fadeOutWonder();
    }

    // Body / supply values
    const supplies = asc.supplies || {};
    const oxygenHighFlow = Boolean(
      supplies.oxygenHighFlow ??
      asc.oxygenHighFlow ??
      asc.o2HighFlow ??
      asc.o2Surge ??
      status.oxygenHighFlow ??
      (Number(supplies.oxygenFlowLpm ?? asc.oxygenFlowLpm) >= 4) ??
      (asc.o2Flow === 'high' || asc.o2Flow === 4)
    );

    // 4. Death Zone Hypoxia Diegetic Vignette (> 7500m on low O2)
    const hypoxiaOn = asc.hypoxiaActive != null
      ? Boolean(asc.hypoxiaActive) && !oxygenHighFlow
      : (altM > 7500 && !oxygenHighFlow);
    if (hypoxiaOn !== cache.hypoxiaOn) {
      hypoxiaEl.hidden = !hypoxiaOn;
      hypoxiaEl.classList.toggle('is-active', hypoxiaOn);
      cache.hypoxiaOn = hypoxiaOn;
    }

    // 5. Pure Borderless Typographic Top-Left Act Sub-Line (.asc-act-bar)
    //    Hidden completely during openingTitle, crestCinema, flyover, summitReached, gazeMode, non-walk
    const showActBar = showWalkHud && !openActive && !holdTrack && !flyActive && !isSummit && !gazeMode;
    if (showActBar !== cache.actBarVisible) {
      actBar.hidden = !showActBar;
      cache.actBarVisible = showActBar;
      syncMeasuredOffsets();
    }

    const actName = String(
      asc.act?.shortTitle ||
      asc.act?.title ||
      asc.actTitle ||
      asc.actName ||
      asc.act?.name ||
      DEFAULT_ACT_TITLES[actNum - 1] ||
      ''
    );

    const distToGoal = Number.isFinite(asc.distToGoalM)
      ? asc.distToGoalM
      : Number.isFinite(asc.goalDistM)
        ? asc.goalDistM
        : Number.isFinite(asc.remainingActM)
          ? asc.remainingActM
          : Number.isFinite(asc.actRemainingM)
            ? asc.actRemainingM
            : Number.isFinite(asc.objectiveDistM)
              ? asc.objectiveDistM
              : (Number.isFinite(asc.act?.goalM) && Number.isFinite(asc.stationM)
                ? Math.max(0, asc.act.goalM - asc.stationM)
                : null);

    const wondersDisc = Math.max(0, Math.round(asc.wondersDiscovered ?? asc.counts?.wondersDiscovered ?? 0));
    const wondersTotal = Math.max(0, Math.round(asc.wondersTotal ?? asc.counts?.totalWonders ?? 0));
    const actWDisc = Math.max(0, Math.round(asc.actWondersDiscovered ?? asc.counts?.actWondersDiscovered ?? 0));
    const actWTotal = Math.max(0, Math.round(asc.actWondersTotal ?? asc.counts?.actWondersTotal ?? 0));
    if (Array.isArray(asc.wondersCatalog) && asc.wondersCatalog.length) {
      lastWondersCatalog = asc.wondersCatalog;
    }
    if (asc.act?.id) {
      lastActiveActId = String(asc.act.id);
    }
    const readyForFlyover = Boolean(asc.readyForFlyover && asc.nextAct);
    const nearPassForFlyover = Boolean(asc.nearPassForFlyover && readyForFlyover);

    if (showActBar) {
      const actLineText = `第 ${actNum}/${totalActs} 幕 · ${actName}`;
      if (actLineText !== cache.actLineText) {
        refs.actLine.textContent = actLineText;
        cache.actLineText = actLineText;
      }
      const showJournalBtn = wondersTotal > 0;
      if (showJournalBtn !== cache.journalTriggerVisible) {
        refs.journalTrigger.hidden = !showJournalBtn;
        cache.journalTriggerVisible = showJournalBtn;
      }
      if (showJournalBtn) {
        const narrow = (root.clientWidth || window.innerWidth || 1280) <= 700;
        const jText = actWTotal > 0
          ? (narrow
            ? `风物志 ${actWDisc}/${actWTotal} · 总${wondersDisc}/${wondersTotal}`
            : `风物志 · 本幕 ${actWDisc}/${actWTotal} · 总 ${wondersDisc}/${wondersTotal}`)
          : `风物志 ${wondersDisc}/${wondersTotal}`;
        if (jText !== cache.journalTriggerText) {
          refs.journalTrigger.textContent = jText;
          cache.journalTriggerText = jText;
        }
      }
    }

    // 6. Storm Gust State & Subtle Peripheral Wind-Edge Frost Vignette (replaces heavy top banner)
    const gust = asc.gust || status.gust || null;
    const gustPhase = String(gust?.state || gust?.phase || asc.gustPhase || 'calm').toLowerCase();
    const gustRelevant = gustPhase === 'warning' || gustPhase === 'active';
    const sheltered = Boolean(gust?.sheltered ?? asc.inWindShelter ?? asc.sheltered);
    const bracing = Boolean(whisperBracing || supplies.bracing || gust?.braced || asc.bracing || asc.isBracing);

    // 6b. Act 4 Death Zone Survival Bar (visible at >= 7,300m on Walk, works on BOTH Mobile Touch & Desktop)
    const showDzBar = showWalkHud && altM >= 7300 && !isSummit && !flyActive && !openActive && !holdTrack && !gazeMode && !isModalOpen();
    if (dzBar.hidden === showDzBar) {
      dzBar.hidden = !showDzBar;
    }
    if (showDzBar) {
      const touchMode = isTouchLayout();
      const o2Text = oxygenHighFlow
        ? (touchMode ? '氧气 · 4L 爆发' : 'F · 氧气 4L 爆发')
        : (touchMode ? '氧气 · 2L 节能' : 'F · 氧气 2L 节能');
      if (refs.dzO2.textContent !== o2Text) refs.dzO2.textContent = o2Text;
      refs.dzO2.classList.toggle('is-active', oxygenHighFlow);
      refs.dzO2.setAttribute('aria-pressed', String(oxygenHighFlow));

      const braceText = bracing
        ? '伏低抗风中 ✓'
        : (touchMode ? '伏低抗风' : 'C · 伏低抗风');
      if (refs.dzBrace.textContent !== braceText) refs.dzBrace.textContent = braceText;
      refs.dzBrace.classList.toggle('is-active', bracing);
      refs.dzBrace.setAttribute('aria-pressed', String(bracing));
    }

    const nextGustVig = !gustRelevant || isSummit
      ? 'off'
      : (bracing || sheltered)
        ? 'sheltered'
        : gustPhase === 'active'
          ? 'active'
          : 'warning';
    if (nextGustVig !== cache.gustVigMode) {
      gustVignetteEl.hidden = nextGustVig === 'off';
      gustVignetteEl.className = nextGustVig === 'off'
        ? 'asc-gust-vignette asc-walk-only'
        : `asc-gust-vignette asc-walk-only is-${nextGustVig}`;
      cache.gustVigMode = nextGustVig;
      if (gustRelevant) wakeHud();
    }

    // 7. Pure Borderless Film-Subtitle Sherpa Radio Strip (ZERO choice buttons)
    const radio = asc.radio || status.radio || radioImperative;
    const radioPrompt = radio?.prompt && typeof radio.prompt === 'object' ? radio.prompt : null;
    const radioHasContent = Boolean(radio && radio.active !== false && (radioPrompt?.text || radio.text || radio.line || radio.message));
    if (radioHasContent) {
      const rText = radioPrompt?.text || radio.text || radio.line || radio.message || '';
      const rSpeaker = radioPrompt?.speaker || radio.speaker || '';
      const rKey = `${radioPrompt?.id ?? radio.id ?? ''}:${rSpeaker}:${rText}`;
      if (rKey !== cache.radioKey && rKey !== radioDismissedKey) {
        renderRadioObject(radio, rKey);
      }
    } else if (!radioImperative && cache.radioVisible) {
      cache.radioKey = '';
      fadeOutRadio();
    }

    // 8. Single Borderless Bottom-Center Contextual Whisper (strict 5-tier priority, invisible 95% of walking)
    const nearbyWonder = asc.nearbyWonder || asc.nearbyRelic || status.nearbyWonder || status.nearbyRelic || null;
    const nearbyCairn = asc.nearbyCairn || status.nearbyCairn || null;

    // Reset per-entity local memory once player moves away from that entity
    if (!nearbyWonder && inspectedWonderId != null) {
      inspectedWonderId = null;
    }
    if ((!nearbyCairn || nearbyCairn.liked) && optimisticLikedCairnId != null) {
      if (!nearbyCairn || String(nearbyCairn.id ?? 'cairn') !== optimisticLikedCairnId || nearbyCairn.liked) {
        optimisticLikedCairnId = null;
      }
    }

    const allowWhisper = showWalkHud && !isSummit && !flyActive && !openActive && !holdTrack && !gazeMode && !isModalOpen();
    let whisperSpec = null;

    if (allowWhisper) {
      const touch = isTouchLayout();

      // Priority 1: Storm Gust Warning / Active OR Explicit Bracing Active
      if (gustRelevant || bracing) {
        const text = bracing
          ? '伏低抗风中 · 稳住重心'
          : (touch ? '按住 · 迎风伏低' : '按住 C · 迎风伏低');
        whisperSpec = {
          key: `gust:${gustPhase}:${bracing}:${sheltered}:${touch}`,
          kind: 'gust',
          text,
          cmd: 'ascent-brace',
          payload: { active: true },
          passive: false,
          bracing,
          sheltered,
        };
      } else {
        const wId = nearbyWonder ? String(nearbyWonder.id ?? 'wonder') : '';
        const wKind = nearbyWonder ? String(nearbyWonder.kind || 'wonder') : '';
        const wonderCanInteract = Boolean(
          nearbyWonder &&
          !(wKind === 'spectacle' && nearbyWonder.discovered) &&
          (wKind === 'memorial' ? !nearbyWonder.tributePaid : (nearbyWonder.id == null || wId !== inspectedWonderId))
        );

        const actId = String(asc.act?.id || asc.actId || '').toLowerCase();
        const rawSlopeDeg =
          asc.slopeDeg ??
          status.slopeDeg ??
          status.journey?.slopeDeg ??
          (Number.isFinite(asc.gradeDeg) ? asc.gradeDeg : null) ??
          (Number.isFinite(asc.grade) ? (Math.atan(Math.abs(asc.grade)) * 180) / Math.PI : null);
        const slopeDeg = Number.isFinite(Number(rawSlopeDeg)) ? Number(rawSlopeDeg) : 0;
        const pitonsLeft = Math.max(0, Math.round(supplies.pitonsLeft ?? asc.pitonsLeft ?? asc.pitonCount ?? asc.pitons ?? 0));
        const hasEnginePitonCd = (supplies.pitonCooldown != null || asc.pitonCooldown != null || asc.pitonCooldownSec != null);
        const pitonCooldown = hasEnginePitonCd
          ? Number(supplies.pitonCooldown ?? asc.pitonCooldown ?? asc.pitonCooldownSec ?? 0)
          : (nowMs < localPitonCooldownUntilMs ? (localPitonCooldownUntilMs - nowMs) / 1000 : 0);
        const isAttached = Boolean(
          status.journey?.attached ||
          status.attached ||
          asc.attached ||
          asc.onRope ||
          asc.onBridge ||
          status.journey?.inLine
        );
        const steepBlueIce = actId === 'act3' || slopeDeg >= 18;

        // Priority 2: Nearby Historic Relic / Wonder / Memorial / Blocked Route / Weather Station
        // (ALWAYS takes priority over steep-slope Piton so Act 3 & overlooks NEVER hijack E!)
        if (wonderCanInteract) {
          const wTitle = String(nearbyWonder.title || nearbyWonder.name || '高原遗迹');
          const verb =
            wKind === 'memorial' ? '静默献石致敬' :
            wKind === 'blocked' ? '勘察封路遗迹' :
            wKind === 'weather' ? '读取实时气象' :
            wKind === 'overlook' ? '登脊环望' :
            wKind === 'wildlife' ? '驻足观望' :
            wKind === 'relic' ? '端详前人痕迹' :
            '驻足铭记';
          whisperSpec = {
            key: `wonder:${wId}:${wKind}:${touch}`,
            kind: 'wonder',
            text: touch ? `轻触 · ${verb} · ${wTitle}` : `E · ${verb} · ${wTitle}`,
            cmd: 'ascent-inspect-wonder',
            payload: { relicId: wId, id: wId, title: wTitle, wonder: nearbyWonder },
            passive: false,
          };
        } else if (steepBlueIce && pitonsLeft > 0 && pitonCooldown <= 0 && !isAttached) {
          // Priority 3: Steep Blue-Ice Wall Piton
          whisperSpec = {
            key: `piton:${pitonsLeft}:${touch}`,
            kind: 'piton',
            text: touch ? '轻触 · 打入冰锥' : 'E · 打入冰锥固定',
            cmd: 'ascent-piton',
            payload: {},
            passive: false,
          };
        } else if (
          // Priority 4: Nearby Mountain Cairn (!liked)
          nearbyCairn &&
          !nearbyCairn.liked &&
          String(nearbyCairn.id ?? 'cairn') !== optimisticLikedCairnId
        ) {
          const cId = String(nearbyCairn.id ?? 'cairn');
          const author = String(nearbyCairn.author || nearbyCairn.nickname || nearbyCairn.name || '山友');
          whisperSpec = {
            key: `cairn:${cId}:${touch}`,
            kind: 'cairn',
            text: touch ? '轻触 · 为路标玛尼堆添一石' : 'E · 为路标玛尼堆添一石',
            cmd: 'ascent-cairn-like',
            payload: { cairnId: cId, id: cId, author, liked: false },
            passive: false,
          };
        } else if (nearPassForFlyover) {
          // Priority 5: Voluntary Clickable Pass Departure Whisper (NEVER forces player out!)
          const nextShort = String(asc.nextAct?.shortTitle || asc.nextAct?.title || '下一幕');
          whisperSpec = {
            key: `passfly:${nextShort}:${touch}`,
            kind: 'autofly',
            text: touch
              ? `✦ 山垭已通 · 轻触掠山前往 ${nextShort}`
              : `✦ 山垭已通 · 按 Enter 掠山前往 ${nextShort}（或继续自由探索）`,
            cmd: 'ascent-next-act',
            payload: {},
            passive: false,
          };
        }
      }
    }

    applyWhisper(whisperSpec);

    // Re-sync bottom clearance ONLY when external siblings (.sc-task / .sc-cue / .cwm-note) flip visibility
    const tHid = taskEl ? taskEl.hidden : true;
    const cHid = cueEl ? cueEl.hidden : true;
    const nHid = noteEl ? noteEl.hidden : true;
    if (tHid !== cache.lastTaskHidden || cHid !== cache.lastCueHidden || nHid !== cache.lastNoteHidden) {
      cache.lastTaskHidden = tHid;
      cache.lastCueHidden = cHid;
      cache.lastNoteHidden = nHid;
      syncMeasuredOffsets();
    }

    // 9. Faster Breathe-Away Auto-Fade Immersion Evaluator (2.2s continuous walking)
    const pos = status.position;
    let movedDist = 0;
    if (Array.isArray(pos) && pos.length >= 3) {
      if (lastPlayerPos) {
        movedDist = Math.hypot(pos[0] - lastPlayerPos[0], pos[2] - lastPlayerPos[2]);
      }
      lastPlayerPos = [pos[0], pos[1], pos[2]];
    }
    const autoCruiseOn = Boolean(status.autoCruise ?? asc.autoCruise);
    const isMoving = Number(status.paceCurrent ?? 0) > 0.12 || movedDist > 0.045 || Boolean(status.gait?.active) || autoCruiseOn;
    const blockImmersion =
      isModalOpen() ||
      gustRelevant ||
      openActive ||
      crestActive ||
      summitCinemaActive ||
      isSummit ||
      nearPassForFlyover ||
      !wonderCardEl.hidden;

    if (blockImmersion) {
      walkingQuietSec = 0;
      setImmersed(false);
    } else if (isMoving) {
      if (nowMs - lastInteractAt >= 450) {
        walkingQuietSec += dtSec;
        if (walkingQuietSec >= 2.2 && nowMs - lastInteractAt >= 2200) {
          setImmersed(true);
        }
      }
    } else {
      walkingQuietSec = Math.max(0, walkingQuietSec - dtSec * 3.5);
      if (walkingQuietSec <= 0.05 && immersed) {
        setImmersed(false);
      }
    }
  }

  function dispose() {
    releaseWhisperBrace();
    for (const id of timers) clearTimeout(id);
    timers.clear();
    if (ro) ro.disconnect();
    whisperEl.removeEventListener('pointerdown', onWhisperPointerDown);
    whisperEl.removeEventListener('pointerup', onWhisperPointerRelease);
    whisperEl.removeEventListener('pointercancel', onWhisperPointerRelease);
    whisperEl.removeEventListener('lostpointercapture', onWhisperPointerRelease);
    hud.removeEventListener('click', onHudClick);
    hud.removeEventListener('pointerdown', stopCanvasBubble);
    hud.removeEventListener('wheel', stopCanvasBubble);
    root.removeEventListener('pointermove', onRootPointerMove);
    root.removeEventListener('pointerdown', onRootPointerDown);
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onWindowBlur);
    }
    root.classList.remove('is-ascent-flyover', 'is-immersed', 'is-opening-cinema', 'is-crest-cinema');
    root.style.removeProperty('--asc-act-bottom');
    root.style.removeProperty('--asc-task-bottom');
    root.style.removeProperty('--asc-note-bottom');
    hud.remove();
  }

  return {
    refresh,
    tickBeat,
    openPackModal,
    openFlagModal,
    openExpeditionCard,
    openJournalModal,
    closeModal,
    closeAscentModal: (emitCloseCmd = true) => closeModal(emitCloseCmd),
    isModalOpen,
    isAscentModalOpen: isModalOpen,
    showRadio,
    showEchoToast,
    showWonderStory,
    wake: wakeHud,
    dispose,
    destroy: dispose,
  };
}
