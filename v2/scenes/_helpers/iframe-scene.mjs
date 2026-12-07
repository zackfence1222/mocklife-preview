export function mountStandaloneIframeScene(meta, ctx, options = {}) {
    const { background = '#090c12', entryFile = 'index.html', fallbackReadyMs = 3500, } = options;
    const base = ctx.assetsBase.replace(/\/?$/, '/');
    const customUrl = typeof ctx.experience?.entryUrl === 'string' && ctx.experience.entryUrl.trim()
        ? ctx.experience.entryUrl.trim()
        : `${base}${entryFile}`;
    const frame = document.createElement('iframe');
    frame.title = `${meta.name} · 3D 现场`;
    frame.allow = 'autoplay; fullscreen';
    frame.style.cssText = `width:100%;height:100%;border:0;display:block;background:${background};`;
    let disposed = false;
    let readyFired = false;
    const markReady = () => {
        if (disposed || readyFired)
            return;
        readyFired = true;
        ctx.onReady?.();
    };
    const onLoad = () => {
        try {
            const doc = frame.contentDocument;
            if (doc) {
                for (const evt of ['pointerdown', 'wheel', 'keydown']) {
                    doc.addEventListener(evt, () => ctx.onUserActivity?.(), { passive: true });
                }
                doc.addEventListener('keydown', (e) => {
                    if (e.code === 'Escape')
                        ctx.onRequestExit?.();
                });
            }
        }
        catch {
            // Cross-origin frame access ignored cleanly
        }
        markReady();
    };
    frame.addEventListener('load', onLoad, { once: true });
    frame.src = customUrl;
    ctx.container.replaceChildren(frame);
    const fallbackTimer = globalThis.setTimeout(markReady, fallbackReadyMs);
    return {
        setMuted(muted) {
            try {
                frame.contentWindow?.postMessage({ type: 'ml-set-muted', muted: Boolean(muted) }, globalThis.location?.origin ?? '*');
            }
            catch {
                // Ignore postMessage failures
            }
        },
        captureCanvas() {
            try {
                return frame.contentDocument?.querySelector('canvas') ?? null;
            }
            catch {
                return null;
            }
        },
        dispose() {
            if (disposed)
                return;
            disposed = true;
            globalThis.clearTimeout(fallbackTimer);
            frame.removeEventListener('load', onLoad);
            frame.src = 'about:blank';
            frame.remove();
        },
    };
}
