'use client';

import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import { Sidebar, TopBar, MobileNav } from './navigation';
import { useApp } from '@/lib/context';
import Onboarding from '@/components/onboarding';

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { state } = useApp();
  const pathname = usePathname();

  // First visit: set up a real profile before anything else. Settings stays reachable to import a backup.
  if (!state.onboarded && pathname !== '/settings') {
    return <Onboarding />;
  }

  return (
    <div className="min-h-screen bg-[#0b0d10]">
      <Sidebar mobileOpen={mobileOpen} onMobileClose={() => setMobileOpen(false)} />
      <div className="main-content">
        <TopBar onMenuClick={() => setMobileOpen(true)} />
        <main className="px-4 md:px-8 py-6 max-w-[1400px]">
          {children}
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
