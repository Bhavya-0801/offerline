'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { installGlobalErrorHandlers } from '@/lib/error-reporting';

const KEY = 'offerline_cookie_choice';
type Choice = 'all' | 'essential' | null;

/** Asks once; optional analytics load only after "Allow analytics". */
export function CookieBanner() {
  const [choice, setChoice] = useState<Choice | 'unset'>('unset');

  useEffect(() => {
    installGlobalErrorHandlers();
    let stored: Choice = null;
    try { stored = (localStorage.getItem(KEY) as Choice) || null; } catch { /* storage blocked */ }
    const t = setTimeout(() => setChoice(stored), 0);
    return () => clearTimeout(t);
  }, []);

  const decide = (c: Exclude<Choice, null>) => {
    try { localStorage.setItem(KEY, c); } catch { /* ignore */ }
    setChoice(c);
  };

  return (
    <>
      {choice === 'all' && (<><Analytics /><SpeedInsights /></>)}
      {choice === null && (
        <div role="region" aria-label="Cookie preferences" className="fixed bottom-4 left-4 right-4 md:left-auto md:max-w-md z-[150] panel p-5 shadow-xl animate-pop">
          <p className="text-sm text-[#050505] font-medium mb-1">Cookies</p>
          <p className="text-sm text-slate-400">
            We use essential cookies to keep you signed in. With your permission we also measure anonymous page speed and visits, without tracking cookies.{' '}
            <Link href="/privacy" className="underline underline-offset-2 text-[#050505]">Privacy Policy</Link>
          </p>
          <div className="flex gap-2 mt-4">
            <button className="btn-primary text-sm flex-1" onClick={() => decide('all')}>Allow analytics</button>
            <button className="btn-secondary text-sm flex-1" onClick={() => decide('essential')}>Essential only</button>
          </div>
        </div>
      )}
    </>
  );
}
