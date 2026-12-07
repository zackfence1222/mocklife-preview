import {surveyBuffer} from './survey-buffer.mjs';

export const summitGeometryURL = new URL('./assets/summit-scene/summit.scp.gz', import.meta.url);
const legacyURL = new URL('summit.glb.gz', summitGeometryURL);
const glbTag = 0x46546c67, packetTag = 0x31504353;

// The GLB JSON, images and padding pass through unchanged. Each packed accessor
// stores unsigned little-endian words in lane / byte / vertex order.
export function decodeSummitGeometry(source) {
  const view = new DataView(source), input = new Uint8Array(source);
  if (input.length < 12) throw Error('峰顶模型头部不完整');
  const tag = view.getUint32(0, true);
  if (tag === glbTag && view.getUint32(4, true) === 2 &&
      view.getUint32(8, true) === input.length) return source;
  if (tag !== packetTag) throw Error('无法识别峰顶模型格式');
  const count = view.getUint16(4, true), header = 8 + 12 * count;
  const length = input.length - header;
  if (count > 128 || view.getUint16(6, true) !== 0 || length < 28 ||
      view.getUint32(header, true) !== glbTag || view.getUint32(header + 4, true) !== 2 ||
      view.getUint32(header + 8, true) !== length) throw Error('峰顶模型长度不符');
  const output = source.slice(header), target = new DataView(output);
  let previousEnd = 28 + view.getUint32(header + 12, true);
  for (let i = 0; i < count; i++) {
    const entry = 8 + 12 * i;
    const offset = view.getUint32(entry, true), words = view.getUint32(entry + 4, true);
    const width = input[entry + 8], lanes = input[entry + 9], filter = input[entry + 10];
    if ((width !== 2 && width !== 4) || lanes < 1 || lanes > 4 || !words || words % lanes ||
        filter < 1 || filter > 5 || input[entry + 11] || offset % width ||
        offset < previousEnd || offset + words * width > length) throw Error('峰顶模型数据段无效');
    previousEnd = offset + words * width;
    const size = words / lanes, mask = width === 2 ? 0xffff : -1;
    for (let lane = 0; lane < lanes; lane++) {
      const plane = header + offset + lane * width * size;
      let previous = 0, delta = 0, destination = offset + lane * width;
      for (let k = 0; k < size; k++, destination += lanes * width) {
        let value = input[plane+k] | input[plane+size+k] << 8;
        if (width === 4) value |= input[plane+2*size+k] << 16 | input[plane+3*size+k] << 24;
        if (filter >= 4) value = (value >>> 1) ^ -(value & 1);
        if (filter === 5) value = delta = (delta + value) & mask;
        if (filter === 3) value ^= previous;
        else if (filter !== 1) value = (previous + value) & mask;
        previous = value;
        if (width === 4) target.setUint32(destination, value, true);
        else target.setUint16(destination, value, true);
      }
    }
  }
  return output;
}

async function fetchGeometry(signal) {
  const options = {signal, cache: 'force-cache'};
  try {
    const response = await fetch(summitGeometryURL, options);
    const missing = response.status === 404 || response.status === 410 ||
      (response.ok && response.headers.get('content-type')?.startsWith('text/html'));
    if (!missing) return response;
  } catch (error) {
    if (signal?.aborted) throw error;
    // Upgraded offline players may already have the old GLB. Consult only that
    // same-origin cache entry, preserving the original failure on a cache miss.
    const cached = await fetch(legacyURL, {signal, cache:'only-if-cached', mode:'same-origin'}).catch(() => null);
    if (signal?.aborted) throw signal.reason ?? error;
    if (!cached?.ok) throw error;
    return cached;
  }
  return fetch(legacyURL, options);
}

// Both static-host gzip delivery modes go through the same decoder. An older
// deployment or cache can supply its standard GLB at the legacy URL.
export async function loadSummitGeometry(signal) {
  const response = await fetchGeometry(signal);
  if (!response.ok) throw Error('峰顶模型暂未载入（' + response.status + '）');
  const bytes = await surveyBuffer(response, true);
  if (signal?.aborted) throw signal.reason ?? new DOMException('已离开峰顶', 'AbortError');
  return decodeSummitGeometry(bytes);
}
