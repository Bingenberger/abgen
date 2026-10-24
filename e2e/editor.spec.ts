import { expect, test } from '@playwright/test';

/**
 * Smoketest für den leeren Editor (Phase 0). Visuelle Regressionstests
 * entstehen mit den ersten Feldtypen ab Phase 2.
 */
test.describe('Leerer Editor', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('zeigt die Oberfläche auf Deutsch', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Arbeitsblatt-Editor' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    await expect(page.getByRole('button', { name: 'Editor' })).toHaveAttribute(
      'aria-current',
      'true',
    );
  });

  test('zeigt ein leeres A4-Blatt in realer Größe', async ({ page }) => {
    const sheet = page.getByTestId('seite-1');
    await expect(sheet).toBeVisible();
    const box = await sheet.boundingBox();
    expect(box).not.toBeNull();
    // 210 × 297 mm bei 96 dpi = 793,7 × 1122,5 px.
    expect(box!.width).toBeCloseTo((210 / 25.4) * 96, 0);
    expect(box!.height).toBeCloseTo((297 / 25.4) * 96, 0);
    await expect(page.getByText('Dieses Blatt ist leer.')).toBeVisible();
  });

  test('listet die eingebundenen Schriften mit Lizenz', async ({ page }) => {
    await page.getByRole('button', { name: 'Schriften' }).click();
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
    await page.getByRole('button', { name: 'Schriften' }).click();
    const loaded = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].filter((face) => face.status === 'loaded').map((f) => f.family);
    });
    expect(failed, failed.join('\n')).toHaveLength(0);
    expect(loaded).toContain('Andika');
    expect(loaded).toContain('Playwrite DE Grund');
    expect(new Set(loaded).size).toBeGreaterThanOrEqual(9);
  });

  test('benennt den Titel des Dokuments', async ({ page }) => {
    const title = page.getByLabel('Titel');
    await expect(title).toHaveValue('Neues Arbeitsblatt');
    await title.fill('Zahlenmauern bis 20');
    await expect(title).toHaveValue('Zahlenmauern bis 20');
  });
});
