/**
 * Zero-dependency GDPR & DPDP Cookie Consent Manager.
 * Persists explicit user consent in localStorage and gates all non-essential scripts/telemetry.
 */

export const COOKIE_CONSENT_KEY = 'aveora_cookie_consent';
export const OPEN_COOKIE_SETTINGS_EVENT = 'aveora:open-cookie-settings';
export const COOKIE_CONSENT_CHANGED_EVENT = 'aveora:cookie-consent-changed';

export function getCookieConsent() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && (parsed.choice === 'all' || parsed.choice === 'essential')) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function hasAnalyticsConsent() {
  return getCookieConsent()?.choice === 'all';
}

export function setCookieConsent(choice) {
  const normalized = choice === 'all' ? 'all' : 'essential';
  const payload = {
    choice: normalized,
    essential: true,
    analytics: normalized === 'all',
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota restrictions
    }
    window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_CHANGED_EVENT, { detail: payload }));
  }
  return payload;
}

export function openCookieSettings() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OPEN_COOKIE_SETTINGS_EVENT));
  }
}

/**
 * Execute a non-essential analytics/tracking callback ONLY after explicit "Accept All" consent.
 */
export function runWhenConsented(callback) {
  if (typeof window === 'undefined' || typeof callback !== 'function') return () => {};
  if (hasAnalyticsConsent()) {
    callback();
    return () => {};
  }
  const handler = (e) => {
    if (e?.detail?.choice === 'all') {
      window.removeEventListener(COOKIE_CONSENT_CHANGED_EVENT, handler);
      callback();
    }
  };
  window.addEventListener(COOKIE_CONSENT_CHANGED_EVENT, handler);
  return () => window.removeEventListener(COOKIE_CONSENT_CHANGED_EVENT, handler);
}

/**
 * Dynamically load a third-party non-essential script ONLY when "Accept All" consent is active.
 */
export function loadConsentedScript(src, attrs = {}) {
  return runWhenConsented(() => {
    if (typeof document === 'undefined' || !src) return;
    if (document.querySelector(`script[src="${src}"]`)) return;
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    Object.entries(attrs).forEach(([k, v]) => {
      if (v !== undefined && v !== null) script.setAttribute(k, String(v));
    });
    document.head.appendChild(script);
  });
}
