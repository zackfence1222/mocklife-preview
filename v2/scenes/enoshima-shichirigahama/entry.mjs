import { defineSceneModule } from '../../runtime/scene-contract.mjs';
import { mountStandaloneIframeScene } from '../_helpers/iframe-scene.mjs';
import { ENOSHIMA_SHICHIRIGAHAMA_SCENE_META } from './meta.mjs';
export const enoshimaShichirigahamaScene = defineSceneModule({
    meta: ENOSHIMA_SHICHIRIGAHAMA_SCENE_META,
    mount(ctx) {
        return mountStandaloneIframeScene(ENOSHIMA_SHICHIRIGAHAMA_SCENE_META, ctx, {
            background: '#1a1224',
        });
    },
});
export default enoshimaShichirigahamaScene;
