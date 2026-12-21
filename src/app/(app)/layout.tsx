import AppShell from '@/components/layout/app-shell';
import { AppProvider } from '@/lib/context';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppProvider>
      <AppShell>{children}</AppShell>
    </AppProvider>
  );
}
