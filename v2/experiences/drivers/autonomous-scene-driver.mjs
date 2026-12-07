/**
 * Autonomous Scene Driver (`web/src/experiences/drivers/autonomous-scene-driver.ts`).
 *
 * Bridges MockLife's Experience Shell / GameplayRegistry to any standalone
 * `SceneModule` registered in `web/src/scenes/registry.ts`.
 */
import { defineExperienceDriver } from '../../registries/gameplay-registry.mjs';
import { getSceneByPlaceId, mountRegisteredScene } from '../../scenes/registry.mjs';
export const autonomousSceneDriver = defineExperienceDriver({
    id: 'autonomous-scene',
    kind: 'roam',
    title: '三维重建实景',
    supportsGuidedCruise: false,
    supportsViewToggle: false,
    async mount(container, context = {}) {
        const explicitSlug = typeof context.experience?.sceneSlug === 'string'
            ? context.experience.sceneSlug.trim()
            : '';
        const placeId = typeof context.place?.id === 'string' ? context.place.id.trim() : '';
        const slug = explicitSlug || getSceneByPlaceId(placeId)?.meta.slug || '';
        if (!slug) {
            throw new Error(`autonomous-scene driver could not resolve scene slug for place "${placeId || 'unknown'}"`);
        }
        const handle = await mountRegisteredScene(slug, {
            container,
            place: context.place ?? null,
            experience: context.experience ?? null,
            fieldVisit: context.fieldVisit ?? null,
            loadoutSnapshot: context.loadoutSnapshot,
            profile: context.profile ?? null,
            storage: context.storage ?? null,
            initialStop: context.experience?.initialStop ?? null,
            muted: context.muted,
            embeddedShell: context.embeddedShell,
            onReady: context.onReady,
            onLoadProgress: context.onLoadProgress,
            onTelemetry: context.onTelemetry,
            onComplete: context.onComplete,
            onViewModeChange: context.onViewModeChange,
            onUserActivity: context.onUserActivity,
            onDiscoveryProgress: context.onDiscoveryProgress,
            onDiscoveryComplete: context.onDiscoveryComplete,
            onRequestExit: context.onRequestExit,
        });
        const destroy = () => handle.dispose();
        return {
            destroy,
            dispose: destroy,
            resize: () => handle.resize?.(),
            pause: () => handle.pause?.(),
            resume: () => handle.resume?.(),
            setMuted: (muted) => handle.setMuted?.(muted),
            closeInnerModal: () => Boolean(handle.closeInnerModal?.()),
            jumpToAct: (id) => handle.jumpToAct?.(id),
            toggleViewMode: () => handle.toggleViewMode?.(),
            setLightingPreset: (id) => handle.setLightingPreset?.(id),
            runLensAction: (actionId) => handle.runLensAction?.(actionId),
            captureCanvas: () => handle.captureCanvas?.() ?? container.querySelector('canvas'),
            setOuterModalOpen: (open) => handle.setOuterModalOpen?.(open),
        };
    },
});
