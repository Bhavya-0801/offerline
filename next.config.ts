import type { NextConfig } from 'next';

const SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://cbbnclatyfjawkyrbjdh.supabase.co';
const SUPABASE_WS = SUPABASE.replace(/^http/, 'ws');

// Content Security Policy: only our own origin, Supabase, and Vercel's analytics endpoints.
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com" + (process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''),
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' ${SUPABASE} ${SUPABASE_WS} https://vitals.vercel-insights.com https://va.vercel-scripts.com`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(SUPABASE.startsWith('https:') ? ['upgrade-insecure-requests'] : []),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), payment=(), usb=(), microphone=(self)' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/api/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
    ];
  },
  async redirects() {
    // Old route names keep working for anyone with a bookmark.
    return [
      { source: '/war-room', destination: '/applications', permanent: true },
      { source: '/resume-intelligence', destination: '/resume', permanent: true },
      { source: '/interview-replay', destination: '/interviews', permanent: true },
      { source: '/placement-twin', destination: '/readiness', permanent: true },
      { source: '/ghosted', destination: '/insights', permanent: true },
      { source: '/jobs', destination: '/targets', permanent: false },
    ];
  },
};

export default nextConfig;
