/**
 * Security URL validation helpers to prevent javascript:/data:/vbscript: XSS
 * and open-redirect vulnerabilities across dynamic links and redirects.
 */

export function getSafeExternalUrl(rawUrl, { allowRelative = false } = {}) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function getSafeRedirectPath(rawPath, fallback = '/dashboard') {
  if (!rawPath || typeof rawPath !== 'string') return fallback;
  const trimmed = rawPath.trim();
  if (
    trimmed.startsWith('/') &&
    !trimmed.startsWith('//') &&
    !trimmed.includes('\\') &&
    !trimmed.startsWith('/login') &&
    !trimmed.startsWith('/register') &&
    !trimmed.startsWith('/signup') &&
    !trimmed.startsWith('/session-expired')
  ) {
    return trimmed;
  }
  return fallback;
}
