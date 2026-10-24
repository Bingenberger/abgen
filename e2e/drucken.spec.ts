import { expect, test, type Page } from '@playwright/test';
import {
  createDocumentViaApi,
  insertFromToolbar,
  openPrintView,
  signIn,
  signInWithDocument,
  testDocument,
} from './helpers.js';

/** Phase 4: PDF-Druck, Vorlagen und Austausch. */

async function openMenu(page: Page, menu: string, entry: string) {
  await page.getByRole('button', { name: menu, exact: true }).click();
  await page
    .locator('.menu[open] .menu-items button', { has: page.getByText(entry, { exact: true }) })
    .click();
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
    await expect(gallery.locator('.document-card')).toHaveCount(6);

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
