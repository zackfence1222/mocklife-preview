/**
 * Canonical Scene Host Contract (`web/src/runtime/scene-contract.ts`).
 *
 * Design principle ("Unified Runtime + Autonomous Scenes + Opt-in Kits"):
 * - Every real-world destination scene lives in its own `web/src/scenes/<slug>/` package.
 * - Each scene is free to use its own engine, shaders, UI, and gameplay code,
 *   as long as it builds on the single shared Three.js + Spark runtime in `web/src/runtime/`.
 * - The host shell mounts/disposes scenes purely through `SceneModule` without coupling to scene internals.
 */
export function defineSceneMeta(meta) {
    return Object.freeze(meta);
}
export function defineSceneModule(mod) {
    return Object.freeze(mod);
}
export function isValidSceneGeo(geo) {
    return (Number.isFinite(geo.lat) &&
        geo.lat >= -90 &&
        geo.lat <= 90 &&
        Number.isFinite(geo.lng) &&
        geo.lng >= -180 &&
        geo.lng <= 180 &&
        typeof geo.countryCode === 'string' &&
        geo.countryCode.length === 2);
}
