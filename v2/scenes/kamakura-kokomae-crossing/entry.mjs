import { defineSceneModule } from '../../runtime/scene-contract.mjs';
import { mountStandaloneIframeScene } from '../_helpers/iframe-scene.mjs';
import { KAMAKURA_KOKOMAE_CROSSING_SCENE_META } from './meta.mjs';
export const kamakuraKokomaeCrossingScene = defineSceneModule({
    meta: KAMAKURA_KOKOMAE_CROSSING_SCENE_META,
    mount(ctx) {
        return mountStandaloneIframeScene(KAMAKURA_KOKOMAE_CROSSING_SCENE_META, ctx, {
            background: '#102438',
        });
    },
});
export default kamakuraKokomaeCrossingScene;
