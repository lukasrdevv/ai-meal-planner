import { loadEnvConfig } from '@next/env';
import type { NextConfig } from 'next';
import { resolve } from 'node:path';

// Load monorepo root `.env` so NEXT_PUBLIC_* and API_URL are available.
loadEnvConfig(resolve(import.meta.dirname, '../..'));

const nextConfig: NextConfig = {
  transpilePackages: ['@ai-meal-planner/shared'],
  webpack: (config) => {
    // Shared package uses NodeNext-style `.js` import specifiers that map to `.ts` sources.
    config.resolve.extensionAlias = {
      ...config.resolve.extensionAlias,
      '.js': ['.ts', '.tsx', '.js'],
    };
    return config;
  },
};

export default nextConfig;
