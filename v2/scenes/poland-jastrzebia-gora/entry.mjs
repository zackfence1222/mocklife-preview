import { defineSceneModule } from '../../runtime/scene-contract.mjs';
import { mountStandaloneIframeScene } from '../_helpers/iframe-scene.mjs';
import { POLAND_JASTRZEBIA_GORA_SCENE_META } from './meta.mjs';
export const polandJastrzebiaGoraScene = defineSceneModule({
    meta: POLAND_JASTRZEBIA_GORA_SCENE_META,
    mount(ctx) {
        return mountStandaloneIframeScene(POLAND_JASTRZEBIA_GORA_SCENE_META, ctx, {
            background: '#0d1b28',
        });
    },
});
export default polandJastrzebiaGoraScene;
