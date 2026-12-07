import { defineSceneModule } from '../../runtime/scene-contract.mjs';
import { mountStandaloneIframeScene } from '../_helpers/iframe-scene.mjs';
import { SF_COIT_TOWER_SCENE_META } from './meta.mjs';
export const sfCoitTowerScene = defineSceneModule({
    meta: SF_COIT_TOWER_SCENE_META,
    mount(ctx) {
        return mountStandaloneIframeScene(SF_COIT_TOWER_SCENE_META, ctx, {
            background: '#0d1926',
        });
    },
});
export default sfCoitTowerScene;
