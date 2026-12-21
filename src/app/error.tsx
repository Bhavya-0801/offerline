'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { reportError } from '@/lib/error-reporting';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { reportError(error, { digest: error.digest }); }, [error]);
  return (
    <main id="main" className="min-h-screen bg-[#ECE6DC] flex items-center justify-center px-6">
      <div className="text-center max-w-md">
        <p className="font-mono text-sm text-slate-500 mb-3">500</p>
        <h1 className="text-3xl font-semibold tracking-tight text-[#050505] mb-3">Something went wrong on our side</h1>
        <p className="text-slate-400 mb-8">The error has been reported automatically. Your saved data is not affected. Try again, or come back in a few minutes.</p>
        <div className="flex justify-center gap-2">
          <button onClick={reset} className="btn-primary">Try again</button>
          <Link href="/dashboard" className="btn-secondary">Go to dashboard</Link>
        </div>
        {error.digest && <p className="text-xs text-slate-500 mt-6 font-mono">Reference: {error.digest}</p>}
      </div>
    </main>
  );
}
