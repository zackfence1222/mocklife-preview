import { createDisposableScope } from '../../core/disposable.mjs';
import { defineExperienceDriver } from '../../registries/gameplay-registry.mjs';
import { createEquipmentSnapshot } from '../../domain/loadout-model.mjs';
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
const MOUNTAIN_PACK_LOADERS = Object.freeze({
    fuji: () => importRetry(() => dynamicImport('../../scenes/fuji/fuji-pack.mjs?build=mountain-forge-14'))
        .then((m) => m.FUJI_PACK ?? m.default ?? {}),
    matterhorn: () => importRetry(() => dynamicImport('../../scenes/matterhorn/matterhorn-pack.mjs?build=mountain-forge-14'))
        .then((m) => m.MATTERHORN_PACK ?? m.default ?? {}),
});
function resolveBrowserLocalStorage() {
    try {
        return typeof window !== 'undefined' ? window.localStorage : null;
    }
    catch {
        return null;
    }
}
/**
 * Universal Data-Driven Mountain Expedition Driver (`mountain-expedition`).
 * Mounts ANY declarative MountainPack built with the `mountain-expedition-forge` skill
 * inside MockLife's V3 Experience Shell with zero bespoke driver boilerplate.
 */
export const mountainExpeditionDriver = defineExperienceDriver({
    id: 'mountain-expedition',
    kind: 'expedition',
    title: '高山全线攀登与双速降',
    supportsGuidedCruise: false,
    supportsViewToggle: true,
    lightingPresets: [
        { id: 'dawn', label: '日出晨光' },
        { id: 'alpenglow', label: '日照红晖' },
    ],
    lensActions: [
        { id: 'chapters', label: '章节与速降', icon: 'compass' },
        { id: 'journal', label: '风物志', icon: 'note' },
        { id: 'gaze', label: '观景拍照', icon: 'frame' },
        { id: 'tools', label: '菜单与配乐', icon: 'sun' },
        { id: 'map', label: '全景俯瞰', icon: 'map' },
    ],
    async mount(container, context) {
        const scope = createDisposableScope();
        const { experience, loadoutSnapshot, fieldVisit = null, profile, storage, muted = false, onReady, onLoadProgress, onTelemetry, onComplete, onViewModeChange, onRequestExit, } = context;
        const mountainId = experience?.mountainId || 'fuji';
        const loadPack = MOUNTAIN_PACK_LOADERS[mountainId];
        if (!loadPack) {
            throw new Error(`Unknown mountain pack: ${mountainId}`);
        }
        const host = document.createElement('div');
        host.style.cssText = 'width:100%;height:100%;position:relative;overflow:hidden;';
        container.replaceChildren(host);
        onLoadProgress?.('正在载入高山实景引擎与实测地形…');
        const [{ mountMountainExpedition }, pack] = await Promise.all([
            importRetry(() => dynamicImport('../../kits/mountain/mountain-scene.mjs?build=mountain-forge-14')),
            loadPack(),
        ]);
        if (scope.disposed)
            return { destroy() { } };
        const p = profile || storage?.loadProfile?.() || {};
        const defaultPreset = (pack.summitAltM ?? 8848) < 6000 ? 'light' : 'warm';
        const eq = createEquipmentSnapshot(loadoutSnapshot || p.everestLoadout || p.everestPreset || defaultPreset, {
            sceneTags: ['alpine'],
        });
        const urlParams = new URLSearchParams(globalThis.location?.search || '');
        const rawStart = urlParams.get('start') || null;
        const normStart = rawStart === 'paraglide' ? 'glide' : rawStart;
        const fieldVisitAct = typeof fieldVisit?.act === 'string' && fieldVisit.act.trim()
            ? fieldVisit.act.trim()
            : null;
        const initialStop = experience?.initialStop || fieldVisitAct || normStart || null;
        let readyFired = false;
        const handle = mountMountainExpedition(host, {
            pack,
            storage: resolveBrowserLocalStorage(),
            embeddedShell: true,
            initialStop,
            initialMuted: Boolean(muted),
            loadout: eq,
            returnLabel: '结束并返回',
            onStatus: (msg) => onLoadProgress?.(msg),
            onReady: () => {
                if (readyFired || scope.disposed)
                    return;
                readyFired = true;
                onReady?.();
            },
            onTelemetry,
            onComplete,
            onExit: () => onRequestExit?.(),
        });
        scope.add(() => handle?.destroy?.());
        scope.timeout(() => {
            if (!readyFired && !scope.disposed) {
                readyFired = true;
                onReady?.();
            }
        }, 14000);
        return {
            pause: () => handle?.pause?.(),
            resume: () => handle?.resume?.(),
            closeInnerModal: () => Boolean(handle?.closeInnerModal?.()),
            jumpToAct: (id) => handle?.jumpToAct?.(id),
            setMuted: (m) => handle?.setMuted?.(m),
            toggleViewMode() {
                const mode = handle?.toggleViewMode?.() || 'third';
                onViewModeChange?.(mode);
                return mode;
            },
            setLightingPreset: (id) => handle?.setLightingPreset?.(id),
            runLensAction(actionId) {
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
            captureCanvas: () => handle?.captureCanvas?.() || null,
            destroy: () => scope.dispose(),
        };
    },
});
