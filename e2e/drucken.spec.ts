import { expect, test, type Page } from '@playwright/test';
import {
  createDocumentViaApi,
  insertFromToolbar,
  openPrintView,
  signIn,
  signInWithDocument,
  testDocument,
  clickPaletteTile,
  runCommand,
} from './helpers.js';

/** Phase 4: PDF-Druck, Vorlagen und Austausch. */

// Mehrere Tests erzeugen echte PDFs. Der PDF-Dienst nimmt nur einen Auftrag
// gleichzeitig an (sonst 429); deshalb laufen die Tests dieser Datei nacheinander.
test.describe.configure({ mode: 'default' });

async function openMenu(page: Page, menu: string, entry: string) {
  // Einfügen steckt im Federmäppchen, alles andere im ☰-Menü.
  if (menu === 'Einfügen') await clickPaletteTile(page, entry.replace(/ …$/, ''));
  else await runCommand(page, entry);
}

/** Ein Blatt mit einer Zahlenmauer – kurz und mit Lösungen. */
function wallDocument(title = 'Druckblatt') {
  return testDocument(
    [
      {
        id: 'it-1',
        type: 'task',
        kind: 'numberWall',
        mode: 'generated',
        x: 0,
        y: 0,
        width: 60,
        height: 45,
        rotation: 0,
        locked: false,
        config: { range: { min: 0, max: 20 }, taskType: 'base', levels: 3, operation: 'add' },
        generator: { version: 'numberWall@1.0.0', reseed: 0 },
        display: { cellWidth: 12, cellHeight: 8, placeholder: 'box' },
        resolved: [
          { slot: 'r0c0', value: 3, role: 'given' },
          { slot: 'r0c1', value: 5, role: 'given' },
          { slot: 'r0c2', value: 4, role: 'given' },
          { slot: 'r1c0', value: 8, role: 'solution' },
          { slot: 'r1c1', value: 9, role: 'solution' },
          { slot: 'r2c0', value: 17, role: 'solution' },
        ],
      },
    ],
    {
      meta: {
        title,
        tags: [],
        authorId: 'u-1',
        createdAt: '2026-10-24T08:00:00.000Z',
        updatedAt: '2026-10-24T08:00:00.000Z',
      },
    },
  );
}

test.describe('4.1/4.2 PDF und Druckdialog', () => {
  test('erzeugt ein PDF mit Arbeits- und Lösungsblatt', async ({ page }) => {
    test.slow();
    await signIn(page);
    await createDocumentViaApi(page, wallDocument('PDF-Blatt'));
    await page.goto('/');
    await page.locator('.document-card').first().click();
    await expect(page.getByTestId('zoom')).toBeVisible();

    await openMenu(page, 'Datei', 'Drucken …');
    const dialog = page.getByRole('dialog', { name: 'Drucken' });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Arbeitsblatt und Lösungsblatt').check();

    const download = page.waitForEvent('download', { timeout: 90_000 });
    await dialog.getByRole('button', { name: 'PDF erzeugen' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/\.pdf$/);

    const stream = await file.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(chunk as Buffer);
    const pdf = Buffer.concat(chunks);
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    // Zwei Blätter: Arbeitsblatt und Lösungsblatt.
    expect(pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g)?.length).toBe(2);
  });

  test('zeigt Varianten mit Buchstaben in der Vorschau', async ({ page }) => {
    await signIn(page);
    const id = await createDocumentViaApi(page, wallDocument('Varianten'));
    await page.goto(`/?druck=${id}&variants=3`);
    await expect(page.getByTestId('druckansicht')).toBeVisible();
    await expect(page.locator('.ab-sheet')).toHaveCount(3);
    await expect(page.getByTestId('variante')).toHaveText(['A', 'B', 'C']);

    // Die Aufgaben unterscheiden sich je Variante.
    const walls = await page
      .locator('.ab-sheet')
      .evaluateAll((sheets) =>
        sheets.map((sheet) =>
          [...sheet.querySelectorAll('.ab-task-cell')]
            .map((cell) => cell.textContent?.trim() ?? '')
            .join(','),
        ),
      );
    expect(new Set(walls).size).toBeGreaterThan(1);
  });

  test('druckt dieselbe Variante zweimal gleich', async ({ page }) => {
    await signIn(page);
    const id = await createDocumentViaApi(page, wallDocument('Wiederholbar'));
    const read = async () => {
      await page.goto(`/?druck=${id}&variants=2`);
      await expect(page.getByTestId('druckansicht')).toBeVisible();
      return page
        .locator('.ab-task-cell')
        .evaluateAll((cells) => cells.map((cell) => cell.textContent?.trim() ?? '').join(','));
    };
    expect(await read()).toBe(await read());
  });

  test('legt mit Beschnittzugabe Schnittmarken an', async ({ page }) => {
    await signIn(page);
    const id = await createDocumentViaApi(page, wallDocument('Beschnitt'));
    await page.goto(`/?druck=${id}&bleed=1`);
    await expect(page.getByTestId('druckansicht')).toHaveAttribute('data-bleed', 'true');
    await expect(page.locator('.ab-crop-mark')).toHaveCount(4);
  });

  test('zeigt das Lösungsblatt hinter dem Arbeitsblatt', async ({ page }) => {
    await signIn(page);
    const id = await createDocumentViaApi(page, wallDocument('Beides'));
    await openPrintView(page, id);
    await page.goto(`/?druck=${id}&mode=both`);
    await expect(page.locator('.ab-sheet')).toHaveCount(2);
    const sheets = page.locator('.ab-sheet');
    await expect(sheets.first()).not.toContainText('17');
    await expect(sheets.last()).toContainText('17');
  });
});

test.describe('4.3 Vorlagen', () => {
  test('legt ein Blatt aus einer Startvorlage an', async ({ page }) => {
    await signIn(page);
    await page.getByRole('button', { name: 'Aus Vorlage …' }).click();
    const gallery = page.getByRole('region', { name: 'Vorlagen' });
    await expect(gallery.locator('.document-card')).toHaveCount(9);

    // Nach Kategorie einschränken.
    await gallery.getByLabel('Kategorie').selectOption('Spiele');
    await expect(gallery.locator('.document-card')).toHaveCount(2);
    await gallery.getByLabel('Kategorie').selectOption('alle');
    await gallery
      .getByRole('button', { name: /Mathe-Übungsblatt/ })
      .first()
      .click();

    await expect(page.getByTestId('zoom')).toBeVisible();
    await expect(page.locator('.item-task')).toHaveCount(3);
    // Die Aufgaben sind schon gewürfelt.
    await expect(page.locator('.item-task .ab-task-cell').first()).not.toBeEmpty();
  });

  test('speichert ein Blatt als Vorlage und nutzt es für ein neues Blatt', async ({ page }) => {
    await signInWithDocument(page);
    await insertFromToolbar(page, 'Text');
    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');

    await openMenu(page, 'Datei', 'Als Vorlage speichern …');
    const dialog = page.getByRole('dialog', { name: 'Als Vorlage speichern' });
    await dialog.getByLabel('Name der Vorlage').fill('Mein Muster');
    await dialog.getByRole('button', { name: 'Vorlage speichern' }).click();
    await expect(dialog.getByRole('status')).toContainText('Mein Muster');
    await dialog.getByRole('button', { name: 'Fertig' }).click();

    await openMenu(page, 'Datei', 'Zur Übersicht');
    await page.getByRole('button', { name: 'Aus Vorlage …' }).click();
    const gallery = page.getByRole('region', { name: 'Vorlagen' });
    await expect(gallery.getByText('Mein Muster')).toBeVisible();
    await gallery.getByRole('button', { name: /Neues Arbeitsblatt aus Mein Muster/ }).click();
    await expect(page.getByTestId('zoom')).toBeVisible();
    await expect(page.locator('.item')).toHaveCount(1);
  });

  test('merkt sich die Standardvorlage für „Neues Arbeitsblatt“', async ({ page }) => {
    await signIn(page);
    await page.getByRole('button', { name: 'Aus Vorlage …' }).click();
    const gallery = page.getByRole('region', { name: 'Vorlagen' });
    await gallery
      .locator('li[data-template="lineaturblatt"]')
      .getByRole('button', { name: /als Standardvorlage/ })
      .click();
    await expect(gallery.locator('li[data-template="lineaturblatt"]')).toContainText('Standard');

    await page.getByRole('button', { name: 'Neues Arbeitsblatt', exact: true }).click();
    await expect(page.getByTestId('zoom')).toBeVisible();
    await expect(page.locator('.item-linedText')).toHaveCount(3);
  });
});

test.describe('Zwei A5-Seiten auf A4', () => {
  /** A5-Blatt mit `count` Seiten, jede mit einer Seitenzahl als Text. */
  function a5Document(count: number, orientation: 'portrait' | 'landscape' = 'portrait') {
    const base = testDocument([]);
    return {
      ...base,
      meta: { ...base.meta, title: 'A5-Blatt' },
      setup: { ...base.setup, size: { width: 148, height: 210 }, orientation },
      pages: Array.from({ length: count }, (_, index) => ({
        id: `p-${index + 1}`,
        guides: [],
        items: [
          {
            id: `t-${index + 1}`,
            type: 'text',
            x: 0,
            y: 0,
            width: 60,
            height: 12,
            rotation: 0,
            locked: false,
            content: {
              type: 'doc',
              content: [
                { type: 'paragraph', content: [{ type: 'text', text: `Seite ${index + 1}` }] },
              ],
            },
            effects: [],
          },
        ],
      })),
    };
  }

  const sizeOf = (page: Page) =>
    page
      .getByTestId('a4-bogen')
      .first()
      .evaluate((sheet) => {
        const box = sheet.getBoundingClientRect();
        return {
          width: Math.round((box.width * 25.4) / 96),
          height: Math.round((box.height * 25.4) / 96),
        };
      });

  test('„doppelt“ legt jede A5-Seite zweimal auf einen A4-Bogen quer', async ({ page }) => {
    await signIn(page);
    const id = await createDocumentViaApi(page, a5Document(2));
    await page.goto(`/?druck=${id}&zweiAufA4=doppelt`);
    await expect(page.getByTestId('a4-bogen')).toHaveCount(2);
    await expect(page.getByTestId('a4-bogen').first().locator('.ab-sheet')).toHaveCount(2);
    await expect(page.getByTestId('a4-bogen').first()).toContainText('Seite 1Seite 1');
    expect(await sizeOf(page)).toEqual({ width: 297, height: 210 });
    await expect(page.getByTestId('a4-bogen').first().locator('.ab-cut-mark')).toHaveCount(2);
    const pageSize = await page.evaluate(() =>
      [...document.querySelectorAll('style[data-abgen="page"]')]
        .map((style) => style.textContent)
        .join(''),
    );
    expect(pageSize).toContain('size: 297mm 210mm');
  });

  test('„fortlaufend“ legt Seiten paarweise zusammen; quer übereinander auf A4 hoch', async ({
    page,
  }) => {
    await signIn(page);
    const id = await createDocumentViaApi(page, a5Document(3, 'landscape'));
    await page.goto(`/?druck=${id}&zweiAufA4=fortlaufend`);
    const sheets = page.getByTestId('a4-bogen');
    await expect(sheets).toHaveCount(2);
    await expect(sheets.first()).toContainText('Seite 1');
    await expect(sheets.first()).toContainText('Seite 2');
    await expect(sheets.last().locator('.ab-sheet')).toHaveCount(1);
    await expect(sheets.last().locator('.ab-two-up-empty')).toHaveCount(1);
    expect(await sizeOf(page)).toEqual({ width: 210, height: 297 });
  });

  test('der Druckdialog bietet „zwei auf A4“ nur bei A5-Blättern an', async ({ page }) => {
    await signIn(page);
    await createDocumentViaApi(page, a5Document(1));
    await page.goto('/');
    await page.locator('.document-card').first().click();
    await expect(page.getByTestId('zoom')).toBeVisible();
    await openMenu(page, 'Datei', 'Drucken …');
    const dialog = page.getByRole('dialog', { name: 'Drucken' });
    await dialog.getByLabel('Auf A4-Bögen').selectOption('duplicate');
    await expect(dialog.getByLabel('Beschnittzugabe 3 mm (Profidruck)')).toBeDisabled();
    await expect(dialog).toContainText('an den Marken halbieren');
  });

  test('bei A4-Blättern gibt es „zwei auf A4“ nicht', async ({ page }) => {
    await signIn(page);
    await createDocumentViaApi(page, wallDocument('A4-Blatt'));
    await page.goto('/');
    await page.locator('.document-card').first().click();
    await expect(page.getByTestId('zoom')).toBeVisible();
    await openMenu(page, 'Datei', 'Drucken …');
    const dialog = page.getByRole('dialog', { name: 'Drucken' });
    await expect(dialog.getByRole('button', { name: 'PDF erzeugen' })).toBeVisible();
    await expect(dialog.getByLabel('Auf A4-Bögen')).toHaveCount(0);
  });

  test('das PDF hat bei „doppelt“ so viele A4-Seiten wie das Blatt A5-Seiten', async ({ page }) => {
    test.slow();
    await signIn(page);
    await createDocumentViaApi(page, a5Document(2));
    await page.goto('/');
    await page.locator('.document-card').first().click();
    await expect(page.getByTestId('zoom')).toBeVisible();
    await openMenu(page, 'Datei', 'Drucken …');
    const dialog = page.getByRole('dialog', { name: 'Drucken' });
    await dialog.getByLabel('Auf A4-Bögen').selectOption('duplicate');
    const download = page.waitForEvent('download', { timeout: 90_000 });
    await dialog.getByRole('button', { name: 'PDF erzeugen' }).click();
    const file = await download;
    const chunks: Buffer[] = [];
    for await (const chunk of await file.createReadStream()) chunks.push(chunk as Buffer);
    const pdf = Buffer.concat(chunks).toString('latin1');
    expect(pdf.match(/\/Type\s*\/Page[^s]/g)?.length).toBe(2);
    // A4 quer: 842 × 595 Punkte (Chromium schreibt die Maße mit Nachkommastellen).
    const boxes = [...pdf.matchAll(/\/MediaBox\s*\[([^\]]+)\]/g)].map((match) =>
      match[1]!.trim().split(/\s+/).map(Number),
    );
    expect(boxes.length).toBeGreaterThan(0);
    for (const [x0, y0, x1, y1] of boxes) {
      expect(Math.abs(x1! - x0! - 842)).toBeLessThan(2);
      expect(Math.abs(y1! - y0! - 595)).toBeLessThan(2);
    }
  });
});

test.describe('4.4 Austausch und Freigabe', () => {
  test('exportiert ein Blatt und liest es wieder ein', async ({ page }) => {
    await signIn(page);
    await createDocumentViaApi(page, wallDocument('Austausch'));
    await page.goto('/');
    await page.locator('.document-card').first().click();
    await expect(page.getByTestId('zoom')).toBeVisible();

    await openMenu(page, 'Datei', 'Teilen und Austauschen …');
    const dialog = page.getByRole('dialog', { name: 'Teilen' });
    const download = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Als .ablatt herunterladen' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('Austausch.ablatt');
    const path = await file.path();
    await dialog.getByRole('button', { name: 'Fertig' }).click();

    await openMenu(page, 'Datei', 'Zur Übersicht');
    await page.getByLabel('Arbeitsblatt einlesen').setInputFiles(path);
    await expect(page.getByTestId('zoom')).toBeVisible();
    await expect(page.locator('.item-task')).toHaveCount(1);

    await openMenu(page, 'Datei', 'Zur Übersicht');
    await expect(page.locator('.document-card')).toHaveCount(2);
  });

  test('exportiert alle Seiten samt noch nicht gespeicherter Änderungen', async ({ page }) => {
    await signIn(page);
    await createDocumentViaApi(page, wallDocument('Zwei Seiten'));
    await page.goto('/');
    await page.locator('.document-card').first().click();
    await expect(page.getByTestId('zoom')).toBeVisible();

    // Zweite Seite mit einem Text – und sofort exportieren, ohne aufs Speichern zu warten.
    await page
      .getByRole('navigation', { name: 'Federmäppchen' })
      .getByRole('button', { name: 'Seiten' })
      .click();
    await page.getByRole('button', { name: 'Neue Seite' }).click();
    await expect(page.getByTestId('page-indicator')).toHaveText('Seite 2 / 2');
    await page.keyboard.press('Escape');
    await page.evaluate(() => {
      const data = new DataTransfer();
      data.setData('text/plain', 'Rückseite');
      window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data }));
    });
    await expect(page.locator('.sheet.is-active .item-text')).toHaveCount(1);

    const download = page.waitForEvent('download');
    await runCommand(page, 'Als Datei herunterladen (.ablatt)');
    const path = await (await download).path();

    await page.getByRole('button', { name: 'Zur Übersicht' }).click();
    await page.getByLabel('Arbeitsblatt einlesen').setInputFiles(path);
    await expect(page.getByTestId('zoom')).toBeVisible();
    await expect(page.getByTestId('page-indicator')).toHaveText(/\/ 2$/);
    await expect(page.locator('.item-task')).toHaveCount(1);
    await expect(page.locator('.item-text')).toContainText(['Rückseite']);
  });

  test('teilt ein Blatt per Link: lesen und als PDF laden', async ({ page, browser }) => {
    test.slow();
    await signIn(page);
    await createDocumentViaApi(page, wallDocument('Geteiltes Blatt'));
    await page.goto('/');
    await page.locator('.document-card').first().click();
    await expect(page.getByTestId('zoom')).toBeVisible();

    await openMenu(page, 'Datei', 'Teilen und Austauschen …');
    const dialog = page.getByRole('dialog', { name: 'Teilen' });
    await dialog.getByRole('button', { name: 'Neuen Link anlegen' }).click();
    const link = await dialog.getByLabel('Freigabe-Link').inputValue();
    expect(link).toContain('freigabe=');

    // Ohne Anmeldung: eigener Browserkontext ohne Sitzungscookie.
    const guest = await browser.newContext();
    const guestPage = await guest.newPage();
    await guestPage.goto(link);
    await expect(guestPage.getByTestId('freigabe')).toBeVisible();
    await expect(guestPage.locator('.ab-sheet')).toHaveCount(1);
    // Auf dem Arbeitsblatt stehen keine Lösungen.
    await expect(guestPage.locator('.ab-sheet')).not.toContainText('17');

    const download = guestPage.waitForEvent('download', { timeout: 90_000 });
    await guestPage.getByRole('button', { name: 'Arbeitsblatt als PDF' }).click();
    expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
    await guest.close();
  });

  test('zieht eine Freigabe wieder zurück', async ({ page, browser }) => {
    await signIn(page);
    await createDocumentViaApi(page, wallDocument('Zurückgezogen'));
    await page.goto('/');
    await page.locator('.document-card').first().click();
    await openMenu(page, 'Datei', 'Teilen und Austauschen …');
    const dialog = page.getByRole('dialog', { name: 'Teilen' });
    await dialog.getByRole('button', { name: 'Neuen Link anlegen' }).click();
    const link = await dialog.getByLabel('Freigabe-Link').inputValue();
    await dialog.getByRole('button', { name: 'Zurückziehen' }).click();
    await expect(dialog.getByText('Es gibt noch keinen Link.')).toBeVisible();

    const guest = await browser.newContext();
    const guestPage = await guest.newPage();
    await guestPage.goto(link);
    await expect(guestPage.getByRole('alert')).toContainText('nicht gefunden');
    await guest.close();
  });
});
