'use client';

let sent = 0;

/** Send an error report (max 10 per page load). */
export function reportError(error: unknown, extra?: { digest?: string }) {
  if (typeof window === 'undefined' || sent >= 10) return;
  sent++;
  const e = error as Error;
  const body = JSON.stringify({
    message: (e?.message || String(error)) + (extra?.digest ? ` [digest ${extra.digest}]` : ''),
    stack: e?.stack,
    url: window.location.pathname,
  });
  try {
    if (navigator.sendBeacon) navigator.sendBeacon('/api/errors', new Blob([body], { type: 'application/json' }));
    else fetch('/api/errors', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true });
  } catch {
    /* ignore */
  }
}

let installed = false;
export function installGlobalErrorHandlers() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('error', e => reportError(e.error || e.message));
  window.addEventListener('unhandledrejection', e => reportError(e.reason));
}
