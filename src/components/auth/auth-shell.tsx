import Link from 'next/link';
import { Logo } from '@/components/logo';

export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#ECE6DC] flex flex-col">
      <header className="h-16 px-6 flex items-center border-b border-[#D6CDBE]">
        <Link href="/" aria-label="Offerline home"><Logo /></Link>
      </header>
      <main id="main" className="flex-1 flex items-start justify-center px-4 py-14">
        <div className="w-full max-w-sm">
          <h1 className="text-2xl font-semibold text-[#050505] tracking-tight">{title}</h1>
          {subtitle && <p className="text-sm text-slate-400 mt-1.5">{subtitle}</p>}
          <div className="panel p-6 mt-6">{children}</div>
          {footer && <div className="text-sm text-slate-400 mt-5 text-center">{footer}</div>}
        </div>
      </main>
      <footer className="px-6 py-5 text-xs text-slate-500 flex gap-4 justify-center">
        <Link href="/privacy" className="hover:text-[#050505]">Privacy</Link>
        <Link href="/terms" className="hover:text-[#050505]">Terms</Link>
      </footer>
    </div>
  );
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return <p role="alert" className="text-sm text-red-400 bg-[#FBEAE8] border border-red-500/25 rounded-md px-3 py-2">{message}</p>;
}

export function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login')) return 'Email or password is incorrect.';
  if (m.includes('email not confirmed')) return 'Confirm your email first. Check your inbox for the link.';
  if (m.includes('already registered') || m.includes('already been registered')) return 'An account with this email already exists. Try signing in.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Too many attempts. Wait a few minutes and try again.';
  if (m.includes('password')) return message;
  return 'Something went wrong. Please try again.';
}

export type AccountType = 'student' | 'organisation';

/** Student / Organisation switch shown on sign-in and sign-up. */
export function AccountTabs({ value, onChange }: { value: AccountType; onChange: (v: AccountType) => void }) {
  const tabs: { id: AccountType; label: string }[] = [
    { id: 'student', label: 'Student' },
    { id: 'organisation', label: 'Organisation' },
  ];
  return (
    <div role="tablist" aria-label="Account type" className="grid grid-cols-2 gap-1 rounded-lg border border-[#D6CDBE] bg-[#E5DED2] p-1 mb-5">
      {tabs.map(t => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={
            'rounded-[6px] py-2 text-sm font-medium transition-colors ' +
            (value === t.id ? 'bg-[#050505] text-[#ECE6DC]' : 'text-slate-400 hover:text-[#050505]')
          }
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
