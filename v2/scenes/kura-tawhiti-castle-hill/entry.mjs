import { defineSceneModule } from '../../runtime/scene-contract.mjs';
import { mountStandaloneIframeScene } from '../_helpers/iframe-scene.mjs';
import { KURA_TAWHITI_CASTLE_HILL_SCENE_META } from './meta.mjs';
export const kuraTawhitiCastleHillScene = defineSceneModule({
    meta: KURA_TAWHITI_CASTLE_HILL_SCENE_META,
    mount(ctx) {
        return mountStandaloneIframeScene(KURA_TAWHITI_CASTLE_HILL_SCENE_META, ctx, {
            background: '#11161c',
        });
    },
});
export default kuraTawhitiCastleHillScene;
