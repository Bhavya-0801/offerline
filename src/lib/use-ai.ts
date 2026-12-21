'use client';

import { useEffect, useState } from 'react';

let cached: boolean | null = null;

/** Whether the server has a Gemini key configured. */
export function useAiEnabled(): boolean | null {
  const [enabled, setEnabled] = useState<boolean | null>(cached);
  useEffect(() => {
    if (cached !== null) return;
    let alive = true;
    fetch('/api/ai/status')
      .then(r => (r.ok ? r.json() : { enabled: false }))
      .then(d => { cached = Boolean(d.enabled); if (alive) setEnabled(cached); })
      .catch(() => { if (alive) setEnabled(false); });
    return () => { alive = false; };
  }, []);
  return enabled;
}

export async function postAi<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data as T;
}
