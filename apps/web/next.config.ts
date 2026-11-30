import type { NextConfig } from 'next';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Next only auto-loads env files from apps/web/. Our secrets live in the
 * monorepo root `.env`. We parse that file here (no @next/env import — Next's
 * config compiler breaks CJS/ESM interop for that package).
 */
function loadRootEnv(repoRoot: string) {
  const envPath = resolve(repoRoot, '.env');
  if (!existsSync(envPath)) {
    return;
  }

  for (const rawLine of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }

    const eq = line.indexOf('=');
    if (eq <= 0) {
      continue;
    }

    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    // Don't override vars already set by the shell / CI.
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

// next dev/build runs with cwd = apps/web
const repoRoot = resolve(process.cwd(), '../..');
loadRootEnv(repoRoot);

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
