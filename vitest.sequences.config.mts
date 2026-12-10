import { defineConfig } from 'vitest/config';
import path from 'node:path';

// Defects are real failures; missing sequence groups remain explicitly skipped.
// Core fixes also have normal regression tests.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['scripts/audits/**/*.audit.ts'],
    reporters: ['default', 'json'],
    outputFile: { json: 'assets/blender/inspection/cockpit-sequence-audit.json' },
  },
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
});
