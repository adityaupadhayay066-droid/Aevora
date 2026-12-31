/**
 * Lightweight client-side performance telemetry (FCP, LCP, CLS, initial JS load, API latency).
 * Stores non-PII metrics on window.__aveoraPerf for diagnostics without external beacons.
 */

const perfStore = {
  fcpMs: null,
  lcpMs: null,
  cls: 0,
  initialJsMs: null,
  apiRequests: [],
};

export function recordApiTiming({ method, url, status, durationMs }) {
  if (typeof window === 'undefined') return;
  const cleanUrl = String(url || '').split('?')[0];
  perfStore.apiRequests.push({
    method: String(method || 'GET').toUpperCase(),
    url: cleanUrl,
    status: status || 0,
    durationMs: Number(durationMs.toFixed(1)),
  });
  if (perfStore.apiRequests.length > 50) {
    perfStore.apiRequests.shift();
  }
  window.__aveoraPerf = perfStore;
}

export function initPerfMonitor() {
  if (typeof window === 'undefined' || typeof PerformanceObserver === 'undefined') return;
  window.__aveoraPerf = perfStore;

  try {
    const navEntries = performance.getEntriesByType('navigation');
    if (navEntries && navEntries[0]) {
      perfStore.initialJsMs = Number(navEntries[0].domContentLoadedEventEnd.toFixed(1));
    }
  } catch {
    // Ignore unsupported navigation timing
  }

  try {
    const paintObs = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.name === 'first-contentful-paint') {
          perfStore.fcpMs = Number(entry.startTime.toFixed(1));
        }
      }
    });
    paintObs.observe({ type: 'paint', buffered: true });
  } catch {
    // Ignore
  }

  try {
    const lcpObs = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      const last = entries[entries.length - 1];
      if (last) {
        perfStore.lcpMs = Number(last.startTime.toFixed(1));
      }
    });
    lcpObs.observe({ type: 'largest-contentful-paint', buffered: true });
  } catch {
    // Ignore
  }

  try {
    let clsValue = 0;
    const clsObs = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) {
          clsValue += entry.value;
          perfStore.cls = Number(clsValue.toFixed(4));
        }
      }
    });
    clsObs.observe({ type: 'layout-shift', buffered: true });
  } catch {
    // Ignore
  }
}
