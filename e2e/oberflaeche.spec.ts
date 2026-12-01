import { expect, test, type Page } from '@playwright/test';
import { insertField, PX_PER_MM, signInWithDocument } from './helpers.js';

/** Neue Oberfläche: Federmäppchen, Karte am Feld, Farbwelt Pastell-Bunt. */

test('Farbwelt Pastell-Bunt: cremefarbener Hintergrund, Drucken in Koralle', async ({ page }) => {
  await signInWithDocument(page);
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(253, 248, 240)');
  const print = page.getByRole('button', { name: 'Drucken' });
  await expect(print).toHaveCSS('background-color', 'rgb(239, 111, 108)');
  const font = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  expect(font).toContain('Nunito');
});

test.describe('Federmäppchen', () => {
  test.beforeEach(async ({ page }) => {
    await signInWithDocument(page);
  });

  const pencilCase = (page: Page) => page.getByRole('navigation', { name: 'Federmäppchen' });

  test('zeigt die fünf Themen in fester Reihenfolge', async ({ page }) => {
    await expect(pencilCase(page).getByRole('button')).toHaveText([
      'Schreiben',
      'Üben',
      'Gestalten',
      'Bilder',
      'Seiten',
    ]);
  });

  test('Thema öffnen, Kachel einfügen, Auswahl schließt', async ({ page }) => {
    await pencilCase(page).getByRole('button', { name: 'Schreiben' }).click();
    const tray = page.getByRole('dialog', { name: 'Schreiben' });
    await tray.getByRole('button', { name: 'Text', exact: true }).click();
    await expect(tray).toBeHidden();
    await expect(page.locator('.item')).toHaveCount(1);
  });

  test('Suche findet Felder aus allen Themen und Varianten', async ({ page }) => {
    await pencilCase(page).getByRole('button', { name: 'Üben' }).click();
    const tray = page.getByRole('dialog', { name: 'Üben' });
    await tray.getByRole('textbox', { name: 'Felder suchen' }).fill('tabelle');
    await expect(tray.getByRole('button', { name: 'Tabelle', exact: true })).toBeVisible();
    await tray.getByRole('textbox', { name: 'Felder suchen' }).fill('Zahlenhaus');
    await tray.getByRole('button', { name: 'Zahlenhaus', exact: true }).click();
    await expect(page.locator('.item-task')).toHaveCount(1);
    await expect(tray).toBeHidden();
  });

  test('Esc schließt die Auswahl, ohne die Feldauswahl aufzuheben', async ({ page }) => {
    await insertField(page);
    await expect(page.locator('.editor')).toHaveAttribute('data-selection', '1');
    await pencilCase(page).getByRole('button', { name: 'Gestalten' }).click();
    await expect(page.getByRole('dialog', { name: 'Gestalten' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Gestalten' })).toBeHidden();
    await expect(page.locator('.editor')).toHaveAttribute('data-selection', '1');
    await expect(pencilCase(page).getByRole('button', { name: 'Gestalten' })).toBeFocused();
  });

  test('aus der Auswahl aufs Blatt ziehen', async ({ page }) => {
    await pencilCase(page).getByRole('button', { name: 'Schreiben' }).click();
    const tile = page.getByRole('dialog', { name: 'Schreiben' }).getByRole('button', {
      name: 'Text',
      exact: true,
    });
    const sheet = page.locator('.sheet.is-active .sheet-content');
    await tile.dragTo(sheet, { targetPosition: { x: 60 * PX_PER_MM, y: 40 * PX_PER_MM } });
    await expect(page.locator('.item')).toHaveCount(1);
    await expect(page.getByRole('dialog', { name: 'Schreiben' })).toBeHidden();
  });

  test('Bilder → Hochladen öffnet den Dialog auf dem Reiter Hochladen', async ({ page }) => {
    await pencilCase(page).getByRole('button', { name: 'Bilder' }).click();
    await page
      .getByRole('dialog', { name: 'Bilder' })
      .getByRole('button', { name: 'Hochladen' })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Bild einfügen' });
    await expect(dialog.getByRole('tab', { name: 'Hochladen' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  test('Bilder → Bild suchen öffnet die erste Bildquelle', async ({ page }) => {
    await pencilCase(page).getByRole('button', { name: 'Bilder' }).click();
    await page
      .getByRole('dialog', { name: 'Bilder' })
      .getByRole('button', { name: 'Bild suchen' })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Bild einfügen' });
    await expect(dialog.getByRole('tab', { name: 'Hochladen' })).toHaveAttribute(
      'aria-selected',
      'false',
    );
  });

  test('Seiten zeigt Seitenliste und Ebenen', async ({ page }) => {
    await pencilCase(page).getByRole('button', { name: 'Seiten' }).click();
    const tray = page.getByRole('dialog', { name: 'Seiten' });
    await expect(tray.getByRole('button', { name: 'Seite hinzufügen' })).toBeVisible();
    await expect(tray.getByRole('heading', { name: 'Ebenen' })).toBeVisible();
  });
});
