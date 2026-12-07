// The story photograph has priority. Only the first usable orbital surface is
// prepared here. Deep terrain, remote imagery and a WebGL context wait for navigation.
let prepared = false;
export function warmOrbitEntry() {
  if (prepared || typeof document === 'undefined' || document.hidden || navigator.connection?.saveData || !window.WebGLRenderingContext) return;
  prepared = true;
  for (const [file, relation] of [
    ['assets/world/orbital-imagery/opening.webp?build=surface-63', 'preload'],
    ['world-orbit-v63.mjs', 'modulepreload'],
  ]) {
    const link = document.createElement('link');
    link.rel = relation;
    link.href = new URL(file, import.meta.url).href;
    link.fetchPriority = 'low';
    if (relation === 'preload') link.as = 'image';
    document.head.append(link);
  }
}

export function warmAfterCover(image, signal) {
  if (prepared || signal.aborted) return;
  const afterPaint = () => {
    requestAnimationFrame(() => {
      const warm = () => { if (!signal.aborted) warmOrbitEntry(); };
      if (window.requestIdleCallback) window.requestIdleCallback(warm, {timeout: 450});
      else setTimeout(warm, 50);
    });
  };
  if (image.complete && image.naturalWidth) afterPaint();
  else image.addEventListener('load', afterPaint, {once: true, signal});
}
