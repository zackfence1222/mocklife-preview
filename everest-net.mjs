// Resilient cross-border asset boot fetch guard for Everest South Col.
// - Caps concurrent heavy binary/image streams (4 streams) so slow cross-border pipes stay stable
// - Coalesces duplicate parallel GET fetches (eliminates double downloads like snow-observations.webp)
// - Uses generous buffered budget (180s) for field-pack/fetch.js multi-MB files (e.g. climber-web.glb)
//   so slow active downloads are NEVER aborted prematurely ("signal is aborted without reason")
// - Uses 35s rolling zero-byte stall watchdog + up to 4 automatic retries with descriptive error messages

const ASSET_RE = /\.(glb|webp|png|jpe?g|u16|blocks|gz|bin|cwg|json)(\?|$)/i;
const MAX_CONCURRENT = 4;
const STALL_MS = 35000;
const CONNECT_MS = 180000;
const MAX_RETRIES = 4;
const RETRY_DELAYS = [600, 1200, 2200, 3500];

function shortName(urlStr) {
  try {
    const p = new URL(urlStr, location.href).pathname;
    return p.slice(p.lastIndexOf('/') + 1) || p;
  } catch {
    return 'asset';
  }
}

function abortWithReason(ctl, msg) {
  try {
    ctl.abort(new Error(msg));
  } catch {
    ctl.abort();
  }
}

export function installBootFetchGuard(rootSignal, onProgress) {
  const prevFetch = globalThis.fetch;
  if (typeof prevFetch !== 'function') return () => {};

  let active = 0;
  const queue = [];
  const inflight = new Map();
  let done = 0;
  let total = 0;
  let bytesLoaded = 0;
  let retries = 0;
  let currentFile = '';
  let lastEmit = 0;
  let uninstalled = false;

  const emit = (force = false) => {
    if (uninstalled || rootSignal?.aborted) return;
    const now = performance.now();
    if (!force && now - lastEmit < 180) return;
    lastEmit = now;
    try {
      onProgress?.({
        done,
        total,
        bytesLoaded,
        mb: bytesLoaded / (1024 * 1024),
        retries,
        currentFile,
      });
    } catch {}
  };

  function acquire(signal) {
    if (active < MAX_CONCURRENT) {
      active++;
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(signal.reason instanceof Error ? signal.reason : new DOMException('Aborted', 'AbortError'));
        return;
      }
      const entry = { resolve, reject, onAbort: null };
      if (signal) {
        entry.onAbort = () => {
          const idx = queue.indexOf(entry);
          if (idx >= 0) queue.splice(idx, 1);
          reject(signal.reason instanceof Error ? signal.reason : new DOMException('Aborted', 'AbortError'));
        };
        signal.addEventListener('abort', entry.onAbort, { once: true });
      }
      queue.push(entry);
    });
  }

  function release() {
    active = Math.max(0, active - 1);
    while (active < MAX_CONCURRENT && queue.length) {
      const next = queue.shift();
      if (next.onAbort && rootSignal) {
        try { rootSignal.removeEventListener('abort', next.onAbort); } catch {}
      }
      active++;
      next.resolve();
      return;
    }
  }

  async function readWithStallWatchdog(resp, ctl, attemptBytesRef, fileLabel) {
    if (!resp.ok) return resp;
    const reader = resp.body && typeof resp.body.getReader === 'function' ? resp.body.getReader() : null;
    if (!reader) {
      const timer = setTimeout(() => abortWithReason(ctl, `资源读取超时：${fileLabel}`), CONNECT_MS);
      try {
        const ab = await resp.arrayBuffer();
        clearTimeout(timer);
        bytesLoaded += ab.byteLength;
        attemptBytesRef.n += ab.byteLength;
        currentFile = fileLabel;
        emit();
        const out = new Response(ab, { status: resp.status, statusText: resp.statusText, headers: resp.headers });
        try { Object.defineProperty(out, 'url', { value: resp.url }); } catch {}
        return out;
      } catch (e) {
        clearTimeout(timer);
        throw ctl.signal.aborted && ctl.signal.reason instanceof Error ? ctl.signal.reason : e;
      }
    }

    const chunks = [];
    let totalLen = 0;
    let stallTimer = setTimeout(() => abortWithReason(ctl, `数据中断超时：${fileLabel}`), STALL_MS);
    try {
      while (true) {
        const { value, done: fin } = await reader.read();
        clearTimeout(stallTimer);
        if (fin) break;
        if (value && value.byteLength) {
          chunks.push(value);
          totalLen += value.byteLength;
          bytesLoaded += value.byteLength;
          attemptBytesRef.n += value.byteLength;
          currentFile = fileLabel;
          emit();
        }
        stallTimer = setTimeout(() => abortWithReason(ctl, `数据中断超时：${fileLabel}`), STALL_MS);
      }
    } catch (e) {
      clearTimeout(stallTimer);
      try { await reader.cancel(); } catch {}
      throw ctl.signal.aborted && ctl.signal.reason instanceof Error ? ctl.signal.reason : e;
    }
    const merged = new Uint8Array(totalLen);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.byteLength;
    }
    const out = new Response(merged.buffer, { status: resp.status, statusText: resp.statusText, headers: resp.headers });
    try { Object.defineProperty(out, 'url', { value: resp.url }); } catch {}
    return out;
  }

  async function fetchOnceWithRetry(input, init, parsed, callerSignal, fileLabel) {
    total++;
    emit();

    await acquire(callerSignal || rootSignal);
    try {
      let lastErr = null;
      for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
        if (callerSignal?.aborted || rootSignal?.aborted) {
          throw new DOMException('离开现场', 'AbortError');
        }
        const ctl = new AbortController();
        const forwardAbort = () => abortWithReason(ctl, '离开现场');
        callerSignal?.addEventListener('abort', forwardAbort, { once: true });
        rootSignal?.addEventListener('abort', forwardAbort, { once: true });
        const connectTimer = setTimeout(() => abortWithReason(ctl, `连接或缓冲超时：${fileLabel}`), CONNECT_MS);
        const attemptBytesRef = { n: 0 };

        try {
          currentFile = fileLabel;
          emit();
          const nextInit = {
            ...(init || {}),
            signal: ctl.signal,
            ...(attempt >= 2 ? { cache: 'no-cache' } : {}),
          };
          const resp = await prevFetch(input instanceof Request ? parsed.href : input, nextInit);
          clearTimeout(connectTimer);
          if (resp.status >= 500 && attempt < MAX_RETRIES) {
            throw new Error(`HTTP ${resp.status} (${fileLabel})`);
          }
          const buffered = await readWithStallWatchdog(resp, ctl, attemptBytesRef, fileLabel);
          done++;
          currentFile = fileLabel;
          emit(true);
          return buffered;
        } catch (err) {
          clearTimeout(connectTimer);
          bytesLoaded = Math.max(0, bytesLoaded - attemptBytesRef.n);
          if (callerSignal?.aborted || rootSignal?.aborted) {
            throw new DOMException('离开现场', 'AbortError');
          }
          const cleanErr = ctl.signal.aborted && ctl.signal.reason instanceof Error
            ? ctl.signal.reason
            : (err instanceof Error ? err : new Error(`${fileLabel}: ${String(err)}`));
          lastErr = cleanErr;
          if (attempt < MAX_RETRIES) {
            retries++;
            currentFile = `${fileLabel} (自动重试 ${attempt + 1}/${MAX_RETRIES})`;
            emit(true);
            await new Promise((r) => setTimeout(r, RETRY_DELAYS[attempt] || 2000));
          }
        } finally {
          callerSignal?.removeEventListener('abort', forwardAbort);
          rootSignal?.removeEventListener('abort', forwardAbort);
        }
      }
      throw lastErr || new Error(`资源载入失败：${fileLabel}`);
    } finally {
      release();
    }
  }

  async function guardedFetch(input, init) {
    const rawUrl = input instanceof Request ? input.url : String(input);
    const method = (init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
    let parsed;
    try {
      parsed = new URL(rawUrl, location.href);
    } catch {
      return prevFetch(input, init);
    }
    const isSameOriginAsset =
      parsed.origin === location.origin &&
      method === 'GET' &&
      ASSET_RE.test(parsed.pathname) &&
      !uninstalled;

    if (!isSameOriginAsset) {
      return prevFetch(input, init);
    }

    const callerSignal = init?.signal || (input instanceof Request ? input.signal : undefined);
    const fileLabel = shortName(parsed.href);
    const hasRange = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined)).has('Range');
    const dedupeKey = !hasRange ? parsed.href : null;

    if (dedupeKey && inflight.has(dedupeKey)) {
      const shared = await inflight.get(dedupeKey);
      return shared.clone();
    }

    const job = fetchOnceWithRetry(input, init, parsed, callerSignal, fileLabel);
    if (dedupeKey) {
      inflight.set(dedupeKey, job);
      job.finally(() => {
        if (inflight.get(dedupeKey) === job) inflight.delete(dedupeKey);
      });
    }
    const result = await job;
    return dedupeKey ? result.clone() : result;
  }

  globalThis.fetch = guardedFetch;

  return function uninstall() {
    if (uninstalled) return;
    uninstalled = true;
    inflight.clear();
    if (globalThis.fetch === guardedFetch) {
      globalThis.fetch = prevFetch;
    }
  };
}
