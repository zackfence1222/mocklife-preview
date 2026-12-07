import { defineSceneModule } from '../../runtime/scene-contract.mjs';
import { mountStandaloneIframeScene } from '../_helpers/iframe-scene.mjs';
import { NZ_HOBBITON_MATAMATA_SCENE_META } from './meta.mjs';
export const nzHobbitonMatamataScene = defineSceneModule({
    meta: NZ_HOBBITON_MATAMATA_SCENE_META,
    mount(ctx) {
        return mountStandaloneIframeScene(NZ_HOBBITON_MATAMATA_SCENE_META, ctx, {
            background: '#10221c',
        });
    },
});
export default nzHobbitonMatamataScene;
