/**
 * Live 3D Field Camera, Polaroid Paper Card & Split-Frame Diptych Engine.
 * Captures frames from in-document WebGL canvases, driver `captureRawLiveFrame()`,
 * or nested same-origin scene iframes BEFORE pausing (`preserveDrawingBuffer: false` safety).
 */
function findDeepestActiveVisual(root) {
  if (!root) return { canvases: [], canvas: null, video: null, win: window };

  function inspectScope(win, scopeEl) {
    if (!scopeEl) return null;
    const frames = [...scopeEl.querySelectorAll('iframe')].filter((f) => {
      if (f.hidden || f.hasAttribute('data-staged')) return false;
      const style = win.getComputedStyle(f);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity || 1) < 0.05) return false;
      const rect = f.getBoundingClientRect();
      return rect.width > 80 && rect.height > 80;
    });
    for (const frame of frames.reverse()) {
      try {
        if (frame.contentDocument && frame.contentWindow) {
          const nested = inspectScope(frame.contentWindow, frame.contentDocument);
          if (nested) return nested;
        }
      } catch {}
    }

    const videos = [...scopeEl.querySelectorAll('video')].filter((v) => {
      if (v.hidden || v.paused || v.readyState < 2) return false;
      const style = win.getComputedStyle(v);
      return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity || 1) > 0.2;
    });
    if (videos.length) {
      return { video: videos[0], canvases: [], canvas: null, win };
    }

    // Preserve DOM paint order across full-stage canvases while excluding small HUD minimaps
    const canvases = [...scopeEl.querySelectorAll('canvas')].filter((c) => {
      if (c.hidden) return false;
      const style = win.getComputedStyle(c);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity || 1) < 0.05) return false;
      const rect = c.getBoundingClientRect();
      return rect.width > 165 && rect.height > 165;
    });
    if (canvases.length) {
      return { canvases, canvas: canvases[0], video: null, win };
    }
    return null;
  }

  return inspectScope(root.ownerDocument?.defaultView || window, root) || { canvases: [], canvas: null, video: null, win: window };
}

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function hasNonEmptyPixels(ctx, width, height) {
  const xs = [0.22, 0.42, 0.58, 0.78];
  const ys = [0.28, 0.50, 0.72];
  for (const ry of ys) {
    for (const rx of xs) {
      const px = ctx.getImageData(Math.floor(width * rx), Math.floor(height * ry), 1, 1).data;
      if (px[3] > 8 && (px[0] + px[1] + px[2] > 6)) return true;
    }
  }
  return false;
}

function captureCanvasesInSameTick(canvases, targetWin) {
  const list = Array.isArray(canvases) ? canvases.filter(Boolean) : [canvases].filter(Boolean);
  if (!list.length) return Promise.resolve(null);

  const tryReadBuffers = (allowForceRender = false) => {
    try {
      if (allowForceRender) {
        targetWin?.webPreviewControl?.forceRenderFrame?.();
        targetWin?.__mocklifePinocOverlay?.renderNow?.();
      }
      const primary = list[0];
      const temp = document.createElement('canvas');
      temp.width = Math.max(320, Math.min(1280, primary.width || 960));
      temp.height = Math.max(200, Math.round(temp.width * ((primary.height || 540) / Math.max(1, primary.width || 960))));
      const ctx = temp.getContext('2d', { willReadFrequently: true });
      for (const c of list) {
        if (c.width > 0 && c.height > 0) {
          ctx.drawImage(c, 0, 0, temp.width, temp.height);
        }
      }
      return hasNonEmptyPixels(ctx, temp.width, temp.height) ? temp : null;
    } catch {
      return null;
    }
  };

  const immediate = tryReadBuffers(true);
  if (immediate) return Promise.resolve(immediate);

  return new Promise((resolve) => {
    let settled = false;
    const finish = (source) => {
      if (settled) return;
      settled = true;
      resolve(source);
    };
    const timer = setTimeout(() => finish(null), 320);

    try {
      targetWin.dispatchEvent(new Event('resize'));
      targetWin.requestAnimationFrame(() => {
        const firstPass = tryReadBuffers(true);
        if (firstPass) {
          clearTimeout(timer);
          finish(firstPass);
          return;
        }
        targetWin.requestAnimationFrame(() => {
          clearTimeout(timer);
          finish(tryReadBuffers(true));
        });
      });
    } catch {
      clearTimeout(timer);
      finish(null);
    }
  });
}

export async function captureRawLiveFrame(hostRoot) {
  const target = findDeepestActiveVisual(hostRoot);
  if (target.video) {
    try {
      const vw = target.video.videoWidth || 960;
      const vh = target.video.videoHeight || 540;
      const temp = document.createElement('canvas');
      temp.width = Math.max(320, Math.min(1280, vw));
      temp.height = Math.max(200, Math.round(temp.width * (vh / Math.max(1, vw))));
      const ctx = temp.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(target.video, 0, 0, temp.width, temp.height);
      if (hasNonEmptyPixels(ctx, temp.width, temp.height)) return temp;
    } catch {}
  }
  if (target.canvases?.length) {
    return captureCanvasesInSameTick(target.canvases, target.win);
  }
  return null;
}

export function formatCoord(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return '3D SPATIAL VANTAGE';
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(3)}°${ns} ${Math.abs(lon).toFixed(3)}°${ew}`;
}

function formatStampDate(rawDate) {
  if (rawDate) return String(rawDate);
  const d = new Date();
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

function getSiteWatermark() {
  try {
    const h = typeof location !== 'undefined' ? String(location.host || '') : '';
    if (h && !/^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(h)) return h;
  } catch {}
  return 'MOCKLIFE · 寰行';
}

function drawCoverImage(ctx, source, dx, dy, dw, dh) {
  if (!source) return;
  const sw = source.videoWidth || source.naturalWidth || source.width || dw;
  const sh = source.videoHeight || source.naturalHeight || source.height || dh;
  if (!sw || !sh) return;
  const scale = Math.max(dw / sw, dh / sh);
  const cw = dw / scale;
  const ch = dh / scale;
  const sx = Math.max(0, (sw - cw) / 2);
  const sy = Math.max(0, (sh - ch) / 2);
  ctx.drawImage(source, sx, sy, cw, ch, dx, dy, dw, dh);
}

async function resolveVisualSource({ hostRoot, preCapturedVisual, preCapturedImage, fallbackImageUrl }) {
  let visualSource = preCapturedVisual || null;
  if (typeof visualSource === 'string') {
    visualSource = await loadImage(visualSource);
  } else if (visualSource && !(visualSource instanceof HTMLCanvasElement || visualSource instanceof HTMLImageElement)) {
    if (visualSource.canvas) visualSource = visualSource.canvas;
    else if (visualSource.dataUrl) visualSource = await loadImage(visualSource.dataUrl);
  }
  if (!visualSource && preCapturedImage) {
    visualSource = typeof preCapturedImage === 'string'
      ? await loadImage(preCapturedImage)
      : preCapturedImage;
  }
  if (!visualSource && hostRoot) {
    visualSource = await captureRawLiveFrame(hostRoot);
  }
  if (!visualSource && fallbackImageUrl) {
    visualSource = await loadImage(fallbackImageUrl);
  }
  return visualSource;
}

function exportCanvasDataUrl(canvas) {
  try {
    return canvas.toDataURL('image/png');
  } catch {
    try {
      return canvas.toDataURL('image/jpeg', 0.9);
    } catch {
      return null;
    }
  }
}

export async function captureFieldMoment({
  hostRoot,
  place,
  stageLabel = '',
  elevationLabel = '',
  fallbackImageUrl = '',
  preCapturedVisual = null,
  preCapturedImage = '',
  dateText = '',
} = {}) {
  const outWidth = 900;
  const outHeight = 820;
  const pad = 34;
  const photoW = outWidth - pad * 2;
  const photoH = 554;

  const out = document.createElement('canvas');
  out.width = outWidth;
  out.height = outHeight;
  const ctx = out.getContext('2d');

  // Warm museum gallery Polaroid paper mat
  const paperGrad = ctx.createLinearGradient(0, 0, outWidth, outHeight);
  paperGrad.addColorStop(0, '#ffffff');
  paperGrad.addColorStop(1, '#f7f6f2');
  ctx.fillStyle = paperGrad;
  ctx.fillRect(0, 0, outWidth, outHeight);

  // Subtle paper border hairline
  ctx.strokeStyle = 'rgba(20, 22, 25, 0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, outWidth - 2, outHeight - 2);

  // Inner photo well
  ctx.fillStyle = '#0e1116';
  ctx.fillRect(pad, pad, photoW, photoH);

  const visualSource = await resolveVisualSource({
    hostRoot,
    preCapturedVisual,
    preCapturedImage,
    fallbackImageUrl,
  });
  drawCoverImage(ctx, visualSource, pad, pad, photoW, photoH);

  // Thin crisp inner matte edge
  ctx.strokeStyle = 'rgba(20, 22, 25, 0.10)';
  ctx.lineWidth = 1;
  ctx.strokeRect(pad, pad, photoW, photoH);

  // Restrained etched signature below photo
  const title = place?.shortName || place?.name || '寰行现场';
  const subParts = [stageLabel, place?.countryName || place?.regionLabel].filter(Boolean);
  const subtitle = subParts.join(' · ') || '实地取景定格';
  const coords = formatCoord(place?.lat, place?.lon);
  const stampDate = formatStampDate(dateText);

  const footY = pad + photoH;
  ctx.fillStyle = 'rgba(20, 22, 25, 0.44)';
  ctx.font = '500 13px "SF Mono", ui-monospace, Menlo, monospace';
  ctx.fillText('MOCKLIFE · 3D FIELD POLAROID', pad + 4, footY + 46);

  ctx.fillStyle = '#141619';
  ctx.font = '600 32px "New York", "Songti SC", "Noto Serif CJK SC", Georgia, serif';
  ctx.fillText(title, pad + 4, footY + 94);

  ctx.fillStyle = 'rgba(20, 22, 25, 0.68)';
  ctx.font = '400 17px "SF Pro Text", "PingFang SC", -apple-system, sans-serif';
  ctx.fillText(subtitle, pad + 4, footY + 130);

  ctx.textAlign = 'right';
  if (elevationLabel) {
    ctx.fillStyle = 'rgba(20, 22, 25, 0.78)';
    ctx.font = '500 16px "SF Mono", ui-monospace, Menlo, monospace';
    ctx.fillText(elevationLabel, outWidth - pad - 4, footY + 94);
  }
  ctx.fillStyle = 'rgba(20, 22, 25, 0.48)';
  ctx.font = '500 14px "SF Mono", ui-monospace, Menlo, monospace';
  ctx.fillText(`${coords} · ${stampDate}`, outWidth - pad - 4, footY + 130);
  ctx.fillStyle = 'rgba(20, 22, 25, 0.34)';
  ctx.font = '500 11px "SF Mono", ui-monospace, Menlo, monospace';
  ctx.fillText(getSiteWatermark(), outWidth - pad - 4, footY + 46);
  ctx.textAlign = 'left';

  return exportCanvasDataUrl(out);
}

/**
 * Split-Frame Diptych ("原画 + 我的 3D 实拍" 双格分镜大片) PNG compositor.
 */
export async function captureSplitFrameDiptych({
  hostRoot,
  place,
  referenceUrl = '',
  referenceLabel = '原画取景参考',
  stageLabel = '',
  elevationLabel = '',
  fallbackImageUrl = '',
  preCapturedVisual = null,
  preCapturedImage = '',
  dateText = '',
} = {}) {
  const outWidth = 960;
  const outHeight = 1180;
  const pad = 34;
  const frameW = outWidth - pad * 2;
  const frameH = 446;
  const gap = 22;

  const out = document.createElement('canvas');
  out.width = outWidth;
  out.height = outHeight;
  const ctx = out.getContext('2d');

  // Gallery warm white mat
  const paperGrad = ctx.createLinearGradient(0, 0, 0, outHeight);
  paperGrad.addColorStop(0, '#ffffff');
  paperGrad.addColorStop(1, '#f7f6f2');
  ctx.fillStyle = paperGrad;
  ctx.fillRect(0, 0, outWidth, outHeight);

  ctx.strokeStyle = 'rgba(20, 22, 25, 0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, outWidth - 2, outHeight - 2);

  const [refImg, liveSource] = await Promise.all([
    loadImage(referenceUrl || fallbackImageUrl),
    resolveVisualSource({ hostRoot, preCapturedVisual, preCapturedImage, fallbackImageUrl }),
  ]);

  const topY = pad;
  const botY = pad + frameH + gap;

  ctx.fillStyle = '#12151a';
  ctx.fillRect(pad, topY, frameW, frameH);
  drawCoverImage(ctx, refImg || liveSource, pad, topY, frameW, frameH);

  ctx.fillStyle = '#0e1116';
  ctx.fillRect(pad, botY, frameW, frameH);
  drawCoverImage(ctx, liveSource, pad, botY, frameW, frameH);

  // Subtle etched frame captions inside corner
  const drawFrameBadge = (text, yPos) => {
    ctx.fillStyle = 'rgba(10, 12, 16, 0.56)';
    ctx.fillRect(pad + 14, yPos + 14, Math.min(260, text.length * 14 + 26), 28);
    ctx.fillStyle = 'rgba(250, 249, 246, 0.92)';
    ctx.font = '500 13px "SF Mono", "PingFang SC", monospace';
    ctx.fillText(text, pad + 26, yPos + 33);
  };
  drawFrameBadge(`01 · ${referenceLabel || '原画参考'}`, topY);
  drawFrameBadge('02 · 我的 3D 实拍', botY);

  const title = place?.shortName || place?.name || '双格巡礼分镜';
  const coords = formatCoord(place?.lat, place?.lon);
  const stampDate = formatStampDate(dateText);
  const footY = botY + frameH;

  ctx.fillStyle = 'rgba(20, 22, 25, 0.44)';
  ctx.font = '500 13px "SF Mono", ui-monospace, Menlo, monospace';
  ctx.fillText('MOCKLIFE · 原画 × 3D 实拍双格分镜', pad + 4, footY + 46);

  ctx.fillStyle = '#141619';
  ctx.font = '600 32px "New York", "Songti SC", "Noto Serif CJK SC", Georgia, serif';
  ctx.fillText(title, pad + 4, footY + 96);

  ctx.fillStyle = 'rgba(20, 22, 25, 0.68)';
  ctx.font = '400 17px "SF Pro Text", "PingFang SC", -apple-system, sans-serif';
  ctx.fillText([stageLabel, place?.countryName].filter(Boolean).join(' · ') || '跨次元同框对比', pad + 4, footY + 134);

  ctx.textAlign = 'right';
  if (elevationLabel) {
    ctx.fillStyle = 'rgba(20, 22, 25, 0.78)';
    ctx.font = '500 16px "SF Mono", ui-monospace, Menlo, monospace';
    ctx.fillText(elevationLabel, outWidth - pad - 4, footY + 96);
  }
  ctx.fillStyle = 'rgba(20, 22, 25, 0.48)';
  ctx.font = '500 14px "SF Mono", ui-monospace, Menlo, monospace';
  ctx.fillText(`${coords} · ${stampDate}`, outWidth - pad - 4, footY + 134);
  ctx.fillStyle = 'rgba(20, 22, 25, 0.34)';
  ctx.font = '500 11px "SF Mono", ui-monospace, Menlo, monospace';
  ctx.fillText(getSiteWatermark(), outWidth - pad - 4, footY + 46);
  ctx.textAlign = 'left';

  return exportCanvasDataUrl(out);
}
