/**
 * Tabuhan Island Coral Reef Autonomous Scene Entry (`web/src/scenes/tabuhan/entry.ts`).
 * Geographically anchored in Banyuwangi, East Java, Indonesia (`-8.0358, 114.4422`).
 * Runs its own underwater Three.js + Spark 3DGS dive runtime isolated from Maldives Soneva Jani.
 */
import { defineSceneModule } from '../../runtime/scene-contract.mjs';
import { TABUHAN_SCENE_META } from './meta.mjs';
export const tabuhanScene = defineSceneModule({
    meta: TABUHAN_SCENE_META,
    mount(ctx) {
        const customUrl = typeof ctx.experience?.entryUrl === 'string' && ctx.experience.entryUrl.trim()
            ? ctx.experience.entryUrl.trim()
            : `${ctx.assetsBase.replace(/\/?$/, '/')}index.html?embed=1`;
        const frame = document.createElement('iframe');
        frame.title = `${TABUHAN_SCENE_META.name} · 珊瑚礁潜游`;
        frame.allow = 'autoplay; fullscreen';
        frame.style.cssText = 'width:100%;height:100%;border:0;display:block;background:#07141c;';
        let disposed = false;
        let readyFired = false;
        const onLoad = () => {
            if (disposed || readyFired)
                return;
            readyFired = true;
            ctx.onReady?.();
        };
        frame.addEventListener('load', onLoad, { once: true });
        frame.src = customUrl;
        ctx.container.replaceChildren(frame);
        const fallbackTimer = globalThis.setTimeout(onLoad, 3500);
        return {
            setMuted(muted) {
                try {
                    frame.contentWindow?.postMessage({ type: 'ml-set-muted', muted: Boolean(muted) }, globalThis.location?.origin ?? '*');
                }
                catch {
                    // Ignore cross-origin postMessage errors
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
    },
});
export default tabuhanScene;
