'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, Briefcase, FileText, Mic, Target, BarChart3, Zap, Calendar, User, Settings, Bell, X, Menu, ListChecks, LogOut, Cloud, CloudOff, Loader2, Crosshair,
} from 'lucide-react';
import { useApp } from '@/lib/context';
import { cn, getInitials } from '@/lib/utils';
import { Logo } from '@/components/logo';

const NAV_SECTIONS = [
  {
    label: 'Track',
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { href: '/targets', label: 'Targets', icon: Crosshair },
      { href: '/applications', label: 'Applications', icon: Briefcase },
      { href: '/calendar', label: 'Calendar', icon: Calendar },
      { href: '/insights', label: 'Insights', icon: BarChart3 },
    ],
  },
  {
    label: 'Prepare',
    items: [
      { href: '/resume', label: 'Resume Match', icon: FileText },
      { href: '/interviews', label: 'Mock Interviews', icon: Mic },
      { href: '/practice', label: 'Question Bank', icon: ListChecks },
      { href: '/readiness', label: 'Role Readiness', icon: Target },
      { href: '/skills', label: 'Skills', icon: Zap },
    ],
  },
];

const ALL_ITEMS = [
  ...NAV_SECTIONS.flatMap(s => s.items),
  { href: '/profile', label: 'Profile', icon: User },
  { href: '/settings', label: 'Settings', icon: Settings },
];

interface SidebarProps {
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export function Sidebar({ mobileOpen, onMobileClose }: SidebarProps) {
  const pathname = usePathname();
  const { state, signOut, syncStatus, userEmail } = useApp();
  const name = state.profile.name || userEmail || 'Your profile';

  return (
    <>
      {mobileOpen && (
        <div className="fixed inset-0 bg-black/40 z-40 md:hidden" onClick={onMobileClose} />
      )}

      <aside className={cn('sidebar select-none', mobileOpen && 'open')} aria-label="Main navigation">
        <div className="px-4 h-14 flex items-center justify-between border-b border-[#D6CDBE] flex-shrink-0">
          <Link href="/dashboard" onClick={onMobileClose}>
            <Logo size={26} />
          </Link>
          <button onClick={onMobileClose} className="md:hidden text-slate-400 hover:text-[#050505] p-1" aria-label="Close menu">
            <X size={18} />
          </button>
        </div>

        <nav className="px-3 py-3 flex-1 overflow-y-auto min-h-0">
          {NAV_SECTIONS.map(section => (
            <div key={section.label} className="mb-4">
              <p className="px-3 pb-1.5 text-[11px] font-medium text-slate-500 uppercase tracking-wider">{section.label}</p>
              <div className="space-y-0.5">
                {section.items.map(item => {
                  const active = pathname === item.href || pathname.startsWith(item.href + '/');
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onMobileClose}
                      className={cn('nav-item', active && 'active')}
                      aria-current={active ? 'page' : undefined}
                    >
                      <item.icon size={16} className="flex-shrink-0" />
                      <span className="flex-1">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="px-3 py-3 border-t border-[#D6CDBE] flex-shrink-0 space-y-0.5">
          <Link href="/settings" onClick={onMobileClose} className={cn('nav-item', pathname === '/settings' && 'active')}>
            <Settings size={16} />
            <span>Settings</span>
          </Link>
          <button onClick={signOut} className="nav-item w-full">
            <LogOut size={16} />
            <span>Sign out</span>
          </button>
          <p className="px-3 pt-1 text-[11px] text-slate-500 flex items-center gap-1.5" role="status" aria-live="polite">
            {syncStatus === 'saving' ? <><Loader2 size={14} className="animate-spin" /> Saving…</>
              : syncStatus === 'saved' ? <><Cloud size={14} /> Saved to your account</>
              : <><CloudOff size={14} /> {syncStatus === 'offline' ? 'Offline, will sync later' : 'Not saved, retrying'}</>}
          </p>
          <Link
            href="/profile"
            onClick={onMobileClose}
            className={cn('flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-[#E2DACD] transition-colors', pathname === '/profile' && 'bg-[#E2DACD]')}
          >
            <div className="w-8 h-8 rounded-full bg-[#050505] flex items-center justify-center flex-shrink-0">
              <span className="text-xs font-semibold text-[#ECE6DC]">{getInitials(name)}</span>
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-medium text-[#050505] truncate">{name}</p>
              <p className="text-xs text-slate-500 truncate">
                {[state.profile.branch, state.profile.graduationYear].filter(Boolean).join(' · ') || 'Complete your profile'}
              </p>
            </div>
          </Link>
        </div>
      </aside>
    </>
  );
}

export function TopBar({ onMenuClick }: { onMenuClick: () => void }) {
  const { alerts } = useApp();
  const [showNotif, setShowNotif] = useState(false);
  const pathname = usePathname();
  const current = ALL_ITEMS.find(i => pathname === i.href || pathname.startsWith(i.href + '/'));

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between px-4 md:px-8 h-14 border-b border-[#D6CDBE] bg-[#ECE6DC]">
      <div className="flex items-center gap-3">
        <button onClick={onMenuClick} className="md:hidden text-slate-400 hover:text-[#050505] p-1" aria-label="Open menu">
          <Menu size={20} />
        </button>
        <p className="text-sm font-semibold text-[#050505] md:hidden">{current?.label || 'Offerline'}</p>
      </div>

      <div className="relative">
        <button
          onClick={() => setShowNotif(v => !v)}
          className="relative p-2 rounded-lg hover:bg-[#E2DACD] text-slate-400 hover:text-[#050505] transition-colors"
          aria-label={`Alerts${alerts.length ? ` (${alerts.length})` : ''}`}
          aria-expanded={showNotif}
        >
          <Bell size={18} />
          {alerts.length > 0 && (
            <span className="absolute top-1 right-1 min-w-4 h-4 px-1 bg-[#050505] rounded-full text-[9px] font-bold text-[#ECE6DC] flex items-center justify-center">
              {alerts.length}
            </span>
          )}
        </button>

        {showNotif && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setShowNotif(false)} />
            <div className="absolute right-0 top-11 w-80 max-w-[calc(100vw-2rem)] bg-[#F5F1EA] border border-[#C9BFAE] rounded-xl shadow-2xl z-50 overflow-hidden">
              <div className="px-4 py-3 border-b border-[#D6CDBE]">
                <span className="text-sm font-semibold text-[#050505]">Alerts</span>
                <p className="text-xs text-slate-500">Upcoming events, closing deadlines and stale applications</p>
              </div>
              <div className="max-h-80 overflow-y-auto">
                {alerts.length === 0 ? (
                  <p className="text-center text-sm text-slate-500 py-8">You&apos;re all caught up.</p>
                ) : (
                  alerts.map(n => (
                    <Link
                      key={n.id}
                      href={n.link || '/dashboard'}
                      onClick={() => setShowNotif(false)}
                      className="block px-4 py-3 border-b border-[#D6CDBE] last:border-0 hover:bg-[#EAE3D7] transition-colors"
                    >
                      <div className="flex items-start gap-2">
                        <span className={cn(
                          'w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0',
                          n.type === 'warning' ? 'bg-amber-400' : n.type === 'error' ? 'bg-red-400' : 'bg-[#050505]'
                        )} />
                        <div>
                          <p className="text-sm font-medium text-[#050505]">{n.title}</p>
                          <p className="text-xs text-slate-400 mt-0.5">{n.message}</p>
                        </div>
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </header>
  );
}

export function MobileNav() {
  const pathname = usePathname();
  const NAV = [
    { href: '/dashboard', label: 'Home', icon: LayoutDashboard },
    { href: '/targets', label: 'Targets', icon: Crosshair },
    { href: '/applications', label: 'Apps', icon: Briefcase },
    { href: '/practice', label: 'Practice', icon: ListChecks },
    { href: '/readiness', label: 'Readiness', icon: Target },
  ];

  return (
    <nav className="mobile-nav" aria-label="Mobile navigation">
      {NAV.map(item => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn('flex flex-col items-center gap-1 px-3 py-1', active ? 'text-[#050505]' : 'text-slate-500')}
          >
            <item.icon size={18} />
            <span className="text-[10px] font-medium">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
