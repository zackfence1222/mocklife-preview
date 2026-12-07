import { defineSceneModule } from '../../runtime/scene-contract.mjs';
import { mountStandaloneIframeScene } from '../_helpers/iframe-scene.mjs';
import { SHINJUKU_GYOEN_PAVILION_SCENE_META } from './meta.mjs';
export const shinjukuGyoenPavilionScene = defineSceneModule({
    meta: SHINJUKU_GYOEN_PAVILION_SCENE_META,
    mount(ctx) {
        return mountStandaloneIframeScene(SHINJUKU_GYOEN_PAVILION_SCENE_META, ctx, {
            background: '#132420',
        });
    },
});
export default shinjukuGyoenPavilionScene;
