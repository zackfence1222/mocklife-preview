import { microHeight } from "./scene-math.js";
let heights;
self.onmessage = async ({ data: { id, base, entry, init } }) => {
  try {
    if (init) {
      heights = init;
      postMessage({ id, ready: true });
      return;
    }
    const response = await fetch(base + entry.file);
    if (!response.ok) throw Error(`${entry.file}: ${response.status}`);
    const buffer = await new Response(
      response.body.pipeThrough(new DecompressionStream("gzip")),
    ).arrayBuffer();
    if (buffer.byteLength !== entry.decodedBytes)
      throw Error(`损坏的地形数据：${entry.file}`);
    let micro;
    if (entry.kind === "ground" && heights) {
      const p = entry.attributes.position;
      const pos = new Float32Array(buffer, p.byteOffset, p.count * 3);
      micro = new Float32Array(p.count);
      for (let i = 0; i < p.count; i++)
        micro[i] = microHeight(
          heights[0],
          heights[1],
          pos[i * 3],
          -pos[i * 3 + 2],
        );
    }
    postMessage(
      { id, buffer, micro },
      micro ? [buffer, micro.buffer] : [buffer],
    );
  } catch (error) {
    postMessage({ id, error: error.message });
  }
};
