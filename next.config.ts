import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  async redirects() {
    // Old PlacementOS routes keep working for anyone with a bookmark.
    return [
      { source: '/war-room', destination: '/applications', permanent: true },
      { source: '/resume-intelligence', destination: '/resume', permanent: true },
      { source: '/interview-replay', destination: '/interviews', permanent: true },
      { source: '/placement-twin', destination: '/readiness', permanent: true },
      { source: '/ghosted', destination: '/insights', permanent: true },
    ];
  },
  images: {
    remotePatterns: [{ protocol: 'https', hostname: '**' }],
  },
};

export default nextConfig;
