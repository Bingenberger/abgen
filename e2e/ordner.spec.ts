import { expect, test, type Page } from '@playwright/test';
import { runCommand, signIn, signInAsAdmin } from './helpers.js';

/** Ordner in „Meine Arbeitsblätter“ und in der Schulbibliothek (Dezember 2026). */

/** Nächste `prompt`/`confirm`-Frage mit `answer` beantworten. */
function answerNext(page: Page, answer?: string) {
  page.once('dialog', (dialog) => void dialog.accept(answer));
}

async function newFolder(page: Page, name: string, path = 'Ordnerpfad') {
  answerNext(page, name);
  const bar = page.getByRole('navigation', { name: path });
  await bar.getByRole('button', { name: 'Neuer Ordner' }).click();
}

async function newSheet(page: Page, title: string) {
  await page.getByRole('button', { name: 'Neues Arbeitsblatt' }).click();
  await expect(page.getByTestId('zoom')).toBeVisible();
  await page.getByLabel('Titel').fill(title);
  await page.keyboard.press('Control+s');
  await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
  await runCommand(page, 'Zur Übersicht');
}

/** Knopf „Schulbibliothek“ im Kopf der Übersicht (nicht das Glied der Pfadleiste). */
const openLibrary = (page: Page) =>
  page.locator('.documents-head').getByRole('button', { name: 'Schulbibliothek' }).click();

const card = (page: Page, title: string) =>
  page.locator('main > .document-grid > li', { hasText: title });

test.describe('Ordner', () => {
  test('eigene Ordner: anlegen, Blatt darin anlegen, verschieben, nicht leer löschen', async ({
    page,
  }) => {
    await signIn(page);
    const path = page.getByRole('navigation', { name: 'Ordnerpfad' });
    await newFolder(page, 'Deutsch');
    await page.getByRole('button', { name: 'Ordner Deutsch öffnen' }).click();
    await expect(path.getByRole('button', { name: 'Deutsch' })).toHaveAttribute(
      'aria-current',
      'location',
    );
    await newFolder(page, 'Lesen');
    await page.getByRole('button', { name: 'Ordner Lesen öffnen' }).click();

    // Neues Blatt landet im offenen Ordner, der nach dem Editor wieder offen ist.
    await newSheet(page, 'Silbenblatt');
    await expect(path.getByRole('button', { name: 'Lesen' })).toHaveAttribute(
      'aria-current',
      'location',
    );
    await expect(card(page, 'Silbenblatt')).toBeVisible();

    // Verschieben nach oben.
    await page.getByRole('button', { name: 'Silbenblatt verschieben' }).click();
    const picker = page.getByRole('dialog', { name: '„Silbenblatt“ verschieben' });
    await picker.getByLabel('Oben (ohne Ordner)').check();
    await picker.getByRole('button', { name: 'Hierhin' }).click();
    await expect(page.getByText('Dieser Ordner ist leer.')).toBeVisible();
    await path.getByRole('button', { name: 'Meine Arbeitsblätter' }).click();
    await expect(card(page, 'Silbenblatt')).toBeVisible();

    // Ziehen auf einen Ordner.
    await card(page, 'Silbenblatt').dragTo(
      page.getByRole('button', { name: 'Ordner Deutsch öffnen' }),
    );
    await expect(card(page, 'Silbenblatt')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Ordner Deutsch öffnen' })).toContainText('1');

    // Ein Ordner mit Blatt lässt sich nicht löschen.
    await page.getByRole('button', { name: 'Ordner Deutsch öffnen' }).click();
    answerNext(page);
    await path.getByRole('button', { name: 'Ordner löschen' }).click();
    await expect(page.getByRole('alert')).toContainText('Der Ordner ist nicht leer.');

    // Die Suche findet das Blatt samt Ordnerpfad.
    await path.getByRole('button', { name: 'Meine Arbeitsblätter' }).click();
    await page.getByLabel('Suche nach Titel oder Tag').fill('Silben');
    await expect(card(page, 'Silbenblatt').locator('.document-folder')).toHaveText(/Deutsch/);
  });

  test('Schulbibliothek: Betreuung legt Ordner an, Lehrkraft sortiert ein, Betreuung nimmt heraus', async ({
    page,
    browser,
  }, testInfo) => {
    const unique = `${testInfo.project.name} ${Date.now()}`;
    const folderName = `Lesen ${unique}`;
    const title = `Lesespur ${unique}`;

    // Betreuung legt einen Schulordner an.
    const adminContext = await browser.newContext();
    const admin = await adminContext.newPage();
    await signInAsAdmin(admin);
    await openLibrary(admin);
    await newFolder(admin, folderName, 'Ordnerpfad Schulbibliothek');
    await expect(admin.getByRole('button', { name: `Ordner ${folderName} öffnen` })).toBeVisible();

    // Lehrkraft gibt frei und wählt den Ordner.
    await signIn(page);
    await newSheet(page, title);
    await page.getByRole('button', { name: `${title} für die Schule freigeben` }).click();
    const picker = page.getByRole('dialog', { name: 'Ordner der Schulbibliothek wählen' });
    await picker.getByLabel(folderName).check();
    await picker.getByRole('button', { name: 'Hierhin' }).click();
    await expect(
      page.getByRole('button', { name: `${title} aus der Schulbibliothek nehmen` }),
    ).toBeVisible();

    // In der Bibliothek liegt das Blatt im gewählten Ordner.
    await openLibrary(page);
    const library = page.getByRole('region', { name: 'Schulbibliothek' });
    await library.getByRole('button', { name: `Ordner ${folderName} öffnen` }).click();
    await expect(library.getByText(title, { exact: true })).toBeVisible();
    // Lehrkräfte pflegen keine Schulordner.
    await expect(library.getByRole('button', { name: 'Neuer Ordner' })).toHaveCount(0);

    // Betreuung nimmt das Blatt heraus; bei der Lehrkraft bleibt es.
    await admin.reload();
    await openLibrary(admin);
    const adminLibrary = admin.getByRole('region', { name: 'Schulbibliothek' });
    await adminLibrary.getByRole('button', { name: `Ordner ${folderName} öffnen` }).click();
    answerNext(admin);
    await adminLibrary.getByRole('button', { name: `${title} aus der Bibliothek nehmen` }).click();
    await expect(adminLibrary.getByText(title, { exact: true })).toHaveCount(0);
    await adminContext.close();

    await page.reload();
    await expect(card(page, title)).toBeVisible();
    await expect(
      page.getByRole('button', { name: `${title} für die Schule freigeben` }),
    ).toBeVisible();
  });
});
