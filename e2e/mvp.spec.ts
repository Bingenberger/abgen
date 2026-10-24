import { expect, test } from '@playwright/test';
import { insertFromToolbar, signInWithDocument, TEST_PNG } from './helpers.js';

/**
 * Abnahme Phase 4 (MVP): Eine Lehrkraft gestaltet auf dem Tablet ein
 * Mathe-Blatt mit Kopfzeile, Text, Bild und drei Aufgabenfeldern, druckt es als
 * PDF mit Lösungsblatt und zwei Varianten und legt es als Vorlage ab.
 */
test('MVP: Blatt gestalten, als PDF drucken und als Vorlage ablegen', async ({ page }) => {
  test.slow();
  await signInWithDocument(page);
  await page.getByLabel('Titel').fill('Rechnen bis 20');

  // Kopfzeile: Seitenrahmen mit Name und Datum.
  await page.getByRole('button', { name: 'Datei', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Seitenrahmen' }).click();
  const frameDialog = page.getByRole('dialog', { name: 'Seitenrahmen' });
  await frameDialog.getByRole('button', { name: 'Neuer Rahmen' }).click();
  await expect(page.locator('.ab-frame-field')).toHaveCount(2);
  await frameDialog.getByRole('button', { name: 'Schließen' }).click();

  // Text
  await insertFromToolbar(page, 'Text');
  await expect(page.locator('.item-text')).toHaveCount(1);

  // Bild mit Lizenzangabe
  await insertFromToolbar(page, 'Bild');
  const upload = page.getByRole('dialog', { name: 'Bild einfügen' });
  await upload
    .getByLabel('Bilddatei (PNG, JPG, SVG, WebP)')
    .setInputFiles({ name: 'test.png', mimeType: 'image/png', buffer: TEST_PNG });
  await upload.getByLabel('Name', { exact: true }).fill('Rechenbild');
  await upload.getByLabel(/^Urheber/).fill('Testlehrkraft');
  await upload.getByRole('button', { name: 'Einfügen' }).click();
  await expect(page.locator('.item-image')).toHaveCount(1);

  // Drei Aufgabenfelder
  for (const [index, kind] of ['operations', 'numberWall', 'numberHouse'].entries()) {
    await page.getByLabel('Aufgabenart für neue Felder').selectOption(kind);
    await insertFromToolbar(page, 'Aufgabe');
    await expect(page.locator('.item-task')).toHaveCount(index + 1);
  }

  await page.keyboard.press('Control+s');
  await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');

  // PDF mit Lösungsblatt und zwei Varianten
  await page.getByRole('button', { name: 'Datei', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Drucken' }).click();
  const printDialog = page.getByRole('dialog', { name: 'Drucken' });
  await printDialog.getByLabel('Arbeitsblatt und Lösungsblatt').check();
  await printDialog.getByLabel('Varianten (A, B, C …)').fill('2');

  const download = page.waitForEvent('download', { timeout: 120_000 });
  await printDialog.getByRole('button', { name: 'PDF erzeugen' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('Rechnen-bis-20-mit-Loesungen.pdf');

  const stream = await file.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk as Buffer);
  const pdf = Buffer.concat(chunks);
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  const raw = pdf.toString('latin1');
  // Zwei Varianten mit je Arbeits- und Lösungsblatt: vier Seiten.
  expect(raw.match(/\/Type\s*\/Page[^s]/g)?.length).toBe(4);
  // Schriften sind eingebettet (Vorgabe 4.1), nicht nur referenziert.
  expect(raw).toContain('/FontFile');

  // Als Vorlage ablegen
  await page.getByRole('button', { name: 'Datei', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Als Vorlage speichern' }).click();
  const templateDialog = page.getByRole('dialog', { name: 'Als Vorlage speichern' });
  await templateDialog.getByLabel('Name der Vorlage').fill('Rechnen bis 20');
  await templateDialog.getByRole('button', { name: 'Vorlage speichern' }).click();
  await expect(templateDialog.getByRole('status')).toContainText('Rechnen bis 20');
  await templateDialog.getByRole('button', { name: 'Fertig' }).click();

  // Die Vorlage steht in der Übersicht und erzeugt ein neues Blatt.
  await page.getByRole('button', { name: 'Datei', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Zur Übersicht' }).click();
  await page.getByRole('button', { name: 'Aus Vorlage …' }).click();
  const gallery = page.getByRole('region', { name: 'Vorlagen' });
  await gallery.getByRole('button', { name: 'Neues Arbeitsblatt aus Rechnen bis 20' }).click();
  await expect(page.getByTestId('zoom')).toBeVisible();
  await expect(page.locator('.item-task')).toHaveCount(3);
  await expect(page.locator('.item-image')).toHaveCount(1);
});
