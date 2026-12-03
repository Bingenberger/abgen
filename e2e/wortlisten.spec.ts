import { expect, test, type Page } from '@playwright/test';
import { clickPaletteTile, signInWithDocument } from './helpers.js';

/** Wortlisten-Werkstatt (Dezember 2026). */

async function openWorkshop(page: Page) {
  await clickPaletteTile(page, 'Wortlisten');
  const dialog = page.getByRole('dialog', { name: 'Wortlisten' });
  await expect(dialog).toBeVisible();
  return dialog;
}

const hits = (dialog: ReturnType<Page['getByRole']>) =>
  dialog.getByRole('region', { name: 'Treffer' }).getByRole('checkbox');
const hit = (dialog: ReturnType<Page['getByRole']>, word: string) =>
  dialog
    .getByRole('region', { name: 'Treffer' })
    .getByRole('checkbox', { name: word, exact: true });

test.describe('Wortlisten-Werkstatt', () => {
  test.beforeEach(async ({ page }) => {
    await signInWithDocument(page);
  });

  test('NRW gewählt, Filter kombinierbar, Quelle sichtbar', async ({ page }) => {
    const dialog = await openWorkshop(page);
    await expect(dialog.getByLabel('Liste', { exact: true })).toHaveValue('nrw');
    await expect(dialog.getByText('533 Treffer')).toBeVisible();
    await expect(dialog.getByRole('link', { name: /QUA-LiS/ })).toBeVisible();

    await dialog.getByLabel('Enthält alle von').fill('ie');
    await expect(hits(dialog).first()).toBeVisible();
    for (const word of await hits(dialog).evaluateAll((boxes) =>
      boxes.map((box) => box.getAttribute('aria-label') ?? ''),
    ))
      expect(word.toLowerCase()).toContain('ie');

    await dialog.getByLabel('Großschreibung', { exact: true }).selectOption('only');
    await expect(hit(dialog, 'Dieb')).toBeVisible();
    await expect(hit(dialog, 'die')).toHaveCount(0);

    await dialog.getByRole('button', { name: 'Filter zurücksetzen' }).click();
    await dialog.getByLabel('Nur aus diesen Buchstaben').fill('m a l e n');
    await expect(hit(dialog, 'malen')).toBeVisible();
    await expect(hit(dialog, 'Mama')).toBeVisible();
    await expect(hit(dialog, 'Maus')).toHaveCount(0);
  });

  test('Auswahl als eigene Liste speichern und wieder wählen', async ({ page }) => {
    const dialog = await openWorkshop(page);
    await dialog.getByLabel('Enthält alle von').fill('ie');
    await hit(dialog, 'Dieb').check();
    await hit(dialog, 'Brief').check();
    await expect(dialog.getByText('2 ausgewählt')).toBeVisible();

    await dialog.getByLabel('Name für die Auswahl').fill('ie-Wörter');
    await dialog.getByRole('button', { name: 'Als eigene Liste speichern' }).click();
    await dialog
      .getByLabel('Liste', { exact: true })
      .selectOption({ label: 'Eigene: ie-Wörter (2)' });
    await expect(dialog.getByText('2 Treffer')).toBeVisible();
  });

  test('neue eigene Liste aus eingefügten Wörtern', async ({ page }) => {
    const dialog = await openWorkshop(page);
    await dialog.getByRole('button', { name: 'Neue Liste' }).click();
    await dialog.getByLabel('Name der Liste').fill('Tiere');
    await dialog.getByLabel('Wörter der Liste').fill('Hund, Katze\nMaus');
    await dialog.getByRole('button', { name: 'Liste anlegen' }).click();
    await expect(dialog.getByLabel('Liste', { exact: true })).toHaveValue('own:Tiere');
    await expect(dialog.getByText('3 Treffer')).toBeVisible();
  });

  test('Bundesländer wählbar, Kennzeichen der Liste filtern', async ({ page }) => {
    const dialog = await openWorkshop(page);
    await dialog.getByLabel('Liste', { exact: true }).selectOption('be');
    await expect(dialog.getByText('696 Treffer')).toBeVisible();
    await dialog.getByRole('checkbox', { name: 'Klasse 1/2' }).check();
    await expect(dialog.getByText('299 Treffer')).toBeVisible();
  });
});
