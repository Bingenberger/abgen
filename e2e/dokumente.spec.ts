import { expect, test } from '@playwright/test';
import {
  expectValue,
  freshEmail,
  openLoginForm,
  openRegisterForm,
  insertField,
  openNewDocument,
  setShape,
  signIn,
  TEST_PASSWORD,
} from './helpers.js';

/** Phase 1.7: Anmeldung, Dokumentliste, Autosave und Revisionen. */

test.describe('Konten', () => {
  test('legt ein Konto an, meldet ab und wieder an', async ({ page }) => {
    const email = freshEmail();
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();

    await openRegisterForm(page);
    await page.getByLabel('Name').fill('Frau Berger');
    await page.getByLabel('E-Mail').fill(email);
    await page.getByLabel('Passwort').fill(TEST_PASSWORD);
    await page.getByRole('button', { name: 'Konto anlegen' }).click();

    await expect(page.getByRole('heading', { name: 'Meine Arbeitsblätter' })).toBeVisible();
    await expect(page.getByText('Frau Berger')).toBeVisible();

    await page.getByRole('button', { name: 'Abmelden' }).click();
    await openLoginForm(page);

    await page.getByLabel('E-Mail').fill(email);
    await page.getByLabel('Passwort').fill(TEST_PASSWORD);
    await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Meine Arbeitsblätter' })).toBeVisible();
  });

  test('weist falsche Zugangsdaten verständlich ab', async ({ page }) => {
    const email = await signIn(page);
    await page.getByRole('button', { name: 'Abmelden' }).click();
    await openLoginForm(page);
    await page.getByLabel('E-Mail').fill(email);
    await page.getByLabel('Passwort').fill('falsch-falsch-falsch');
    await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
    await expect(page.getByRole('alert')).toHaveText('E-Mail-Adresse oder Passwort stimmt nicht.');
  });

  test('lässt ohne Anmeldung nicht in den Editor', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    // Je nachdem, ob die Instanz schon ein Konto hat: Anmelden oder Konto anlegen.
    await expect(page.getByRole('heading', { name: /Anmelden|Konto anlegen/ })).toBeVisible();
    await expect(page.getByTestId('zoom')).toHaveCount(0);
  });
});

test.describe('Dokumentliste', () => {
  test('zeigt Vorschaubild, Titel und Suche', async ({ page }) => {
    await signIn(page);
    await openNewDocument(page);
    await page.getByLabel('Titel').fill('Zahlenmauern bis 20');
    await page.getByRole('button', { name: 'Datei', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Zur Übersicht' }).click();

    const card = page.locator('.document-card');
    await expect(card).toHaveCount(1);
    await expect(card.getByText('Zahlenmauern bis 20')).toBeVisible();
    await expect(card.locator('svg')).toBeVisible();

    await page.getByPlaceholder('Suche nach Titel oder Tag').fill('zahlen');
    await expect(page.locator('.document-card')).toHaveCount(1);
    await page.getByPlaceholder('Suche nach Titel oder Tag').fill('physik');
    await expect(page.getByText('Dazu gibt es kein Arbeitsblatt.')).toBeVisible();
  });

  test('öffnet ein Arbeitsblatt aus der Liste', async ({ page }) => {
    await signIn(page);
    await openNewDocument(page);
    await insertField(page);
    await setShape(page, 'X', 42);
    await page.getByRole('button', { name: 'Datei', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Zur Übersicht' }).click();
    await page.locator('.document-card').first().click();
    await expect(page.getByTestId('zoom')).toBeVisible();
    await page.locator('.item').first().click();
    await expectValue(page, 'X', 42);
  });
});

test.describe('Autosave und Fassungen', () => {
  test('nach dem Neuladen ist der Stand identisch', async ({ page }) => {
    await signIn(page);
    await openNewDocument(page);
    await page.getByLabel('Titel').fill('Silben üben');
    await insertField(page);
    await setShape(page, 'X', 55.5);
    await setShape(page, 'Y', 77.5);

    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');

    await page.reload();
    await expect(page.getByTestId('zoom')).toBeVisible();
    await expect(page.getByLabel('Titel')).toHaveValue('Silben üben');
    await expect(page.locator('.item')).toHaveCount(1);
    await page.locator('.item').first().click();
    await expectValue(page, 'X', 55.5);
    await expectValue(page, 'Y', 77.5);
  });

  test('speichert sofort über Strg+S', async ({ page }) => {
    await signIn(page);
    await openNewDocument(page);
    await insertField(page);
    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
  });

  test('listet Fassungen und springt zurück', async ({ page }) => {
    await signIn(page);
    await openNewDocument(page);
    await page.getByLabel('Titel').fill('Erste Fassung');
    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');

    await insertField(page);
    await page.getByLabel('Titel').fill('Zweite Fassung');
    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');

    await page.getByRole('button', { name: 'Datei', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Fassungen …' }).click();
    const dialog = page.getByRole('dialog', { name: 'Fassungen' });
    await expect(dialog).toBeVisible();
    const entries = dialog.locator('.revision-list li');
    expect(await entries.count()).toBeGreaterThanOrEqual(3);
    await expect(entries.first()).toContainText('aktuell');

    // Auf die erste Fassung zurückspringen: Titel und Feld sind wieder wie zuvor.
    await entries.last().getByRole('button', { name: 'Zurückspringen' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByLabel('Titel')).toHaveValue('Neues Arbeitsblatt');
    await expect(page.locator('.item')).toHaveCount(0);
  });
});
