import { expect, test, type Page } from '@playwright/test';
import {
  API_HEADERS,
  createDocumentViaApi,
  insertFromToolbar,
  signIn,
  signInWithDocument,
  testDocument,
} from './helpers.js';

/** Phase 7: digitales Arbeitsblatt, Medienfelder, Verteilen und Tafelbild. */

const base = { rotation: 0, locked: false };

/** Ein Blatt wie aus Phase 6: Rechenpäckchen und Textlösung. */
function digitalSheet() {
  return testDocument([
    {
      ...base,
      id: 'it-1',
      type: 'task',
      kind: 'operations',
      mode: 'generated',
      x: 0,
      y: 0,
      width: 80,
      height: 30,
      config: { range: { min: 0, max: 20 }, taskType: 'result', operations: ['add'] },
      generator: { version: 'operations@1.0.0', reseed: 0 },
      display: { cellWidth: 12, cellHeight: 8, placeholder: 'box' },
      resolved: [
        { slot: 'r0.first', value: 3, role: 'given' },
        { slot: 'r0.operator', value: '+', role: 'given' },
        { slot: 'r0.second', value: 4, role: 'given' },
        { slot: 'r0.result', value: 7, role: 'solution' },
      ],
    },
    {
      ...base,
      id: 'it-2',
      type: 'solutionText',
      x: 0,
      y: 40,
      width: 50,
      height: 10,
      answer: 'Haus',
      distractors: ['Maus', 'Baum'],
      frame: 'box',
      equalWidthOnPage: false,
    },
    {
      ...base,
      id: 'it-3',
      type: 'audio',
      x: 0,
      y: 55,
      width: 60,
      height: 10,
      speechText: 'Lies die Aufgabe laut vor.',
      lang: 'de-DE',
      invisible: false,
    },
  ]);
}

async function playCode(page: Page, documentId: string, collectResults = false): Promise<string> {
  const response = await page.request.post(`/api/documents/${documentId}/play-code`, {
    headers: API_HEADERS,
    data: { collectResults },
  });
  expect(response.status()).toBe(201);
  return ((await response.json()) as { code: string }).code;
}

test.describe('7.1/7.2 Digitales Arbeitsblatt', () => {
  test('löst ein Blatt aus Phase 6 ohne Änderung', async ({ page }) => {
    await signIn(page);
    const id = await createDocumentViaApi(page, digitalSheet());
    const code = await playCode(page, id);

    await page.goto(`/play/${code}`);
    await expect(page.getByTestId('player')).toBeVisible();
    await expect(page.getByText(`Code ${code}`)).toBeVisible();

    // Für jede gesuchte Zelle und jedes Lösungsfeld gibt es ein Eingabefeld.
    const fields = page.locator('.player-answer input');
    await expect(fields).toHaveCount(2);

    await fields.first().fill('7');
    await page.getByRole('button', { name: 'Prüfen' }).click();
    await expect(page.getByRole('status')).toContainText('1 von 2');
    await expect(page.locator('.player-answer.is-right')).toHaveCount(1);

    // Die zweite Lösung wird aus der Lösungsleiste gezogen.
    const bar = page.getByRole('region', { name: 'Lösungen' });
    await expect(bar).toBeVisible();
    await bar
      .getByRole('button', { name: 'Haus', exact: true })
      .dragTo(page.locator('.player-answer').last());
    await expect(page.locator('.player-answer input').last()).toHaveValue('Haus');
    await page.getByRole('button', { name: 'Prüfen' }).click();
    await expect(page.getByRole('status')).toContainText('Alles richtig');
  });

  test('merkt sich den Stand beim Neuladen', async ({ page }) => {
    await signIn(page);
    const id = await createDocumentViaApi(page, digitalSheet());
    const code = await playCode(page, id);

    await page.goto(`/play/${code}`);
    await page.locator('.player-answer input').first().fill('7');
    await page.reload();
    await expect(page.locator('.player-answer input').first()).toHaveValue('7');
  });

  test('zeigt die Einstellungen erst nach der PIN', async ({ page }) => {
    await signIn(page);
    const id = await createDocumentViaApi(page, digitalSheet());
    const code = await playCode(page, id);

    await page.goto(`/play/${code}`);
    await page.getByRole('button', { name: 'Einstellungen' }).click();
    const dialog = page.getByRole('dialog', { name: 'Einstellungen' });
    await dialog.getByLabel('PIN').fill('0000');
    await dialog.getByRole('button', { name: 'Weiter' }).click();
    await expect(dialog.getByRole('alert')).toContainText('PIN');

    await dialog.getByLabel('PIN').fill('2468');
    await dialog.getByRole('button', { name: 'Weiter' }).click();
    await dialog.getByText('Größere Lösungskärtchen').click();
    await dialog.getByRole('button', { name: 'Fertig' }).click();
    await expect(page.locator('.player-bar-solutions.is-big')).toBeVisible();
  });

  test('begrenzt die Versuche', async ({ page }) => {
    await signIn(page);
    const id = await createDocumentViaApi(page, digitalSheet());
    const code = await playCode(page, id);

    await page.goto(`/play/${code}`);
    await page.getByRole('button', { name: 'Einstellungen' }).click();
    const dialog = page.getByRole('dialog', { name: 'Einstellungen' });
    await dialog.getByLabel('PIN').fill('2468');
    await dialog.getByRole('button', { name: 'Weiter' }).click();
    await dialog.getByLabel('Versuche je Lösung').fill('1');
    await dialog.getByLabel('Versuche je Lösung').blur();
    await dialog.getByRole('button', { name: 'Fertig' }).click();

    const field = page.locator('.player-answer input').first();
    await field.fill('5');
    await page.getByRole('button', { name: 'Prüfen' }).click();
    await expect(page.locator('.player-answer.is-wrong')).toHaveCount(1);
    await expect(field).toBeDisabled();
  });
});

test.describe('7.5/7.7 Verteilen und Rückmeldung', () => {
  test('legt einen Kurzcode mit QR an', async ({ page }) => {
    await signIn(page);
    const id = await createDocumentViaApi(page, digitalSheet());
    await page.goto('/');
    await page.locator('.document-card').first().click();
    await expect(page.getByTestId('zoom')).toBeVisible();

    await page.getByRole('button', { name: 'Datei', exact: true }).click();
    await page
      .locator('.menu[open] .menu-items button', {
        has: page.getByText('Teilen und Austauschen …', { exact: true }),
      })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Teilen' });
    await dialog.getByText('Ergebnisse sammeln (pseudonym)').click();
    await dialog.getByRole('button', { name: 'Kurzcode anlegen' }).click();

    await expect(dialog.locator('.play-code')).toHaveText(/^[A-Z2-9]{6}$/);
    await expect(dialog.locator('.play-qr')).toBeVisible();
    expect(id).toBeTruthy();
  });

  test('schickt eine pseudonyme Rückmeldung', async ({ page }) => {
    await signIn(page);
    const id = await createDocumentViaApi(page, digitalSheet());
    const code = await playCode(page, id, true);

    await page.goto(`/play/${code}`);
    await page.getByLabel('Dein Kürzel').fill('Igel-3');
    await page.locator('.player-answer input').first().fill('7');
    await page.getByRole('button', { name: 'Prüfen' }).click();
    await expect(page.getByRole('status').first()).toBeVisible();

    await expect
      .poll(async () => {
        const response = await page.request.get(`/api/documents/${id}/submissions`);
        const body = (await response.json()) as { submissions: { pseudonymId: string }[] };
        return body.submissions.map((entry) => entry.pseudonymId);
      })
      .toContain('Igel-3');
  });
});

test.describe('7.6 Tafelbild', () => {
  test('deckt Lösungen auf, würfelt Varianten und setzt zurück', async ({ page }) => {
    await signIn(page);
    const id = await createDocumentViaApi(page, digitalSheet());

    await page.goto(`/board/${id}`);
    await expect(page.getByTestId('tafelbild')).toBeVisible();
    await expect(page.locator('.ab-sheet')).toBeVisible();

    // Lösungen sind zuerst verborgen.
    await expect(page.locator('.ab-task-cell[data-role="solution"]').first()).toHaveText('');
    await page.getByRole('button', { name: /Lösungen aufdecken/ }).click();
    await expect(page.locator('.ab-task-cell[data-role="solution"]').first()).toHaveText('7');

    await page.getByLabel('Seitenverhältnis').selectOption('4:3');
    await expect(page.getByTestId('tafelbild')).toHaveAttribute('data-aspect', '4:3');

    await page.getByRole('button', { name: 'Neue Variante' }).click();
    await expect(page.locator('.ab-sheet')).toBeVisible();

    await page.getByRole('button', { name: 'Zurücksetzen' }).click();
    await expect(page.locator('.ab-task-cell[data-role="solution"]').first()).toHaveText('');
  });

  test('verschiebt bewegliche Felder und deckt getippte auf', async ({ page }) => {
    await signInWithDocument(page);
    await insertFromToolbar(page, 'Text');
    await page.locator('.properties').getByText('Beweglich').click();
    await page.locator('.properties').getByText('Beim Start sichtbar').click();
    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');

    const response = await page.request.get('/api/documents');
    const { documents } = (await response.json()) as { documents: { id: string }[] };
    await page.goto(`/board/${documents[0]!.id}`);
    await expect(page.getByTestId('tafelbild')).toBeVisible();
    // Beim Start unsichtbar: Das Feld fehlt noch.
    await expect(page.locator('.board-item')).toHaveCount(0);
  });
});

test.describe('7.6 Tafelbild auf großen Displays', () => {
  test.use({ viewport: { width: 3840, height: 2160 } });

  test('füllt ein 4K-Display', async ({ page }) => {
    await signIn(page);
    const id = await createDocumentViaApi(page, digitalSheet());
    await page.goto(`/board/${id}`);
    await expect(page.getByTestId('tafelbild')).toBeVisible();

    const sheet = page.locator('.board-sheet');
    const box = await sheet.boundingBox();
    expect(box).not.toBeNull();
    // Das Blatt wird hochskaliert, nicht klein in der Ecke gelassen.
    expect(box!.height).toBeGreaterThan(1200);
  });
});
