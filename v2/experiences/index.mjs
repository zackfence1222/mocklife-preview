import { createGameplayRegistry } from '../registries/gameplay-registry.mjs';
import { everest3DDriver } from './drivers/everest-3d-driver.mjs';
import { everestTraverseDriver } from './drivers/everest-traverse-driver.mjs';
import { mountainExpeditionDriver } from './drivers/mountain-expedition-driver.mjs';
import { tabuhanDiveDriver } from './drivers/tabuhan-dive-driver.mjs';
import { landmarkRoamDriver } from './drivers/landmark-roam-driver.mjs';
import { nationalTrailDriver } from './drivers/national-trail-driver.mjs';
import { realSceneDriver } from './drivers/real-scene-driver.mjs';
import { publishedSceneDriver } from './drivers/published-scene-driver.mjs';
import { sharpPhotoDriver } from './drivers/sharp-photo-driver.mjs';
import { autonomousSceneDriver } from './drivers/autonomous-scene-driver.mjs';

export function buildDefaultGameplayRegistry() {
  return createGameplayRegistry([
    everest3DDriver,
    everestTraverseDriver,
    mountainExpeditionDriver,
    tabuhanDiveDriver,
    landmarkRoamDriver,
    nationalTrailDriver,
    realSceneDriver,
    publishedSceneDriver,
    sharpPhotoDriver,
    autonomousSceneDriver,
  ]);
}

export function resolveExperienceDriver(gameplayRegistry, experience, sceneManifest = null) {
  if (!gameplayRegistry) return null;
  if (experience?.driver === 'real-scene' || sceneManifest?.runtime === 'real-scene-v2') {
    return gameplayRegistry.getDriver('real-scene') || gameplayRegistry.getDriver(experience?.driver);
  }
  return gameplayRegistry.getDriver(experience?.driver);
}
