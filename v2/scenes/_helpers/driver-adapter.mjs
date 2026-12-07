export async function mountViaLegacyDriver(driver, ctx, extraExperience) {
    const mergedExperience = extraExperience
        ? { ...extraExperience, ...(ctx.experience ?? {}) }
        : ctx.experience;
    const raw = await driver.mount(ctx.container, {
        place: ctx.place,
        experience: mergedExperience,
        fieldVisit: ctx.fieldVisit,
        loadoutSnapshot: ctx.loadoutSnapshot,
        profile: ctx.profile,
        storage: ctx.storage,
        muted: ctx.muted,
        onReady: ctx.onReady,
        onLoadProgress: ctx.onLoadProgress,
        onTelemetry: ctx.onTelemetry,
        onComplete: ctx.onComplete,
        onViewModeChange: ctx.onViewModeChange,
        onUserActivity: ctx.onUserActivity,
        onDiscoveryProgress: ctx.onDiscoveryProgress,
        onDiscoveryComplete: ctx.onDiscoveryComplete,
        onRequestExit: ctx.onRequestExit,
    });
    return {
        dispose: () => {
            if (typeof raw?.destroy === 'function')
                raw.destroy();
            else if (typeof raw?.dispose === 'function')
                raw.dispose();
        },
        pause: () => raw?.pause?.(),
        resume: () => raw?.resume?.(),
        setMuted: (muted) => raw?.setMuted?.(muted),
        closeInnerModal: () => Boolean(raw?.closeInnerModal?.()),
        jumpToAct: (id) => raw?.jumpToAct?.(id),
        toggleViewMode: () => raw?.toggleViewMode?.(),
        setLightingPreset: (id) => raw?.setLightingPreset?.(id),
        runLensAction: (actionId) => raw?.runLensAction?.(actionId),
        captureCanvas: () => raw?.captureCanvas?.() ?? ctx.container.querySelector('canvas'),
        setOuterModalOpen: (open) => raw?.setOuterModalOpen?.(open),
    };
}
