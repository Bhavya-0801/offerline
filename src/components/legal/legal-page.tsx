import Link from 'next/link';
import { Logo } from '@/components/logo';

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#ECE6DC]">
      <header className="border-b border-[#D6CDBE]">
        <div className="max-w-3xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" aria-label="Offerline home"><Logo /></Link>
          <Link href="/dashboard" className="text-sm text-slate-400 hover:text-[#050505]">Open Offerline</Link>
        </div>
      </header>
      <main id="main" className="max-w-3xl mx-auto px-6 py-14">
        <h1 className="text-3xl font-semibold tracking-tight text-[#050505]">{title}</h1>
        <p className="text-sm text-slate-500 mt-2">Last updated {updated}</p>
        <div className="legal mt-10 space-y-8 text-[15px] leading-relaxed text-slate-300">{children}</div>
      </main>
      <footer className="border-t border-[#D6CDBE]">
        <div className="max-w-3xl mx-auto px-6 py-6 text-sm text-slate-500 flex gap-5">
          <Link href="/privacy" className="hover:text-[#050505]">Privacy Policy</Link>
          <Link href="/terms" className="hover:text-[#050505]">Terms of Service</Link>
        </div>
      </footer>
    </div>
  );
}

export function Section({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-semibold text-[#050505] mb-2">{heading}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}
