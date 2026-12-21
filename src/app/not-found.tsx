import Link from 'next/link';
import { Logo } from '@/components/logo';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#ECE6DC] flex flex-col">
      <header className="h-16 px-6 flex items-center border-b border-[#D6CDBE]"><Link href="/" aria-label="Offerline home"><Logo /></Link></header>
      <main id="main" className="flex-1 flex items-center justify-center px-6">
        <div className="text-center max-w-md">
          <p className="font-mono text-sm text-slate-500 mb-3">404</p>
          <h1 className="text-3xl font-semibold tracking-tight text-[#050505] mb-3">This page doesn&apos;t exist</h1>
          <p className="text-slate-400 mb-8">The link may be old, or the address mistyped. Your data is safe.</p>
          <div className="flex justify-center gap-2">
            <Link href="/dashboard" className="btn-primary">Go to dashboard</Link>
            <Link href="/" className="btn-secondary">Home page</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
