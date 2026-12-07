import { defineSceneModule } from '../../runtime/scene-contract.mjs';
import { mountStandaloneIframeScene } from '../_helpers/iframe-scene.mjs';
import { LOS_ANGELES_BASIN_SCENE_META } from './meta.mjs';
export const losAngelesBasinScene = defineSceneModule({
    meta: LOS_ANGELES_BASIN_SCENE_META,
    mount(ctx) {
        return mountStandaloneIframeScene(LOS_ANGELES_BASIN_SCENE_META, ctx, {
            background: '#171b24',
        });
    },
});
export default losAngelesBasinScene;
