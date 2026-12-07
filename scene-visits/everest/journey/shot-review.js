import { createEquipmentSnapshot } from "./gear.js";
import { sceneUrl } from "./route.js";

const byId = (id) => document.getElementById(id);
const shots = new Map([
  ["leave-camp", "离开营地", "camp", 3.6],
  ["icefield-approach", "接近冰塔", "trail", 3.4],
  ["icewall-crossing", "扶住冰壁", "trail", 3.4],
  ["junction-arrival", "抵达冰瀑路口", "trail", 3.4],
  ["ladder-crossing", "踏上梯桥", "bridge", 3.6],
  ["ice-climb", "扶冰上攀", "trail", 3.6],
  ["whiteout", "顶风前行", "trail", 3.7],
  ["ridge-approach", "接近雪脊", "trail", 3.7],
  ["climb-exit", "翻过冰壁", "climb", 3.6],
  ["summit-ridge", "峰顶雪脊", "summit", 3.9],
  ["summit-arrival", "峰顶远眺", "summit", 3.8],
].map(([id, title, scene, seconds]) => [id, { id, title, scene, seconds }]));
for (const shot of shots.values())
  byId("shot").append(new Option(shot.title, shot.id));
const idParam = new URLSearchParams(location.search).get("shot");
if (shots.has(idParam)) byId("shot").value = idParam;
const loadout = createEquipmentSnapshot(
  new URLSearchParams(location.search).get("gear") || "warm",
);
let current;
let recording = false;

function send(frame, event, detail) {
  frame.contentWindow.postMessage(
    { type: "everest-journey", event, ...detail },
    location.origin,
  );
}

function showShot() {
  const id = byId("shot").value;
  const scene = shots.get(id).scene;
  if (current?.scene === scene) {
    send(current.frame, "shot", {
      detail: { id, progress: Number(byId("position").value) },
    });
    return;
  }
  const frame = document.createElement("iframe");
  frame.title = scene;
  frame.src = sceneUrl(scene, true);
  current = { frame, scene };
  byId("capture").disabled = true;
  byId("record").disabled = true;
  byId("state").textContent = "正在载入场景…";
  byId("stage").replaceChildren(frame);
}

window.addEventListener("message", ({ origin, source, data }) => {
  if (
    origin !== location.origin ||
    source !== current?.frame.contentWindow ||
    data?.type !== "everest-scene"
  )
    return;
  if (data.event === "ready") {
    const shot = current;
    send(shot.frame, "equip", { loadout });
    showShot();
    nextPaint().then(() => {
      if (current !== shot) return;
      byId("state").textContent = "镜头已载入";
      byId("capture").disabled = false;
      byId("record").disabled = !("VideoEncoder" in window);
    });
  } else if (data.event === "error") {
    byId("state").textContent = data.detail?.message || "场景加载失败";
  }
});

function nextPaint() {
  return new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(resolve)),
  );
}

async function capture() {
  const selected = byId("shot").value;
  await nextPaint();
  const canvas = current.frame.contentDocument.querySelector("canvas");
  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) throw new Error("未能保存画面");
  download(blob, `${selected}.png`);
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

async function record() {
  if (recording) return;
  const view = current;
  const shot = shots.get(byId("shot").value);
  const fps = 24,
    width = 1920,
    height = 1080,
    count = Math.round(shot.seconds * fps);
  const config = {
    codec: "avc1.640028",
    width,
    height,
    framerate: fps,
    bitrate: 14000000,
    avc: { format: "annexb" },
  };
  if (!(await VideoEncoder.isConfigSupported(config)).supported)
    throw Error("这个浏览器不支持 H.264 编码");
  const segments = [];
  let error;
  const encoder = new VideoEncoder({
    output(chunk) {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      segments.push(data);
    },
    error(reason) {
      error = reason;
    },
  });
  const target = document.createElement("canvas");
  target.width = width;
  target.height = height;
  const ctx = target.getContext("2d", { alpha: false });
  const source = view.frame.contentDocument.querySelector("canvas");
  const controls = ["shot", "position", "record", "capture"].map(byId);
  recording = true;
  controls.forEach((control) => (control.disabled = true));
  try {
    encoder.configure(config);
    for (let index = 0; index < count; index++) {
      if (error) throw error;
      send(view.frame, "shot", {
        detail: { id: shot.id, progress: index / (count - 1) },
      });
      await nextPaint();
      ctx.drawImage(source, 0, 0, width, height);
      const frame = new VideoFrame(target, {
        timestamp: Math.round((index / fps) * 1000000),
      });
      encoder.encode(frame, { keyFrame: index % 48 === 0 });
      frame.close();
      if (index % 12 === 0)
        byId("state").textContent = `正在导出 ${index + 1}/${count} 帧`;
      if (encoder.encodeQueueSize > 10) await encoder.flush();
    }
    await encoder.flush();
    if (error) throw error;
    download(new Blob(segments, { type: "video/h264" }), `${shot.id}.h264`);
    byId("state").textContent = "已导出 1920×1080 · 24 fps";
  } finally {
    if (encoder.state !== "closed") encoder.close();
    recording = false;
    controls.forEach((control) => (control.disabled = false));
  }
}
byId("record").onclick = () =>
  record().catch((error) => {
    byId("state").textContent = error.message;
  });

byId("position").oninput = byId("shot").onchange = showShot;
byId("capture").onclick = () =>
  capture().catch((error) => {
    byId("state").textContent = error.message;
  });
showShot();
