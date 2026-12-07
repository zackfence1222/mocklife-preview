/**
 * Unified Spark 3DGS runtime foundation (`web/src/runtime/spark.ts`).
 * Lazily loads the single pinned `@sparkjsdev/spark` package (`2.4.0`)
 * so scenes without 3DGS pay zero startup overhead while 3DGS scenes
 * share one canonical Spark instance.
 */
let cachedSparkPromise = null;
export function loadSparkRuntime() {
    if (!cachedSparkPromise) {
        cachedSparkPromise = import('@sparkjsdev/spark');
    }
    return cachedSparkPromise;
}
