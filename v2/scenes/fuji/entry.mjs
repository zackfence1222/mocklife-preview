/**
 * Mount Fuji Autonomous Scene Entry (`web/src/scenes/fuji/entry.ts`).
 * Opts into `web/src/kits/mountain/` for 1:1 DEM + ski/paraglide simulation
 * while staying self-contained behind the standard `SceneModule` contract.
 */
import { createDisposableScope } from '../../core/disposable.mjs';
import { createEquipmentSnapshot } from '../../domain/loadout-model.mjs';
import { defineSceneModule } from '../../runtime/scene-contract.mjs';
import { FUJI_SCENE_META } from './meta.mjs';
async function importRetry(loaderFn, attempts = 3) {
    let lastErr;
    for (let i = 0; i < attempts; i++) {
        try {
            return await loaderFn();
        }
        catch (err) {
            lastErr = err;
            if (i < attempts - 1) {
                await new Promise((r) => setTimeout(r, 320 * (i + 1)));
            }
        }
    }
    throw lastErr;
}
function dynamicImport(specifier) {
    return import(specifier);
}
function resolveBrowserLocalStorage() {
    try {
        return typeof window !== 'undefined' ? window.localStorage : null;
    }
    catch {
        return null;
    }
}
export const fujiScene = defineSceneModule({
    meta: FUJI_SCENE_META,
    async mount(ctx) {
        const scope = createDisposableScope();
        const host = document.createElement('div');
        host.style.cssText = 'width:100%;height:100%;position:relative;overflow:hidden;';
        ctx.container.replaceChildren(host);
        ctx.onLoadProgress?.('正在载入富士山实景引擎与实测地形…');
        const [{ mountMountainExpedition }, packMod] = await Promise.all([
            importRetry(() => dynamicImport('../../kits/mountain/mountain-scene.mjs?build=mountain-forge-14')),
            importRetry(() => dynamicImport('./fuji-pack.mjs?build=mountain-forge-14')),
        ]);
        if (scope.disposed)
            return { dispose() { } };
        const pack = packMod.FUJI_PACK ?? packMod.default ?? {};
        const profile = (ctx.profile || ctx.storage?.loadProfile?.() || {});
        const defaultPreset = (pack.summitAltM ?? 3776) < 6000 ? 'light' : 'warm';
        const eq = createEquipmentSnapshot(ctx.loadoutSnapshot || profile.everestLoadout || profile.everestPreset || defaultPreset, { sceneTags: ['alpine'] });
        const urlParams = new URLSearchParams(globalThis.location?.search || '');
        const rawStart = urlParams.get('start') || null;
        const normStart = rawStart === 'paraglide' ? 'glide' : rawStart;
        const fieldVisitAct = typeof ctx.fieldVisit?.act === 'string' && ctx.fieldVisit.act.trim()
            ? ctx.fieldVisit.act.trim()
            : null;
        const expStop = typeof ctx.experience?.initialStop === 'string' ? ctx.experience.initialStop : null;
        const initialStop = ctx.initialStop || expStop || fieldVisitAct || normStart || null;
        let readyFired = false;
        const handle = mountMountainExpedition(host, {
            pack,
            storage: resolveBrowserLocalStorage(),
            embeddedShell: ctx.embeddedShell !== false,
            initialStop,
            initialMuted: Boolean(ctx.muted),
            loadout: eq,
            returnLabel: ctx.embeddedShell === false ? '返回寰行首页' : '结束并返回',
            onStatus: (msg) => ctx.onLoadProgress?.(msg),
            onReady: () => {
                if (readyFired || scope.disposed)
                    return;
                readyFired = true;
                ctx.onReady?.();
            },
            onTelemetry: ctx.onTelemetry,
            onComplete: ctx.onComplete,
            onExit: () => ctx.onRequestExit?.(),
        });
        scope.add(() => handle?.destroy?.());
        scope.timeout(() => {
            if (!readyFired && !scope.disposed) {
                readyFired = true;
                ctx.onReady?.();
            }
        }, 3200);
        return {
            pause: () => handle?.pause?.(),
            resume: () => handle?.resume?.(),
            closeInnerModal: () => Boolean(handle?.closeInnerModal?.()),
            jumpToAct: (id) => handle?.jumpToAct?.(id),
            setMuted: (m) => handle?.setMuted?.(m),
            toggleViewMode: () => {
                const mode = handle?.toggleViewMode?.();
                if (mode)
                    ctx.onViewModeChange?.(mode);
                return mode;
            },
            setLightingPreset: (id) => handle?.setLightingPreset?.(id),
            runLensAction: (actionId) => {
                if (actionId === 'chapters')
                    handle?.openChapters?.();
                else if (actionId === 'journal')
                    handle?.openJournal?.();
                else if (actionId === 'gaze')
                    handle?.enterGaze?.();
                else if (actionId === 'tools')
                    handle?.openMenu?.();
                else if (actionId === 'map')
                    handle?.togglePanorama?.();
            },
            captureCanvas: () => handle?.captureCanvas?.() ?? host.querySelector('canvas'),
            dispose: () => {
                scope.dispose();
                host.remove();
            },
        };
    },
});
export default fujiScene;
