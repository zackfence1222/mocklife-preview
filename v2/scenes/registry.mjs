/**
 * Central Autonomous Scene Registry (`web/src/scenes/registry.ts`).
 *
 * Indexes every standalone real-world destination scene package under `web/src/scenes/<slug>/`.
 * Each scene owns its own engine & rendering code on top of the shared `web/src/runtime/`
 * (single pinned Three.js + Spark) and is loaded lazily on demand.
 */
import { createPlatformBridge } from '../runtime/platform-bridge.mjs';
import { createUnifiedRenderer } from '../runtime/three.mjs';
import { EVEREST_SCENE_META } from './everest/meta.mjs';
import { FUJI_SCENE_META } from './fuji/meta.mjs';
import { MATTERHORN_SCENE_META } from './matterhorn/meta.mjs';
import { SONEVA_JANI_SCENE_META } from './soneva-jani/meta.mjs';
import { TABUHAN_SCENE_META } from './tabuhan/meta.mjs';
import { ROME_COLOSSEUM_SCENE_META } from './rome-colosseum/meta.mjs';
import { BERLIN_BRANDENBURG_GATE_SCENE_META } from './berlin-brandenburg-gate/meta.mjs';
import { OSAKA_SHITENNOJI_SCENE_META } from './osaka-shitennoji/meta.mjs';
import { PETRA_TREASURY_SCENE_META } from './petra-treasury/meta.mjs';
import { ENOSHIMA_SHICHIRIGAHAMA_SCENE_META } from './enoshima-shichirigahama/meta.mjs';
import { KAMAKURA_KOKOMAE_CROSSING_SCENE_META } from './kamakura-kokomae-crossing/meta.mjs';
import { KURA_TAWHITI_CASTLE_HILL_SCENE_META } from './kura-tawhiti-castle-hill/meta.mjs';
import { SHIMOKITAZAWA_SHELTER_SCENE_META } from './shimokitazawa-shelter/meta.mjs';
import { SHINJUKU_GYOEN_PAVILION_SCENE_META } from './shinjuku-gyoen-pavilion/meta.mjs';
import { SUGA_SHRINE_STAIRS_SCENE_META } from './suga-shrine-stairs/meta.mjs';
import { SF_COIT_TOWER_SCENE_META } from './sf-coit-tower/meta.mjs';
import { POLAND_JASTRZEBIA_GORA_SCENE_META } from './poland-jastrzebia-gora/meta.mjs';
import { NZ_HOBBITON_MATAMATA_SCENE_META } from './nz-hobbiton-matamata/meta.mjs';
import { SHENZHEN_SKYLINE_SCENE_META } from './shenzhen-skyline/meta.mjs';
import { LOS_ANGELES_BASIN_SCENE_META } from './los-angeles-basin/meta.mjs';
export const SCENE_REGISTRATIONS = Object.freeze([
    {
        meta: EVEREST_SCENE_META,
        load: () => import('./everest/entry.mjs').then((m) => m.everestScene),
    },
    {
        meta: FUJI_SCENE_META,
        load: () => import('./fuji/entry.mjs').then((m) => m.fujiScene),
    },
    {
        meta: MATTERHORN_SCENE_META,
        load: () => import('./matterhorn/entry.mjs').then((m) => m.matterhornScene),
    },
    {
        meta: SONEVA_JANI_SCENE_META,
        load: () => import('./soneva-jani/entry.mjs').then((m) => m.sonevaJaniScene),
    },
    {
        meta: TABUHAN_SCENE_META,
        load: () => import('./tabuhan/entry.mjs').then((m) => m.tabuhanScene),
    },
    {
        meta: ROME_COLOSSEUM_SCENE_META,
        load: () => import('./rome-colosseum/entry.mjs').then((m) => m.romeColosseumScene),
    },
    {
        meta: BERLIN_BRANDENBURG_GATE_SCENE_META,
        load: () => import('./berlin-brandenburg-gate/entry.mjs').then((m) => m.berlinBrandenburgGateScene),
    },
    {
        meta: OSAKA_SHITENNOJI_SCENE_META,
        load: () => import('./osaka-shitennoji/entry.mjs').then((m) => m.osakaShitennojiScene),
    },
    {
        meta: PETRA_TREASURY_SCENE_META,
        load: () => import('./petra-treasury/entry.mjs').then((m) => m.petraTreasuryScene),
    },
    {
        meta: ENOSHIMA_SHICHIRIGAHAMA_SCENE_META,
        load: () => import('./enoshima-shichirigahama/entry.mjs').then((m) => m.enoshimaShichirigahamaScene),
    },
    {
        meta: KAMAKURA_KOKOMAE_CROSSING_SCENE_META,
        load: () => import('./kamakura-kokomae-crossing/entry.mjs').then((m) => m.kamakuraKokomaeCrossingScene),
    },
    {
        meta: KURA_TAWHITI_CASTLE_HILL_SCENE_META,
        load: () => import('./kura-tawhiti-castle-hill/entry.mjs').then((m) => m.kuraTawhitiCastleHillScene),
    },
    {
        meta: SHIMOKITAZAWA_SHELTER_SCENE_META,
        load: () => import('./shimokitazawa-shelter/entry.mjs').then((m) => m.shimokitazawaShelterScene),
    },
    {
        meta: SHINJUKU_GYOEN_PAVILION_SCENE_META,
        load: () => import('./shinjuku-gyoen-pavilion/entry.mjs').then((m) => m.shinjukuGyoenPavilionScene),
    },
    {
        meta: SUGA_SHRINE_STAIRS_SCENE_META,
        load: () => import('./suga-shrine-stairs/entry.mjs').then((m) => m.sugaShrineStairsScene),
    },
    {
        meta: SF_COIT_TOWER_SCENE_META,
        load: () => import('./sf-coit-tower/entry.mjs').then((m) => m.sfCoitTowerScene),
    },
    {
        meta: POLAND_JASTRZEBIA_GORA_SCENE_META,
        load: () => import('./poland-jastrzebia-gora/entry.mjs').then((m) => m.polandJastrzebiaGoraScene),
    },
    {
        meta: NZ_HOBBITON_MATAMATA_SCENE_META,
        load: () => import('./nz-hobbiton-matamata/entry.mjs').then((m) => m.nzHobbitonMatamataScene),
    },
    {
        meta: SHENZHEN_SKYLINE_SCENE_META,
        load: () => import('./shenzhen-skyline/entry.mjs').then((m) => m.shenzhenSkylineScene),
    },
    {
        meta: LOS_ANGELES_BASIN_SCENE_META,
        load: () => import('./los-angeles-basin/entry.mjs').then((m) => m.losAngelesBasinScene),
    },
]);
const BY_SLUG = new Map(SCENE_REGISTRATIONS.map((reg) => [reg.meta.slug, reg]));
const BY_PLACE_ID = new Map(SCENE_REGISTRATIONS.map((reg) => [reg.meta.placeId, reg]));
export function listSceneMetas() {
    return SCENE_REGISTRATIONS.map((r) => r.meta);
}
export function getSceneRegistration(slug) {
    return BY_SLUG.get(slug);
}
export function getSceneByPlaceId(placeId) {
    return BY_PLACE_ID.get(placeId);
}
export async function loadSceneModule(slug) {
    const reg = BY_SLUG.get(slug);
    if (!reg) {
        throw new Error(`Unknown autonomous scene slug: "${slug}"`);
    }
    return reg.load();
}
export async function mountRegisteredScene(slug, ctx) {
    const mod = await loadSceneModule(slug);
    const fullCtx = {
        ...ctx,
        assetsBase: ctx.assetsBase ?? mod.meta.assetsBase,
        platform: ctx.platform ?? createPlatformBridge(),
        createRenderer: ctx.createRenderer ?? createUnifiedRenderer,
    };
    return mod.mount(fullCtx);
}
