import { defineConfig } from 'vitest/config';
import { backendAlias } from './vite.config.js';

export default defineConfig({
  resolve: { alias: backendAlias('test') },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
});
