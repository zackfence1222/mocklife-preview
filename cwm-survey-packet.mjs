import {surveyBuffer} from './survey-buffer.mjs';

// CWG1 stores contiguous little-endian words in byte planes. Subtractions use
// integer bit patterns, including where the source holds floating-point data.
export function unpackSurveyWords(buffer, expectedBytes) {
  const view = new DataView(buffer), input = new Uint8Array(buffer);
  if (input.length < 12 || view.getUint32(0) !== 0x43574731) throw Error('地形资料头部无效');
  const size = view.getUint32(4, true), sections = view.getUint32(8, true);
  let src = 12 + sections * 8, dest = 0;
  if (!sections || sections > 8 || size !== expectedBytes || src + size !== input.length) {
    throw Error('地形资料尺寸不符');
  }
  const output = new ArrayBuffer(size), target = new DataView(output);
  for (let section = 0; section < sections; section++) {
    const at = 12 + section * 8, count = view.getUint32(at, true);
    const width = input[at+4], order = input[at+5], zigzag = input[at+6];
    if (![1, 2, 4].includes(width) || order > 2 || zigzag > 1 || input[at+7] ||
        !count || dest + count * width > size) throw Error('地形资料分段无效');
    let previous = 0, previousDelta = 0;
    for (let i = 0; i < count; i++) {
      let value = input[src+i];
      if (width >= 2) value |= input[src+count+i] << 8;
      if (width === 4) value |= input[src+2*count+i] << 16 | input[src+3*count+i] << 24;
      if (zigzag) value = (value >>> 1) ^ -(value & 1);
      if (order === 2) value = previousDelta = (previousDelta + value) | 0;
      if (order) value = previous = (previous + value) | 0;
      if (width === 4) target.setUint32(dest, value, true);
      else if (width === 2) target.setUint16(dest, value, true);
      else target.setUint8(dest, value);
      dest += width;
    }
    src += count * width;
  }
  if (dest !== size) throw Error('地形资料分段长度不符');
  return output;
}

export async function readCwmSurvey(response, file, expectedBytes) {
  const buffer = await surveyBuffer(response, file.endsWith('.gz'));
  if (file.endsWith('.cwg.gz')) return unpackSurveyWords(buffer, expectedBytes);
  if (buffer.byteLength !== expectedBytes) throw Error('地形资料长度不符');
  return buffer;
}

// Keep the published survey descriptors and their original decoded filenames
// stable. Cached V51 descriptors and a V52 reader therefore agree on identity.
export async function loadCwmSurvey(original, signal, expectedBytes) {
  const packed = new URL(original);
  packed.pathname = packed.pathname.replace(/\.gz$/, '') + '.cwg.gz';
  const options = {signal, cache:'force-cache'};
  let response;
  try {
    response = await fetch(packed, options);
  } catch (error) {
    if (signal?.aborted) throw error;
    // A player who opens V52 offline may only have the old HTTP cache entry.
    const cached = await fetch(original, {signal, mode:'same-origin', cache:'only-if-cached'})
      .catch(() => null);
    if (!cached?.ok) throw error;
    return readCwmSurvey(cached, original.pathname, expectedBytes);
  }
  const missing = response.status === 404 || response.status === 410 ||
    (response.ok && response.headers.get('content-type')?.startsWith('text/html'));
  if (missing) {
    const legacy = await fetch(original, options);
    if (!legacy.ok) throw Error('地形资料暂未载入：' + legacy.status);
    return readCwmSurvey(legacy, original.pathname, expectedBytes);
  }
  if (!response.ok) throw Error('地形资料暂未载入：' + response.status);
  return readCwmSurvey(response, packed.pathname, expectedBytes);
}
