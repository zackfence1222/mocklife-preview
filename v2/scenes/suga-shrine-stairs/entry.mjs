import { defineSceneModule } from '../../runtime/scene-contract.mjs';
import { mountStandaloneIframeScene } from '../_helpers/iframe-scene.mjs';
import { SUGA_SHRINE_STAIRS_SCENE_META } from './meta.mjs';
export const sugaShrineStairsScene = defineSceneModule({
    meta: SUGA_SHRINE_STAIRS_SCENE_META,
    mount(ctx) {
        return mountStandaloneIframeScene(SUGA_SHRINE_STAIRS_SCENE_META, ctx, {
            background: '#1e1738',
        });
    },
});
export default sugaShrineStairsScene;
