import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@threebugs/ui', '@threebugs/sdk', '@threebugs/types', '@threebugs/utils', '@threebugs/config'],
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        // No other site may show the app in a frame and trick people into clicking.
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        // Links in emails carry a secret in the address, which other sites must not see.
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      ],
    },
  ],
  experimental: {
    typedRoutes: true,
    // Load only the icons in use, not all of them.
    optimizePackageImports: ['@phosphor-icons/react/ssr'],
  },
};

export default nextConfig;
