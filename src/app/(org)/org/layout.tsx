import type { Metadata } from 'next';
import { OrgProvider } from '@/lib/org-context';
import { OrgShell } from '@/components/org/org-shell';

export const metadata: Metadata = { title: { default: 'Postings', template: '%s · Offerline for organisations' } };

export default function OrgLayout({ children }: { children: React.ReactNode }) {
  return (
    <OrgProvider>
      <OrgShell>{children}</OrgShell>
    </OrgProvider>
  );
}
