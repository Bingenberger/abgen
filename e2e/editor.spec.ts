import { expect, test } from '@playwright/test';
import { signIn, signInWithDocument } from './helpers.js';

/**
 * Grundlagen: leeres Blatt, deutsche Oberfläche und die Schriftenansicht.
 * Visuelle Regressionstests entstehen mit den ersten Feldtypen ab Phase 2.
 */
test.describe('Editor', () => {
  test('zeigt die Oberfläche auf Deutsch', async ({ page }) => {
    await signInWithDocument(page);
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    // Im Editor trägt die eigene Kopfzeile alles: zurück zur Übersicht, Drucken, Menü.
    await expect(page.getByRole('button', { name: 'Zur Übersicht' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Drucken' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Menü', exact: true })).toBeVisible();
  });

  test('zeigt ein leeres A4-Blatt in realer Größe', async ({ page }) => {
    await signInWithDocument(page);
    const sheet = page.getByTestId('seite-1');
    await expect(sheet).toBeVisible();
    const box = await sheet.boundingBox();
    expect(box).not.toBeNull();
    // 210 × 297 mm bei 96 dpi = 793,7 × 1122,5 px.
    expect(box!.width).toBeCloseTo((210 / 25.4) * 96, 0);
    expect(box!.height).toBeCloseTo((297 / 25.4) * 96, 0);
    await expect(page.getByText('Dieses Blatt ist leer.')).toBeVisible();
  });

  test('benennt den Titel des Dokuments', async ({ page }) => {
    await signInWithDocument(page);
    const title = page.getByLabel('Titel');
    await expect(title).toHaveValue('Neues Arbeitsblatt');
    await title.fill('Zahlenmauern bis 20');
    await expect(title).toHaveValue('Zahlenmauern bis 20');
  });
});

test.describe('Schriften', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
    await page.getByRole('button', { name: 'Schriften' }).click();
  });

  test('listet die eingebundenen Schriften mit Lizenz', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Schriften', level: 2 })).toBeVisible();
    await expect(page.getByText('andika', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Lizenzdatei' }).first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Noch nicht eingebunden' })).toBeVisible();
  });

  test('lädt alle Schriftdateien der Allowlist', async ({ page }) => {
    const failed: string[] = [];
    page.on('response', (response) => {
      if (response.url().includes('/fonts/') && !response.ok()) {
        failed.push(`${response.status()} ${response.url()}`);
      }
    });
    // Erst wenn die Textproben stehen, fordert der Browser die Schriftdateien an.
    await expect(page.locator('.font-sample').first()).toBeVisible();
    const loadedFamilies = () =>
      page.evaluate(async () => {
        await document.fonts.ready;
        return [...document.fonts].filter((face) => face.status === 'loaded').map((f) => f.family);
      });
    await expect.poll(async () => new Set(await loadedFamilies()).size).toBeGreaterThanOrEqual(9);
    const loaded = await loadedFamilies();
    expect(failed, failed.join('\n')).toHaveLength(0);
    expect(loaded).toContain('Andika');
    expect(loaded).toContain('Playwrite DE Grund');
  });
});
