export const stops = ["camp", "trail", "bridge", "climb", "summit"];

export const sceneTitles = {
  camp: "珠峰大本营",
  trail: "昆布冰瀑路口",
  bridge: "冰缝梯桥",
  climb: "昆布冰壁",
  summit: "珠峰峰顶",
};

export function sceneUrl(scene, cinema, arrived = false) {
  const query = new URLSearchParams({ journey: "1" });
  if (scene === "bridge") query.set("challenge", "1");
  if (scene === "trail") query.set("junction", "1");
  if (cinema) query.set("cinema", "1");
  if (scene === "summit" && arrived) query.set("arrived", "1");
  return `../${scene}/index.html?${query}`;
}

const shot = (id, title) => ({ id, title });
const ridge = [
  shot("ridge-wind", "风越过山脊"),
  shot("fixed-line", "抵达固定绳下方"),
];

export const chapters = {
  "world-camp": {
    title: "珠峰 · 抵达大本营",
    shots: [
      shot("everest-aerial", "珠峰上空"),
      shot("camp-portrait", "进入大本营"),
    ],
  },
  "camp-icefall": {
    title: "大本营 → 昆布冰瀑",
    shots: [
      shot("camp-aerial", "离开大本营"),
      shot("ice-valley", "抵达冰瀑路口"),
    ],
  },
  "junction-bridge": {
    title: "冰瀑路口 → 梯桥",
    shots: [shot("fissure", "走到冰缝边缘")],
  },
  "junction-climb": {
    title: "冰瀑路口 → 冰壁",
    shots: [shot("lower-face", "沿冰面寻找抓点")],
  },
  "bridge-summit": {
    title: "冰缝对岸 → 冲顶固定绳",
    shots: ridge,
  },
  "climb-summit": {
    title: "冰壁上方 → 冲顶固定绳",
    shots: ridge,
  },
  "summit-finish": {
    title: "珠峰 · 8,848.86 米",
    shots: [
      shot("summit-portrait", "最后几步"),
      shot("summit-outlook", "成功登顶"),
    ],
  },
};
