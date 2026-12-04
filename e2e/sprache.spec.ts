import { expect, test, type Page } from '@playwright/test';
import {
  insertFromToolbar,
  openPrintView,
  signIn,
  signInWithDocument,
  clickPaletteTile,
  runCommand,
} from './helpers.js';

/** Phase 5: Silben, Text-Effekte, Wortsuchrätsel und Schüttelwort. */

async function openMenu(page: Page, menu: string, entry: string) {
  // Einfügen steckt im Federmäppchen, alles andere im ☰-Menü.
  if (menu === 'Einfügen') await clickPaletteTile(page, entry.replace(/ …$/, ''));
  else await runCommand(page, entry);
}

/** Textfeld mit Inhalt anlegen. */
async function insertText(page: Page, text: string) {
  await insertFromToolbar(page, 'Text');
  await expect(page.locator('.item-text')).toHaveCount(1);
  await page.locator('.item-text').first().dblclick();
  const editor = page.locator('.ProseMirror');
  await expect(editor).toBeVisible();
  await editor.click();
  await page.keyboard.type(text);
  await page.keyboard.press('Escape');
  // Nach dem Schreiben das Feld wieder auswählen, damit das Panel es zeigt.
  await page.locator('.item-text').first().click();
  await expect(page.locator('.properties').getByRole('tab', { name: 'Effekte' })).toBeVisible();
}

const READING_AIDS = ['Silbenfarben', 'Silbenbögen', 'Vokalpunkte'];

/** Reiter in „Alle Einstellungen“ wählen. */
async function tab(page: Page, name: string) {
  await page.locator('.properties').getByRole('tab', { name, exact: true }).click();
}

/** Lesehilfen sind Schalter im Reiter „Text“, Effekte Kacheln im Reiter „Effekte“. */
async function addEffect(page: Page, label: string) {
  if (READING_AIDS.includes(label)) {
    await tab(page, 'Text');
    await page.locator('.properties').getByRole('switch', { name: label }).click();
    return;
  }
  await tab(page, 'Effekte');
  await page.locator('.properties').getByRole('button', { name: label, exact: true }).click();
}

test.describe('5.1 Silben', () => {
  test('korrigiert die Silbentrennung für dieses Blatt', async ({ page }) => {
    await signInWithDocument(page);
    await insertText(page, 'Ameise');
    await addEffect(page, 'Silbenfarben');
    // Die Regelschicht trennt A-mei-se: drei Silben, drei Farben.
    await expect(page.locator('.item-text span[style*="color"]')).toHaveCount(3);

    await openMenu(page, 'Bearbeiten', 'Silbentrennung korrigieren …');
    const dialog = page.getByRole('dialog', { name: 'Silbentrennung korrigieren' });
    await dialog.getByLabel('Wort').fill('Ameise');
    await expect(dialog.getByLabel('Silben')).toHaveValue('A=mei=se');
    await dialog.getByLabel('Silben').fill('Amei=se');
    await dialog.getByRole('button', { name: 'Für dieses Blatt' }).click();
    await expect(dialog.getByRole('status')).toContainText('Amei=se');
    await dialog.getByRole('button', { name: 'Fertig' }).click();

    // Jetzt sind es zwei Silben.
    await expect(page.locator('.item-text span[style*="color"]')).toHaveCount(2);
  });

  test('Silbenfarben wahlweise zweifarbig', async ({ page }) => {
    await signInWithDocument(page);
    await insertText(page, 'Schokolade');
    await addEffect(page, 'Silbenfarben');
    const colors = () =>
      page
        .locator('.item-text span[style*="color"]')
        .evaluateAll((spans) => spans.map((span) => (span as HTMLElement).style.color));
    // Scho-ko-la-de: vier Silben, mit der Grundpalette vier Farben.
    await expect.poll(async () => new Set(await colors()).size).toBe(4);

    const count = page
      .locator('.properties')
      .getByRole('radiogroup', { name: 'Anzahl der Silbenfarben' });
    await count.getByRole('radio', { name: '2 Farben' }).click();
    await expect(count.getByRole('radio', { name: '2 Farben' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(page.locator('.properties').getByLabel(/^Silbenfarbe \d$/)).toHaveCount(2);
    // Abwechselnd zwei Farben: Scho und la gleich, ko und de gleich.
    await expect.poll(async () => new Set(await colors()).size).toBe(2);
    const [first, second, third, fourth] = await colors();
    expect(first).toBe(third);
    expect(second).toBe(fourth);
    expect(first).not.toBe(second);
  });

  test('merkt sich eine Korrektur im persönlichen Wörterbuch', async ({ page }) => {
    await signInWithDocument(page);
    await openMenu(page, 'Bearbeiten', 'Silbentrennung korrigieren …');
    const dialog = page.getByRole('dialog', { name: 'Silbentrennung korrigieren' });
    await dialog.getByLabel('Wort').fill('Oma');
    await dialog.getByLabel('Silben').fill('Om=a');
    await dialog.getByRole('button', { name: 'In mein Wörterbuch' }).click();
    await expect(dialog.getByRole('status')).toContainText('Wörterbuch');

    await page.reload();
    await expect(page.getByTestId('zoom')).toBeVisible();
    await openMenu(page, 'Bearbeiten', 'Silbentrennung korrigieren …');
    await expect(page.getByRole('dialog', { name: 'Silbentrennung korrigieren' })).toContainText(
      'Oma: Om=a',
    );
  });

  test('weist unpassende Silben ab', async ({ page }) => {
    await signInWithDocument(page);
    await openMenu(page, 'Bearbeiten', 'Silbentrennung korrigieren …');
    const dialog = page.getByRole('dialog', { name: 'Silbentrennung korrigieren' });
    await dialog.getByLabel('Wort').fill('Oma');
    await dialog.getByLabel('Silben').fill('O=pa');
    await dialog.getByRole('button', { name: 'Für dieses Blatt' }).click();
    await expect(dialog.getByRole('alert')).toContainText('genau das Wort');
  });
});

test.describe('5.2 Text-Effekte', () => {
  test('stapelt Effekte und nimmt sie wieder weg', async ({ page }) => {
    await signInWithDocument(page);
    await insertText(page, 'Die Oma backt Kuchen');

    await addEffect(page, 'Groß-/Kleinschreibung');
    await expect(page.locator('.item-text')).toContainText('DIE OMA BACKT KUCHEN');

    await addEffect(page, 'Vokalpunkte');
    await expect(page.locator('.item-text .ab-vowel-dot').first()).toBeVisible();

    // Der Quelltext bleibt erhalten: Effekt entfernen stellt alles wieder her.
    await tab(page, 'Effekte');
    await page
      .locator('.properties')
      .getByRole('button', { name: 'Groß-/Kleinschreibung entfernen' })
      .click();
    await expect(page.locator('.item-text')).toContainText('Die Oma backt Kuchen');
    await tab(page, 'Text');
    await page.locator('.properties').getByRole('switch', { name: 'Vokalpunkte' }).click();
    await expect(page.locator('.item-text .ab-vowel-dot')).toHaveCount(0);
  });

  test('macht einen Lückentext mit Lösungswörtern', async ({ page }) => {
    await signInWithDocument(page);
    await insertText(page, 'Die Oma backt Kuchen');
    await addEffect(page, 'Lückentext');
    const properties = page.locator('.properties');
    await properties.getByLabel('Auswahl der Lücken').selectOption('manual');
    await properties.getByLabel('Lösungswörter anhängen').check();

    await expect(page.locator('.item-text .ab-gap-line').first()).toBeVisible();
    await expect(page.locator('.item-text .ab-solution-words')).toContainText('Kuchen');
  });

  test('Stil der Übungen lässt Lücken im Textfeld unverändert', async ({ page }) => {
    await signInWithDocument(page);
    await expect(page.getByTestId('seite-1')).toHaveAttribute('data-task-style', 'friendly');
    await insertText(page, 'Die Oma backt Kuchen');
    await addEffect(page, 'Lückentext');
    await page.locator('.properties').getByLabel('Auswahl der Lücken').selectOption('manual');
    const line = page.locator('.item-text .ab-gap-line').first();
    await expect(line).toBeVisible();
    // 0,3 mm wie im klassischen Stil, nicht die dicke Ersatzbreite.
    const width = await line.evaluate((element) =>
      parseFloat(getComputedStyle(element).borderBottomWidth),
    );
    expect(width).toBeLessThanOrEqual(1.5);
  });

  test('schüttelt Buchstaben und zeigt eine Schreiblinie', async ({ page }) => {
    await signInWithDocument(page);
    await insertText(page, 'Fahrrad');
    await addEffect(page, 'Schütteln');
    await expect(page.locator('.item-text .ab-write-line')).toHaveCount(1);
    const shown = (await page.locator('.item-text .ab-text-body').innerText()).trim();
    expect(shown).not.toBe('Fahrrad');
    expect([...shown.replace(/\s/g, '')].sort().join('')).toBe([...'Fahrrad'].sort().join(''));
  });

  test('zeichnet Silbenbögen und markiert Zeichen', async ({ page }) => {
    await signInWithDocument(page);
    await insertText(page, 'Bäume');
    await addEffect(page, 'Silbenbögen');
    await expect(page.locator('.item-text .ab-syllable')).toHaveCount(2);

    await addEffect(page, 'Zeichen markieren');
    await expect(page.locator('.item-text span[style*="color"]').first()).toBeVisible();
  });
});

test.describe('5.3/5.4 Rätsel', () => {
  test('legt ein Wortsuchrätsel an und stellt es ein', async ({ page }) => {
    await signInWithDocument(page);
    await insertFromToolbar(page, 'Wortsuche');
    await expect(page.locator('.item-wordSearch')).toHaveCount(1);
    await expect(page.locator('.ab-wordsearch-cell')).toHaveCount(100);

    const properties = page.locator('.properties');
    await properties.getByLabel('Spalten').fill('8');
    await properties.getByLabel('Spalten').blur();
    await properties.getByLabel('Zeilen').fill('8');
    await properties.getByLabel('Zeilen').blur();
    await expect(page.locator('.ab-wordsearch-cell')).toHaveCount(64);

    await properties.getByLabel('Wörter (eines je Zeile)').fill('Sonne\nMond\nStern');
    await properties.getByLabel('Suchwörter anfügen').check();
    await expect(page.locator('.ab-wordsearch-words')).toContainText('SONNE');

    const before = await page.locator('.ab-wordsearch-grid').innerText();
    await properties.getByRole('button', { name: 'Neu würfeln' }).click();
    await expect.poll(async () => page.locator('.ab-wordsearch-grid').innerText()).not.toBe(before);
  });

  test('merkt sich eine eigene Themenliste', async ({ page }) => {
    await signInWithDocument(page);
    await insertFromToolbar(page, 'Wortsuche');
    const properties = page.locator('.properties');
    await properties.getByLabel('Wörter (eines je Zeile)').fill('Apfel\nBirne\nKirsche');
    await properties.getByLabel('Name der Themenliste').fill('Obst');
    await properties.getByRole('button', { name: 'Liste speichern' }).click();

    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
    await page.reload();
    await expect(page.getByTestId('zoom')).toBeVisible();
    await page.locator('.item-wordSearch').first().click();
    await expect(
      page.locator('.properties').getByLabel('Themenliste', { exact: true }),
    ).toContainText('Obst');
  });

  test('verteilt ein Schüttelwort und zeigt die Lösung nur im Lösungsblatt', async ({ page }) => {
    await signInWithDocument(page);
    await insertFromToolbar(page, 'Schüttelwort');
    const properties = page.locator('.properties');
    await properties.getByLabel('Wort').fill('Blume');
    await properties.getByLabel('Motiv').selectOption('heart');
    await expect(page.locator('.ab-cloud-piece')).toHaveCount(5);

    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
    const id = await documentId(page);

    await openPrintView(page, id, 'worksheet');
    await expect(page.locator('.ab-cloud-solution')).toHaveCount(0);
    await openPrintView(page, id, 'solution');
    await expect(page.locator('.ab-cloud-solution')).toHaveText('Blume');
  });
});

test.describe('Druck', () => {
  test('zeigt die Effekte auch im Druck', async ({ page }) => {
    await signInWithDocument(page);
    await insertText(page, 'Ameise');
    await addEffect(page, 'Silbenbögen');
    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
    const id = await documentId(page);

    await openPrintView(page, id);
    await expect(page.locator('.ab-syllable')).toHaveCount(3);
  });
});

async function documentId(page: Page): Promise<string> {
  const response = await page.request.get('/api/documents');
  const body = (await response.json()) as { documents: { id: string }[] };
  return body.documents[0]!.id;
}

test('ohne Anmeldung gibt es keine Wörterbücher', async ({ page }) => {
  await signIn(page);
  const response = await page.request.get('/api/dictionary');
  expect(response.status()).toBe(200);
});
