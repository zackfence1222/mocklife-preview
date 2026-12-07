/**
 * Mount Everest Autonomous Scene Entry (`web/src/scenes/everest/entry.ts`).
 * Owns Everest's South Col 1:1 traverse/ski/paraglide engine and classic 3D camp journey.
 */
import { defineSceneModule } from '../../runtime/scene-contract.mjs';
import { mountViaLegacyDriver } from '../_helpers/driver-adapter.mjs';
import { EVEREST_SCENE_META } from './meta.mjs';
function dynamicImport(specifier) {
    return import(specifier);
}
export const everestScene = defineSceneModule({
    meta: EVEREST_SCENE_META,
    async mount(ctx) {
        const driverId = typeof ctx.experience?.driver === 'string' ? ctx.experience.driver : 'everest-traverse';
        if (driverId === 'everest-3d') {
            const mod = await dynamicImport('../../experiences/drivers/everest-3d-driver.mjs');
            if (!mod.everest3DDriver)
                throw new Error('everest3DDriver missing');
            return mountViaLegacyDriver(mod.everest3DDriver, ctx);
        }
        const mod = await dynamicImport('../../experiences/drivers/everest-traverse-driver.mjs');
        if (!mod.everestTraverseDriver)
            throw new Error('everestTraverseDriver missing');
        return mountViaLegacyDriver(mod.everestTraverseDriver, ctx);
    },
});
export default everestScene;
