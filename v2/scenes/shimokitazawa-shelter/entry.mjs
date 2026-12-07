import { defineSceneModule } from '../../runtime/scene-contract.mjs';
import { mountStandaloneIframeScene } from '../_helpers/iframe-scene.mjs';
import { SHIMOKITAZAWA_SHELTER_SCENE_META } from './meta.mjs';
export const shimokitazawaShelterScene = defineSceneModule({
    meta: SHIMOKITAZAWA_SHELTER_SCENE_META,
    mount(ctx) {
        return mountStandaloneIframeScene(SHIMOKITAZAWA_SHELTER_SCENE_META, ctx, {
            background: '#160d1f',
        });
    },
});
export default shimokitazawaShelterScene;
