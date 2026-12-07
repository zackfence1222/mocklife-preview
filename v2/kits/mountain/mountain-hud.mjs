// Unified MockLife V3 Optical Ink & Carbon Cinema HUD v3.0 for Mountain Expeditions (mountain-hud.mjs)
// Full Everest V3 Parity:
//   - Embedded V3 shell mode (.is-shell-embedded) suppresses duplicate .mf-top-bar cleanly
//   - 3D Horizon Peak & Lake Directional Labels (.mf-horizon-label) projected live onto distant vistas
//   - Freeride-aware Descent HUD: displays activeLineName & live gate/ring progress (zero stale Line 1 waypoints!)
//   - Clean descent chrome: hides Ascent buttons (扫描 / 风物志) during Ski/Glide on BOTH Desktop & Mobile
//   - Spoiler-free Field Journal: masks undiscovered wonder titles behind evocative altitude/direction clues
//   - National-Geo Elevation Profile Expedition Poster (1:1 golden elevation curve + 4 stat cards + HD PNG download)
//   - Strict Summit Ceremony Dock gated to actual summit arrival (`ascState.atSummit`)
//   - Compact non-truncating Pause Menu & Full Photo/Gaze Studio Bar

const escHtml = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => (
  c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '"' ? '&quot;' : '&#39;'
));

const CATEGORY_LABELS = Object.freeze({
  ecology: '高山生态',
  relic: '登山遗迹',
  hazard: '古道与警示',
  human: '山屋人情',
  vista: '豁然观景',
});

const CATEGORY_CLUES = Object.freeze({
  ecology: '留心林缘碎岩或高空热气流间的生灵动静',
  relic: '寻找被火山灰与岁月半掩的古道石刻与历史遗存',
  hazard: '留意警戒桩、铁链与封闭旧道旁的山岳警示',
  human: '探访山门鸟居、山小屋暖帘与山友留下的烟火印记',
  vista: '踏上高坡棱脊或火山口缘，回望云海五湖与远峰',
});

function formatSolarClock(hour) {
  const hNorm = ((Number(hour) || 0) % 24 + 24) % 24;
  const hh = Math.floor(hNorm);
  const mm = Math.floor((hNorm - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function formatDurationMMSS(sec) {
  const s = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function shortTrackTitle(title) {
  if (!title) return '随机配乐';
  const parts = String(title).split('·');
  return parts[0].trim() || String(title);
}

export function createMountainHud({ root, pack, embeddedShell = false, onCommand = () => {} }) {
  let style = document.querySelector('style[data-mf-hud-css]');
  if (!style) {
    style = document.createElement('style');
    style.dataset.mfHudCss = '5';
    document.head.append(style);
  }
  style.textContent = `
.mf-root{position:relative;width:100%;height:100%;overflow:hidden;background:#0a0d12;color:#f6f3ec;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Noto Sans SC",sans-serif;user-select:none;-webkit-user-select:none;touch-action:none}
.mf-canvas-host{position:absolute;inset:0;width:100%;height:100%}
.mf-horizon-layer{position:absolute;inset:0;pointer-events:none;z-index:12;overflow:hidden}
.mf-horizon-layer[hidden],
.mf-root.is-gaze .mf-horizon-layer,
.mf-root.is-descent .mf-horizon-layer,
.mf-root.is-cinema .mf-horizon-layer{display:none !important}
.mf-horizon-label{position:absolute;transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center;gap:2px;white-space:nowrap;opacity:0;text-shadow:0 2px 10px rgba(0,0,0,.92),0 0 3px rgba(0,0,0,.9)}
.mf-horizon-label.is-vis{opacity:1}
.mf-horizon-label strong{font:600 11.5px/1.1 "Songti SC","Noto Serif SC",Georgia,serif;letter-spacing:.08em;color:rgba(255,250,238,.94);padding:2px 7px;border-radius:999px;background:rgba(10,14,22,.44);border:1px solid rgba(244,218,168,.24);backdrop-filter:blur(6px)}
.mf-horizon-label span{font-size:10px;color:#f3cf88;letter-spacing:.06em}
.mf-horizon-label i{display:block;width:1px;height:14px;background:linear-gradient(to bottom,rgba(244,218,168,.65),rgba(244,218,168,0))}
.mf-top-bar{position:absolute;top:max(14px,env(safe-area-inset-top));left:max(16px,env(safe-area-inset-left));right:max(16px,env(safe-area-inset-right));display:flex;justify-content:space-between;align-items:flex-start;gap:10px;pointer-events:none;z-index:20;transition:opacity .45s ease}
.mf-root.is-shell-embedded .mf-top-bar{display:none !important}
.mf-pano-bar{position:absolute;top:max(16px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:30;display:inline-flex;align-items:center;gap:8px;padding:8px 18px;border-radius:999px;border:1px solid rgba(244,218,168,.46);background:rgba(10,14,22,.76);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);color:#faf4e6;font-size:12.5px;font-weight:600;letter-spacing:.05em;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.42);white-space:nowrap;transition:background .2s,border-color .2s}
.mf-pano-bar:hover{background:rgba(24,32,46,.90);border-color:#f4d596}
.mf-root.is-shell-embedded .mf-pano-bar{top:max(62px,calc(env(safe-area-inset-top) + 54px))}
.mf-pano-bar[hidden]{display:none}
.mf-root.is-panorama .mf-top-bar,
.mf-root.is-panorama .mf-whisper,
.mf-root.is-panorama .mf-summit-dock,
.mf-root.is-panorama .mf-radio,
.mf-root.is-panorama .mf-now-playing,
.mf-root.is-panorama .mf-stick,
.mf-root.is-panorama .mf-survival-bar,
.mf-root.is-panorama .mf-shell-keys,
.mf-root.is-panorama .mf-descent-touch{display:none !important}
.mf-title-block{pointer-events:auto;padding:2px 0;text-shadow:0 2px 14px rgba(0,0,0,.88),0 0 3px rgba(0,0,0,.82);max-width:min(35vw,410px)}
.mf-title-kicker{font-size:11px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:#fae2a8;display:block;text-shadow:0 1px 10px rgba(0,0,0,.92),0 0 2px rgba(0,0,0,.9)}
.mf-title-main{margin:2px 0 0;font:600 19.5px/1.22 "Songti SC","Noto Serif SC",Georgia,serif;letter-spacing:.035em;color:#fffdf7}
.mf-title-sub{font-size:12px;color:rgba(248,245,238,.92);margin-top:3px;display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center}
.mf-title-sub span{white-space:nowrap}
.mf-top-actions{display:flex;gap:6px;pointer-events:auto;flex-wrap:wrap;justify-content:flex-end}
.mf-icon-btn{display:inline-flex;align-items:center;gap:5px;padding:6px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.16);background:rgba(10,14,20,.56);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);color:#f6f3ec;font-size:12px;cursor:pointer;white-space:nowrap;transition:background .2s,border-color .2s}
.mf-icon-btn:hover{background:rgba(26,32,42,.80);border-color:rgba(244,218,168,.5)}
.mf-root.is-descent .mf-top-actions [data-cmd="scan"],
.mf-root.is-descent .mf-top-actions [data-cmd="journal"],
.mf-root.is-descent [data-read="wonders"]{display:none !important}
.mf-whisper{position:absolute;left:50%;bottom:max(28px,calc(env(safe-area-inset-bottom) + 22px));transform:translateX(-50%);z-index:25;padding:9px 20px;border-radius:999px;background:rgba(10,14,20,.78);border:1px solid rgba(244,218,168,.48);backdrop-filter:blur(12px);color:#faf6ec;font-size:13px;letter-spacing:.04em;cursor:pointer;box-shadow:0 8px 28px rgba(0,0,0,.42);transition:opacity .28s ease,transform .28s ease,bottom .28s ease;white-space:nowrap;max-width:calc(100% - 32px);overflow:hidden;text-overflow:ellipsis}
.mf-root.has-radio .mf-whisper{bottom:max(114px,calc(env(safe-area-inset-bottom) + 108px))}
.mf-root.has-summit-dock .mf-whisper{top:max(16px,env(safe-area-inset-top));bottom:auto;padding:7px 15px;font-size:12px;max-width:min(36vw,420px)}
.mf-root.is-shell-embedded.has-summit-dock .mf-whisper{top:max(62px,calc(env(safe-area-inset-top) + 54px))}
.mf-whisper.is-urgent{border-color:#ff7e52;background:rgba(70,18,12,.86);color:#ffece6}
.mf-whisper[hidden]{display:none}
.mf-survival-bar{position:absolute;right:max(18px,env(safe-area-inset-right));bottom:max(24px,calc(env(safe-area-inset-bottom) + 18px));z-index:25;display:flex;gap:7px;align-items:center;pointer-events:auto}
.mf-survival-bar[hidden]{display:none}
.mf-surv-btn{display:inline-flex;align-items:center;gap:5px;padding:7px 12px;border-radius:999px;border:1px solid rgba(244,218,168,.34);background:rgba(10,15,22,.72);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);color:#f8f3e8;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;transition:background .18s,border-color .18s,color .18s}
.mf-surv-btn:hover{background:rgba(24,32,46,.88);border-color:#f3cf88}
.mf-surv-btn.is-active{background:rgba(236,180,82,.92);color:#141a24;border-color:#ffe0a0}
.mf-shell-keys{position:absolute;left:max(18px,env(safe-area-inset-left));bottom:max(18px,calc(env(safe-area-inset-bottom) + 14px));z-index:21;padding:5px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.14);background:rgba(10,14,20,.54);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);color:rgba(246,243,236,.78);font-size:11px;letter-spacing:.03em;pointer-events:none;white-space:nowrap}
.mf-shell-keys[hidden]{display:none}
.mf-summit-dock{position:absolute;left:50%;bottom:max(24px,calc(env(safe-area-inset-bottom) + 18px));transform:translateX(-50%);z-index:26;display:flex;flex-direction:column;align-items:center;gap:10px;pointer-events:auto;max-width:calc(100% - 28px)}
.mf-summit-dock[hidden]{display:none}
.mf-dock-eyebrow{font-size:12px;letter-spacing:.14em;color:#f6deb0;text-shadow:0 2px 10px rgba(0,0,0,.9);white-space:nowrap}
.mf-dock-row{display:flex;gap:10px;flex-wrap:nowrap;justify-content:center}
.mf-dock-btn{display:inline-flex;align-items:center;gap:7px;padding:11px 22px;border-radius:999px;font-size:14px;font-weight:700;cursor:pointer;white-space:nowrap;box-shadow:0 10px 28px rgba(0,0,0,.42);transition:transform .16s ease,background .2s ease}
.mf-dock-btn:active{transform:scale(.97)}
.mf-dock-btn.is-primary{border:1px solid rgba(255,244,220,.7);background:rgba(246,240,228,.94);color:#141922}
.mf-dock-btn.is-primary:hover{background:#ffffff}
.mf-dock-btn.is-release{border:1px solid rgba(244,218,168,.46);background:rgba(14,19,28,.82);color:#faf3e4;backdrop-filter:blur(12px)}
.mf-dock-btn.is-release:hover{background:rgba(28,36,50,.92);border-color:#f3cf88}
.mf-dock-links{display:flex;align-items:center;gap:12px}
.mf-dock-link{background:none;border:0;color:rgba(248,243,232,.9);font-size:12px;cursor:pointer;padding:3px 6px;text-shadow:0 1px 8px rgba(0,0,0,.9);white-space:nowrap}
.mf-dock-link:hover{color:#fae2a8}
.mf-dock-dot{color:rgba(255,255,255,.4);font-size:12px}
.mf-now-playing{position:absolute;left:max(20px,env(safe-area-inset-left));bottom:max(26px,calc(env(safe-area-inset-bottom) + 20px));z-index:21;padding-left:10px;border-left:2px solid #f0c97e;pointer-events:none;text-shadow:0 2px 12px rgba(0,0,0,.9);max-width:260px}
.mf-now-playing small{display:block;font-size:10px;letter-spacing:.14em;color:#f3cf88}
.mf-now-playing strong{display:block;font:600 15px/1.3 "Songti SC","Noto Serif SC",Georgia,serif;color:#fff8ea;margin-top:2px}
.mf-now-playing span{display:block;font-size:11px;color:rgba(246,243,236,.78)}
.mf-now-playing[hidden]{display:none}
.mf-descent-pill{position:absolute;top:max(14px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:22;display:flex;gap:10px;align-items:center;padding:7px 15px;border-radius:999px;background:rgba(10,15,22,.74);border:1px solid rgba(255,255,255,.18);backdrop-filter:blur(14px);font-size:12px;pointer-events:none;white-space:nowrap;max-width:calc(100% - 20px)}
.mf-root.is-shell-embedded .mf-descent-pill{top:max(60px,calc(env(safe-area-inset-top) + 52px))}
.mf-descent-pill strong{font-size:18px;font-variant-numeric:tabular-nums;color:#f5d594}
.mf-descent-tag{padding:2px 8px;border-radius:999px;background:rgba(245,213,148,.16);border:1px solid rgba(245,213,148,.36);color:#f9e2b0;font-size:11px;font-style:normal}
.mf-flow-badge{padding:2px 8px;border-radius:999px;background:rgba(232,140,66,.22);border:1px solid rgba(246,192,118,.52);color:#ffe4a8;font-size:11px;font-weight:700;font-style:normal;letter-spacing:.04em;font-variant-numeric:tabular-nums}
.mf-descent-pill[hidden]{display:none}
.mf-descent-touch{position:absolute;right:max(14px,env(safe-area-inset-right));bottom:max(22px,calc(env(safe-area-inset-bottom) + 16px));display:flex;flex-direction:column;gap:8px;z-index:24}
.mf-descent-touch[hidden]{display:none}
.mf-touch-btn{padding:10px 14px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:rgba(12,18,26,.72);color:#faf6ec;font-size:12px;font-weight:600;backdrop-filter:blur(10px);cursor:pointer;min-width:78px;text-align:center}
.mf-touch-btn.is-active{background:rgba(240,175,78,.88);color:#121820;border-color:#ffd890}
.mf-stick{position:absolute;left:max(18px,env(safe-area-inset-left));bottom:max(22px,calc(env(safe-area-inset-bottom) + 16px));width:88px;height:88px;border-radius:50%;border:1.5px solid rgba(255,255,255,.24);background:rgba(10,14,20,.38);backdrop-filter:blur(6px);z-index:24;display:grid;place-items:center;touch-action:none}
.mf-stick span{width:36px;height:36px;border-radius:50%;background:rgba(246,238,220,.76);box-shadow:0 4px 14px rgba(0,0,0,.35);pointer-events:none;transition:transform .04s linear}
.mf-stick[hidden]{display:none}
.mf-radio{position:absolute;left:50%;bottom:max(12px,calc(env(safe-area-inset-bottom) + 10px));transform:translateX(-50%);z-index:24;max-width:min(540px,calc(100% - 32px));text-align:center;pointer-events:none;padding:6px 15px;border-radius:14px;background:rgba(8,12,18,.74);border:1px solid rgba(255,255,255,.14);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 10px 28px rgba(0,0,0,.4);transition:opacity .35s ease}
.mf-root.has-summit-dock .mf-radio{bottom:max(158px,calc(env(safe-area-inset-bottom) + 148px))}
.mf-radio small{display:block;font-size:11px;letter-spacing:.12em;color:#f3cf88;margin-bottom:2px}
.mf-radio p{margin:0;font-size:13px;line-height:1.45;color:#faf8f2}
.mf-radio[hidden]{display:none}
.mf-toast{position:absolute;top:max(82px,calc(env(safe-area-inset-top) + 76px));left:max(18px,env(safe-area-inset-left));transform:none;z-index:35;padding:7px 15px;border-radius:999px;background:rgba(12,18,26,.82);border:1px solid rgba(244,218,168,.36);color:#faf6ec;font-size:12.5px;backdrop-filter:blur(12px);pointer-events:none;white-space:nowrap;max-width:calc(100% - 36px);overflow:hidden;text-overflow:ellipsis}
.mf-root.is-shell-embedded .mf-toast{top:max(106px,calc(env(safe-area-inset-top) + 98px))}
.mf-toast[hidden]{display:none}
.mf-cinema-bar{position:absolute;left:0;right:0;height:0;background:#07090d;z-index:28;transition:height .6s cubic-bezier(.22,1,.36,1);pointer-events:none}
.mf-cinema-bar.top{top:0}.mf-cinema-bar.bot{bottom:0}
.mf-root.is-cinema .mf-cinema-bar{height:clamp(34px,7.5vh,68px)}
.mf-crest-card{position:absolute;left:50%;bottom:max(82px,11vh);transform:translateX(-50%);z-index:29;text-align:center;pointer-events:none;text-shadow:0 3px 20px rgba(0,0,0,.85);max-width:calc(100% - 36px)}
.mf-crest-card h2{margin:0;font:600 clamp(18px,4.8vw,24px)/1.28 "Songti SC","Noto Serif SC",Georgia,serif;letter-spacing:.06em;color:#fff8ea;text-wrap:balance;word-break:keep-all}
.mf-crest-card p{margin:6px 0 0;font-size:13px;color:rgba(246,241,232,.86);text-wrap:balance}
.mf-crest-card span{display:inline-block;margin-top:8px;padding:3px 12px;border-radius:999px;background:rgba(244,212,150,.18);border:1px solid rgba(244,212,150,.4);font-size:11px;color:#f6d99c}
.mf-crest-card[hidden]{display:none}
.mf-opening{position:absolute;inset:0;z-index:32;display:grid;place-items:center;background:radial-gradient(circle at 50% 45%,rgba(10,14,22,.18),rgba(8,11,16,.72));pointer-events:none;transition:opacity .9s ease}
.mf-opening.is-fading{opacity:0}
.mf-opening-inner{text-align:center;padding:24px}
.mf-opening-inner span{font-size:12px;letter-spacing:.26em;color:#f3cf88}
.mf-opening-inner h1{margin:8px 0;font:600 clamp(28px,5vw,44px)/1.2 "Songti SC","Noto Serif SC",Georgia,serif;letter-spacing:.14em}
.mf-opening-inner p{margin:0;font-size:13px;color:rgba(246,243,236,.82)}
.mf-opening[hidden]{display:none}
.mf-modal-backdrop{position:absolute;inset:0;z-index:40;display:grid;place-items:center;background:rgba(6,9,14,.64);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);padding:10px}
.mf-modal-backdrop[hidden]{display:none}
.mf-modal{width:min(490px,100%);max-height:min(94dvh,700px);overflow-y:auto;border-radius:16px;background:rgba(14,18,25,.95);border:1px solid rgba(255,255,255,.15);padding:12px 16px;box-shadow:0 24px 60px rgba(0,0,0,.58);color:#f6f3ec}
.mf-modal.is-wide{width:min(760px,100%)}
.mf-chapters-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
.mf-chapters-grid .mf-card-item{margin-bottom:0;display:flex;flex-direction:column;justify-content:space-between;padding:7px 11px}
.mf-chapters-grid .mf-card-item p{line-height:1.36;margin-top:2px}
.mf-chapters-grid .mf-card-item.is-span-full{grid-column:1 / -1}
@media(max-width:680px){.mf-chapters-grid{grid-template-columns:1fr}}
.mf-modal-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:7px}
.mf-modal-head h2{margin:1px 0 0;font:600 17.5px/1.2 "Songti SC","Noto Serif SC",Georgia,serif}
.mf-modal-head span{font-size:10.5px;letter-spacing:.12em;color:#e8c783}
.mf-close-btn{border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.07);color:#f6f3ec;border-radius:999px;padding:5px 12px;font-size:11.5px;cursor:pointer;white-space:nowrap;flex-shrink:0}
.mf-btn-primary{width:100%;padding:8px 14px;border:0;border-radius:10px;background:#e8c783;color:#12171f;font-size:13.5px;font-weight:700;cursor:pointer;margin-bottom:6px;box-sizing:border-box}
.mf-btn-secondary{padding:7px 12px;border-radius:9px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#f6f3ec;font-size:12px;cursor:pointer;white-space:nowrap}
.mf-row{width:100%;display:flex;justify-content:space-between;align-items:center;gap:10px;padding:6px 11px;border-radius:9px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:#f6f3ec;font-size:12.5px;line-height:1.25;cursor:pointer;margin-bottom:4px;text-align:left}
.mf-row:hover{background:rgba(255,255,255,.09);border-color:rgba(232,199,131,.42)}
.mf-row-label{white-space:nowrap;flex-shrink:0}
.mf-row-val{color:#e8c783;font-size:11.5px;text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:68%}
.mf-tab-bar{display:flex;gap:6px;margin-bottom:10px}
.mf-journal-tabs{display:flex;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;gap:6px;margin-bottom:10px;padding-bottom:2px}
.mf-journal-tabs::-webkit-scrollbar{display:none}
.mf-journal-tabs .mf-tab{flex:0 0 auto;padding:7px 11px}
.mf-journal-grid{display:grid;grid-template-columns:1fr;gap:7px}
.mf-journal-grid .mf-card-item{margin-bottom:0}
@media(min-width:720px){.mf-journal-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}}
.mf-tab{flex:1;padding:7px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:rgba(246,243,236,.74);font-size:12px;cursor:pointer;white-space:nowrap}
.mf-tab.is-active{background:rgba(232,199,131,.2);border-color:#e8c783;color:#faf6ec;font-weight:600}
.mf-card-item{padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.035);margin-bottom:7px}
.mf-card-item.is-compact{padding:8px 11px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;gap:10px}
.mf-card-item.is-compact .mf-card-body{min-width:0;flex:1}
.mf-card-item strong{display:block;font-size:13.5px;color:#faf6ec}
.mf-card-item small{display:block;font-size:11px;color:#e8c783;margin-bottom:2px}
.mf-card-item p{margin:3px 0 0;font-size:12px;line-height:1.45;color:rgba(246,243,236,.76)}
.mf-hotkey-hint{margin-top:5px;padding-top:5px;border-top:1px solid rgba(255,255,255,.1);font-size:10.5px;line-height:1.38;color:rgba(246,243,236,.62)}
.mf-loading{position:absolute;inset:0;z-index:50;display:grid;place-items:center;background:#090d14;text-align:center;padding:24px}
.mf-loading[hidden]{display:none}
.mf-load-bar{width:min(260px,70vw);height:3px;border-radius:999px;background:rgba(255,255,255,.12);margin:14px auto;overflow:hidden}
.mf-load-bar i{display:block;height:100%;width:38%;background:#e8c783;border-radius:999px;animation:mfPulse 1.4s ease-in-out infinite}
@keyframes mfPulse{0%{transform:translateX(-100%)}100%{transform:translateX(300%)}}
.mf-gaze-bar{position:absolute;left:50%;bottom:max(18px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:30;display:flex;flex-wrap:wrap;justify-content:center;gap:8px 12px;align-items:center;padding:10px 16px;border-radius:18px;background:rgba(10,14,20,.84);border:1px solid rgba(255,255,255,.18);backdrop-filter:blur(14px);max-width:calc(100% - 24px)}
.mf-gaze-bar[hidden]{display:none}
.mf-gaze-slider{display:inline-flex;align-items:center;gap:6px;font-size:11px;color:#f3d8a0;white-space:nowrap}
.mf-gaze-slider input[type="range"]{width:84px;accent-color:#e8c783;cursor:pointer}
.mf-input{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#fff;font-size:14px;margin:8px 0 12px}
.mf-poster-preview{width:100%;border-radius:12px;border:1px solid rgba(255,255,255,.16);margin:6px 0 10px;display:block}
.mf-poster-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:8px 0 10px}
.mf-poster-stat{padding:7px 8px;border-radius:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);text-align:center}
.mf-poster-stat small{display:block;font-size:10px;color:rgba(246,243,236,.62)}
.mf-poster-stat strong{display:block;font-size:13px;color:#f3cf88;margin-top:2px;font-variant-numeric:tabular-nums}
@media(hover:hover) and (pointer:fine) and (min-width:821px){
  .mf-stick,.mf-descent-touch{display:none !important}
}
@media(max-width:820px){
  .mf-shell-keys{display:none !important}
}
@media(max-width:760px){
  .mf-root.is-descent .mf-title-block{max-width:58vw}
  .mf-root.is-descent .mf-title-sub{max-width:56vw;flex-wrap:nowrap;overflow:hidden;text-overflow:ellipsis;gap:6px}
  .mf-descent-pill{top:max(92px,calc(env(safe-area-inset-top) + 84px));gap:7px;padding:6px 11px;font-size:11px}
  .mf-descent-pill strong{font-size:15px}
  .mf-flow-badge{padding:2px 6px;font-size:10px}
  .mf-root.is-shell-embedded .mf-descent-pill{top:max(58px,calc(env(safe-area-inset-top) + 50px))}
  .mf-title-main{font-size:16px}
  .mf-icon-btn{padding:6px 10px;font-size:11px}
  .mf-top-actions{gap:5px}
  .mf-stick{width:82px;height:82px}
  .mf-whisper{bottom:max(114px,calc(env(safe-area-inset-bottom) + 106px));font-size:12px;padding:7px 14px}
  .mf-root.has-radio .mf-whisper{bottom:max(194px,calc(env(safe-area-inset-bottom) + 186px))}
  .mf-root.has-summit-dock .mf-whisper{top:max(84px,calc(env(safe-area-inset-top) + 78px));bottom:auto;max-width:calc(100% - 28px);padding:6px 13px;font-size:11.5px}
  .mf-root.is-shell-embedded.has-summit-dock .mf-whisper{top:max(116px,calc(env(safe-area-inset-top) + 108px))}
  .mf-radio{bottom:max(106px,calc(env(safe-area-inset-bottom) + 98px));max-width:min(86vw,310px);padding:8px 13px}
  .mf-radio p{font-size:12px}
  .mf-now-playing{display:none !important}
  .mf-dock-btn{padding:10px 16px;font-size:13px}
  .mf-poster-stats{grid-template-columns:repeat(2,1fr)}
}
@media(max-width:560px){
  .mf-top-bar{left:max(12px,env(safe-area-inset-left));right:max(12px,env(safe-area-inset-right));gap:8px;align-items:flex-start}
  .mf-title-block{max-width:62%}
  .mf-title-main{font-size:15px;line-height:1.18;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .mf-title-sub{font-size:11px;gap:3px 7px}
  .mf-top-actions{flex-wrap:nowrap;gap:5px;flex-shrink:0}
  .mf-top-actions [data-cmd="scan"],
  .mf-top-actions [data-cmd="chapters"]{display:none !important}
  .mf-stick{left:max(14px,env(safe-area-inset-left));bottom:max(18px,calc(env(safe-area-inset-bottom) + 14px));width:78px;height:78px}
  .mf-summit-dock{left:max(104px,calc(env(safe-area-inset-left) + 100px));right:max(12px,env(safe-area-inset-right));bottom:max(18px,calc(env(safe-area-inset-bottom) + 14px));transform:none;max-width:none;gap:7px}
  .mf-dock-eyebrow{font-size:11px;letter-spacing:.08em}
  .mf-dock-row{gap:8px}
  .mf-dock-btn{padding:9px 14px;font-size:12.5px}
  .mf-radio{left:max(104px,calc(env(safe-area-inset-left) + 100px));right:max(12px,env(safe-area-inset-right));bottom:max(18px,calc(env(safe-area-inset-bottom) + 14px));transform:none;max-width:none;text-align:left;padding:7px 11px;border-radius:12px}
  .mf-root.has-summit-dock .mf-radio{left:max(14px,env(safe-area-inset-left));right:max(14px,env(safe-area-inset-right));bottom:max(138px,calc(env(safe-area-inset-bottom) + 130px));text-align:center}
  .mf-root.is-shell-embedded .mf-radio{left:max(14px,env(safe-area-inset-left));right:max(14px,env(safe-area-inset-right));bottom:max(108px,calc(env(safe-area-inset-bottom) + 100px));text-align:center}
  .mf-radio small{font-size:10px;margin-bottom:1px}
  .mf-radio p{font-size:11.5px;line-height:1.36}
  .mf-root.has-radio .mf-whisper{bottom:max(112px,calc(env(safe-area-inset-bottom) + 104px))}
  .mf-root.has-summit-dock .mf-whisper{top:max(84px,calc(env(safe-area-inset-top) + 78px));bottom:auto;max-width:calc(100% - 24px)}
  .mf-root.is-shell-embedded.has-radio .mf-whisper{bottom:max(198px,calc(env(safe-area-inset-bottom) + 190px))}
  .mf-root.is-shell-embedded.has-summit-dock .mf-whisper{top:max(116px,calc(env(safe-area-inset-top) + 108px));bottom:auto}
  .mf-survival-bar{right:max(12px,env(safe-area-inset-right));bottom:max(106px,calc(env(safe-area-inset-bottom) + 98px));gap:5px}
  .mf-root.has-whisper .mf-survival-bar{bottom:max(158px,calc(env(safe-area-inset-bottom) + 150px))}
  .mf-root.has-radio .mf-survival-bar{bottom:max(122px,calc(env(safe-area-inset-bottom) + 114px))}
  .mf-root.has-radio.has-whisper .mf-survival-bar{bottom:max(160px,calc(env(safe-area-inset-bottom) + 152px))}
  .mf-root.is-shell-embedded.has-radio .mf-survival-bar{bottom:max(190px,calc(env(safe-area-inset-bottom) + 182px))}
  .mf-root.is-shell-embedded.has-radio.has-whisper .mf-survival-bar{bottom:max(244px,calc(env(safe-area-inset-bottom) + 236px))}
  .mf-surv-btn{padding:6px 10px;font-size:11px}
  .mf-journal-tabs{gap:4px}
  .mf-journal-tabs .mf-tab{padding:6px 8px;font-size:11px}
}
/* Skill v14.0 Guided 3D Wonder Focus: Non-Blocking Photographic Editorial Side Sheet + Live 3D Reticle Pin */
.mf-root.is-wonder-focus .mf-whisper,
.mf-root.is-wonder-focus .mf-radio,
.mf-root.is-wonder-focus .mf-survival-bar,
.mf-root.is-wonder-focus .mf-stick,
.mf-root.is-wonder-focus .mf-summit-dock,
.mf-root.is-wonder-focus .mf-now-playing,
.mf-root.is-wonder-focus .mf-shell-keys{display:none !important}
.mf-focus-pin{position:absolute;left:0;top:0;transform:translate(-50%,-50%);z-index:27;pointer-events:none;display:flex;align-items:center;gap:8px;transition:opacity .25s ease}
.mf-focus-pin[hidden]{display:none}
.mf-focus-ring{width:28px;height:28px;border-radius:50%;border:1.8px solid rgba(250,218,148,.92);box-shadow:0 0 0 4px rgba(250,218,148,.16),0 0 18px rgba(250,208,120,.55);position:relative;flex-shrink:0;animation:mfPinPulse 2.2s ease-in-out infinite}
.mf-focus-ring::after{content:'';position:absolute;inset:9px;border-radius:50%;background:#fde4a6;box-shadow:0 0 8px #fde4a6}
@keyframes mfPinPulse{0%,100%{transform:scale(1);opacity:.95}50%{transform:scale(1.16);opacity:.72}}
.mf-focus-tag{padding:5px 11px;border-radius:999px;background:rgba(10,14,22,.82);border:1px solid rgba(250,218,148,.58);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);color:#fff8ea;font-size:12px;font-weight:600;white-space:nowrap;box-shadow:0 6px 20px rgba(0,0,0,.46);display:flex;align-items:center;gap:6px;max-width:min(280px,56vw);overflow:hidden;text-overflow:ellipsis}
.mf-focus-tag small{color:#f5d082;font-size:11px;font-weight:500;flex-shrink:0}
.mf-wonder-sheet{position:absolute;right:max(18px,env(safe-area-inset-right));top:calc(50% + 16px);transform:translateY(-50%);z-index:34;width:min(384px,34vw);max-height:calc(100% - 92px);overflow-y:auto;border-radius:18px;background:rgba(12,16,24,.88);border:1px solid rgba(246,218,162,.28);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);box-shadow:0 22px 54px rgba(0,0,0,.55);color:#f6f3ec;padding:12px 14px;pointer-events:auto;box-sizing:border-box}
.mf-wonder-sheet[hidden]{display:none}
.mf-wonder-photo-wrap{position:relative;margin:0 0 9px;border-radius:11px;overflow:hidden;border:1px solid rgba(255,255,255,.14);background:#0c1118;cursor:zoom-in}
.mf-wonder-photo{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;background:#101620;transition:transform .35s ease}
.mf-wonder-photo-wrap:hover .mf-wonder-photo{transform:scale(1.03)}
.mf-wonder-photo-cap{padding:5px 9px;background:linear-gradient(180deg,rgba(8,12,18,.18),rgba(8,12,18,.88));font-size:10.8px;line-height:1.34;color:rgba(248,244,234,.9);display:flex;justify-content:space-between;align-items:center;gap:8px}
.mf-wonder-photo-zoom{font-size:10.5px;color:#f4cf82;white-space:nowrap;flex-shrink:0}
.mf-focus-badge{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;background:rgba(244,208,136,.16);border:1px solid rgba(244,208,136,.42);color:#fae0a2;font-size:10.8px;font-weight:600;margin-bottom:5px}
.mf-wonder-sheet h2{margin:1px 0 6px;font:600 16.5px/1.26 "Songti SC","Noto Serif SC",Georgia,serif;color:#fffdf6}
.mf-wonder-story{margin:0 0 8px;font-size:12.6px;line-height:1.58;color:#eee8dc}
.mf-wonder-note{padding:7px 10px;border-radius:10px;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.10);margin-bottom:9px}
.mf-wonder-note small{display:block;font-size:10.2px;letter-spacing:.1em;color:#e8c783;margin-bottom:2px}
.mf-wonder-note p{margin:0;font-size:11.6px;line-height:1.42;color:rgba(246,243,236,.84)}
.mf-wonder-foot{display:flex;align-items:center;gap:8px}
.mf-wonder-hint{font-size:10.8px;color:rgba(246,243,236,.6);text-align:center;margin-top:5px}
.mf-photo-lightbox{position:absolute;inset:0;z-index:48;display:grid;place-items:center;background:rgba(5,8,13,.88);backdrop-filter:blur(12px);padding:20px;cursor:zoom-out}
.mf-photo-lightbox[hidden]{display:none}
.mf-photo-lightbox figure{margin:0;max-width:min(880px,94vw);text-align:center}
.mf-photo-lightbox img{max-width:100%;max-height:76vh;border-radius:14px;border:1px solid rgba(255,255,255,.2);box-shadow:0 24px 64px rgba(0,0,0,.65);display:block;margin:0 auto}
.mf-photo-lightbox figcaption{margin-top:10px;font-size:13px;color:#f4efe4;line-height:1.5}
.mf-journal-card{display:flex;gap:10px;align-items:flex-start}
.mf-journal-thumb{width:92px;height:62px;border-radius:8px;object-fit:cover;flex-shrink:0;border:1px solid rgba(255,255,255,.14);background:#0f151e}
.mf-journal-body{min-width:0;flex:1}
.mf-journal-focus-btn{margin-top:6px;padding:4px 10px;border-radius:999px;border:1px solid rgba(244,212,148,.42);background:rgba(244,212,148,.12);color:#f8dfa2;font-size:11px;font-weight:600;cursor:pointer}
.mf-journal-focus-btn:hover{background:rgba(244,212,148,.24)}
@media(max-width:760px){
  .mf-wonder-sheet{left:10px;right:10px;top:auto;bottom:max(10px,env(safe-area-inset-bottom));transform:none;width:auto;max-height:46dvh;padding:11px 13px;border-radius:16px}
  .mf-wonder-photo{aspect-ratio:16/8.2}
  .mf-wonder-sheet h2{font-size:15.5px;margin-bottom:5px}
  .mf-wonder-story{font-size:12.4px;line-height:1.56;margin-bottom:8px}
  .mf-focus-tag{font-size:11px;padding:4px 9px}
}
`;

  root.className = `mf-root${embeddedShell ? ' is-shell-embedded' : ''}`;
  root.innerHTML = `
    <div class="mf-canvas-host"></div>
    <div class="mf-horizon-layer"></div>
    <div class="mf-focus-pin" hidden><i class="mf-focus-ring"></i><span class="mf-focus-tag"><b data-read="pin-label"></b><small data-read="pin-dist"></small></span></div>
    <div class="mf-cinema-bar top"></div>
    <div class="mf-cinema-bar bot"></div>
    <button type="button" class="mf-pano-bar" data-cmd="panorama-exit" hidden>✕ 退出高空全景 · P / Esc</button>
    <header class="mf-top-bar" hidden>
      <div class="mf-title-block">
        <span class="mf-title-kicker" data-read="kicker">${escHtml(pack.shortName)} · ${Math.round(pack.summitAltM).toLocaleString()} m</span>
        <h1 class="mf-title-main" data-read="act-title">${escHtml(pack.acts?.[0]?.title || pack.name)}</h1>
        <div class="mf-title-sub">
          <span data-read="alt">${Math.round(pack.baseAltM).toLocaleString()} m</span>
          <span data-read="wonders">0/${pack.wonders?.length || 0} 风物</span>
          <span data-read="goal"></span>
        </div>
      </div>
      <div class="mf-top-actions">
        <button type="button" class="mf-icon-btn" data-cmd="scan" title="地形扫描 (Q)">扫描</button>
        <button type="button" class="mf-icon-btn" data-cmd="chapters" title="章节与速降 (M)">章节与速降</button>
        <button type="button" class="mf-icon-btn" data-cmd="journal" title="风物志 (J)">风物志</button>
        <button type="button" class="mf-icon-btn" data-cmd="pause" title="菜单 (Esc)">菜单</button>
      </div>
    </header>
    <aside class="mf-wonder-sheet" aria-live="polite" hidden></aside>
    <div class="mf-photo-lightbox" hidden><figure><img alt="" /><figcaption></figcaption></figure></div>
    <div class="mf-descent-pill" hidden>
      <div><strong data-read="d-speed">0</strong> <span>km/h</span></div>
      <em class="mf-descent-tag" data-read="d-tag">自由滑行</em>
      <em class="mf-flow-badge" data-read="d-flow">×1 FLOW</em>
      <div><strong data-read="d-alt">0</strong> <span>m</span></div>
      <div data-read="d-extra"></div>
    </div>
    <div class="mf-stick" hidden><span></span></div>
    <div class="mf-descent-touch" hidden>
      <button type="button" class="mf-touch-btn" data-dact="jump">起跳</button>
      <button type="button" class="mf-touch-btn" data-dact="tuck">按住俯冲</button>
      <button type="button" class="mf-touch-btn" data-dact="switch-glide">空中开伞</button>
      <button type="button" class="mf-touch-btn" data-dact="restart">重置起点</button>
    </div>
    <button type="button" class="mf-whisper" data-cmd="whisper" hidden></button>
    <div class="mf-survival-bar" hidden>
      <button type="button" class="mf-surv-btn" data-cmd="brace-toggle" data-read="surv-brace">C · 伏低抗风</button>
      <button type="button" class="mf-surv-btn" data-cmd="use-thermos" data-read="surv-thermos">热茶 ×3</button>
    </div>
    <div class="mf-shell-keys" hidden>WASD 移动 · 拖动环视 · Q 扫描 · P 全景 · O 拍照</div>
    <div class="mf-summit-dock" hidden>
      <span class="mf-dock-eyebrow">${Math.round(pack.summitAltM).toLocaleString()} m · ${escHtml(pack.summitCeremony?.eyebrow || `${pack.shortName}最高峰`)}</span>
      <div class="mf-dock-row">
        <button type="button" class="mf-dock-btn is-primary" data-start-descent="glide">滑翔伞飞降</button>
        <button type="button" class="mf-dock-btn is-release" data-start-descent="ski">滑雪速降</button>
      </div>
      <div class="mf-dock-links">
        <button type="button" class="mf-dock-link" data-cmd="open-flag">刻下旗语</button>
        <span class="mf-dock-dot" aria-hidden="true">·</span>
        <button type="button" class="mf-dock-link" data-cmd="poster">纪念海报</button>
      </div>
    </div>
    <div class="mf-now-playing" hidden>
      <small>♪ NOW PLAYING</small>
      <strong data-read="np-title"></strong>
      <span>${escHtml(pack.name)} · ${Math.round(pack.summitAltM).toLocaleString()} m</span>
    </div>
    <div class="mf-radio" hidden><small data-read="radio-spk"></small><p data-read="radio-txt"></p></div>
    <div class="mf-toast" role="status" hidden></div>
    <div class="mf-crest-card" hidden>
      <h2 data-read="crest-title"></h2>
      <p data-read="crest-sub"></p>
      <span data-read="crest-track"></span>
    </div>
    <div class="mf-opening" hidden>
      <div class="mf-opening-inner">
        <span>${escHtml(pack.subtitleEn || pack.regionLabel || '1:1 REAL-SCALE MOUNTAIN EXPEDITION')}</span>
        <h1>${escHtml(pack.name)}</h1>
        <p>${escHtml(pack.openingTagline || '')}</p>
      </div>
    </div>
    <div class="mf-gaze-bar" hidden>
      <label class="mf-gaze-slider">
        <span>时刻 <b data-read="gaze-time">07:30</b></span>
        <input type="range" data-gaze-solar min="0" max="23.9" step="0.1" value="7.5" />
      </label>
      <label class="mf-gaze-slider">
        <span>焦段 <b data-read="gaze-fov">50°</b></span>
        <input type="range" data-gaze-fov min="24" max="80" step="1" value="50" />
      </label>
      <button type="button" class="mf-btn-secondary" data-cmd="gaze-wide">广角</button>
      <button type="button" class="mf-btn-secondary" data-cmd="gaze-std">标准</button>
      <button type="button" class="mf-btn-secondary" data-cmd="gaze-tele">长焦</button>
      <button type="button" class="mf-btn-secondary" data-cmd="gaze-weather" data-read="gaze-weather">天气</button>
      <button type="button" class="mf-btn-secondary" data-cmd="gaze-hide">隐显人物</button>
      <button type="button" class="mf-btn-secondary" data-cmd="poster">纪念明信片</button>
      <button type="button" class="mf-btn-secondary" data-cmd="gaze-exit">退出观景</button>
    </div>
    <div class="mf-modal-backdrop" hidden><div class="mf-modal"></div></div>
    <div class="mf-loading">
      <div>
        <span style="font-size:11px;letter-spacing:.2em;color:#e8c783">${escHtml(pack.name)} · ${Math.round(pack.summitAltM).toLocaleString()} m</span>
        <h2 style="margin:8px 0 0;font:600 24px/1.25 'Songti SC',Georgia,serif">${escHtml(pack.shortName)} 1:1 实景引擎</h2>
        <div class="mf-load-bar"><i></i></div>
        <p data-read="load-status" style="font-size:13px;color:rgba(246,243,236,.72);margin:0">正在载入实测地形与 PBR 模型…</p>
      </div>
    </div>
  `;

  const $ = (q) => root.querySelector(q);
  const horizonLayer = $('.mf-horizon-layer');
  const panoBar = $('.mf-pano-bar');
  const topBar = $('.mf-top-bar');
  const stick = $('.mf-stick');
  const descentPill = $('.mf-descent-pill');
  const descentTouch = $('.mf-descent-touch');
  const whisperEl = $('.mf-whisper');
  const survivalBarEl = $('.mf-survival-bar');
  const survBraceBtn = $('[data-read="surv-brace"]');
  const survThermosBtn = $('[data-read="surv-thermos"]');
  const shellKeysEl = $('.mf-shell-keys');
  const summitDockEl = $('.mf-summit-dock');
  const nowPlayingEl = $('.mf-now-playing');
  const radioEl = $('.mf-radio');
  const toastEl = $('.mf-toast');
  const crestEl = $('.mf-crest-card');
  const openingEl = $('.mf-opening');
  const gazeBar = $('.mf-gaze-bar');
  const gazeSolarInput = $('[data-gaze-solar]');
  const gazeFovInput = $('[data-gaze-fov]');
  const modalBackdrop = $('.mf-modal-backdrop');
  const modalBox = $('.mf-modal');
  const loadingEl = $('.mf-loading');
  const wonderSheetEl = $('.mf-wonder-sheet');
  const focusPinEl = $('.mf-focus-pin');
  const pinLabelEl = $('[data-read="pin-label"]');
  const pinDistEl = $('[data-read="pin-dist"]');
  const lightboxEl = $('.mf-photo-lightbox');

  // Pre-build reusable DOM nodes for 3D distant & panorama landmark callouts
  const horizonNodes = new Map();
  for (const lm of [...(pack.distantLandmarks || []), ...(pack.panoramaLandmarks || [])]) {
    if (!lm?.id || horizonNodes.has(lm.id)) continue;
    const el = document.createElement('div');
    el.className = 'mf-horizon-label';
    el.innerHTML = `<strong>${escHtml(lm.name)}</strong>${lm.elevLabel ? `<span>${escHtml(lm.elevLabel)}</span>` : ''}<i></i>`;
    horizonLayer.append(el);
    horizonNodes.set(lm.id, el);
  }

  let toastTimer = 0;
  let activeModal = null;
  let activeWonderId = null;
  let lastWhisperAction = null;

  function resolveWonderPhotoUrl(wonder) {
    if (!wonder) return '';
    if (wonder.photoUrl) return wonder.photoUrl;
    if (pack.wonderPhotoBase && wonder.id) {
      return `${pack.wonderPhotoBase.replace(/\/$/, '')}/${wonder.id}.webp`;
    }
    if (pack.id && wonder.id) {
      return `./assets/mountains/${pack.id}/wonders/${wonder.id}.webp`;
    }
    return '';
  }

  function isTouchDevice() {
    return typeof matchMedia === 'function' && (matchMedia('(pointer:coarse)').matches || matchMedia('(max-width:760px)').matches);
  }

  function localizeTouchCopy(str) {
    const s = String(str ?? '');
    if (!isTouchDevice()) return s;
    return s
      .replace(/按住\s*C\s*伏低重心/g, '轻触右侧「伏低抗风」稳住重心')
      .replace(/按\s*C\s*伏低重心/g, '轻触右侧「伏低抗风」稳住重心')
      .replace(/按住\s*C\s*蹲伏稳姿/g, '轻触伏低抗风稳姿')
      .replace(/按\s*Q\s*扫描/g, '轻触「扫描方位」')
      .replace(/点击「扫描」/g, '轻触「扫描方位」')
      .replace(/按\s*E\s*即可空中开伞/g, '轻触「空中开伞」即可')
      .replace(/按住?\s*[ECBQ]\s*/g, '轻触')
      .replace(/WASD刻滑\s*\/\s*空格起跳\s*\/\s*E空中开伞/g, '摇杆刻滑 / 右键起跳 / 腾空点开伞')
      .replace(/A\/D盘旋\s*\/\s*W俯冲\s*\/\s*S拉刹/g, '摇杆盘旋 / 右键俯冲与拉刹')
      .replace(/\s*·\s*P\s*\/\s*Esc/g, '');
  }

  function showToast(text, ms = 3200) {
    toastEl.textContent = localizeTouchCopy(text);
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, ms);
  }

  function setLoading(visible, statusText = '') {
    loadingEl.hidden = !visible;
    if (statusText) $('[data-read="load-status"]').textContent = statusText;
    if (!visible) {
      topBar.hidden = false;
      stick.hidden = false;
    }
  }

  function playOpeningTitle() {
    openingEl.hidden = false;
    openingEl.classList.remove('is-fading');
    setTimeout(() => openingEl.classList.add('is-fading'), 2200);
    setTimeout(() => { openingEl.hidden = true; }, 3200);
  }

  function closeLightbox() {
    if (lightboxEl) lightboxEl.hidden = true;
  }

  function openLightbox(src, caption = '') {
    if (!lightboxEl || !src) return;
    const img = lightboxEl.querySelector('img');
    const cap = lightboxEl.querySelector('figcaption');
    if (img) {
      img.src = src;
      img.alt = caption || '实景参考照片';
    }
    if (cap) cap.textContent = caption || '';
    lightboxEl.hidden = false;
  }

  function closeWonderSheet() {
    activeWonderId = null;
    if (wonderSheetEl) {
      wonderSheetEl.hidden = true;
      wonderSheetEl.innerHTML = '';
    }
    if (focusPinEl) focusPinEl.hidden = true;
    closeLightbox();
    root.classList.remove('is-wonder-focus');
  }

  function updateFocusPin({ visible, sx = 0, sy = 0, label = '', distLabel = '' } = {}) {
    if (!focusPinEl) return;
    if (!visible || !activeWonderId) {
      focusPinEl.hidden = true;
      return;
    }
    focusPinEl.hidden = false;
    focusPinEl.style.left = `${Math.round(sx)}px`;
    focusPinEl.style.top = `${Math.round(sy)}px`;
    if (pinLabelEl) pinLabelEl.textContent = label || '';
    if (pinDistEl) pinDistEl.textContent = distLabel ? `· ${distLabel}` : '';
  }

  function closeModal() {
    activeModal = null;
    modalBackdrop.hidden = true;
    modalBox.classList.remove('is-wide');
    modalBox.innerHTML = '';
  }

  function openModal(kind, html) {
    closeWonderSheet();
    activeModal = kind;
    modalBox.classList.toggle('is-wide', kind === 'chapters' || kind === 'journal');
    modalBox.innerHTML = html;
    modalBackdrop.hidden = false;
  }

  function openPauseMenu(ctx) {
    const tr = ctx.currentTrack;
    const bgmLabel = `${shortTrackTitle(tr?.title)} · 换一首`;
    const touch = isTouchDevice();
    const html = `
      <div class="mf-modal-head">
        <div>
          <span>${escHtml(pack.name)} · ${Math.round(ctx.altM || pack.baseAltM).toLocaleString()} m</span>
          <h2>在这里停一会儿</h2>
        </div>
        <button type="button" class="mf-close-btn" data-cmd="resume">关闭</button>
      </div>
      <button type="button" class="mf-btn-primary" data-cmd="resume">继续探索 →</button>
      <button type="button" class="mf-row" data-cmd="next-track">
        <span class="mf-row-label">♪ 背景配乐</span>
        <span class="mf-row-val" data-read="bgm-track">${escHtml(bgmLabel)}</span>
      </button>
      <button type="button" class="mf-row" data-cmd="toggle-mute">
        <span class="mf-row-label">环境与音乐声音</span>
        <span class="mf-row-val">${ctx.muted ? '已静音' : '开启中'}</span>
      </button>
      <button type="button" class="mf-row" data-cmd="chapters">
        <span class="mf-row-label">章节传送 · 4条自由式速降</span>
        <span class="mf-row-val">打开 ↗</span>
      </button>
      <button type="button" class="mf-row" data-cmd="cycle-lighting">
        <span class="mf-row-label">时刻与光影</span>
        <span class="mf-row-val">${escHtml(ctx.lightingLabel || '晨曦')}</span>
      </button>
      <button type="button" class="mf-row" data-cmd="cycle-weather">
        <span class="mf-row-label">山岳天气</span>
        <span class="mf-row-val">${escHtml(ctx.weatherLabel || '云海翻涌')}</span>
      </button>
      <button type="button" class="mf-row" data-cmd="toggle-mode">
        <span class="mf-row-label">路线节奏模式</span>
        <span class="mf-row-val">${ctx.ascentMode === 'realistic' ? '1:1 全程实走' : '5幕精选飞越'}</span>
      </button>
      <button type="button" class="mf-row" data-cmd="toggle-panorama">
        <span class="mf-row-label">高空全景俯瞰</span>
        <span class="mf-row-val">${ctx.panoramaMode ? (touch ? '退出全景' : '退出全景 (P)') : (touch ? '进入 ›' : 'P 键')}</span>
      </button>
      <button type="button" class="mf-row" data-cmd="gaze-enter">
        <span class="mf-row-label">观景拍照与明信片</span>
        <span class="mf-row-val">${touch ? '进入 ›' : 'O 键'}</span>
      </button>
      <button type="button" class="mf-row" data-cmd="poster">
        <span class="mf-row-label">生成远征纪念海报</span>
        <span class="mf-row-val">1:1 剖面 ↗</span>
      </button>
      <button type="button" class="mf-row" data-cmd="cycle-quality">
        <span class="mf-row-label">画面清晰度与帧率</span>
        <span class="mf-row-val">${escHtml(ctx.qualityLabel || '自动适配')}</span>
      </button>
      <button type="button" class="mf-row" data-cmd="toggle-fpv">
        <span class="mf-row-label">视角切换</span>
        <span class="mf-row-val">${ctx.fpv ? '第一人称' : '第三人称'}</span>
      </button>
      <button type="button" class="mf-row" data-cmd="use-thermos">
        <span class="mf-row-label">热茶补给 (恢复体力体温)</span>
        <span class="mf-row-val">剩余 ${ctx.thermosCharges ?? 3} 次</span>
      </button>
      ${ctx.descentMode !== 'walk' ? `<button type="button" class="mf-row" data-cmd="exit-descent"><span class="mf-row-label">收起雪板/翼伞 · 恢复步行</span><span class="mf-row-val">步行</span></button>` : ''}
      <button type="button" class="mf-row" data-cmd="exit-scene">
        <span class="mf-row-label">${escHtml(ctx.returnLabel || '返回寰行首页')}</span>
        <span class="mf-row-val">离开</span>
      </button>
      ${touch ? '' : `<div class="mf-hotkey-hint">WASD 移动 · Shift 疾走 · Q 扫描 · E 探索/开伞 · C 抗风 · B ${escHtml(pack.cairnLabel || '垒石路标')} · J 风物志 · M 章节速降 · V 视角 · O 拍照 · N 切歌 · R 重置</div>`}
    `;
    openModal('pause', html);
  }

  function openChaptersModal({ acts, freerideLines, currentActId, tab = 'acts' }) {
    const actsHtml = `<div class="mf-chapters-grid">` + acts.map((a) => `
      <div class="mf-card-item">
        <div>
          <small>${escHtml(a.zone || a.dayLabel || '')} · ${escHtml(a.elevLabel)}</small>
          <strong>${escHtml(a.title)}${a.id === currentActId ? ' (当前)' : ''}</strong>
          <p>${escHtml(a.summary || a.objective || a.theme)}</p>
        </div>
        <div style="margin-top:6px"><button type="button" class="mf-btn-secondary" data-jump-act="${escHtml(a.id)}">传送至此幕</button></div>
      </div>
    `).join('') + `
      <div class="mf-card-item is-span-full">
        <div>
          <small>${escHtml(pack.summitCeremony?.eyebrow || `${pack.shortName}最高峰`)} · ${Math.round(pack.summitAltM).toLocaleString()} m</small>
          <strong>直达顶峰 · 立旗与速降出发点</strong>
        </div>
        <div style="margin-top:7px;display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="mf-btn-secondary" data-jump-act="summit">传送至顶峰</button>
          <button type="button" class="mf-btn-secondary" data-start-descent="ski">顶峰滑雪速降</button>
          <button type="button" class="mf-btn-secondary" data-start-descent="glide">顶峰翼伞飞降</button>
        </div>
      </div>
    </div>`;
    const linesHtml = (freerideLines || []).map((l) => `
      <div class="mf-card-item is-compact">
        <div class="mf-card-body">
          <small>${l.mode === 'glide' ? '翼伞飞降路线' : '高山滑雪路线'} · 金牌 ${l.goldScore} 分</small>
          <strong>${escHtml(l.name)}</strong>
          <p>${escHtml(l.subtitle)}</p>
        </div>
        <button type="button" class="mf-btn-secondary" data-start-line="${escHtml(l.id)}">出发 →</button>
      </div>
    `).join('');

    openModal('chapters', `
      <div class="mf-modal-head">
        <div>
          <span>${escHtml(pack.name)} · 行程与速降</span>
          <h2>章节传送与自由式速降</h2>
        </div>
        <button type="button" class="mf-close-btn" data-cmd="resume">关闭</button>
      </div>
      <div class="mf-tab-bar">
        <button type="button" class="mf-tab ${tab === 'acts' ? 'is-active' : ''}" data-ch-tab="acts">5 幕攀登章节</button>
        <button type="button" class="mf-tab ${tab === 'descent' ? 'is-active' : ''}" data-ch-tab="descent">4 条自由式速降</button>
      </div>
      <div>${tab === 'descent' ? linesHtml : actsHtml}</div>
    `);
  }

  function openJournalModal(wonders, filterCat = 'all') {
    const disc = wonders.filter((w) => w.discovered).length;
    const filtered = filterCat === 'all' ? wonders : wonders.filter((w) => w.category === filterCat);
    const touch = isTouchDevice();
    const scanCopy = touch ? '点击上方「扫描方位」可感应附近坐标。' : '按 Q 扫描可感应方位。';
    const tabs = [
      ['all', touch ? `全部 ${disc}/${wonders.length}` : `全部 (${disc}/${wonders.length})`],
      ['vista', '观景'],
      ['relic', '遗迹'],
      ['ecology', '生态'],
      ['human', '人情'],
      ['hazard', '警示'],
    ];
    // Bespoke spoiler-free environmental riddles with exact matching surveyed altitudes!
    const makeMysteryClue = (w) => {
      const altTxt = `${Math.round(w.y).toLocaleString()} m`;
      const bespoke = w.clue || w.hint;
      if (bespoke) {
        return `${bespoke}（约 ${altTxt} · ${scanCopy}）`;
      }
      const sideCue = (w.sideM || 0) > 3 ? '山道右侧' : (w.sideM || 0) < -3 ? '山道左侧' : '山道沿线';
      const catHint = CATEGORY_CLUES[w.category] || '沿山道留意路标与异动';
      return `方位线索 · 海拔 ${altTxt}（${sideCue}）：${catHint}。${scanCopy}`;
    };
    openModal('journal', `
      <div class="mf-modal-head">
        <div>
          <span>山岳风物志 · 已探索 ${disc}/${wonders.length}</span>
          <h2>${escHtml(pack.shortName)}探索手记</h2>
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-shrink:0">
          ${touch ? `<button type="button" class="mf-close-btn" style="border-color:rgba(244,218,168,.46);color:#f6deb0" data-cmd="scan">扫描方位</button>` : ''}
          <button type="button" class="mf-close-btn" data-cmd="resume">关闭</button>
        </div>
      </div>
      <div class="mf-journal-tabs">
        ${tabs.map(([k, lbl]) => `<button type="button" class="mf-tab ${filterCat === k ? 'is-active' : ''}" data-j-tab="${k}">${lbl}</button>`).join('')}
      </div>
      <div class="mf-journal-grid">
        ${filtered.map((w) => {
          const photoUrl = w.discovered ? resolveWonderPhotoUrl(w) : '';
          return `
          <div class="mf-card-item" style="opacity:${w.discovered ? 1 : 0.78}">
            <div class="mf-journal-card">
              ${photoUrl ? `<img class="mf-journal-thumb" src="${escHtml(photoUrl)}" alt="${escHtml(w.title)}" loading="lazy" onerror="this.style.display='none'" />` : ''}
              <div class="mf-journal-body">
                <small>${escHtml(CATEGORY_LABELS[w.category] || w.category)} · ${Math.round(w.y).toLocaleString()} m · ${w.discovered ? '已收录' : '待探访'}</small>
                <strong>${escHtml(w.discovered ? w.title : '「未发现风物 · 待探索」')}</strong>
                <p>${escHtml(w.discovered ? localizeTouchCopy(w.story) : makeMysteryClue(w))}</p>
                ${w.discovered ? `<button type="button" class="mf-journal-focus-btn" data-focus-wonder="${escHtml(w.id)}">◎ 镜头对准实景</button>` : ''}
              </div>
            </div>
          </div>`;
        }).join('')}
      </div>
    `);
  }

  function openWonderCard(wonder, opts = {}) {
    if (!wonder || !wonderSheetEl) return;
    closeModal();
    activeWonderId = wonder.id || '__wonder__';
    const photoUrl = resolveWonderPhotoUrl(wonder);
    const caption = wonder.photoCaption || `${wonder.title} · 实景参考`;
    const badgeText = opts.focusBadge
      || (opts.isFarVista ? `◎ 镜头已对准远景方位${opts.distLabel ? ` · ${opts.distLabel}` : ''}` : `◎ 镜头已对准实景目标${opts.distLabel ? ` · ${opts.distLabel}` : ''}`);
    const touch = isTouchDevice();
    wonderSheetEl.innerHTML = `
      <div class="mf-focus-badge">${escHtml(badgeText)}</div>
      <div class="mf-modal-head" style="margin-bottom:8px">
        <div>
          <span>${escHtml(CATEGORY_LABELS[wonder.category] || '风物志')} · ${Math.round(wonder.y).toLocaleString()} m</span>
          <h2>${escHtml(wonder.title)}</h2>
        </div>
        <button type="button" class="mf-close-btn" data-cmd="wonder-close">返回攀登</button>
      </div>
      ${photoUrl ? `
        <div class="mf-wonder-photo-wrap" data-lightbox-src="${escHtml(photoUrl)}" data-lightbox-cap="${escHtml(caption)}">
          <img class="mf-wonder-photo" src="${escHtml(photoUrl)}" alt="${escHtml(wonder.title)}" onerror="this.closest('.mf-wonder-photo-wrap').style.display='none'" />
          <div class="mf-wonder-photo-cap">
            <span>${escHtml(caption)}</span>
            <span class="mf-wonder-photo-zoom">点击放大 ↗</span>
          </div>
        </div>
      ` : ''}
      <p class="mf-wonder-story">${escHtml(localizeTouchCopy(wonder.story))}</p>
      ${wonder.summary ? `<div class="mf-wonder-note"><small>现场笔记</small><p>${escHtml(localizeTouchCopy(wonder.summary))}</p></div>` : ''}
      <div class="mf-wonder-foot">
        <button type="button" class="mf-btn-primary" style="margin-bottom:0" data-cmd="wonder-close">收起手记 · 继续攀登</button>
      </div>
      <div class="mf-wonder-hint">${touch ? '拖动屏幕可环视目标 · 轻触上方返回攀登' : '拖动鼠标可围绕实景目标环视 · 按 E / Esc / WASD 随时继续攀登'}</div>
    `;
    wonderSheetEl.hidden = false;
    root.classList.add('is-wonder-focus');
  }

  function openSummitFlagModal(existingFlag) {
    const templates = pack.summitCeremony?.templates || [
      '云海在脚下翻涌，终见日出御来光！',
      `一步一息登临${pack.shortName}最高峰 ${Math.round(pack.summitAltM).toLocaleString()}m。`,
      '向所有同行夜攀的山友致敬！',
      '登顶不是终点，现在滑雪冲下火山粉雪碗！',
    ];
    openModal('summit-flag', `
      <div class="mf-modal-head">
        <div>
          <span>登顶仪式 · ${Math.round(pack.summitAltM).toLocaleString()} m</span>
          <h2>${escHtml(pack.summitCeremony?.modalTitle || '剑峰立旗与绘马题字')}</h2>
        </div>
        <button type="button" class="mf-close-btn" data-cmd="resume">稍后</button>
      </div>
      <p style="font-size:13px;color:rgba(246,243,236,.78);margin:0 0 10px">在最高峰刻下你的登顶寄语，它将迎风飘扬在峰顶，并印入你的专属远征明信片。</p>
      <input type="text" class="mf-input" data-flag-input maxlength="44" value="${escHtml(existingFlag?.inscription || templates[0])}" placeholder="输入你的登顶寄语…" />
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">
        ${templates.map((t) => `<button type="button" class="mf-btn-secondary" style="font-size:11px;padding:6px 9px" data-flag-tpl="${escHtml(t)}">${escHtml(t.slice(0, 12))}…</button>`).join('')}
      </div>
      <button type="button" class="mf-btn-primary" data-cmd="submit-flag">立旗留念并解锁明信片</button>
      <div style="display:flex;gap:8px;margin-top:4px">
        <button type="button" class="mf-btn-secondary" style="flex:1" data-start-descent="ski">从顶峰滑雪速降</button>
        <button type="button" class="mf-btn-secondary" style="flex:1" data-start-descent="glide">从顶峰翼伞飞降</button>
      </div>
    `);
  }

  function openPosterModal({ snapshotUrl, ascState, liveAltM = null }) {
    const W = 960;
    const H = 680;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0d121a';
    ctx.fillRect(0, 0, W, H);

    const acts = pack.acts || [];
    const baseAlt = pack.baseAltM || 2295;
    const sumAlt = pack.summitAltM || 3776;
    const curAlt = Math.round(liveAltM ?? (ascState?.atSummit ? sumAlt : baseAlt));
    const displayAlt = ascState?.atSummit ? Math.round(sumAlt) : curAlt;

    const drawMeta = () => {
      // Bottom editorial card background gradient over bottom half of photo
      const grad = ctx.createLinearGradient(0, 260, 0, H);
      grad.addColorStop(0, 'rgba(9,13,20,0.0)');
      grad.addColorStop(0.32, 'rgba(9,13,20,0.82)');
      grad.addColorStop(0.55, 'rgba(11,15,23,0.97)');
      grad.addColorStop(1, 'rgba(11,15,23,0.99)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 250, W, H - 250);

      // Gold National-Geo outer frame
      ctx.strokeStyle = 'rgba(232,199,131,0.52)';
      ctx.lineWidth = 2;
      ctx.strokeRect(20, 20, W - 40, H - 40);

      // Header metadata
      ctx.textAlign = 'left';
      ctx.fillStyle = '#e8c783';
      ctx.font = '600 14px system-ui, sans-serif';
      ctx.fillText(`MOCKLIFE · ${String(pack.subtitleEn || pack.id).toUpperCase()}`, 44, 344);

      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(246,243,236,0.75)';
      ctx.font = '600 13px system-ui, sans-serif';
      const latS = pack.geo?.lat ? `${pack.geo.lat.toFixed(4)}°N` : '';
      const lonS = pack.geo?.lon ? `${pack.geo.lon.toFixed(4)}°E` : '';
      ctx.fillText(`${latS} ${lonS}  ·  ${ascState?.atSummit ? 'SUMMITTED' : 'EXPEDITION'}`, W - 44, 344);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#faf6ec';
      ctx.font = '700 36px "Songti SC", Georgia, serif';
      ctx.fillText(`${pack.name} · ${displayAlt.toLocaleString()} m`, 44, 390);

      // 1:1 Golden Elevation Profile Chart (Everest Poster Parity!)
      const chartX = 44, chartY = 414, chartW = W - 88, chartH = 128;
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(chartX, chartY, chartW, chartH, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#e8c783';
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillText(`1:1 实测海拔剖面 (${Math.round(baseAlt).toLocaleString()}m → ${Math.round(sumAlt).toLocaleString()}m)`, chartX + 14, chartY + 22);

      // Build profile nodes from pack.acts + summit
      const profilePts = acts.map((a, idx) => {
        const parsedAlt = parseInt(String(a.elevLabel || '').replace(/[^\d]/g, ''), 10);
        const yAlt = Number.isFinite(parsedAlt) ? parsedAlt : baseAlt + ((sumAlt - baseAlt) * idx) / Math.max(1, acts.length);
        const shortLbl = String(a.shortTitle || a.title).split('·')[0].trim();
        return { label: shortLbl, alt: yAlt };
      });
      if (!profilePts.length || profilePts.at(-1).alt < sumAlt - 15) {
        profilePts.push({ label: '顶峰', alt: sumAlt });
      }
      const pLeft = chartX + 42;
      const pRight = chartX + chartW - 110;
      const pTop = chartY + 38;
      const pBot = chartY + chartH - 28;
      const coords = profilePts.map((pt, i) => {
        const u = i / Math.max(1, profilePts.length - 1);
        const v = (pt.alt - baseAlt) / Math.max(100, sumAlt - baseAlt);
        return {
          x: pLeft + u * (pRight - pLeft),
          y: pBot - Math.max(0, Math.min(1, v)) * (pBot - pTop),
          ...pt,
        };
      });

      // Shaded golden area under elevation curve
      const areaGrad = ctx.createLinearGradient(0, pTop, 0, pBot);
      areaGrad.addColorStop(0, 'rgba(238,200,122,0.34)');
      areaGrad.addColorStop(1, 'rgba(238,200,122,0.02)');
      ctx.fillStyle = areaGrad;
      ctx.beginPath();
      ctx.moveTo(coords[0].x, pBot);
      for (const c of coords) ctx.lineTo(c.x, c.y);
      ctx.lineTo(coords.at(-1).x, pBot);
      ctx.closePath();
      ctx.fill();

      // Glowing ascent line
      ctx.strokeStyle = '#f2d28b';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      coords.forEach((c, i) => (i === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y)));
      ctx.stroke();

      // Dashed descent arc from summit back to base
      const lastC = coords.at(-1);
      const returnX = chartX + chartW - 36;
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = 'rgba(128,206,232,0.58)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(lastC.x, lastC.y);
      ctx.quadraticCurveTo((lastC.x + returnX) * 0.52, lastC.y + 8, returnX, pBot);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = 'rgba(155,215,235,0.75)';
      ctx.font = '500 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('速降归营', returnX, pBot + 16);

      // Draw waypoint dots & labels
      const activeIdx = ascState?.atSummit ? coords.length - 1 : Math.min(coords.length - 1, ascState?.actIdx ?? 0);
      coords.forEach((c, i) => {
        const reached = i <= activeIdx;
        ctx.fillStyle = i === activeIdx ? '#fff8e0' : reached ? '#e8c783' : 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.arc(c.x, c.y, i === activeIdx ? 5.2 : 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = reached ? 'rgba(246,243,236,0.88)' : 'rgba(246,243,236,0.52)';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(c.label, c.x, pBot + 16);
      });

      // Poetic inscription / quote block
      let insc = String(ascState?.summitFlag?.inscription || pack.openingTagline || '');
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(246,243,236,0.92)';
      ctx.font = '400 17px system-ui, sans-serif';
      while (insc.length > 6 && ctx.measureText(`「${insc}」`).width > W - 110) {
        insc = insc.slice(0, -2) + '…';
      }
      ctx.fillStyle = '#e8c783';
      ctx.fillRect(44, 560, 3, 28);
      ctx.fillStyle = 'rgba(248,244,234,0.94)';
      ctx.fillText(`「${insc}」`, 58, 580);

      // Footer line: region + stats + date
      ctx.fillStyle = 'rgba(246,243,236,0.62)';
      ctx.font = '500 14px system-ui, sans-serif';
      ctx.fillText(pack.regionLabel || pack.name, 44, 628);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#e8c783';
      ctx.font = '600 15px system-ui, sans-serif';
      ctx.fillText(
        `风物 ${ascState?.wondersDiscovered ?? 0}/${ascState?.wondersTotal ?? 0}  ·  徒步 ${ascState?.totalWalkedM ?? 0}m  ·  ${formatDurationMMSS(ascState?.elapsedSec)}  ·  ${new Date().toISOString().slice(0, 10)}`,
        W - 44,
        628
      );

      const dataUrl = canvas.toDataURL('image/png');
      openModal('poster', `
        <div class="mf-modal-head">
          <div>
            <span>远征纪念海报 · 1:1 海拔剖面</span>
            <h2>${escHtml(pack.shortName)}实景明信片</h2>
          </div>
          <button type="button" class="mf-close-btn" data-cmd="resume">关闭</button>
        </div>
        <img class="mf-poster-preview" src="${dataUrl}" alt="${escHtml(pack.name)} 纪念明信片" />
        <div class="mf-poster-stats">
          <div class="mf-poster-stat"><small>当前海拔</small><strong>${displayAlt.toLocaleString()} m</strong></div>
          <div class="mf-poster-stat"><small>风物探索</small><strong>${ascState?.wondersDiscovered ?? 0}/${ascState?.wondersTotal ?? 0}</strong></div>
          <div class="mf-poster-stat"><small>徒步里程</small><strong>${ascState?.totalWalkedM ?? 0} m</strong></div>
          <div class="mf-poster-stat"><small>攀登耗时</small><strong>${formatDurationMMSS(ascState?.elapsedSec)}</strong></div>
        </div>
        <a class="mf-btn-primary" style="display:block;text-align:center;text-decoration:none" download="${escHtml(pack.id)}-postcard.png" href="${dataUrl}">保存高清 PNG 纪念海报</a>
      `);
    };

    if (snapshotUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, W, 420);
        drawMeta();
      };
      img.onerror = drawMeta;
      img.src = snapshotUrl;
    } else {
      drawMeta();
    }
  }

  function syncBgmLabel(tr) {
    const el = modalBox.querySelector('[data-read="bgm-track"]');
    if (el && tr?.title) el.textContent = `${shortTrackTitle(tr.title)} · 换一首`;
    const np = $('[data-read="np-title"]');
    if (np && tr?.title) np.textContent = tr.title;
  }

  function updateHorizonLabels(projected = [], { hidden = false } = {}) {
    if (hidden || activeModal || !loadingEl.hidden) {
      for (const el of horizonNodes.values()) el.classList.remove('is-vis');
      return;
    }
    for (const [id, el] of horizonNodes.entries()) {
      const item = projected.find((p) => p.id === id);
      if (item && item.visible) {
        el.style.left = `${item.x.toFixed(1)}px`;
        el.style.top = `${item.y.toFixed(1)}px`;
        el.classList.add('is-vis');
      } else {
        el.classList.remove('is-vis');
      }
    }
  }

  function updateHud({
    ascState,
    descentMode = 'walk',
    descentTel = null,
    freerideState = null,
    altM = 0,
    gazeMode = false,
    panoramaMode = false,
    solarHour = null,
    gazeFov = null,
    weatherLabel = null,
    currentTrack = null,
  }) {
    const isCinema = Boolean(ascState?.crest?.active || ascState?.flyover?.active);
    const inDescent = descentMode !== 'walk';
    const isPano = Boolean(panoramaMode && !gazeMode && !isCinema && !activeModal && loadingEl.hidden);
    // Strict Summit Dock Gate: ONLY shown when actually standing at Kengamine Peak (atSummit === true)!
    const showSummitDock = Boolean(
      ascState?.atSummit && !inDescent && !gazeMode && !isPano && !isCinema && !activeModal && loadingEl.hidden
    );

    root.classList.toggle('is-cinema', isCinema);
    root.classList.toggle('is-descent', inDescent);
    root.classList.toggle('is-gaze', Boolean(gazeMode));
    root.classList.toggle('is-panorama', isPano);
    root.classList.toggle('has-summit-dock', showSummitDock);

    const touchNow = isTouchDevice();
    if (horizonLayer) horizonLayer.hidden = Boolean(gazeMode || inDescent || isCinema || activeModal || !loadingEl.hidden);
    if (panoBar) {
      panoBar.hidden = !isPano;
      panoBar.textContent = touchNow ? '✕ 退出高空全景' : '✕ 退出高空全景 · P / Esc';
    }
    gazeBar.hidden = !gazeMode;
    topBar.hidden = gazeMode || isPano || isCinema || !loadingEl.hidden;
    stick.hidden = gazeMode || isPano || isCinema || !loadingEl.hidden;
    summitDockEl.hidden = !showSummitDock;
    nowPlayingEl.hidden = !(showSummitDock && currentTrack?.title);
    if (currentTrack?.title) {
      const np = $('[data-read="np-title"]');
      if (np) np.textContent = currentTrack.title;
    }

    if (gazeMode) {
      if (Number.isFinite(solarHour)) {
        $('[data-read="gaze-time"]').textContent = formatSolarClock(solarHour);
        if (document.activeElement !== gazeSolarInput) gazeSolarInput.value = String(Number(solarHour).toFixed(1));
      }
      if (Number.isFinite(gazeFov)) {
        $('[data-read="gaze-fov"]').textContent = `${Math.round(gazeFov)}°`;
        if (document.activeElement !== gazeFovInput) gazeFovInput.value = String(Math.round(gazeFov));
      }
      if (weatherLabel) {
        $('[data-read="gaze-weather"]').textContent = `天气·${weatherLabel}`;
      }
    }

    const showSurvivalBar = Boolean(
      !inDescent && !gazeMode && !isPano && !isCinema && !showSummitDock && !activeModal && loadingEl.hidden &&
      ((ascState?.actIdx ?? 0) >= 3 || altM >= (pack.summitAltM || 3776) - 650)
    );
    if (survivalBarEl) {
      survivalBarEl.hidden = !showSurvivalBar;
      if (showSurvivalBar) {
        if (survBraceBtn) {
          survBraceBtn.classList.toggle('is-active', Boolean(ascState?.bracing));
          survBraceBtn.textContent = touchNow
            ? (ascState?.bracing ? '抗风中' : '伏低抗风')
            : (ascState?.bracing ? 'C · 抗风中' : 'C · 伏低抗风');
        }
        if (survThermosBtn) {
          const ch = ascState?.thermosCharges ?? 3;
          survThermosBtn.textContent = `热茶 ×${ch}`;
        }
      }
    }
    if (shellKeysEl) {
      shellKeysEl.hidden = !(
        embeddedShell && !inDescent && !gazeMode && !isPano && !isCinema && !showSummitDock && !activeModal && loadingEl.hidden
      );
    }

    descentPill.hidden = !inDescent || gazeMode || isPano || isCinema;
    descentTouch.hidden = !inDescent || gazeMode || isPano || isCinema;

    if (ascState) {
      const hasActiveFreeride = Boolean(inDescent && freerideState?.activeLineId);
      const isNarrowPortrait = typeof window !== 'undefined' && window.innerWidth <= 560;
      const actOrdinal = String(ascState.act?.title || '').split('·')[0].trim();
      const compactActTitle = ascState.act?.shortTitle
        ? (actOrdinal ? `${actOrdinal} · ${ascState.act.shortTitle}` : ascState.act.shortTitle)
        : (ascState.act?.title || pack.name);
      const actTitleText = inDescent
        ? (hasActiveFreeride
            ? freerideState.activeLineName
            : (descentMode === 'ski' ? `${pack.shortName} · 粉雪速降` : `${pack.shortName} · 翼伞飞降`))
        : (isNarrowPortrait ? compactActTitle : (ascState.act?.title || pack.name));
      $('[data-read="act-title"]').textContent = actTitleText;
      $('[data-read="alt"]').textContent = `${Math.round(altM).toLocaleString()} m`;
      $('[data-read="wonders"]').textContent = `${ascState.wondersDiscovered}/${ascState.wondersTotal} 风物`;

      let goalText = '';
      if (inDescent) {
        if (hasActiveFreeride) {
          const gateKind = descentMode === 'glide' ? '风环' : '旗门';
          const prog = freerideState.gatesTotal > 0 ? `${gateKind} ${freerideState.gatesPassed}/${freerideState.gatesTotal}` : '';
          const nextD = freerideState.nextTargetDistM ? `下个 ${Math.round(freerideState.nextTargetDistM)} m` : '';
          goalText = [prog, nextD].filter(Boolean).join(' · ') || `${freerideState.runTimeSec.toFixed(1)}s`;
        } else {
          const rawWp = String(descentTel?.waypointLabel || '');
          goalText = rawWp.length > 8 && touchNow ? rawWp.slice(0, 7) : rawWp;
        }
      } else {
        goalText = ascState.atSummit ? '已登顶' : `距${ascState.act?.goalLabel || '下一幕'} ${Math.round(ascState.goalDistM || 0)} m`;
      }
      $('[data-read="goal"]').textContent = goalText;

      // Radio subtitle (compute before whisper so .has-radio cleanly lifts whisper above radio!)
      const showRadio = Boolean(ascState.radio?.active && !gazeMode && !isPano && !activeModal && !inDescent);
      root.classList.toggle('has-radio', showRadio);
      if (showRadio) {
        radioEl.hidden = false;
        $('[data-read="radio-spk"]').textContent = ascState.radio.speaker;
        $('[data-read="radio-txt"]').textContent = localizeTouchCopy(ascState.radio.text);
      } else {
        radioEl.hidden = true;
      }

      // Single Contextual Whisper (suppress redundant summit-flag whisper when Summit Dock is shown;
      // during airborne skiing, surface Everest-parity mid-air canopy deployment prompt `按 E 展翼滑翔`!)
      let w = null;
      if (!gazeMode && !isPano && !isCinema && !activeModal) {
        if (descentMode === 'ski' && descentTel && !descentTel.grounded && ((descentTel.aglM ?? 0) >= 0.9 || (descentTel.airTime ?? 0) >= 0.08)) {
          w = { action: 'ski-air-glide', label: touchNow ? '腾空中 · 轻触展翼滑翔' : '腾空中 · 按 E 展翼滑翔', urgent: false };
        } else if (!inDescent) {
          w = ascState.whisper;
        }
      }
      if (showSummitDock && w?.action === 'flag') w = null;
      root.classList.toggle('has-whisper', Boolean(w));
      if (w) {
        whisperEl.hidden = false;
        whisperEl.textContent = localizeTouchCopy(w.label);
        whisperEl.classList.toggle('is-urgent', Boolean(w.urgent));
        lastWhisperAction = w.action;
      } else {
        whisperEl.hidden = true;
        lastWhisperAction = null;
      }

      // 2.39:1 Crest Reveal or Flyover Cinema Card
      if (ascState.flyover?.active) {
        crestEl.hidden = false;
        $('[data-read="crest-title"]').textContent = ascState.flyover.title;
        $('[data-read="crest-sub"]').textContent = ascState.flyover.subtitle;
        $('[data-read="crest-track"]').textContent = '实时 3D 实测地形飞越';
      } else if (ascState.crest?.active) {
        crestEl.hidden = false;
        $('[data-read="crest-title"]').textContent = ascState.crest.title;
        $('[data-read="crest-sub"]').textContent = ascState.crest.subtitle;
        $('[data-read="crest-track"]').textContent = ascState.crest.track ? `♪ ${ascState.crest.track}` : `${pack.shortName} · 豁然开朗`;
      } else {
        crestEl.hidden = true;
      }
    }

    if (inDescent && descentTel) {
      const spd = descentMode === 'glide'
        ? Math.round(descentTel.airspeedKmh ?? descentTel.speedKmh ?? 0)
        : Math.round(descentTel.speedKmh ?? 0);
      $('[data-read="d-speed"]').textContent = String(spd);
      $('[data-read="d-alt"]').textContent = Math.round(descentTel.altM ?? altM).toLocaleString();
      const tagEl = $('[data-read="d-tag"]');
      if (descentMode === 'glide') {
        tagEl.textContent = descentTel.thermalName ? '上升气流' : descentTel.diving ? '极速俯冲' : descentTel.phase === 'flare' ? '低空进近' : '翼伞滑翔';
      } else {
        tagEl.textContent = !descentTel.grounded ? '腾空飞跃' : descentTel.tumbling ? '雪坡翻滚' : descentTel.tuck > 0.45 ? '抱团俯冲' : Math.abs(descentTel.edge || 0) > 0.3 ? '压刃刻滑' : '粉雪滑行';
      }
      // Live Flow multiplier badge (Everest Flow HUD parity!)
      const flowEl = $('[data-read="d-flow"]');
      if (flowEl) {
        const frMult = freerideState?.comboMult || freerideState?.multiplier || 0;
        const speedTier = spd >= 115 ? 4 : spd >= 82 ? 3 : spd >= 48 ? 2 : 1;
        const airBonus = (!descentTel.grounded && descentMode === 'ski') || descentTel.thermalName ? 1 : 0;
        const flowMult = Math.max(1, Math.min(5, Math.max(frMult, speedTier + airBonus)));
        const scoreStr = freerideState?.score > 0 ? ` · ${freerideState.score}` : '';
        flowEl.textContent = `×${flowMult} FLOW${scoreStr}`;
      }
      // Mode-specific mobile touch action labels (no hybrid 起跳/拉刹!)
      const jumpBtn = descentTouch.querySelector('[data-dact="jump"]');
      if (jumpBtn) jumpBtn.textContent = descentMode === 'glide' ? '拉刹' : '起跳';
      const swBtn = descentTouch.querySelector('[data-dact="switch-glide"]');
      if (swBtn) swBtn.textContent = descentMode === 'glide' ? '切换滑雪' : '空中开伞';

      const extra = [];
      if (descentMode === 'glide') {
        extra.push(`离地 ${Math.round(descentTel.aglM ?? 0)}m`);
      } else {
        if (!descentTel.grounded) extra.push(`滞空 ${(descentTel.airTime || 0).toFixed(1)}s`);
        else extra.push(`${Math.round(descentTel.slopeDeg ?? 0)}°`);
      }
      $('[data-read="d-extra"]').textContent = extra.join(' · ');
    }
  }

  root.addEventListener('click', (e) => {
    if (lightboxEl && !lightboxEl.hidden && e.target.closest('.mf-photo-lightbox')) {
      closeLightbox();
      return;
    }
    const photoWrap = e.target.closest('[data-lightbox-src]');
    if (photoWrap) {
      openLightbox(photoWrap.dataset.lightboxSrc, photoWrap.dataset.lightboxCap || '');
      return;
    }
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.focusWonder) {
      onCommand('focus-wonder', { wonderId: btn.dataset.focusWonder });
      return;
    }
    if (btn.dataset.cmd) {
      if (btn.dataset.cmd === 'whisper' && lastWhisperAction) {
        onCommand('whisper-action', { action: lastWhisperAction });
        return;
      }
      if (btn.dataset.cmd === 'submit-flag') {
        const inp = modalBox.querySelector('[data-flag-input]');
        onCommand('submit-flag', { inscription: inp?.value || '' });
        return;
      }
      onCommand(btn.dataset.cmd);
      return;
    }
    if (btn.dataset.jumpAct) {
      onCommand('jump-act', { actId: btn.dataset.jumpAct });
      return;
    }
    if (btn.dataset.startDescent) {
      onCommand('start-descent', { mode: btn.dataset.startDescent });
      return;
    }
    if (btn.dataset.startLine) {
      onCommand('start-line', { lineId: btn.dataset.startLine });
      return;
    }
    if (btn.dataset.chTab) {
      onCommand('chapters-tab', { tab: btn.dataset.chTab });
      return;
    }
    if (btn.dataset.jTab) {
      onCommand('journal-tab', { tab: btn.dataset.jTab });
      return;
    }
    if (btn.dataset.flagTpl) {
      const inp = modalBox.querySelector('[data-flag-input]');
      if (inp) inp.value = btn.dataset.flagTpl;
      return;
    }
    if (btn.dataset.dact) {
      onCommand('descent-btn', { act: btn.dataset.dact });
    }
  });

  gazeSolarInput?.addEventListener('input', () => {
    const h = Number(gazeSolarInput.value);
    $('[data-read="gaze-time"]').textContent = formatSolarClock(h);
    onCommand('gaze-solar', { hour: h });
  });
  gazeFovInput?.addEventListener('input', () => {
    const f = Number(gazeFovInput.value);
    $('[data-read="gaze-fov"]').textContent = `${Math.round(f)}°`;
    onCommand('gaze-fov', { fov: f });
  });

  descentTouch.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest('[data-dact="tuck"]');
    if (!btn) return;
    btn.classList.add('is-active');
    onCommand('descent-tuck', { active: true });
  });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) {
    descentTouch.addEventListener(ev, () => {
      descentTouch.querySelector('[data-dact="tuck"]')?.classList.remove('is-active');
      onCommand('descent-tuck', { active: false });
    });
  }

  return {
    canvasHost: $('.mf-canvas-host'),
    stickEl: stick,
    setLoading,
    playOpeningTitle,
    showToast,
    openPauseMenu,
    openChaptersModal,
    openJournalModal,
    openWonderCard,
    closeWonderSheet,
    updateFocusPin,
    openSummitFlagModal,
    openPosterModal,
    closeModal,
    syncBgmLabel,
    updateHorizonLabels,
    updateHud,
    getActiveModal: () => activeModal,
    isWonderSheetOpen: () => Boolean(activeWonderId),
  };
}
