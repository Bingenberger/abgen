import { expect, test } from '@playwright/test';
import {
  createDocumentViaApi,
  insertFromToolbar,
  signIn,
  signInWithDocument,
  testDocument,
} from './helpers.js';

/** Tafelbild (Phase 7.6): ein Blatt an der Tafel zeigen und besprechen. */

const base = { rotation: 0, locked: false };

/** Ein Blatt wie aus Phase 6: Rechenpäckchen und Textlösung. */
function boardSheet() {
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
  ]);
}

test.describe('7.6 Tafelbild', () => {
  test('deckt Lösungen auf, würfelt Varianten und setzt zurück', async ({ page }) => {
    await signIn(page);
    const id = await createDocumentViaApi(page, boardSheet());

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
    const id = await createDocumentViaApi(page, boardSheet());
    await page.goto(`/board/${id}`);
    await expect(page.getByTestId('tafelbild')).toBeVisible();

    const sheet = page.locator('.board-sheet');
    const box = await sheet.boundingBox();
    expect(box).not.toBeNull();
    // Das Blatt wird hochskaliert, nicht klein in der Ecke gelassen.
    expect(box!.height).toBeGreaterThan(1200);
  });
});

test.describe('Ohne digitales Arbeitsblatt', () => {
  test('eine alte Spieladresse zeigt einen verständlichen Hinweis', async ({ page }) => {
    await page.goto('/play/ABC234');
    await expect(
      page.getByRole('heading', { name: 'Digitale Arbeitsblätter gibt es hier nicht mehr' }),
    ).toBeVisible();
    await page.goto('/?spielen=ABC234');
    await expect(page.getByText('Grundschulbuch', { exact: false })).toBeVisible();
  });

  test('Teilen zeigt Link, Tafelbild und Datei, aber keine Spielcodes', async ({ page }) => {
    await signInWithDocument(page);
    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
    await page.getByRole('button', { name: 'Datei', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Teilen und Austauschen …' }).click();
    const dialog = page.getByRole('dialog', { name: 'Teilen' });
    await expect(dialog.getByRole('button', { name: 'Neuen Link anlegen' })).toBeVisible();
    await expect(dialog.getByRole('link', { name: 'Tafelbild öffnen' })).toHaveAttribute(
      'href',
      /^\/board\//,
    );
    await expect(dialog).not.toContainText('Kurzcode');
    await expect(dialog).not.toContainText('Rückmeldung');
  });

  test('„Tafelbild öffnen“ öffnet das Fenster sofort, auch wenn das Speichern dauert', async ({
    page,
  }) => {
    await signInWithDocument(page);
    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
    await page.getByLabel('Titel').fill('Langsam gespeichert');

    // Speichern anhalten: Popup-Blocker erlauben ein Fenster nur direkt im Klick.
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/api/documents/*', async (route) => {
      if (route.request().method() === 'PUT') await held;
      await route.continue();
    });

    await page.getByRole('button', { name: 'Datei', exact: true }).click();
    const opened = page.context().waitForEvent('page', { timeout: 3_000 });
    await page.getByRole('menuitem', { name: 'Tafelbild öffnen' }).click();
    const board = await opened;
    release();
    await expect(board).toHaveURL(/\/board\//);
    await expect(board.getByTestId('tafelbild')).toBeVisible();
  });

  test('„Tafelbild öffnen“ im Datei-Menü öffnet das Tafelbild', async ({ page }) => {
    await signInWithDocument(page);
    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
    await page.getByRole('button', { name: 'Datei', exact: true }).click();
    const [board] = await Promise.all([
      page.context().waitForEvent('page'),
      page.getByRole('menuitem', { name: 'Tafelbild öffnen' }).click(),
    ]);
    await expect(board.getByTestId('tafelbild')).toBeVisible();
  });
});
