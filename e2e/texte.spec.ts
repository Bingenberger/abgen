import { expect, test, type Page } from '@playwright/test';
import { clickPaletteTile, signInWithDocument } from './helpers.js';

/** Textbibliothek (Dezember 2026): Filter, Fassungen, Lese- und Abschreibtext. */

async function openTexts(page: Page) {
  await signInWithDocument(page);
  await clickPaletteTile(page, 'Texte');
  const dialog = page.getByRole('dialog', { name: 'Texte' });
  await expect(dialog).toBeVisible();
  return dialog;
}

test.describe('Textbibliothek', () => {
  test('filtert nach Klasse und Schwerpunkt, zeigt Fassungen, fügt einen Lesetext ein', async ({
    page,
  }) => {
    const dialog = await openTexts(page);
    const list = dialog.getByRole('region', { name: 'Treffer' });
    await expect(list.getByRole('button').first()).toBeVisible();

    await dialog.getByLabel('Klasse').selectOption('3');
    await dialog.getByLabel('Thema').selectOption('tiere');
    await expect(list.getByRole('button', { name: /Die Ameise/ })).toBeVisible();
    await list.getByRole('button', { name: /Die Ameise/ }).click();

    const preview = dialog.getByRole('region', { name: 'Vorschau' });
    await preview.getByRole('button', { name: /^kurz/ }).click();
    await expect(preview).not.toContainText('Gesundheitspolizei');
    await preview.getByRole('button', { name: /^lang/ }).click();
    await expect(preview).toContainText('Gesundheitspolizei');

    await preview.getByRole('button', { name: 'Als Lesetext' }).click();
    await expect(dialog).toBeHidden();
    const field = page.locator('.item-text');
    await expect(field).toHaveCount(1);
    await expect(field).toContainText('Die Ameise');
    await expect(field).toContainText('Gesundheitspolizei');
  });

  test('Länge „lang“ blendet Texte ohne lange Fassung aus; Enthält sucht im Text', async ({
    page,
  }) => {
    const dialog = await openTexts(page);
    const list = dialog.getByRole('region', { name: 'Treffer' });
    await dialog.getByLabel('Enthält').fill('Gesundheitspolizei');
    await expect(list.getByRole('button')).toHaveCount(1);
    await dialog.getByLabel('Enthält').fill('');
    await dialog.getByLabel('Länge').selectOption('lang');
    await expect(list.getByRole('button').first()).toBeVisible();
    // Die Vorschau zeigt die gefilterte Länge.
    const fassung = dialog.getByRole('group', { name: 'Fassung' });
    await expect(fassung.getByRole('button', { name: /^lang/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('als Abschreibtext: Text und Schreiblinien in der Lineatur der Klasse', async ({ page }) => {
    const dialog = await openTexts(page);
    await dialog.getByLabel('Klasse').selectOption('2');
    await dialog.getByLabel('Thema').selectOption('jahreszeiten');
    await dialog
      .getByRole('region', { name: 'Treffer' })
      .getByRole('button', { name: /Winter/ })
      .click();
    await dialog.getByRole('button', { name: 'Als Abschreibtext' }).click();
    await expect(page.locator('.item-text')).toHaveCount(1);
    await expect(page.locator('.item-linedText')).toHaveCount(1);
    // Die Schreiblinien liegen unter dem Text, nicht darüber.
    await expect
      .poll(async () => {
        const text = (await page.locator('.item-text').boundingBox())!;
        const lines = (await page.locator('.item-linedText').boundingBox())!;
        return lines.y >= text.y + text.height - 1;
      })
      .toBe(true);
  });
});
