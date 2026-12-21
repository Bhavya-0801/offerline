import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://placement-os-zeta.vercel.app'),
  title: {
    default: 'Offerline — Placement tracker for engineering students',
    template: '%s · Offerline',
  },
  description:
    'Track every application, match your resume to job descriptions, practise interviews, find live openings and see which roles you are ready for. Free, private, and stored in your browser.',
  keywords: ['campus placement', 'placement tracker', 'resume ATS check', 'interview practice', 'fresher jobs', 'B.Tech placements'],
  openGraph: {
    title: 'Offerline',
    description: 'One place to run your placement season: applications, resume match, interview practice and live jobs.',
    type: 'website',
    siteName: 'Offerline',
  },
};

export const viewport: Viewport = {
  themeColor: '#0b0d10',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
