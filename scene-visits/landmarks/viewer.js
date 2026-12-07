import * as THREE from 'three';
import { contactShadows } from './contact-shadows.js';
import { disposeScene, loadScene } from './scene-loader.js';

const canvas = document.querySelector('#scene');
const buttons = Array.from(document.querySelectorAll('[data-site]'));
const loading = document.querySelector('#loading');
const play = document.querySelector('#play');
const progress = document.querySelector('#progress');
const reset = document.querySelector('#reset');
const quality = document.querySelector('#quality');
const occlusion = document.querySelector('#occlusion');
const title = document.querySelector('#location-title');
if (new URLSearchParams(location.search).get('embedded') === '1') {
  for (const control of [...buttons, quality, occlusion, document.querySelector('label[for="quality"]')]) {
    control.hidden = true;
  }
}
const subtitle = document.querySelector('#location-subtitle');
const up = new THREE.Vector3(0, 1, 0);
const keys = new Set();
const stats = { ready: false, loaded: 0, cadence: [], frames: 0 };
window.webPreview = stats;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
const gl = renderer.getContext();
const debug = gl.getExtension('WEBGL_debug_renderer_info');
stats.gpu = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : 'WebGL 2';
const ao = contactShadows(renderer);
const useGroundAO = { value: 1 };
const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
const turn = new THREE.Quaternion(), tilt = new THREE.Quaternion(), right = new THREE.Vector3();
let sites;
let stage = null;
let controller = null;
let running = false, index = 0, yaw = 0, pitch = 0;
let free = false, dirty = true, lastTime = 0;
const activePointers = new Map();
let lastPinchSpan = 0;
let zoomFactor = 1;
let analogX = 0, analogZ = 0, smoothVelX = 0, smoothVelZ = 0, stridePhase = 0;
let adaptivePixelScale = 1;
const searchParams = new URLSearchParams(location.search);
const isEmbedded = searchParams.get('embedded') === '1';
const wantsInitialDolly = searchParams.get('dolly') === '1';
const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let dollyAnim = null;
let glideAnim = null;
let pendingDolly = false;

/* ===== Optional 3rd-Person & Selfie PINOC 3DGS Avatar Overlay ===== */
let viewMode = searchParams.get('view') === 'third' ? 'third' : 'first';
const startedInStreamMode = searchParams.get('stream') === '1';
let isStreamMode = startedInStreamMode;
const cleanPreviewMode = searchParams.get('preview') === 'clean' || startedInStreamMode;
let streamUserPauseUntil = 0;
let streamDisposed = false;
let streamSwayBaseYaw = 0;
let streamSwayClock = 0;
let streamLastIdleRenderAt = 0;
if (startedInStreamMode) {
  renderer.shadowMap.enabled = false;
}
if (typeof document !== 'undefined') {
  if (isEmbedded || cleanPreviewMode) {
    const baseSt = document.createElement('style');
    baseSt.textContent = 'header,.touch-walk,.controls,aside:not(.lm-story-card),.sun-dial,[data-sun-dial],#loading{display:none!important}body.lm-stream-clean .lm-anchor-pin,body.lm-stream-clean .lm-sun-bar,body.lm-stream-clean .lm-story-card{display:none!important}';
    document.head.appendChild(baseSt);
  }
  if (cleanPreviewMode) {
    document.body.classList.add('lm-stream-clean');
  }
}
let selfieFraming = false;
let pinocOverlay = null;
let pinocLoading = false;
let avatarFacingRad = 0;
let lastAvatarPos = null;
let lastAvatarSpeed = 0;
const avatarFeetVec = new THREE.Vector3();
const avatarFwdVec = new THREE.Vector3();
const avatarRightVec = new THREE.Vector3();
const avatarCamTarget = new THREE.Vector3();
const SUN_AVATAR_TINTS = {
  dawn: [[1.0, 0.88, 0.80], 0.16],
  afternoon: [[1.0, 0.98, 0.94], 0.08],
  golden: [[1.0, 0.86, 0.68], 0.22],
  dusk: [[0.76, 0.84, 1.0], 0.24],
};
function ensurePinocLandmarkOverlay() {
  if (pinocOverlay || pinocLoading) return;
  pinocLoading = true;
  import('../../assets/pinoc-avatar/pinoc-avatar-runtime.mjs').then(({ createPinocSceneOverlay, isPinocAvatarPreferred }) => {
    if (!isPinocAvatarPreferred()) {
      pinocLoading = false;
      return;
    }
    const [tint, tintStrength] = SUN_AVATAR_TINTS[activeSunMomentId] || SUN_AVATAR_TINTS.afternoon;
    pinocOverlay = createPinocSceneOverlay(canvas.parentElement || document.body, {
      baseCanvas: canvas,
      zIndex: 2,
      tint,
      tintStrength,
      onReady: () => {
        if (stage && (viewMode === 'third' || selfieFraming)) {
          applyPose();
          syncPinocLandmark(0, true);
        }
        dirty = true;
      },
      onFallback: () => {
        pinocOverlay = null;
        pinocLoading = false;
      },
    });
    window.addEventListener('pagehide', () => {
      pinocOverlay?.destroy();
      pinocOverlay = null;
    }, { once: true });
  }).catch(() => {
    pinocLoading = false;
  });
}
function syncPinocLandmark(dt = 0, immediate = false) {
  if (!stage) return;
  const wantPinoc = Boolean((viewMode === 'third' || selfieFraming) && pinocOverlay?.ready);
  if (!pinocOverlay?.ready) {
    if (viewMode === 'third' || selfieFraming) ensurePinocLandmarkOverlay();
    return;
  }
  const [tint, tintStrength] = SUN_AVATAR_TINTS[activeSunMomentId] || SUN_AVATAR_TINTS.afternoon;
  const yawOut = selfieFraming
    ? Math.atan2(stage.camera.position.x - avatarFeetVec.x, stage.camera.position.z - avatarFeetVec.z)
    : avatarFacingRad;
  pinocOverlay.sync({
    visible: wantPinoc,
    camera: stage.camera,
    playerPos: avatarFeetVec,
    playerYawRad: yawOut,
    speedMps: selfieFraming ? 0 : lastAvatarSpeed,
    tint,
    tintStrength,
    dt: dt || 0.016,
    immediate,
  });
}
if (viewMode === 'third') ensurePinocLandmarkOverlay();

/* ===== Next-Gen Spatial Co-Presence Anchors & Real-Time Sunlight Moments ===== */
const SPATIAL_ANCHORS = {
  rome: [
    {
      id: 'rome-arch-light',
      creator: '七格半',
      initial: '七',
      title: '二层拱廊斜光位',
      note: '站在二层石券边往对侧看台望过去，下午四点的光会把三排石拱切成明暗交替的琴键。',
      routeFrac: 0.15,
      yaw: -0.20,
      pitch: 0.05,
      zoomFactor: 0.96,
      pinForward: 3.4,
      pinUp: 0.25,
    },
    {
      id: 'rome-hypogeum',
      creator: '阿宁画两笔',
      initial: '阿',
      title: '地下兽栏纵深俯角',
      note: '稍微压低镜头贴近护栏，两千年前升降梯与木板舞台的石砌迷宫才完整摊开在脚下。',
      routeFrac: 0.52,
      yaw: 0.16,
      pitch: -0.22,
      zoomFactor: 0.92,
      pinForward: 3.8,
      pinUp: -0.35,
    },
    {
      id: 'rome-travertine',
      creator: '林深拾光',
      initial: '林',
      title: '凝灰岩外墙蜂巢孔洞',
      note: '回身抬头看高耸外墙——满墙孔洞当年镶着青铜铆钉，中世纪拆去铸炮后留成了今天的轮廓。',
      routeFrac: 0.86,
      yaw: 0.30,
      pitch: 0.12,
      zoomFactor: 1.0,
      pinForward: 3.6,
      pinUp: 0.45,
    },
  ],
  berlin: [
    {
      id: 'berlin-axis',
      creator: '天黑才带相机',
      initial: '天',
      title: '巴黎广场正轴仰角',
      note: '站定在六根多立克巨柱正中轴线上抬头，屋顶青铜四马战车刚好切开柏林傍晚的低云。',
      routeFrac: 0.14,
      yaw: 0.0,
      pitch: 0.16,
      zoomFactor: 0.98,
      pinForward: 4.2,
      pinUp: 0.55,
    },
    {
      id: 'berlin-relief',
      creator: '周七坐窗边',
      initial: '周',
      title: '门洞砂岩浮雕仰视',
      note: '慢步走进门洞深处，光线骤然沉下来，两侧赫拉克勒斯砂岩浮雕的刻痕才在漫反射里显出骨相。',
      routeFrac: 0.50,
      yaw: -0.18,
      pitch: 0.22,
      zoomFactor: 0.96,
      pinForward: 3.5,
      pinUp: 0.38,
    },
    {
      id: 'berlin-linden',
      creator: '梨子画分镜',
      initial: '梨',
      title: '穿门回望林荫大道',
      note: '穿过六柱门洞再转身回望——从历史分界线到今天的开放广场，同一框里收进了两段柏林。',
      routeFrac: 0.86,
      yaw: 0.22,
      pitch: 0.04,
      zoomFactor: 1.0,
      pinForward: 4.0,
      pinUp: 0.22,
    },
  ],
  petra: [
    {
      id: 'petra-facade',
      creator: '方格纸笔记',
      initial: '方',
      title: '蛇道尽头正立面',
      note: '从一线天暗影里抬眼望出去，40 米高的玫瑰砂岩神殿直接从整块悬崖峭壁里雕凿而出。',
      routeFrac: 0.0,
      yaw: 0.0,
      pitch: 0.24,
      zoomFactor: 1.0,
      pinForward: 4.5,
      pinUp: 0.8,
    },
    {
      id: 'petra-urn',
      creator: '林深拾光',
      initial: '林',
      title: '顶部实心砂岩石瓮',
      note: '把镜头抬高推进看穹顶中央那只 3.5 米高的石瓮——至今仍留着当年游牧民寻宝留下的弹痕。',
      routeFrac: 0.34,
      yaw: 0.05,
      pitch: 0.36,
      zoomFactor: 0.82,
      pinForward: 4.8,
      pinUp: 1.2,
    },
    {
      id: 'petra-columns',
      creator: '阿宁画两笔',
      initial: '阿',
      title: '下层科林斯巨柱',
      note: '贴近前庭仰看玫瑰砂岩柱廊与门楣浮雕，上午斜光打亮岩壁纹理时最具电影纵深感。',
      routeFrac: 0.72,
      yaw: -0.14,
      pitch: 0.14,
      zoomFactor: 0.92,
      pinForward: 4.0,
      pinUp: 0.4,
    },
  ],
  osaka: [
    {
      id: 'osaka-pagoda',
      creator: '取景器散步',
      initial: '取',
      title: '五重塔中轴仰视',
      note: '公元 593 年圣德太子立寺留下的飞鸟伽蓝中轴线，五层朱漆檐角层层收分直指晴空。',
      routeFrac: 0.0,
      yaw: 0.0,
      pitch: 0.14,
      zoomFactor: 1.0,
      pinForward: 4.2,
      pinUp: 0.6,
    },
    {
      id: 'osaka-eaves',
      creator: '周七坐窗边',
      initial: '周',
      title: '飞鸟斗拱与熏瓦飞檐',
      note: '微微仰起视角近看白灰泥墙、红桧木柱与熏银陶瓷瓦，千余年前的营造比例依然克制挺拔。',
      routeFrac: 0.36,
      yaw: 0.16,
      pitch: 0.24,
      zoomFactor: 0.84,
      pinForward: 3.8,
      pinUp: 0.8,
    },
    {
      id: 'osaka-court',
      creator: '七格半',
      initial: '七',
      title: '白砂回廊庭院',
      note: '转角俯看静谧的白砂石庭与中门回廊，阳光落成利落的斜影，闹市中心瞬间安静下来。',
      routeFrac: 0.72,
      yaw: -0.22,
      pitch: 0.04,
      zoomFactor: 1.02,
      pinForward: 4.0,
      pinUp: 0.2,
    },
  ],
};

const SUN_MOMENTS = [
  { id: 'morning', label: '晨光', azDeg: -48, elDeg: 28, color: '#fff3e2', energyMult: 0.95, expDelta: 0.08, zenith: '#5c8bc2', horizon: '#e6e8ec', fog: '#dbe0e6', filter: 'contrast(1.02) saturate(0.96) brightness(1.04)' },
  { id: 'afternoon', label: '午后', azDeg: 0, elDeg: 44, color: '#fff7ea', energyMult: 1.0, expDelta: 0.0, zenith: '#5882b0', horizon: '#d6e3ec', fog: '#d6e3ec', filter: 'none' },
  { id: 'golden', label: '黄金', azDeg: 58, elDeg: 14, color: '#ffae63', energyMult: 1.22, expDelta: 0.05, zenith: '#3c5478', horizon: '#e8a878', fog: '#d99e72', filter: 'sepia(0.18) saturate(1.18) contrast(1.05) brightness(0.98)' },
  { id: 'dusk', label: '蓝调', azDeg: 94, elDeg: 6, color: '#7ea0d8', energyMult: 0.62, expDelta: -0.35, zenith: '#19263c', horizon: '#4f6282', fog: '#3a4b68', filter: 'hue-rotate(-8deg) saturate(0.92) brightness(0.84) contrast(1.08)' },
];

let activeSunMomentId = 'afternoon';
const discoveredAnchors = new Set();
let activeAnchorCardTimer = 0;
let spatialLayerEl = null;
let storyCardEl = null;
let sunBarEl = null;
let anchorPinEls = new Map();
const projVec = new THREE.Vector3();
const anchorDirVec = new THREE.Vector3();

function ensureSpatialOverlay() {
  if (spatialLayerEl) return;
  const style = document.createElement('style');
  style.textContent = `
    #spatial-anchors-layer { position: fixed; inset: 0; pointer-events: none; z-index: 5; overflow: hidden; }
    .lm-anchor-pin {
      position: absolute; left: 0; top: 0; transform: translate(-50%, -50%);
      pointer-events: auto; display: inline-flex; align-items: center; gap: 6px;
      padding: 4px 10px 4px 5px; border: 0; border-radius: 999px; cursor: pointer;
      background: rgba(10, 12, 16, 0.58); color: #faf9f6; font: 500 11.5px/1.2 system-ui, -apple-system, sans-serif;
      box-shadow: inset 0 0.5px 0 rgba(255,255,255,0.22), 0 6px 18px rgba(0,0,0,0.34);
      transition: transform 180ms ease, background 180ms ease, opacity 220ms ease;
      white-space: nowrap;
    }
    .lm-anchor-pin:hover { background: rgba(16, 19, 24, 0.84); transform: translate(-50%, -50%) scale(1.05); }
    .lm-anchor-pin.is-found { background: rgba(24, 21, 16, 0.72); }
    .lm-anchor-ring {
      width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; flex: none;
      background: rgba(229, 183, 118, 0.22); border: 1px solid rgba(229, 183, 118, 0.85);
      color: #f4d299; font-size: 10.5px; font-weight: 600;
      box-shadow: 0 0 12px rgba(229, 183, 118, 0.45);
    }
    .lm-anchor-pin.is-found .lm-anchor-ring { background: #e5b776; color: #121417; }
    .lm-story-card {
      position: fixed; left: 50%; top: auto; bottom: calc(118px + env(safe-area-inset-bottom, 0px));
      transform: translateX(-50%); z-index: 7; width: min(410px, calc(100vw - 32px)); height: auto;
      padding: 13px 16px; border-radius: 16px; background: rgba(14, 17, 21, 0.84); color: #faf9f6;
      box-shadow: inset 0 0.5px 0 rgba(255,255,255,0.16), 0 14px 36px rgba(0,0,0,0.45);
      font-family: system-ui, -apple-system, sans-serif; pointer-events: auto;
      transition: opacity 220ms ease, transform 220ms ease;
    }
    .lm-story-card[hidden] { display: none; }
    .lm-story-meta { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 11px; color: #e5b776; letter-spacing: 0.03em; margin-bottom: 4px; }
    .lm-story-close { background: transparent; border: 0; color: rgba(250,249,246,0.65); cursor: pointer; font-size: 14px; padding: 0 4px; }
    .lm-story-text { margin: 0; font-size: 13px; line-height: 1.55; color: rgba(250,249,246,0.92); }
    .lm-sun-bar {
      position: fixed; left: 50%; bottom: calc(24px + env(safe-area-inset-bottom, 0px));
      transform: translateX(-50%); z-index: 6; display: inline-flex; align-items: center; gap: 2px;
      padding: 3px; border-radius: 999px; background: rgba(12, 15, 20, 0.62);
      box-shadow: inset 0 0.5px 0 rgba(255,255,255,0.16), 0 8px 24px rgba(0,0,0,0.34);
      pointer-events: auto;
    }
    .lm-sun-btn {
      min-width: 44px; min-height: 36px; padding: 0 11px; border: 0; border-radius: 999px;
      background: transparent; color: rgba(250,249,246,0.68); font: 500 12px/1 system-ui, -apple-system, sans-serif;
      cursor: pointer; transition: background 180ms ease, color 180ms ease; white-space: nowrap;
    }
    .lm-sun-btn[aria-pressed="true"] { background: rgba(245, 241, 232, 0.92); color: #121417; font-weight: 600; }
    @media (max-width: 600px) {
      .lm-sun-bar { top: calc(60px + env(safe-area-inset-top, 0px)); bottom: auto; left: 50%; transform: translateX(-50%); }
      .lm-sun-btn { min-width: 38px; padding: 0 8px; font-size: 11px; }
      .lm-story-card { bottom: calc(88px + env(safe-area-inset-bottom, 0px)); }
    }
    body.lm-modal-hidden #spatial-anchors-layer,
    body.lm-modal-hidden .lm-sun-bar,
    body.lm-modal-hidden .lm-story-card { opacity: 0; pointer-events: none; }
  `;
  document.head.append(style);

  spatialLayerEl = document.createElement('div');
  spatialLayerEl.id = 'spatial-anchors-layer';
  storyCardEl = document.createElement('div');
  storyCardEl.className = 'lm-story-card';
  storyCardEl.setAttribute('role', 'status');
  storyCardEl.hidden = true;
  sunBarEl = document.createElement('div');
  sunBarEl.className = 'lm-sun-bar';
  sunBarEl.setAttribute('role', 'group');
  sunBarEl.setAttribute('aria-label', '日光时刻');
  sunBarEl.innerHTML = SUN_MOMENTS.map(m =>
    `<button type="button" class="lm-sun-btn" data-sun-moment="${m.id}" aria-pressed="${m.id === activeSunMomentId}">${m.label}</button>`
  ).join('');
  sunBarEl.addEventListener('click', e => {
    const btn = e.target.closest('[data-sun-moment]');
    if (!btn) return;
    applySunMoment(btn.dataset.sunMoment);
  });
  document.body.append(spatialLayerEl, storyCardEl, sunBarEl);
}

function applySunMoment(momentId) {
  const m = SUN_MOMENTS.find(x => x.id === momentId) || SUN_MOMENTS[1];
  activeSunMomentId = m.id;
  if (sunBarEl) {
    for (const b of sunBarEl.querySelectorAll('[data-sun-moment]')) {
      b.setAttribute('aria-pressed', String(b.dataset.sunMoment === m.id));
    }
  }
  if (!stage) return;
  const ud = stage.scene.userData || {};
  const baseExp = stage.config.exposure ?? 0.2;
  renderer.toneMappingExposure = 2 ** (baseExp + m.expDelta);
  if (ud.sunLight && ud.sunBaseDir && ud.sunTarget) {
    const az = THREE.MathUtils.degToRad(m.azDeg);
    const el = THREE.MathUtils.degToRad(m.elDeg);
    const rotated = ud.sunBaseDir.clone().applyAxisAngle(up, az);
    const horizLen = Math.max(0.001, Math.hypot(rotated.x, rotated.z));
    const cosEl = Math.cos(el);
    rotated.x = (rotated.x / horizLen) * cosEl;
    rotated.z = (rotated.z / horizLen) * cosEl;
    rotated.y = Math.sin(el);
    rotated.normalize();
    ud.sunLight.position.copy(ud.sunTarget).addScaledVector(rotated, ud.sunDistance || 42);
    ud.sunLight.color.set(m.color);
    ud.sunLight.intensity = (ud.sunBaseEnergy || 2.5) * m.energyMult;
    renderer.shadowMap.needsUpdate = true;
    if (ud.skyUniforms) {
      ud.skyUniforms.uSunDir.value.copy(rotated);
      ud.skyUniforms.uZenith.value.set(m.zenith);
      ud.skyUniforms.uHorizon.value.set(m.horizon);
    }
  }
  if (stage.scene.fog) stage.scene.fog.color.set(m.fog);
  if (stage.scene.environment) {
    stage.scene.environmentIntensity = (stage.config.indirectStrength ?? 0.45) * (m.id === 'dusk' ? 0.65 : m.id === 'golden' ? 1.15 : 1.0);
  }
  if (stage.scene.background?.isTexture) {
    stage.scene.backgroundIntensity = (stage.config.skyIntensity ?? 1) * (m.id === 'dusk' ? 0.55 : m.id === 'golden' ? 0.92 : 1.0);
  }
  // Subtle atmospheric grade for recorded-radiance photogrammetry scans so Berlin transforms too
  canvas.style.filter = stage.config.recordedRadiance ? m.filter : (m.id === 'golden' ? 'saturate(1.06)' : 'none');
  dirty = true;
}

function getStageAnchors() {
  if (!stage) return [];
  return SPATIAL_ANCHORS[stage.id] || [];
}

function anchorWorldPosition(anchor) {
  const idx = Math.round(THREE.MathUtils.clamp(anchor.routeFrac, 0, 1) * stage.max);
  const frame = stage.route[idx];
  const basePos = frame.position.clone();
  anchorDirVec.set(0, 0, -1).applyQuaternion(frame.quaternion).applyAxisAngle(up, anchor.yaw || 0).normalize();
  basePos.addScaledVector(anchorDirVec, anchor.pinForward ?? 3.5);
  basePos.y += anchor.pinUp ?? 0.25;
  return basePos;
}

function showAnchorStoryCard(anchor) {
  if (!storyCardEl || !anchor) return;
  clearTimeout(activeAnchorCardTimer);
  storyCardEl.innerHTML = `
    <div class="lm-story-meta">
      <span>◎ ${anchor.creator} · ${anchor.title}</span>
      <button type="button" class="lm-story-close" aria-label="关闭轻语">×</button>
    </div>
    <p class="lm-story-text">${anchor.note}</p>
  `;
  storyCardEl.querySelector('.lm-story-close')?.addEventListener('click', () => { storyCardEl.hidden = true; });
  storyCardEl.hidden = false;
  activeAnchorCardTimer = setTimeout(() => { if (storyCardEl) storyCardEl.hidden = true; }, 7500);
}

function markAnchorDiscovered(anchor) {
  if (!stage || !anchor) return;
  const list = getStageAnchors();
  const key = `${stage.id}:${anchor.id}`;
  const isNew = !discoveredAnchors.has(key);
  discoveredAnchors.add(key);
  const pin = anchorPinEls.get(anchor.id);
  if (pin) {
    pin.classList.add('is-found');
    const ring = pin.querySelector('.lm-anchor-ring');
    if (ring) ring.textContent = '✓';
  }
  const foundForSite = list.filter(a => discoveredAnchors.has(`${stage.id}:${a.id}`)).map(a => a.id);
  try {
    window.parent?.postMessage({
      type: 'ml-landmark-discovery',
      site: stage.id,
      discoveredIds: foundForSite,
      total: list.length,
      completed: foundForSite.length >= list.length && list.length > 0,
      isNew,
      activeSpot: { id: anchor.id, title: `${anchor.creator} · ${anchor.title}`, note: anchor.note },
    }, location.origin);
  } catch {}
}

function flyToAnchor(anchor) {
  if (!stage || !anchor) return;
  dollyAnim = null;
  setPlaying(false);
  keys.clear();
  const targetIndex = Math.round(THREE.MathUtils.clamp(anchor.routeFrac, 0, 1) * stage.max);
  const maxOut = stage.config.recordedRadiance ? 1.03 : 1.24;
  const targetYaw = stage.config.recordedRadiance ? THREE.MathUtils.clamp(anchor.yaw || 0, -0.45, 0.45) : (anchor.yaw || 0);
  const targetPitch = THREE.MathUtils.clamp(anchor.pitch || 0, -0.44, 0.44);
  const targetZoom = THREE.MathUtils.clamp(anchor.zoomFactor || 1, 0.72, maxOut);
  if (prefersReducedMotion) {
    free = false;
    index = targetIndex;
    yaw = targetYaw;
    pitch = targetPitch;
    zoomFactor = targetZoom;
    updateCameraProjection();
    dirty = true;
  } else {
    free = false;
    glideAnim = {
      startAt: null,
      durationMs: 720,
      fromIndex: index,
      toIndex: targetIndex,
      fromYaw: yaw,
      toYaw: targetYaw,
      fromPitch: pitch,
      toPitch: targetPitch,
      fromZoom: zoomFactor,
      toZoom: targetZoom,
    };
    dirty = true;
  }
  showAnchorStoryCard(anchor);
  markAnchorDiscovered(anchor);
}

function buildSpatialAnchorsForStage() {
  ensureSpatialOverlay();
  spatialLayerEl.innerHTML = '';
  anchorPinEls.clear();
  if (storyCardEl) storyCardEl.hidden = true;
  const list = getStageAnchors();
  if (sunBarEl) sunBarEl.hidden = list.length === 0;
  for (const anchor of list) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lm-anchor-pin';
    btn.dataset.anchorPin = anchor.id;
    const found = discoveredAnchors.has(`${stage.id}:${anchor.id}`);
    if (found) btn.classList.add('is-found');
    btn.innerHTML = `<span class="lm-anchor-ring">${found ? '✓' : anchor.initial}</span><span>${anchor.title}</span>`;
    btn.addEventListener('click', e => {
      e.stopPropagation();
      flyToAnchor(anchor);
    });
    spatialLayerEl.append(btn);
    anchorPinEls.set(anchor.id, btn);
  }
  try {
    const foundForSite = list.filter(a => discoveredAnchors.has(`${stage.id}:${a.id}`)).map(a => a.id);
    window.parent?.postMessage({
      type: 'ml-landmark-discovery',
      site: stage.id,
      discoveredIds: foundForSite,
      total: list.length,
      completed: foundForSite.length >= list.length && list.length > 0,
      isNew: false,
    }, location.origin);
  } catch {}
}

function updateSpatialAnchorProjections() {
  if (!stage || !anchorPinEls.size) return;
  const list = getStageAnchors();
  const w = canvas.clientWidth || window.innerWidth || 1;
  const h = canvas.clientHeight || window.innerHeight || 1;
  stage.camera.updateMatrixWorld();
  for (const anchor of list) {
    const pin = anchorPinEls.get(anchor.id);
    if (!pin) continue;
    const wp = anchorWorldPosition(anchor);
    projVec.copy(wp).project(stage.camera);
    const inFront = projVec.z >= -1 && projVec.z <= 1;
    const sx = (projVec.x * 0.5 + 0.5) * w;
    const sy = (-projVec.y * 0.5 + 0.5) * h;
    if (!inFront || sx < 16 || sx > w - 16 || sy < 68 || sy > h - 108) {
      pin.style.opacity = '0';
      pin.style.pointerEvents = 'none';
    } else {
      const clampedX = Math.max(88, Math.min(w - 88, sx));
      pin.style.opacity = '1';
      pin.style.pointerEvents = 'auto';
      pin.style.left = `${clampedX.toFixed(1)}px`;
      pin.style.top = `${sy.toFixed(1)}px`;
    }
  }
}

function updateCameraProjection(width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight)) {
  if (!stage) return;
  const aspect = width / height;
  const baseFov = stage.camera.userData?.baseVerticalFov || stage.camera.fov;
  let unzoomedFov = baseFov;
  if (aspect < 1.0) {
    // Portrait mobile framing: prevent horizontal sniper-scope narrowing & preserve spire/urn headroom below top HUD
    const boost = stage.id === 'petra'
      ? Math.min(1.74, Math.pow(1 / aspect, 0.63))
      : Math.min(1.22, Math.pow(1 / aspect, 0.24));
    unzoomedFov = Math.min(76, baseFov * boost);
  } else if (stage.id === 'petra') {
    // Keep horizontal FOV bounded within the scanned Siq slot-canyon aperture on desktop widescreens
    const wideClamp = aspect > 16 / 9 ? (16 / 9) / aspect : 0.94;
    unzoomedFov = baseFov * wideClamp;
  }
  stage.camera.fov = THREE.MathUtils.clamp(unzoomedFov * zoomFactor, 18, 78);
  stage.camera.aspect = aspect;
  stage.camera.updateProjectionMatrix();
  stats.fov = Number(stage.camera.fov.toFixed(2));
  stats.zoomFactor = Number(zoomFactor.toFixed(3));
}

function configureSize() {
  const width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight);
  const detail = !isStreamMode && (isEmbedded || quality.value === 'detail');
  const pixelLimit = (isStreamMode ? 1048576 : (detail ? 2304000 : 1440000)) * adaptivePixelScale;
  const maxDpr = isStreamMode ? 1.5 : 1.85;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr, Math.sqrt(pixelLimit / (width * height))));
  renderer.setSize(width, height, false);
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  ao.resize(size.x, size.y);
  if (stage) {
    updateCameraProjection(width, height);
  }
  stats.resolution = size.toArray();
  dirty = true;
}

function playEntryDolly(options = {}) {
  if (!stage) {
    pendingDolly = true;
    return false;
  }
  pendingDolly = false;
  const startFrame = Math.min(stage.config.startFrame ?? 0, stage.max);
  const maxOut = stage.config.recordedRadiance ? 1.03 : 1.24;
  if (prefersReducedMotion) {
    dollyAnim = null;
    index = startFrame;
    zoomFactor = 1;
    free = false;
    updateCameraProjection();
    dirty = true;
    return true;
  }
  free = false;
  setPlaying(false);
  keys.clear();
  const durationMs = THREE.MathUtils.clamp(Number(options?.durationMs) || 420, 180, 900);
  if (startFrame >= 6) {
    dollyAnim = {
      startAt: null,
      durationMs,
      fromIndex: Math.max(0, startFrame - 6),
      toIndex: startFrame,
      fromZoom: Math.min(maxOut, 1.03),
      midZoom: null,
      toZoom: 1.0,
      maxOut,
    };
  } else {
    // Strictly stay inside surveyed route[0..5] and never step backward into walls!
    dollyAnim = {
      startAt: null,
      durationMs,
      fromIndex: startFrame,
      toIndex: Math.min(stage.max, startFrame + 5),
      fromZoom: Math.min(maxOut, 1.03),
      midZoom: 0.96,
      toZoom: 1.0,
      maxOut,
    };
  }
  index = dollyAnim.fromIndex;
  zoomFactor = THREE.MathUtils.clamp(dollyAnim.fromZoom, 0.96, maxOut);
  updateCameraProjection();
  dirty = true;
  return true;
}

window.webPreviewControl = {
  setAnalogMove(vx, vy) {
    analogX = THREE.MathUtils.clamp(Number(vx) || 0, -1, 1);
    analogZ = THREE.MathUtils.clamp(Number(vy) || 0, -1, 1);
    if (Math.hypot(analogX, analogZ) > 0.04 && stage) {
      dollyAnim = null;
      if (!free) applyPose();
      free = true;
      setPlaying(false);
      dirty = true;
    }
  },
  playEntryDolly,
  getCameraPose() {
    if (!stage) return null;
    return {
      site: stage.id,
      index,
      yaw,
      pitch,
      zoomFactor,
      free,
    };
  },
  setCameraPose(pose) {
    if (!stage || !pose || typeof pose !== 'object') return;
    dollyAnim = null;
    glideAnim = null;
    const maxOut = stage.config.recordedRadiance ? 1.03 : 1.24;
    if (Number.isFinite(pose.index)) {
      index = THREE.MathUtils.clamp(pose.index, 0, stage.max);
      free = false;
    }
    const rawYaw = Number.isFinite(pose.yaw) ? pose.yaw : pose.yawRad;
    if (Number.isFinite(rawYaw)) {
      yaw = stage.config.recordedRadiance ? THREE.MathUtils.clamp(rawYaw, -0.45, 0.45) : rawYaw;
    }
    const rawPitch = Number.isFinite(pose.pitch) ? pose.pitch : pose.pitchRad;
    if (Number.isFinite(rawPitch)) {
      const pitchLimit = stage.config.recordedRadiance ? 0.44 : 0.85;
      pitch = THREE.MathUtils.clamp(rawPitch, -pitchLimit, pitchLimit);
    }
    if (Number.isFinite(pose.zoomFactor)) {
      zoomFactor = THREE.MathUtils.clamp(pose.zoomFactor, 0.68, maxOut);
      updateCameraProjection();
    }
    if (typeof pose.free === 'boolean') free = pose.free;
    dirty = true;
  },
  setSunMoment(momentId) {
    applySunMoment(momentId);
  },
  flyToAnchor(anchorId) {
    const target = getStageAnchors().find(a => a.id === anchorId);
    if (target) flyToAnchor(target);
  },
  setModalHidden(hidden) {
    document.body.classList.toggle('lm-modal-hidden', Boolean(hidden));
  },
  getViewMode() {
    return viewMode;
  },
  setViewMode(nextMode) {
    const target = nextMode === 'third' ? 'third' : 'first';
    viewMode = target;
    if (target === 'third') ensurePinocLandmarkOverlay();
    dirty = true;
    if (stage) {
      applyPose();
      syncPinocLandmark(0);
    }
    return viewMode;
  },
  toggleViewMode() {
    return this.setViewMode(viewMode === 'first' ? 'third' : 'first');
  },
  setSelfieFraming(on) {
    selfieFraming = Boolean(on);
    if (selfieFraming) ensurePinocLandmarkOverlay();
    dirty = true;
    if (stage) {
      applyPose();
      syncPinocLandmark(0);
    }
    return selfieFraming;
  },
  setPromotedRoam(active) {
    const promote = Boolean(active);
    if (!stage) return false;
    if (promote) {
      isStreamMode = false;
      document.body.classList.remove('lm-stream-clean');
      dollyAnim = null;
      glideAnim = null;
      keys.clear();
      analogX = 0;
      analogZ = 0;
      setPlaying(false);
      // Smooth 540ms cinematic step-in from user's exact current yaw/pitch (zero jarring camera snap)
      const maxOut = stage.config.recordedRadiance ? 1.03 : 1.24;
      const forwardSteps = Math.min(stage.max - index, stage.config.recordedRadiance ? 6 : 8);
      if (!prefersReducedMotion && forwardSteps > 0.5) {
        free = false;
        dollyAnim = {
          startAt: null,
          durationMs: 540,
          fromIndex: index,
          toIndex: Math.min(stage.max, index + forwardSteps),
          fromZoom: zoomFactor,
          midZoom: Math.max(0.95, zoomFactor * 0.96),
          toZoom: 1.0,
          maxOut,
        };
      }
      configureSize();
      dirty = true;
      // Start silent full-geometry hydration right after the 540ms step-in dolly completes (keeps dolly silky 60fps with zero GPU queue pile-up)
      clearTimeout(stage._hydrateDelayTimer);
      const hydrateDelayMs = dollyAnim ? 580 : 60;
      stage._hydrateDelayTimer = setTimeout(() => {
        if (streamDisposed || !stage || isStreamMode) return;
        stage.hydrateForRoam?.({
          onPartsAdded() {
            if (streamDisposed || !stage) return;
            if (!stage.config.recordedRadiance && stage.scene?.userData?.sunLight?.castShadow) {
              renderer.shadowMap.enabled = true;
              renderer.shadowMap.needsUpdate = true;
            }
            dirty = true;
          },
          onNavigationReady(nav) {
            if (streamDisposed || !stage) return;
            stats.collisionObjects = nav.areaObjects;
          },
        });
      }, hydrateDelayMs);
      try {
        const list = getStageAnchors();
        const foundForSite = list.filter(a => discoveredAnchors.has(`${stage.id}:${a.id}`)).map(a => a.id);
        window.parent?.postMessage({
          type: 'ml-landmark-discovery',
          site: stage.id,
          discoveredIds: foundForSite,
          total: list.length,
          completed: foundForSite.length >= list.length && list.length > 0,
          isNew: false,
        }, location.origin);
      } catch {}
      return true;
    }

    // Demote back to Explore 3D Cinema stream with 0ms reload and gentle glide to showcase pose
    clearTimeout(stage._hydrateDelayTimer);
    isStreamMode = startedInStreamMode;
    document.body.classList.add('lm-stream-clean');
    keys.clear();
    analogX = 0;
    analogZ = 0;
    setPlaying(false);
    selfieFraming = false;
    if (viewMode === 'third') viewMode = 'first';
    if (storyCardEl) storyCardEl.hidden = true;
    dollyAnim = null;
    const targetIdx = Math.min(stage.config.startFrame ?? 0, stage.max);
    const targetYaw = stage.config.startYaw ?? 0;
    const targetPitch = stage.config.startPitch ?? 0;
    streamSwayBaseYaw = targetYaw;
    streamSwayClock = 0;
    streamUserPauseUntil = performance.now() + 1200;
    if (prefersReducedMotion) {
      free = false;
      index = targetIdx;
      yaw = targetYaw;
      pitch = targetPitch;
      zoomFactor = 1;
      updateCameraProjection();
    } else {
      free = false;
      glideAnim = {
        startAt: null,
        durationMs: 420,
        fromIndex: index,
        toIndex: targetIdx,
        fromYaw: yaw,
        toYaw: targetYaw,
        fromPitch: pitch,
        toPitch: targetPitch,
        fromZoom: zoomFactor,
        toZoom: 1,
      };
    }
    configureSize();
    dirty = true;
    return true;
  },
  forceRenderFrame() {
    dirty = true;
    if (!stage) return;
    applyPose();
    syncPinocLandmark(0, true);
    const useAO = !isStreamMode && occlusion.getAttribute('aria-pressed') === 'true' && (!startedInStreamMode || (stats.triangles || 0) < 380000);
    useGroundAO.value = Number(useAO);
    if (useAO) {
      ao.render(stage.scene, stage.camera, {
        radius: stage.config.aoRadius ?? 0.64,
        strength: stage.config.aoStrength ?? (stage.config.recordedRadiance ? 1.1 : 3.0),
      });
    } else {
      renderer.render(stage.scene, stage.camera);
    }
  },
};

addEventListener('message', event => {
  const d = event?.data;
  if (!d || typeof d !== 'object') return;
  if (d.type === 'ml-entry-dolly') {
    window.webPreviewControl.playEntryDolly(d);
  } else if (d.type === 'ml-stream-promote-roam' && stage) {
    window.webPreviewControl.setPromotedRoam(Boolean(d.active));
  } else if (d.type === 'ml-stream-sync-parallax' && stage) {
    const px = Number(d.px) || 0;
    const py = Number(d.py) || 0;
    if (Math.abs(px) > 0.5 || Math.abs(py) > 0.5) {
      const photoLimits = stage.config.recordedRadiance;
      const baseYaw = stage.config.startYaw ?? 0;
      const basePitch = stage.config.startPitch ?? 0;
      const yawSpan = photoLimits ? 0.36 : 0.48;
      yaw = THREE.MathUtils.clamp(baseYaw - px * 0.011, baseYaw - yawSpan, baseYaw + yawSpan);
      pitch = THREE.MathUtils.clamp(basePitch - py * 0.008, photoLimits ? -0.40 : -0.42, photoLimits ? 0.40 : 0.50);
      streamSwayBaseYaw = yaw;
      streamUserPauseUntil = performance.now() + 2600;
      dirty = true;
    }
  } else if (d.type === 'ml-stream-orbit' && stage) {
    const photoLimits = stage.config.recordedRadiance;
    const baseYaw = stage.config.startYaw ?? 0;
    const basePitch = stage.config.startPitch ?? 0;
    const yawSpan = photoLimits ? 0.42 : (isStreamMode ? 0.58 : Math.PI);
    yaw -= (Number(d.dx) || 0) * 0.0044;
    if (photoLimits || isStreamMode) {
      yaw = THREE.MathUtils.clamp(yaw, baseYaw - yawSpan, baseYaw + yawSpan);
    }
    const pitchMin = photoLimits ? -0.44 : (isStreamMode ? Math.max(-0.42, basePitch - 0.34) : -0.85);
    const pitchMax = photoLimits ? 0.44 : (isStreamMode ? Math.min(0.56, basePitch + 0.34) : 0.85);
    pitch = THREE.MathUtils.clamp(pitch - (Number(d.dy) || 0) * 0.0032, pitchMin, pitchMax);
    streamSwayBaseYaw = yaw;
    streamUserPauseUntil = performance.now() + 4800;
    dollyAnim = null;
    glideAnim = null;
    dirty = true;
  } else if (d.type === 'ml-stream-anchor' && stage) {
    streamUserPauseUntil = performance.now() + 5600;
    if (d.anchorId) {
      window.webPreviewControl.flyToAnchor(d.anchorId);
    } else if (d.pose) {
      window.webPreviewControl.setCameraPose(d.pose);
      streamSwayBaseYaw = yaw;
    }
  } else if (d.type === 'ml-stream-dispose') {
    window.__mlStreamDispose?.();
  }
});

window.__mlStreamDispose = () => {
  streamDisposed = true;
  controller?.abort();
  try { pinocOverlay?.destroy?.(); pinocOverlay = null; } catch {}
  if (stage) {
    // Only close ImageBitmaps cheaply; losing the WebGL context + iframe navigation reclaims all GPU buffers atomically without blocking 20s on sync gl.delete* IPC
    try {
      stage.scene?.traverse?.(obj => {
        if (!obj.isMesh || !obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          for (const val of Object.values(m)) {
            if (val?.isTexture && typeof ImageBitmap !== 'undefined' && val.image instanceof ImageBitmap) {
              try { val.image.close(); } catch {}
            }
          }
        }
      });
    } catch {}
    stage = null;
  }
  try { renderer.forceContextLoss?.(); } catch {}
};

async function loadSite(id) {
  if (!sites || !Object.hasOwn(sites, id) || stage?.id === id) return;
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  const started = performance.now();
  const site = sites[id];
  setPlaying(false);
  keys.clear();
  if (stage) disposeScene(stage.scene);
  stage = null;
  Object.assign(stats, { ready: false, loaded: 0, site: id, cadence: [], frames: 0, error: null });
  for (const el of [play, reset, progress]) el.disabled = true;
  for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.site === id));
  title.textContent = site.title;
  subtitle.textContent = '';
  loading.hidden = false;
  loading.textContent = '正在加载场景';
  try {
    const loaded = await loadScene(id, site, {
      signal, anisotropy, useGroundAO,
      streamMode: startedInStreamMode,
      onStage2Ready() {
        if (signal.aborted || streamDisposed || !stage) return;
        renderer.shadowMap.needsUpdate = true;
        dirty = true;
      },
      onProgress(total) {
        stats.loaded += 1;
        stats.total = total;
        loading.textContent = `正在加载 ${stats.loaded} / ${total}`;
        if (startedInStreamMode) {
          try {
            window.parent?.postMessage({ type: 'ml-stream-progress', site: id, loaded: stats.loaded, total }, location.origin);
          } catch {}
        }
      },
    });
    if (signal.aborted) {
      disposeScene(loaded.scene);
      return;
    }
    const { config, route, navigation } = loaded;
    renderer.toneMapping = config.recordedRadiance ? THREE.NoToneMapping : THREE.AgXToneMapping;
    renderer.toneMappingExposure = 2 ** (config.exposure ?? 0.2);
    renderer.shadowMap.needsUpdate = true;
    stage = { ...loaded, id,
      max: route.length - 1, started, position: new THREE.Vector3(), rotation: new THREE.Quaternion() };
    title.textContent = config.title ?? site.title;
    subtitle.textContent = config.subtitle ?? (id === 'rome' ? '竞技场侧廊' : '');
    document.title = `${title.textContent} · 实景漫游`;
    canvas.setAttribute('aria-label', `${title.textContent}的实时三维视图`);
    const url = new URL(location.href);
    url.searchParams.set('scene', id);
    history.replaceState(null, '', url);
    stats.collisionObjects = navigation.areaObjects;
    restoreStart();
    buildSpatialAnchorsForStage();
    applySunMoment('afternoon');
    configureSize();
    if (wantsInitialDolly || pendingDolly) {
      playEntryDolly();
    }
  } catch (error) {
    if (signal.aborted) return;
    stats.error = String(error);
    loading.textContent = `加载失败 · ${error.message}`;
    console.error(error);
  }
}

function setPlaying(value) {
  running = value;
  play.textContent = running ? '暂停' : '沿路线走';
  play.setAttribute('aria-pressed', String(running));
}

function restoreStart() {
  dollyAnim = null;
  index = Math.min(stage.config.startFrame ?? 0, stage.max);
  yaw = stage.config.startYaw ?? 0;
  pitch = stage.config.startPitch ?? 0;
  zoomFactor = 1;
  free = false;
  setPlaying(false);
  updateCameraProjection();
  dirty = true;
}

function applyPose() {
  const { route, camera, max, position, rotation } = stage;
  if (!free) {
    const before = route[Math.floor(index)];
    const after = route[Math.min(Math.floor(index) + 1, max)];
    position.copy(before.position).lerp(after.position, index % 1);
    rotation.copy(before.quaternion).slerp(after.quaternion, index % 1);
  }
  turn.setFromAxisAngle(up, yaw);
  right.set(1, 0, 0).applyQuaternion(rotation).applyQuaternion(turn).normalize();
  tilt.setFromAxisAngle(right, pitch).multiply(turn).multiply(rotation);

  avatarFeetVec.set(position.x, position.y - 1.56, position.z);
  avatarFwdVec.set(0, 0, -1).applyQuaternion(tilt);
  avatarFwdVec.y = 0;
  if (avatarFwdVec.lengthSq() > 1e-6) {
    avatarFwdVec.normalize();
    if (lastAvatarSpeed < 0.08) {
      avatarFacingRad = Math.atan2(avatarFwdVec.x, avatarFwdVec.z);
    }
  }

  if (selfieFraming) {
    avatarRightVec.crossVectors(avatarFwdVec, up).normalize();
    camera.position.copy(avatarFeetVec)
      .addScaledVector(avatarFwdVec, 2.05)
      .addScaledVector(avatarRightVec, 0.22);
    camera.position.y = avatarFeetVec.y + 1.46;
    avatarCamTarget.set(avatarFeetVec.x, avatarFeetVec.y + 1.32, avatarFeetVec.z);
    camera.lookAt(avatarCamTarget);
  } else if (viewMode === 'third' && pinocOverlay?.ready) {
    const desiredBack = stage.config.recordedRadiance ? 1.75 : 2.35;
    let safeBack = desiredBack;
    if (!stage.config.recordedRadiance && stage.scene) {
      const rayDir = avatarFwdVec.clone().negate();
      const camRay = new THREE.Raycaster(position, rayDir, 0.15, desiredBack + 0.35);
      const hits = camRay.intersectObjects(stage.scene.children, true);
      if (hits.length && hits[0].distance < desiredBack + 0.25) {
        safeBack = Math.max(1.45, hits[0].distance - 0.32);
      }
    }
    camera.position.copy(position)
      .addScaledVector(avatarFwdVec, -safeBack);
    camera.position.y = position.y + 0.16 - Math.sin(pitch) * safeBack * 0.42;
    avatarCamTarget.set(avatarFeetVec.x, avatarFeetVec.y + 1.12, avatarFeetVec.z);
    camera.lookAt(avatarCamTarget);
  } else {
    camera.position.copy(position);
    camera.quaternion.copy(tilt);
  }
}

function setMovement(code) {
  if (!stage) return;
  dollyAnim = null;
  keys.add(code);
  if (!free) applyPose();
  free = true;
  setPlaying(false);
  dirty = true;
}

for (const button of buttons) button.onclick = () => loadSite(button.dataset.site);
for (const button of document.querySelectorAll('[data-walk]')) {
  const code = button.dataset.walk;
  button.addEventListener('pointerdown', event => {
    button.setPointerCapture(event.pointerId);
    setMovement(code);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, () => keys.delete(code));
  }
}
play.onclick = () => {
  if (!stage) return;
  if (running) { setPlaying(false); return; }
  if (free) index = stage.navigation.nearestFrame(stage.position);
  if (index >= stage.max) index = 0;
  free = false;
  keys.clear();
  setPlaying(true);
  dirty = true;
};
reset.onclick = restoreStart;
progress.oninput = () => {
  index = Number(progress.value) * stage.max;
  free = false;
  dirty = true;
};
quality.onchange = configureSize;
occlusion.onclick = () => {
  occlusion.setAttribute('aria-pressed', String(occlusion.getAttribute('aria-pressed') !== 'true'));
  dirty = true;
};
addEventListener('resize', configureSize);
function computePinchSpan() {
  if (activePointers.size < 2) return 0;
  const pts = [...activePointers.values()];
  return Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]);
}

function applyZoomDelta(scaleMultiplier) {
  if (!stage) return;
  const maxOut = stage.config.recordedRadiance ? 1.03 : 1.24;
  zoomFactor = THREE.MathUtils.clamp(zoomFactor * scaleMultiplier, 0.68, maxOut);
  updateCameraProjection();
  dirty = true;
}

canvas.addEventListener('pointerdown', event => {
  if (activePointers.size >= 2) return;
  canvas.focus();
  try { canvas.setPointerCapture(event.pointerId); } catch {}
  activePointers.set(event.pointerId, [event.clientX, event.clientY]);
  lastPinchSpan = computePinchSpan();
});
canvas.addEventListener('pointermove', event => {
  const prev = activePointers.get(event.pointerId);
  if (!prev) return;
  const cur = [event.clientX, event.clientY];
  activePointers.set(event.pointerId, cur);
  if (activePointers.size >= 2) {
    const span = computePinchSpan();
    if (lastPinchSpan > 8 && span > 8) {
      applyZoomDelta(lastPinchSpan / span);
    }
    lastPinchSpan = span;
    return;
  }
  yaw -= (cur[0] - prev[0]) * 0.004;
  const photoLimits = stage?.config.recordedRadiance;
  if (photoLimits) yaw = THREE.MathUtils.clamp(yaw, -0.45, 0.45);
  const pitchLimit = photoLimits ? 0.44 : 0.85;
  pitch = THREE.MathUtils.clamp(pitch - (cur[1] - prev[1]) * 0.004, -pitchLimit, pitchLimit);
  dirty = true;
});
function releasePointer(event) {
  activePointers.delete(event.pointerId);
  lastPinchSpan = computePinchSpan();
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(type, releasePointer);
}
canvas.addEventListener('wheel', event => {
  if (!stage) return;
  event.preventDefault();
  const unit = event.deltaMode === 1 ? 16 : 1;
  const factor = Math.exp(THREE.MathUtils.clamp(event.deltaY * unit * 0.0012, -0.18, 0.18));
  applyZoomDelta(factor);
}, { passive: false });
const moveKeys = ['KeyW', 'KeyS', 'KeyA', 'KeyD'];
addEventListener('keydown', event => {
  if (!moveKeys.includes(event.code) || event.ctrlKey || event.metaKey || event.altKey) return;
  event.preventDefault();
  setMovement(event.code);
});
addEventListener('keyup', event => keys.delete(event.code));
addEventListener('blur', () => { keys.clear(); activePointers.clear(); lastPinchSpan = 0; });

function draw(now) {
  if (streamDisposed) return;
  requestAnimationFrame(draw);
  const elapsed = lastTime ? now - lastTime : 0;
  lastTime = now;
  if (!stage) return;
  const dt = Math.min(elapsed / 1000, 0.12);
  const keyX = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
  const keyZ = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
  const targetX = Math.abs(analogX) > 0.04 ? analogX : keyX;
  const targetZ = Math.abs(analogZ) > 0.04 ? analogZ : keyZ;
  const blend = 1 - Math.exp(-dt / 0.075);
  smoothVelX += (targetX - smoothVelX) * blend;
  smoothVelZ += (targetZ - smoothVelZ) * blend;
  if (Math.hypot(smoothVelX, smoothVelZ) < 0.008 && !targetX && !targetZ) {
    smoothVelX = 0;
    smoothVelZ = 0;
  }
  const movingFree = Math.hypot(smoothVelX, smoothVelZ) > 0.008;
  const walking = running || movingFree;
  if (isStreamMode && !prefersReducedMotion && !walking && !glideAnim && !dollyAnim && now > streamUserPauseUntil && (stats.renderSubmitMs || 0) <= 120) {
    const idleIntervalMs = Math.min(1200, Math.max(48, (stats.renderSubmitMs || 10) * 3.6));
    if (now - streamLastIdleRenderAt >= idleIntervalMs) {
      streamLastIdleRenderAt = now;
      streamSwayClock += Math.min(0.18, idleIntervalMs / 1000);
      const baseYaw = stage.config.startYaw ?? 0;
      const yawSpan = stage.config.recordedRadiance ? 0.42 : 0.58;
      const swayAmp = stage.config.recordedRadiance ? 0.11 : 0.15;
      yaw = THREE.MathUtils.clamp(
        streamSwayBaseYaw + Math.sin(streamSwayClock * 0.34) * swayAmp,
        baseYaw - yawSpan,
        baseYaw + yawSpan,
      );
      dirty = true;
    }
  }
  if (running) {
    dollyAnim = null;
    index = Math.min(index + dt * stage.config.fps, stage.max);
    if (index >= stage.max) setPlaying(false);
  }
  if (dollyAnim) {
    if (walking) {
      dollyAnim = null;
    } else {
      if (dollyAnim.startAt === null) dollyAnim.startAt = now;
      const t = Math.min(1, Math.max(0, (now - dollyAnim.startAt) / dollyAnim.durationMs));
      const ease = 1 - Math.pow(1 - t, 3);
      index = THREE.MathUtils.lerp(dollyAnim.fromIndex, dollyAnim.toIndex, ease);
      let nextZoom;
      if (dollyAnim.midZoom != null) {
        if (t <= 0.65) {
          const p = t / 0.65;
          nextZoom = THREE.MathUtils.lerp(dollyAnim.fromZoom, dollyAnim.midZoom, 1 - Math.pow(1 - p, 2));
        } else {
          const p = (t - 0.65) / 0.35;
          nextZoom = THREE.MathUtils.lerp(dollyAnim.midZoom, dollyAnim.toZoom, p * p * (3 - 2 * p));
        }
      } else {
        nextZoom = THREE.MathUtils.lerp(dollyAnim.fromZoom, dollyAnim.toZoom, ease);
      }
      zoomFactor = THREE.MathUtils.clamp(nextZoom, 0.96, dollyAnim.maxOut);
      updateCameraProjection();
      dirty = true;
      if (t >= 1) dollyAnim = null;
    }
  }
  if (glideAnim) {
    if (walking) {
      glideAnim = null;
    } else {
      if (glideAnim.startAt === null) glideAnim.startAt = now;
      const t = Math.min(1, Math.max(0, (now - glideAnim.startAt) / glideAnim.durationMs));
      const ease = 1 - Math.pow(1 - t, 3);
      index = THREE.MathUtils.lerp(glideAnim.fromIndex, glideAnim.toIndex, ease);
      yaw = THREE.MathUtils.lerp(glideAnim.fromYaw, glideAnim.toYaw, ease);
      pitch = THREE.MathUtils.lerp(glideAnim.fromPitch, glideAnim.toPitch, ease);
      zoomFactor = THREE.MathUtils.lerp(glideAnim.fromZoom, glideAnim.toZoom, ease);
      updateCameraProjection();
      dirty = true;
      if (t >= 1) glideAnim = null;
    }
  }
  if (!walking && !dirty && !glideAnim) return;
  const prevX = stage.position.x;
  const prevZ = stage.position.z;
  applyPose();
  if (free && movingFree && stage.navigation.move(stage.position, tilt, smoothVelX, smoothVelZ, dt)) {
    index = stage.navigation.nearestFrame(stage.position);
    if (viewMode === 'third' || selfieFraming) {
      applyPose();
    } else {
      stage.camera.position.copy(stage.position);
      if (!prefersReducedMotion && !stage.config.recordedRadiance) {
        stridePhase += dt * Math.min(1, Math.hypot(smoothVelX, smoothVelZ)) * 8.4;
        stage.camera.position.y += Math.sin(stridePhase) * 0.0045;
      }
    }
  }
  const stepDx = stage.position.x - prevX;
  const stepDz = stage.position.z - prevZ;
  const stepDist = Math.hypot(stepDx, stepDz);
  if (stats.ready && walking && stepDist > 0.0005 && stepDist < 1.5 && dt > 0) {
    lastAvatarSpeed = THREE.MathUtils.lerp(lastAvatarSpeed, Math.min(3.4, stepDist / dt), Math.min(1, dt * 10));
    const desiredHeading = Math.atan2(stepDx, stepDz);
    const diff = Math.atan2(Math.sin(desiredHeading - avatarFacingRad), Math.cos(desiredHeading - avatarFacingRad));
    avatarFacingRad += diff * Math.min(1, dt * 10);
  } else {
    lastAvatarSpeed = walking ? (running ? 1.35 : Math.hypot(smoothVelX, smoothVelZ) * 1.65) : 0;
  }
  updateSpatialAnchorProjections();
  syncPinocLandmark(dt);
  if (walking && elapsed > 28 && adaptivePixelScale > 0.65) {
    adaptivePixelScale = Math.max(0.65, adaptivePixelScale * 0.92);
    configureSize();
  }
  progress.value = String(index / stage.max);
  stats.routeFrame = index;
  stats.position = stage.position.toArray();
  const tick = performance.now();
  const groundAOOn = occlusion.getAttribute('aria-pressed') === 'true';
  const useAO = !isStreamMode && groundAOOn && (!startedInStreamMode || (stats.triangles || 0) < 380000);
  useGroundAO.value = Number(groundAOOn);
  let rendered;
  if (useAO) {
    rendered = ao.render(stage.scene, stage.camera, {
      radius: stage.config.aoRadius ?? 0.64,
      strength: stage.config.aoStrength ?? (stage.config.recordedRadiance ? 1.1 : 3.0),
    });
  } else {
    renderer.render(stage.scene, stage.camera);
    rendered = renderer.info.render;
  }
  if (!stats.ready) {
    stats.ready = true;
    stats.loadMs = performance.now() - stage.started;
    loading.hidden = true;
    for (const el of [play, reset, progress]) el.disabled = false;
    if (startedInStreamMode) {
      streamSwayBaseYaw = yaw;
      streamSwayClock = 0;
      try {
        window.parent?.postMessage({ type: 'ml-stream-ready', engine: 'landmark', site: stage.id }, location.origin);
      } catch {}
    }
  }
  if (stats.frames && walking) {
    stats.cadence.push(elapsed);
    if (stats.cadence.length > 600) stats.cadence.shift();
  }
  stats.ao = useAO;
  stats.renderSubmitMs = performance.now() - tick;
  stats.frames += 1;
  stats.triangles = rendered.triangles;
  stats.drawCalls = rendered.calls;
  stats.textures = renderer.info.memory.textures;
  dirty = false;
}

configureSize();
requestAnimationFrame(draw);
fetch(new URL('./locations.json', import.meta.url))
  .then(response => {
    if (!response.ok) throw new Error('地点清单无法读取');
    return response.json();
  })
  .then(catalog => {
    sites = catalog;
    const chosen = new URL(location.href).searchParams.get('scene');
    return loadSite(Object.hasOwn(sites, chosen) ? chosen : 'rome');
  })
  .catch(error => {
    stats.error = String(error);
    loading.textContent = `加载失败 · ${error.message}`;
    console.error(error);
  });
