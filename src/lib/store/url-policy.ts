/**
 * Store URLs are customer-facing data. Keep this validator deliberately small
 * and shared by admin saves, public catalog filtering, checkout and delivery.
 * A URL that is not an absolute HTTPS URL is never a buyer delivery link.
 */
export function isHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && Boolean(url.hostname);
  } catch {
    return false;
  }
}

export function assertHttpsUrl(value: unknown, label = 'URL') {
  if (!isHttpsUrl(value)) throw new Error(`${label} must be a valid HTTPS URL.`);
  return String(value).trim();
}

/** `javascript:`, `data:`, `file:`, relative URLs and plain HTTP all fail. */
export function isRejectedStoreUrl(value: unknown) {
  if (typeof value !== 'string') return true;
  const trimmed = value.trim().toLowerCase();
  return trimmed.startsWith('javascript:')
    || trimmed.startsWith('data:')
    || trimmed.startsWith('file:')
    || !isHttpsUrl(value);
}
