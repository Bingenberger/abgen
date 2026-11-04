import { defineConfig, devices } from '@playwright/test';

/**
 * E2E- und visuelle Regressionstests. Der Web-Server wird für die Tests
 * automatisch gestartet (Vite-Preview auf Port 4173).
 */
export default defineConfig({
  testDir: './e2e',
  // Legt das erste Konto an; es betreut die Instanz (Vorgabe V5).
  globalSetup: './e2e/global-setup.ts',
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFilePath}/{arg}{ext}',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
  },
  expect: {
    toHaveScreenshot: { maxDiffPixelRatio: 0.01 },
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    // Tablets prüfen die Bedienung; die Screenshot-Referenzen stammen aus Chromium (Desktop).
    { name: 'ipad', use: { ...devices['iPad (gen 7) landscape'] }, ignoreSnapshots: true },
    {
      name: 'android-tablet',
      use: { ...devices['Galaxy Tab S4 landscape'] },
      ignoreSnapshots: true,
    },
  ],
  webServer: [
    {
      // API mit Speicher im Arbeitsspeicher: keine Datenbank für die Tests nötig.
      command: 'node apps/server/dist/testing/server.js',
      env: {
        NODE_ENV: 'test',
        ABGEN_FIXTURE_EMAIL: 'instanzbetreuung@schule.example',
        ABGEN_FIXTURE_PASSWORD: 'Arbeitsblatt-2026',
        STORAGE: 'memory',
        ALLOW_REGISTRATION: 'true',
        LOG_LEVEL: 'warn',
        HOST: '127.0.0.1',
        PORT: '3000',
        WEB_ORIGIN: 'http://127.0.0.1:4173',
        PDF_SERVICE_URL: 'http://127.0.0.1:3001',
      },
      url: 'http://127.0.0.1:3000/api/health',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      // PDF-Dienst mit Chromium (Phase 4.1).
      command: 'pnpm --filter @abgen/server dev:pdf',
      env: {
        LOG_LEVEL: 'warn',
        HOST: '127.0.0.1',
        PORT: '3001',
        WEB_ORIGIN: 'http://127.0.0.1:4173',
      },
      url: 'http://127.0.0.1:3001/health',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: 'pnpm --filter @abgen/web preview --host 127.0.0.1 --port 4173 --strictPort',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
