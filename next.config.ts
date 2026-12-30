import type { NextConfig } from 'next';
import { APP_VERSION } from './src/lib/version';

const isDev = process.env.NODE_ENV === 'development';

/** The pages are static, so inline scripts of Next.js are allowed instead of using nonces. */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  `connect-src 'self'${isDev ? ' ws: wss:' : ''}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const commit = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 8);

const nextConfig: NextConfig = {
  poweredByHeader: false,
  env: {
    // Gives every deployment its own offline cache
    NEXT_PUBLIC_BUILD_ID: commit ? `${APP_VERSION}-${commit}` : APP_VERSION,
  },
  experimental: {
    // The root layout is under [lang], so unmatched addresses need their own 404 page
    globalNotFound: true,
    // Otherwise `next dev` adds its own upgrade instructions to AGENTS.md
    agentUpgrade: false,
  },
  async redirects() {
    // Before v3.0.0 the English version was "?lang=en", and search engines still show such addresses
    const english = [{ type: 'query' as const, key: 'lang', value: 'en' }];
    return ['', '/unified', '/comfort', '/professional', '/master-tags', '/wincc-log-retention', '/unified-sd-card-full'].flatMap((route) => [
      { source: route || '/', has: english, destination: `/en${route}`, permanent: true },
      { source: route || '/', destination: `/ru${route}`, permanent: true },
    ]);
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: contentSecurityPolicy },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      {
        source: '/sw.js',
        headers: [
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
        ],
      },
    ];
  },
};

export default nextConfig;
