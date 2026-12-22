'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BadgeCheck, LogOut, AlertCircle, Loader2 } from 'lucide-react';
import { Logo } from '@/components/logo';
import { cn } from '@/lib/utils';
import { useOrg } from '@/lib/org-context';
import { OrgProfileForm } from './org-profile-form';

const NAV = [
  { href: '/org', label: 'Postings' },
  { href: '/org/applicants', label: 'Applicants' },
  { href: '/org/company', label: 'Organisation' },
];

export function OrgShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { loading, error, org, signOut, userEmail } = useOrg();

  return (
    <div className="min-h-screen bg-[#ECE6DC] flex flex-col">
      <header className="border-b border-[#D6CDBE] bg-[#ECE6DC]">
        <div className="max-w-6xl mx-auto px-4 md:px-6 h-16 flex items-center gap-6">
          <Link href="/org" aria-label="Offerline for organisations">
            <span className="flex items-center gap-2">
              <Logo size={26} />
              <span className="hidden sm:inline text-xs font-medium text-slate-500 border border-[#D6CDBE] rounded px-1.5 py-0.5">Organisations</span>
            </span>
          </Link>
          {org && (
            <nav aria-label="Organisation" className="flex gap-1 overflow-x-auto">
              {NAV.map((item) => {
                const active = item.href === '/org' ? pathname === '/org' || pathname.startsWith('/org/post') : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn('px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap', active ? 'bg-[#050505] text-[#ECE6DC]' : 'text-slate-400 hover:text-[#050505] hover:bg-[#E2DACD]')}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          )}
          <div className="ml-auto flex items-center gap-3">
            {org && (
              <span className="hidden md:flex items-center gap-1.5 text-sm text-slate-400 max-w-[220px] truncate">
                {org.domain_verified && <BadgeCheck size={16} className="text-[#17603C] flex-shrink-0" aria-label="Verified" />}
                <span className="truncate">{org.name}</span>
              </span>
            )}
            <button onClick={signOut} className="btn-secondary text-xs py-1.5 px-3" aria-label="Sign out">
              <LogOut size={16} /> <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-6 py-8 outline-none">
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-slate-500" role="status"><Loader2 size={16} className="animate-spin" /> Loading your organisation…</div>
        ) : error ? (
          <div className="panel p-4 flex items-center gap-3 text-sm text-red-300" role="alert"><AlertCircle size={16} /> {error}</div>
        ) : !org ? (
          <div className="max-w-2xl">
            <h1 className="text-2xl font-semibold text-[#050505] tracking-tight">Set up your organisation</h1>
            <p className="text-sm text-slate-400 mt-1.5">Students see these details on every posting. Signed in as {userEmail}.</p>
            <div className="panel p-6 mt-6"><OrgProfileForm submitLabel="Create organisation" /></div>
          </div>
        ) : (
          children
        )}
      </main>

      <footer className="px-6 py-5 text-xs text-slate-500 flex gap-4 justify-center">
        <Link href="/privacy" className="hover:text-[#050505]">Privacy</Link>
        <Link href="/terms" className="hover:text-[#050505]">Terms</Link>
      </footer>
    </div>
  );
}
