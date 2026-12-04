import { fileURLToPath } from 'node:url';
import { test as base, expect, type Page } from '@playwright/test';
import { TEST_PNG } from '../e2e/helpers.js';

export { insertExercise, insertTool, openPages, runCommand, TEST_PNG } from '../e2e/helpers.js';

/** Die gebaute Einzeldatei (`pnpm build:html`). */
export const HTML_FILE = fileURLToPath(
  new URL('../apps/web/dist-html/abgen.html', import.meta.url),
);
export const HTML_URL = `file://${HTML_FILE}`;

/** Erlaubt sind nur die Datei selbst und die zwei Bildsammlungen. */
const ALLOWED = [
  /^(file|data|blob):/,
  /^https:\/\/api\.arasaac\.org\//,
  /^https:\/\/static\.arasaac\.org\//,
  /^https:\/\/symbole\.urff\.app\//,
  /^https:\/\/bilder\.bildwort\.app\//,
];

/** Attrappen der Bilddienste: „Hund“ gibt es in beiden Sammlungen. */
export async function fakeImageServices(page: Page): Promise<void> {
  const context = page.context();
  await context.route('https://api.arasaac.org/**', (route) =>
    route.fulfill({
      json: [{ _id: 7202, keywords: [{ keyword: 'Hund' }] }],
      headers: { 'Access-Control-Allow-Origin': '*' },
    }),
  );
  await context.route('https://static.arasaac.org/**', (route) =>
    route.fulfill({
      body: TEST_PNG,
      contentType: 'image/png',
      headers: { 'Access-Control-Allow-Origin': '*' },
    }),
  );
  await context.route('https://symbole.urff.app/**', (route) =>
    route.fulfill({
      json: { items: [] },
      headers: { 'Access-Control-Allow-Origin': '*' },
    }),
  );
}

/** Jede Seite der Sitzung startet mit Attrappen und merkt sich fremde Anfragen. */
export const test = base.extend<{ external: string[] }>({
  external: async ({ context }, use) => {
    const external: string[] = [];
    context.on('request', (request) => {
      const url = request.url();
      if (!ALLOWED.some((pattern) => pattern.test(url))) external.push(url);
    });
    await use(external);
    // (h) keine Anfrage an andere Adressen
    expect(external).toEqual([]);
  },
  page: async ({ page, external: _external }, use) => {
    await fakeImageServices(page);
    await use(page);
  },
});

export { expect };

/** Datei öffnen; ohne Anmeldung direkt in der Übersicht. */
export async function openApp(page: Page): Promise<void> {
  await page.goto(HTML_URL);
  await expect(page.getByRole('heading', { name: 'Meine Arbeitsblätter' })).toBeVisible();
}

export async function openNewDocument(page: Page): Promise<void> {
  await openApp(page);
  await page.getByRole('button', { name: 'Neues Arbeitsblatt' }).click();
  await expect(page.getByTestId('zoom')).toBeVisible();
}

/** Text über die Zwischenablage aufs aktive Blatt legen. */
export async function pasteText(page: Page, text: string): Promise<void> {
  await page.evaluate((value) => {
    const data = new DataTransfer();
    data.setData('text/plain', value);
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data }));
  }, text);
}
