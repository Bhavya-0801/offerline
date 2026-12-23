import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import './globals.css';
import { CookieBanner } from '@/components/cookie-banner';
import { ToastProvider } from '@/components/ui';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://offerline-app.vercel.app'),
  // One title on every page, so the browser tab always reads "Offerline".
  title: 'Offerline',
  description:
    'Pick the company and role you want. Offerline finds the eligibility, skills and interview rounds, plans your weeks to your deadline and alerts you when it opens.',
  keywords: ['campus placement', 'placement tracker', 'resume ATS check', 'interview practice', 'fresher jobs', 'B.Tech placements'],
  openGraph: {
    title: 'Offerline',
    description: 'Pick your dream job now. Offerline plans your preparation week by week and alerts you when it opens.',
    type: 'website',
    siteName: 'Offerline',
  },
};

export const viewport: Viewport = {
  themeColor: '#ECE6DC',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a href="#main" className="skip-link">Skip to content</a>
        {children}
        <ToastProvider />
        <CookieBanner />
      </body>
    </html>
  );
}
