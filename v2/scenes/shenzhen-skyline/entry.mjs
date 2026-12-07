import { defineSceneModule } from '../../runtime/scene-contract.mjs';
import { mountStandaloneIframeScene } from '../_helpers/iframe-scene.mjs';
import { SHENZHEN_SKYLINE_SCENE_META } from './meta.mjs';
export const shenzhenSkylineScene = defineSceneModule({
    meta: SHENZHEN_SKYLINE_SCENE_META,
    mount(ctx) {
        return mountStandaloneIframeScene(SHENZHEN_SKYLINE_SCENE_META, ctx, {
            background: '#161b26',
        });
    },
});
export default shenzhenSkylineScene;
