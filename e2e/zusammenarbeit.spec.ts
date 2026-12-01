import { expect, test, type Page } from '@playwright/test';
import {
  insertFromToolbar,
  signIn,
  signInWithDocument,
  clickPaletteTile,
  runCommand,
} from './helpers.js';

/** Phase 8.3/8.4: Bibliothek, Schulbibliothek und gemeinsames Bearbeiten. */

async function openMenu(page: Page, menu: string, entry: string) {
  // Einfügen steckt im Federmäppchen, alles andere im ☰-Menü.
  if (menu === 'Einfügen') await clickPaletteTile(page, entry.replace(/ …$/, ''));
  else await runCommand(page, entry);
}

test.describe('8.3 Bibliothek', () => {
  test.beforeEach(async ({ page }) => {
    await signInWithDocument(page);
  });

  test('setzt einen Lesetext aus der Bibliothek ein', async ({ page }) => {
    await openMenu(page, 'Einfügen', 'Bibliothek …');
    const dialog = page.getByRole('dialog', { name: 'Bibliothek' });
    await expect(dialog).toBeVisible();

    await dialog.getByLabel('Thema').selectOption('Tiere');
    await expect(dialog.locator('.library-list li')).not.toHaveCount(0);
    await dialog.getByLabel('Enthält das Lesewort').fill('Ameise');
    await expect(dialog.locator('.library-list button')).toHaveCount(1);

    await dialog.locator('.library-list button').first().click();
    await expect(page.locator('.item-text')).toHaveCount(1);
    await expect(page.locator('.item-text')).toContainText('Ameise');
  });

  test('sucht Wörter nach Buchstaben und Silben', async ({ page }) => {
    await openMenu(page, 'Einfügen', 'Bibliothek …');
    const dialog = page.getByRole('dialog', { name: 'Bibliothek' });
    await dialog.getByRole('tab', { name: 'Wörter' }).click();

    await dialog.getByLabel('Beginnt mit').fill('Sch');
    await dialog.getByLabel('Silbenzahl').selectOption('2');
    await expect(dialog.locator('.library-words button').first()).toBeVisible();

    await dialog.locator('.library-words button').first().click();
    // Erst nach dem Anklicken lesen: Die Liste lädt beim Filtern neu.
    const picked = await dialog.locator('.library-words button[aria-pressed="true"]').innerText();
    await dialog.getByRole('button', { name: /Wörter einsetzen/ }).click();
    await expect(page.locator('.item-text')).toContainText(picked);
  });

  test('setzt ein Bild der Bibliothek ein', async ({ page }) => {
    await openMenu(page, 'Einfügen', 'Bibliothek …');
    const dialog = page.getByRole('dialog', { name: 'Bibliothek' });
    await dialog.getByRole('tab', { name: 'Bilder' }).click();
    await expect(dialog.locator('.library-images li')).not.toHaveCount(0);

    await dialog
      .getByRole('button', { name: /als Umriss einsetzen/ })
      .first()
      .click();
    await expect(page.locator('.item-image')).toHaveCount(1);
  });
});

test.describe('8.4 Schulbibliothek', () => {
  test('gibt ein Blatt frei und kopiert es als zweite Lehrkraft', async ({
    page,
    browser,
  }, testInfo) => {
    // Die Schulbibliothek ist für alle Tests gemeinsam: Titel je Projekt und Lauf eindeutig.
    const title = `Blatt für alle ${testInfo.project.name} ${Date.now()}`;
    await signInWithDocument(page);
    await page.getByLabel('Titel').fill(title);
    await insertFromToolbar(page, 'Text');
    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');

    await openMenu(page, 'Datei', 'Zur Übersicht');
    await page.getByRole('button', { name: /für die Schule freigeben/ }).click();
    await expect(
      page.getByRole('button', { name: /aus der Schulbibliothek nehmen/ }),
    ).toBeVisible();

    // Zweite Lehrkraft: eigener Browserkontext, eigenes Konto.
    const second = await browser.newContext();
    const other = await second.newPage();
    await signIn(other);
    await other.getByRole('button', { name: 'Schulbibliothek' }).click();
    const library = other.getByRole('region', { name: 'Schulbibliothek' });
    await expect(library.getByText(title, { exact: true })).toBeVisible();

    await library.getByRole('button', { name: `${title} kopieren` }).click();
    await expect(other.getByTestId('zoom')).toBeVisible();
    await expect(other.getByLabel('Titel')).toHaveValue(`${title} (Kopie)`);
    await second.close();
  });
});

test.describe('8.4 Gemeinsam bearbeiten', () => {
  test('überträgt Änderungen zwischen zwei Fenstern', async ({ page, browser }) => {
    test.slow();
    await signInWithDocument(page);
    await page.getByLabel('Titel').fill('Gemeinsam');
    await insertFromToolbar(page, 'Text');
    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
    await page.getByRole('button', { name: 'Gemeinsam bearbeiten' }).click();
    await page.getByText('Gemeinsam bearbeiten').click();
    await expect(page.locator('.collab-bar')).toHaveAttribute('data-status', 'verbunden');
    await page.getByLabel('Mein Name').fill('Anna');
    await page.getByLabel('Mein Name').blur();

    // Dieselbe Lehrkraft in einem zweiten Fenster (gleiche Sitzung).
    const second = await browser.newContext({ storageState: await page.context().storageState() });
    const other = await second.newPage();
    await other.goto('/');
    await expect(other.getByTestId('zoom')).toBeVisible();
    await other.getByRole('button', { name: 'Gemeinsam bearbeiten' }).click();
    await other.getByText('Gemeinsam bearbeiten').click();
    await expect(other.locator('.collab-bar')).toHaveAttribute('data-status', 'verbunden');
    await other.getByLabel('Mein Name').fill('Ben');
    await other.getByLabel('Mein Name').blur();

    // Beide sehen einander.
    await expect(page.locator('.collab-peers li').first()).toBeVisible();

    // Im zweiten Fenster ein Feld hinzufügen – das erste bekommt es mit.
    await insertFromToolbar(other, 'Form');
    await expect(other.locator('.item')).toHaveCount(2);
    await expect(page.locator('.item')).toHaveCount(2);

    await second.close();
  });
});
