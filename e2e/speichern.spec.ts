import { expect, test } from '@playwright/test';
import { signInWithDocument } from './helpers.js';

function gate() {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}

// Die Tests fangen Speicheranfragen mit page.route ab. Im mobilen WebKit (iPad)
// greift das nicht, solange der Service Worker der App die Seite kontrolliert.
test.use({ serviceWorkers: 'block' });

test.beforeEach(async ({ page }) => {
  await signInWithDocument(page);
});

test('speichert Änderungen nach, die während einer laufenden Anfrage eintreffen', async ({
  page,
}) => {
  const started = gate();
  const finish = gate();
  let requests = 0;
  await page.route('**/api/documents/*', async (route) => {
    if (route.request().method() === 'PUT' && ++requests === 1) {
      started.release();
      await finish.promise;
    }
    await route.continue();
  });
  await page.getByLabel('Titel', { exact: true }).fill('Stand vor der Anfrage');
  await started.promise;
  await page.getByLabel('Titel', { exact: true }).fill('Änderung während des Speicherns');
  finish.release();
  await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
  expect(requests).toBe(2);
  await page.reload();
  await expect(page.getByLabel('Titel', { exact: true })).toHaveValue(
    'Änderung während des Speicherns',
  );
});

test('startet den PDF-Auftrag erst nach erfolgreichem Speichern', async ({ page }) => {
  const started = gate();
  const finish = gate();
  let pdfStarted = false;
  await page.route('**/api/documents/*', async (route) => {
    if (route.request().method() === 'PUT') {
      started.release();
      await finish.promise;
    }
    await route.continue();
  });
  await page.route('**/api/documents/*/pdf', async (route) => {
    pdfStarted = true;
    await route.fulfill({ contentType: 'application/pdf', body: '%PDF-1.4\n' });
  });
  await page.getByLabel('Titel', { exact: true }).fill('Aktueller Druckstand');
  await page.getByRole('button', { name: 'Drucken', exact: true }).click();
  await page.getByRole('button', { name: 'PDF erzeugen', exact: true }).click();
  await started.promise;
  expect(pdfStarted).toBe(false);
  const download = page.waitForEvent('download');
  finish.release();
  await download;
  expect(pdfStarted).toBe(true);
  await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
});

test('bleibt bei einem Speicherfehler im Druckdialog und sendet keinen PDF-Auftrag', async ({
  page,
}) => {
  let pdfStarted = false;
  await page.route('**/api/documents/*', async (route) => {
    if (route.request().method() === 'PUT') {
      await route.fulfill({
        status: 503,
        json: { error: 'Speichern vorübergehend nicht möglich.' },
      });
    } else await route.continue();
  });
  await page.route('**/api/documents/*/pdf', async (route) => {
    pdfStarted = true;
    await route.abort();
  });
  await page.getByLabel('Titel', { exact: true }).fill('Nicht gespeicherter Druckstand');
  await page.getByRole('button', { name: 'Drucken', exact: true }).click();
  await page.getByRole('button', { name: 'PDF erzeugen', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Drucken', exact: true });
  await expect(dialog.getByRole('alert')).toHaveText('Speichern vorübergehend nicht möglich.');
  expect(pdfStarted).toBe(false);
  await expect(dialog.getByRole('button', { name: 'PDF erzeugen' })).toBeEnabled();
});

test('verlässt den Editor bei fehlgeschlagenem Speichern nicht', async ({ page }) => {
  await page.route('**/api/documents/*', async (route) => {
    if (route.request().method() === 'PUT') {
      await route.fulfill({ status: 503, json: { error: 'Speichern fehlgeschlagen.' } });
    } else await route.continue();
  });
  await page.getByLabel('Titel', { exact: true }).fill('Dieses Blatt behalten');
  await page.getByRole('button', { name: 'Zur Übersicht', exact: true }).click();
  await expect(
    page.getByText('Deine Änderungen konnten nicht gespeichert werden. Bitte versuche es erneut.'),
  ).toBeVisible();
  await expect(page.getByLabel('Titel', { exact: true })).toHaveValue('Dieses Blatt behalten');
  await expect(page.getByRole('heading', { name: 'Meine Arbeitsblätter' })).toHaveCount(0);
});
