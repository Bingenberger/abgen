import { crc32 } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { test as base, expect, type Page } from '@playwright/test';
import { TEST_PNG } from '../e2e/helpers.js';

export { insertExercise, insertTool, openPages, runCommand, TEST_PNG } from '../e2e/helpers.js';

/** Die gebaute Einzeldatei (`pnpm build:html`). */
export const HTML_FILE = fileURLToPath(
  new URL('../apps/web/dist-html/abgen.html', import.meta.url),
);
export const HTML_URL = `file://${HTML_FILE}`;

/** Erlaubt sind nur die Datei selbst und die drei Bildsammlungen. */
const ALLOWED = [
  /^(file|data|blob):/,
  /^https:\/\/api\.arasaac\.org\//,
  /^https:\/\/static\.arasaac\.org\//,
  /^https:\/\/symbole\.urff\.app\//,
  /^https:\/\/bilder\.bildwort\.app\//,
  /^https:\/\/bilder\.gsndk\.de\/(api\/v1|media)\//,
  /^https:\/\/material\.example\//, // Attrappe für „Öffnen per Link“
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
  await context.route('https://bilder.gsndk.de/api/v1/**', (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: 1,
            description: 'Zylinderhut',
            thumbnail_url: '/media/thumbnails/Zylinder_1.webp',
            display_url: '/media/display/Zylinder_1.webp',
          },
        ],
        total_pages: 1,
      },
      headers: { 'Access-Control-Allow-Origin': '*' },
    }),
  );
  await context.route('https://bilder.gsndk.de/media/**', (route) =>
    route.fulfill({
      body: TEST_PNG,
      contentType: 'image/png',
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

/** ZIP ohne Kompression (genügt für Test-.ablatt; Node hat crc32 eingebaut). */
export function storedZip(files: Record<string, string>): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = Buffer.from(text, 'utf8');
    const fileName = Buffer.from(name, 'utf8');
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8-Dateinamen
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(fileName.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(fileName.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, fileName, data);
    centrals.push(central, fileName);
    offset += local.length + fileName.length + data.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}
