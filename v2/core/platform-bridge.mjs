/**
 * Compatibility re-export shim. Canonical implementation lives in `web/src/runtime/platform-bridge.ts`.
 */
export { isNativeIOS, postNativeMessage, triggerHaptic, setKeepAwake, shareNative, openExternal, createPlatformBridge, } from '../runtime/platform-bridge.mjs';
