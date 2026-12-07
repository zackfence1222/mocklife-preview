/**
 * Deterministic resource lifecycle scope.
 * Every surface, sheet, and 3D experience driver owns one DisposableScope
 * so RAF loops, DOM listeners, AbortControllers, timers, and GPU resources
 * are guaranteed to release idempotently on teardown.
 */
export function createDisposableScope() {
  const cleanups = new Set();
  const abortController = new AbortController();
  let disposed = false;

  function add(cleanup) {
    if (typeof cleanup !== 'function') {
      if (cleanup && typeof cleanup.destroy === 'function') {
        return add(() => cleanup.destroy());
      }
      if (cleanup && typeof cleanup.dispose === 'function') {
        return add(() => cleanup.dispose());
      }
      return cleanup;
    }
    if (disposed) {
      try { cleanup(); } catch (err) { console.warn('[DisposableScope] late cleanup error:', err); }
      return cleanup;
    }
    cleanups.add(cleanup);
    return cleanup;
  }

  function listen(target, type, handler, options = {}) {
    if (!target?.addEventListener || disposed) return () => {};
    const opts = typeof options === 'boolean'
      ? { capture: options, signal: abortController.signal }
      : { ...options, signal: abortController.signal };
    target.addEventListener(type, handler, opts);
    return () => target.removeEventListener(type, handler, opts);
  }

  function timeout(fn, ms) {
    if (disposed) return 0;
    const id = setTimeout(() => {
      cleanups.delete(cancel);
      if (!disposed) fn();
    }, ms);
    const cancel = () => clearTimeout(id);
    cleanups.add(cancel);
    return id;
  }

  function raf(fn) {
    if (disposed) return 0;
    const id = requestAnimationFrame((now) => {
      cleanups.delete(cancel);
      if (!disposed) fn(now);
    });
    const cancel = () => cancelAnimationFrame(id);
    cleanups.add(cancel);
    return id;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    abortController.abort();
    const list = [...cleanups].reverse();
    cleanups.clear();
    for (const fn of list) {
      try {
        fn();
      } catch (err) {
        console.warn('[DisposableScope] cleanup failed:', err);
      }
    }
  }

  return {
    get disposed() { return disposed; },
    get signal() { return abortController.signal; },
    add,
    listen,
    timeout,
    raf,
    dispose,
    destroy: dispose,
  };
}
