import { expect, test } from '@playwright/test';
import { freshEmail, loginAs, signIn, signInAsAdmin, TEST_PASSWORD } from './helpers.js';

/** Vorgabe V5: Die betreuende Person verwaltet Konten und Passwörter. */

test('erste Anmeldung bekommt die Kontoverwaltung', async ({ page }) => {
  const email = await signInAsAdmin(page);
  await expect(page.getByRole('button', { name: 'Konten' })).toBeVisible();
  await page.getByRole('button', { name: 'Konten' }).click();
  await expect(page.getByRole('heading', { name: 'Konten' })).toBeVisible();
  // Das eigene Konto steht in der Liste und ist die Betreuung.
  const own = page.locator('.account-table tbody tr', { hasText: email });
  await expect(own).toHaveCount(1);
  await expect(own.getByLabel(/^Rolle von/)).toHaveValue('admin');
});

test('legt ein Konto an, zeigt das Einmal-Passwort und erzwingt die Änderung', async ({ page }) => {
  await signInAsAdmin(page);
  const email = freshEmail();
  await page.getByRole('button', { name: 'Konten' }).click();

  const form = page.getByRole('form', { name: 'Konto anlegen' });
  await form.getByLabel('Name').fill('Frau Berger');
  await form.getByLabel('E-Mail').fill(email);
  await form.getByRole('button', { name: 'Konto anlegen' }).click();

  const handover = page.locator('.handover code');
  await expect(handover).toBeVisible();
  const password = (await handover.textContent())!.trim();
  const row = page.locator('.account-table tbody tr', { hasText: email });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('Passwort zu ändern');

  // Als neue Lehrkraft anmelden: Passwortänderung ist Pflicht.
  await page.getByRole('button', { name: 'Abmelden' }).click();
  await loginAs(page, email, password);

  const dialog = page.getByRole('dialog', { name: 'Passwort ändern' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Bisheriges Passwort').fill(password);
  await dialog.getByLabel('Neues Passwort (mindestens 10 Zeichen)').fill('Silben-ueben-2026');
  await dialog.getByRole('button', { name: 'Passwort ändern' }).click();
  await expect(dialog).toBeHidden();

  // Lehrkräfte sehen die Kontoverwaltung nicht.
  await expect(page.getByRole('button', { name: 'Konten' })).toHaveCount(0);
});

test('setzt ein Passwort zurück und sperrt ein Konto', async ({ page }) => {
  await signInAsAdmin(page);
  const email = freshEmail();
  await page.getByRole('button', { name: 'Konten' }).click();
  const form = page.getByRole('form', { name: 'Konto anlegen' });
  await form.getByLabel('Name').fill('Herr Lang');
  await form.getByLabel('E-Mail').fill(email);
  await form.getByRole('button', { name: 'Konto anlegen' }).click();
  const first = (await page.locator('.handover code').textContent())!.trim();
  await page.getByRole('button', { name: 'Verstanden' }).click();

  page.once('dialog', (confirmation) => void confirmation.accept());
  await page
    .locator('.account-table tbody tr', { hasText: email })
    .getByRole('button', { name: 'Passwort zurücksetzen' })
    .click();
  const second = (await page.locator('.handover code').textContent())!.trim();
  expect(second).not.toBe(first);
  await page.getByRole('button', { name: 'Verstanden' }).click();

  await page
    .locator('.account-table tbody tr', { hasText: email })
    .getByRole('button', { name: 'Sperren' })
    .click();
  await expect(page.locator('.account-table tbody tr', { hasText: email })).toContainText(
    'gesperrt',
  );

  // Gesperrte Konten können sich nicht anmelden.
  await page.getByRole('button', { name: 'Abmelden' }).click();
  await loginAs(page, email, second);
  await expect(page.getByRole('alert')).toContainText('deaktiviert');
});

test('ändert das eigene Passwort über die Kopfzeile', async ({ page }) => {
  // Eigenes Konto: Die übrigen Tests laufen parallel mit dem Betreuungskonto.
  const email = await signIn(page);
  await page.getByRole('button', { name: 'Passwort' }).click();
  const dialog = page.getByRole('dialog', { name: 'Passwort ändern' });
  await dialog.getByLabel('Bisheriges Passwort').fill(TEST_PASSWORD);
  await dialog.getByLabel('Neues Passwort (mindestens 10 Zeichen)').fill('Zahlenmauern-2026');
  await dialog.getByRole('button', { name: 'Passwort ändern' }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole('button', { name: 'Abmelden' }).click();
  await loginAs(page, email, 'Zahlenmauern-2026');
  await expect(page.getByRole('heading', { name: 'Meine Arbeitsblätter' })).toBeVisible();
});
