// 纯游戏规则示例：不依赖浏览器或引擎。全部字段使用含义明确的名字。
// 这里的数值是游戏参数，不是对真实人体的预测。
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export const BODY_PROFILES = {
  endurance: { endurance: 80, strength: 70, balance: 55, agility: 60, carryCapacityKg: 18 },
  agile: { endurance: 60, strength: 60, balance: 80, agility: 80, carryCapacityKg: 14 },
};

// 这里存的是穿戴后的总配置，已包含固定的 8 kg 基础装备。
export const GEAR_LOADOUTS = {
  warm: { weightKg: 10, bulk: 7, rigidity: 7, insulation: 80, iceGripBonus: 0 },
  grip: { weightKg: 9.5, bulk: 5, rigidity: 5, insulation: 60, iceGripBonus: 20 },
};

export function getCapabilities(body, gear, resources, surfaceGrip = 50, iceGripApplies = true) {
  const loadRatio = gear.weightKg / body.carryCapacityKg;
  const impairment = clamp(
    0.25 * resources.fatigue
      + 0.25 * Math.max(0, 30 - resources.stamina)
      + 0.2 * Math.max(0, resources.coldLoad - 40), 0, 30);
  const balance = clamp(body.balance - impairment - 12 * loadRatio - 0.5 * gear.bulk, 15, 100);
  const strength = clamp(body.strength - impairment - 12 * loadRatio - 0.5 * gear.rigidity, 15, 100);
  const speedMultiplier = clamp(1 + 0.003 * (body.agility - 60) - 0.18 * loadRatio
    - 0.004 * (gear.bulk + gear.rigidity) - 0.006 * impairment, 0.55, 1.1);
  return {
    loadRatio, impairment, balance, strength, speedMultiplier,
    grip: clamp(surfaceGrip + (iceGripApplies ? gear.iceGripBonus : 0) - 0.5 * impairment - 8 * loadRatio, 10, 100),
    correctionStrength: 0.35 + 0.006 * balance,
    maxReach: clamp(0.65 + 0.004 * strength - 0.004 * gear.rigidity, 0.6, 1),
    staminaCostMultiplier: (1 + 0.6 * loadRatio) * (1 + (60 - body.endurance) / 100)
      * (1 + impairment / 100),
    fatigueCostMultiplier: (1 + 0.5 * loadRatio) * 100 / (body.endurance + 40),
  };
}

