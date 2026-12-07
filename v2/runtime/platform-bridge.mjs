/**
 * Minimal cross-platform bridge between MockLife Web (`web/dist/`) and the iOS WKWebView shell (`ios/App/`).
 * Falls back cleanly to standard Web APIs when running in desktop or mobile browsers.
 */
function getWindow() {
    return typeof globalThis.window !== 'undefined'
        ? globalThis.window
        : undefined;
}
function getIOSMessageHandler() {
    return getWindow()?.webkit?.messageHandlers?.mocklife ?? null;
}
export function isNativeIOS() {
    const win = getWindow();
    return Boolean(win?.__MOCKLIFE_NATIVE__?.platform === 'ios' || getIOSMessageHandler());
}
export function postNativeMessage(action, payload = {}) {
    const handler = getIOSMessageHandler();
    if (!handler || typeof handler.postMessage !== 'function')
        return false;
    try {
        handler.postMessage({ action, ...payload });
        return true;
    }
    catch {
        return false;
    }
}
export function triggerHaptic(style = 'light') {
    if (postNativeMessage('haptic', { style }))
        return true;
    if (typeof globalThis.navigator?.vibrate === 'function') {
        globalThis.navigator.vibrate(style === 'heavy' ? 24 : style === 'medium' ? 14 : 8);
        return true;
    }
    return false;
}
export function setKeepAwake(enabled) {
    return postNativeMessage('keepAwake', { enabled: Boolean(enabled) });
}
export async function shareNative({ text = '', url = '' } = {}) {
    if (postNativeMessage('share', { text, url }))
        return true;
    if (typeof globalThis.navigator?.share === 'function') {
        try {
            await globalThis.navigator.share({ text, url });
            return true;
        }
        catch {
            return false;
        }
    }
    return false;
}
export function openExternal(url) {
    if (!url)
        return false;
    if (postNativeMessage('openExternal', { url }))
        return true;
    getWindow()?.open?.(url, '_blank', 'noopener,noreferrer');
    return true;
}
export function createPlatformBridge() {
    return Object.freeze({
        isNativeIOS,
        postNativeMessage,
        triggerHaptic,
        setKeepAwake,
        shareNative,
        openExternal,
    });
}
