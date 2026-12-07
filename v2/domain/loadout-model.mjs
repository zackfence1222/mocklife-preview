/**
 * Unified Composable Sport & Expedition Loadout Domain Model.
 * Supports both Alpine 5-Slot Expeditions (Everest) and Marine 3-Slot Dives (Maldives/Tabuhan),
 * and allows future sports (Skiing, Surfing, Rock Climbing) to register declarative kit schemas!
 */
import {
  SLOTS as ALPINE_SLOTS,
  ITEMS as ALPINE_ITEMS,
  PRESETS as ALPINE_PRESETS,
  evaluateEquipment,
  createEquipmentSnapshot,
} from '../../equipment.mjs';
import { getParticipant, BODY_METRICS, SKILLS } from '../../participant.mjs';

export { ALPINE_SLOTS, ALPINE_ITEMS, ALPINE_PRESETS, BODY_METRICS, SKILLS, getParticipant, createEquipmentSnapshot };

export const DIVE_KIT_SCHEMA = Object.freeze({
  id: 'tropical-reef-dive',
  title: '礁湖与珊瑚礁潜装',
  recommendedSummary: '高透防雾面镜 · 灵巧推进脚蹼 · 水下相机',
  slots: Object.freeze([
    {
      id: 'mask',
      label: '潜水面镜',
      options: [
        { id: 'clear', name: '高透双镜片', summary: '浅礁还原真实珊瑚色彩', badge: '推荐' },
        { id: 'tinted', name: '镀膜滤光镜', summary: '削弱水面耀斑，视野更柔和', badge: '护眼' },
      ],
    },
    {
      id: 'fins',
      label: '推进脚蹼',
      options: [
        { id: 'agile', name: '灵巧短脚蹼', summary: '绕过珊瑚礁岩转向更敏锐', badge: '推荐' },
        { id: 'cruise', name: '长蹼巡航款', summary: '直线划水更快，转弯半径略大', badge: '高速' },
      ],
    },
    {
      id: 'camera',
      label: '随身记录',
      options: [
        { id: true, name: '携带水下微单', summary: '可在礁区随时定格珊瑚照片并下载', badge: '必带' },
        { id: false, name: '轻装空手潜游', summary: '轻装游过六处礁区生态位', badge: '极简' },
      ],
    },
  ]),
});

export function describeAlpineLoadout(profile = {}) {
  const participant = getParticipant({
    bodyId: profile.bodyId || 'agile',
    techniqueId: profile.techniqueId || 'guided',
  });
  const input = profile.everestLoadout || profile.everestPreset || 'warm';
  const env = {
    sceneTags: ['alpine'],
    temperatureMin: profile.everestVariant === 'winter' ? -46 : -28,
    wind: profile.everestVariant === 'winter' ? 38 : 22,
  };
  const evaluation = evaluateEquipment(participant.body, participant.skills, input, env);
  const oxygenLiters = evaluation.totals.oxygenSeconds === 230 ? 700
    : evaluation.totals.oxygenSeconds === 125 ? 300 : 450;

  return {
    participant,
    evaluation,
    loadout: evaluation.loadout,
    allowed: evaluation.allowed,
    summaryLine: `${evaluation.loadout.name} · 总重 ${evaluation.totals.weightKg.toFixed(1)} kg · 保温 ${evaluation.totals.insulation} · 储氧 ${oxygenLiters} L`,
    metrics: [
      { label: '行囊总重', value: `${evaluation.totals.weightKg.toFixed(1)} kg` },
      { label: '保温储备', value: `${evaluation.totals.insulation}` },
      { label: '冰面抓地', value: `+${evaluation.totals.iceGripBonus}` },
      { label: '氧气预算', value: `${oxygenLiters} L` },
    ],
    warnings: evaluation.warnings.map((w) => w.message),
    blockers: evaluation.blockers.map((b) => b.message),
  };
}

export function describeDiveLoadout(diveLoadout = {}) {
  const mask = diveLoadout.mask === 'tinted' ? '镀膜滤光镜' : '高透双镜片';
  const fins = diveLoadout.fins === 'cruise' ? '长蹼巡航款' : '灵巧短脚蹼';
  const cam = diveLoadout.camera !== false ? '含水下相机' : '轻装无相机';
  return {
    allowed: true,
    loadout: {
      mask: diveLoadout.mask === 'tinted' ? 'tinted' : 'clear',
      fins: diveLoadout.fins === 'cruise' ? 'cruise' : 'agile',
      camera: diveLoadout.camera !== false,
    },
    summaryLine: `${mask} · ${fins} · ${cam}`,
    metrics: [
      { label: '潜水面镜', value: mask },
      { label: '推进脚蹼', value: fins },
      { label: '水下摄影', value: diveLoadout.camera !== false ? '已搭载' : '未携带' },
    ],
    warnings: [],
    blockers: [],
  };
}
