import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@threebugs/ui', '@threebugs/sdk', '@threebugs/types', '@threebugs/utils', '@threebugs/config'],
  experimental: {
    typedRoutes: true,
    // Load only the icons in use, not all of them.
    optimizePackageImports: ['@phosphor-icons/react/ssr'],
  },
};

export default nextConfig;
