import { defineConfig, devices } from '@playwright/test';

/**
 * E2E-Tests der HTML-Fassung: ohne Server, die gebaute Datei wird über `file://` geöffnet
 * (vorher `pnpm build:html`). Bilddienste antworten mit festen Attrappen.
 */
export default defineConfig({
  testDir: './e2e-html',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: { trace: 'on-first-retry' },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    // Safari-Technik wie auf dem iPad der Schule.
    { name: 'desktop-webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
