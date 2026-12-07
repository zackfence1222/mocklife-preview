export async function fetchOptionalJson(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2200), cache: 'no-cache' });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}
