import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  target: 'node22',
  sourcemap: true,
  clean: true,
  // Bundle workspace TS; leave runtime deps external for Node resolution.
  noExternal: ['@ai-meal-planner/shared'],
});
