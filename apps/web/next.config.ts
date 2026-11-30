import nextEnv from '@next/env';
import type { NextConfig } from 'next';
import { resolve } from 'node:path';

const repoRoot = resolve(import.meta.dirname, '../..');

// Load monorepo root `.env` (Next only auto-loads apps/web/.env* by default).
nextEnv.loadEnvConfig(repoRoot);

const nextConfig: NextConfig = {
  // Keep tracing rooted on this monorepo (ignore parent package-lock.json).
  outputFileTracingRoot: repoRoot,
  // Inline so Server Components / middleware workers see root env values.
  env: {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '',
    API_URL: process.env.API_URL ?? 'http://localhost:3001',
  },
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
