/**
 * Soneva Jani Water Villa Autonomous Scene Entry (`web/src/scenes/soneva-jani/entry.ts`).
 * Geographically anchored in Noonu Atoll, Maldives (`5.7200, 73.4140`).
 */
import { defineSceneModule } from '../../runtime/scene-contract.mjs';
import { mountViaLegacyDriver } from '../_helpers/driver-adapter.mjs';
import { SONEVA_JANI_SCENE_META } from './meta.mjs';
function dynamicImport(specifier) {
    return import(specifier);
}
export const sonevaJaniScene = defineSceneModule({
    meta: SONEVA_JANI_SCENE_META,
    async mount(ctx) {
        const mod = await dynamicImport('../../experiences/drivers/tabuhan-dive-driver.mjs');
        if (!mod.tabuhanDiveDriver)
            throw new Error('tabuhanDiveDriver missing');
        return mountViaLegacyDriver(mod.tabuhanDiveDriver, ctx, {
            entryUrl: './scene-visits/tabuhan/journey/index.html',
        });
    },
});
export default sonevaJaniScene;
