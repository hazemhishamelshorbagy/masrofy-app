import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts', 'src/worker/index.ts', 'src/cli/ingest.ts', 'src/cli/backtest.ts', 'src/cli/prices.ts'],
  format: ['esm'],
  platform: 'node',
  target: 'node22',
  sourcemap: true,
  clean: true,
  // The shared package is TypeScript source, so bundle it into the build.
  noExternal: ['@masrofy/shared'],
});
