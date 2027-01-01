import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';
import { getSecurityHeaders } from './src/lib/security-headers';

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

const securityHeaders = getSecurityHeaders({
  assetBaseUrl: process.env.NEXT_PUBLIC_ASSET_BASE_URL,
});

const nextConfig: NextConfig = {
  outputFileTracingRoot: projectRoot,
  turbopack: {
    root: projectRoot,
  },
  transpilePackages: ['firebase-admin', 'jwks-rsa', 'jose'],
  serverExternalPackages: ['@google-cloud/firestore', '@grpc/grpc-js'],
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
