import { defineSceneModule } from '../../runtime/scene-contract.mjs';
import { mountViaLegacyDriver } from '../_helpers/driver-adapter.mjs';
import { ROME_COLOSSEUM_SCENE_META } from './meta.mjs';
function dynamicImport(specifier) {
    return import(specifier);
}
export const romeColosseumScene = defineSceneModule({
    meta: ROME_COLOSSEUM_SCENE_META,
    async mount(ctx) {
        const mod = await dynamicImport('../../experiences/drivers/landmark-roam-driver.mjs');
        if (!mod.landmarkRoamDriver)
            throw new Error('landmarkRoamDriver missing');
        return mountViaLegacyDriver(mod.landmarkRoamDriver, ctx, { siteKey: 'rome' });
    },
});
export default romeColosseumScene;
