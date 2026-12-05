/**
 * Defensive URL and storage path utilities.
 * Enforces root-origin normalization and trailing-slash stripping.
 */

export function normalizeRootOrigin(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return '';
  }
  try {
    return new URL(trimmed).origin;
  } catch {
    return trimmed.replace(/\/+$/, '');
  }
}

export function normalizeApiBaseUrl(rawUrl: string): string {
  const origin = normalizeRootOrigin(rawUrl);
  if (!origin) {
    return 'http://localhost:8000/api/v1';
  }
  return `${origin}/api/v1`;
}

export function normalizeOriginHeader(origin: string): string {
  return origin.trim().replace(/\/+$/, '');
}

export function sanitizeStorageBucket(bucket: string): string {
  return bucket.trim().replace(/^\/+|\/+$/g, '');
}

export function sanitizeObjectKey(key: string): string {
  return key.trim().replace(/^\/+/, '');
}
