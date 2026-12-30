import type { NextConfig } from 'next';
import { getSecurityHeaders } from './src/lib/security-headers';

const securityHeaders = getSecurityHeaders({
  assetBaseUrl: process.env.NEXT_PUBLIC_ASSET_BASE_URL,
});

const nextConfig: NextConfig = {
  serverExternalPackages: ['firebase-admin', 'jwks-rsa', 'jose'],
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
