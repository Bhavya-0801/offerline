'use client';

import { useEffect } from 'react';
import { reportError } from '@/lib/error-reporting';

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { reportError(error, { digest: error.digest }); }, [error]);
  return (
    <html lang="en">
      <body style={{ background: '#ECE6DC', color: '#050505', fontFamily: 'system-ui, sans-serif', display: 'grid', placeItems: 'center', minHeight: '100vh', margin: 0 }}>
        <main style={{ textAlign: 'center', maxWidth: 420, padding: 24 }}>
          <h1 style={{ fontSize: 28, marginBottom: 12 }}>Offerline couldn&apos;t load</h1>
          <p style={{ color: '#4F4943', marginBottom: 24 }}>The error has been reported. Please try again.</p>
          <button onClick={reset} style={{ background: '#050505', color: '#ECE6DC', border: 0, borderRadius: 8, padding: '10px 18px', fontWeight: 600, cursor: 'pointer' }}>Try again</button>
        </main>
      </body>
    </html>
  );
}
