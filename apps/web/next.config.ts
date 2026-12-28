import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@hireflow/shared-types', '@hireflow/ui'],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
