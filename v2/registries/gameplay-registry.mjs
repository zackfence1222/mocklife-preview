/**
 * Declarative Gameplay / 3D Experience Driver Registry.
 * Standardizes lifecycle across Equipped Outdoor Expeditions (50%) and Scenic 3D Roams (50%):
 *   driver.mount(container, context) -> Promise<{ pause, resume, setMuted, toggleGuided, resetPose, destroy }>
 */
export function defineExperienceDriver(definition) {
  if (!definition?.id || typeof definition.mount !== 'function') {
    throw new Error(`Invalid ExperienceDriver: ${definition?.id}`);
  }
  return Object.freeze({
    id: definition.id,
    kind: definition.kind === 'expedition' ? 'expedition' : 'roam',
    title: definition.title || definition.id,
    supportsGuidedCruise: Boolean(definition.supportsGuidedCruise),
    supportsViewToggle: Boolean(definition.supportsViewToggle),
    ...(Array.isArray(definition.lightingPresets) ? { lightingPresets: definition.lightingPresets } : {}),
    ...(Array.isArray(definition.lensActions) ? { lensActions: definition.lensActions } : {}),
    mount: definition.mount,
  });
}

export function createGameplayRegistry(drivers = []) {
  const map = new Map();

  function register(driver) {
    const normalized = defineExperienceDriver(driver);
    map.set(normalized.id, normalized);
    return normalized;
  }

  for (const d of drivers) register(d);

  return {
    register,
    getDriver: (id) => map.get(id) || null,
    getAllDrivers: () => [...map.values()],
  };
}
