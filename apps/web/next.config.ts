import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@threebugs/ui', '@threebugs/sdk', '@threebugs/types', '@threebugs/utils', '@threebugs/config'],
  experimental: {
    typedRoutes: true,
  },
};

export default nextConfig;
