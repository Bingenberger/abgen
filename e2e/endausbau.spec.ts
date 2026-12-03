import { chooseProperty, settingsTab } from './helpers.js';
import { expect, test, type Page } from '@playwright/test';
import {
  createDocumentViaApi,
  insertFromToolbar,
  openPrintView,
  signIn,
  signInWithDocument,
  testDocument,
} from './helpers.js';

/** Phase 8: restliche Mathefelder, neue Formate und Differenzierung. */

async function insertTask(page: Page, kind: string, index = 0) {
  await insertFromToolbar(page, 'Aufgabe', kind);
  await expect(page.locator('.item-task')).toHaveCount(index + 1);
}

async function documentId(page: Page): Promise<string> {
  const response = await page.request.get('/api/documents');
  const body = (await response.json()) as { documents: { id: string }[] };
  return body.documents[0]!.id;
}

test.describe('8.1 Restliche Mathefelder', () => {
  test.beforeEach(async ({ page }) => {
    await signInWithDocument(page);
  });

  test('legt alle fünf neuen Aufgabenarten an', async ({ page }) => {
    const kinds = ['magicSquare', 'operatorWheel', 'calcWheel', 'multiplicationGrid', 'geoboard'];
    for (const [index, kind] of kinds.entries()) {
      await insertTask(page, kind, index);
      await expect(page.locator('.item-task').last().locator('.ab-task-empty')).toHaveCount(0);
    }
  });

  test('stellt das magische Quadrat ein', async ({ page }) => {
    await insertTask(page, 'magicSquare');
    await expect(page.locator('.ab-magic td')).toHaveCount(9);
    await chooseProperty(page.locator('.properties'), 'Größe', '5');
    await expect(page.locator('.ab-magic td')).toHaveCount(25);
    await expect(page.locator('.ab-magic-sum')).toContainText('Zauberzahl');
  });

  test('wählt die Geobrett-Aufgabe', async ({ page }) => {
    await insertTask(page, 'geoboard');
    const properties = page.locator('.properties');
    await properties.getByLabel('Nägel je Seite').fill('6');
    await properties.getByLabel('Nägel je Seite').blur();
    await expect(page.locator('.ab-geoboard circle')).toHaveCount(36);
    await chooseProperty(properties, 'Aufgabe', 'mirror');
    await expect(page.locator('.ab-geoboard line')).toHaveCount(1);
  });

  test('zeichnet Diagramm und Formel', async ({ page }) => {
    await insertFromToolbar(page, 'Diagramm');
    await expect(page.locator('.item-chart svg rect')).not.toHaveCount(0);
    await chooseProperty(page.locator('.properties'), 'Art', 'pie');
    await expect(page.locator('.item-chart svg path')).not.toHaveCount(0);

    // Auswahl aufheben (ein Klick aufs Blatt träfe auf dem iPad die Karte am Feld).
    await page.keyboard.press('Escape');
    await insertFromToolbar(page, 'Formel');
    await expect(page.locator('.item-formula math')).toBeVisible();
    await page.locator('.properties').getByLabel('Formel').fill('sqrt 16');
    await expect(page.locator('.item-formula msqrt')).toBeVisible();
  });
});

test.describe('8.2 Neue Formate', () => {
  test.beforeEach(async ({ page }) => {
    await signInWithDocument(page);
  });

  test('legt die neuen Formate an', async ({ page }) => {
    // Neun Felder nacheinander über das Federmäppchen: auf dem iPad länger als 30 s.
    test.slow();
    const kinds = [
      'placeValueTable',
      'money',
      'baseTenBlocks',
      'trueFalse',
      'multipleChoice',
      'matching',
      'crossword',
      'syllablePuzzle',
      'phonicsTable',
    ];
    for (const [index, kind] of kinds.entries()) {
      await insertTask(page, kind, index);
      await expect(page.locator('.item-task').last().locator('.ab-task-empty')).toHaveCount(0);
    }
  });

  test('schreibt eigene Wörter ins Kreuzworträtsel', async ({ page }) => {
    await insertTask(page, 'crossword');
    const properties = page.locator('.properties');
    await properties.getByRole('textbox', { name: 'Wort 1', exact: true }).fill('Maus');
    await properties.getByRole('textbox', { name: 'Hinweis zu Wort 1' }).fill('Sie piept.');
    await properties.getByRole('button', { name: 'Wort 3 entfernen' }).click();
    await expect(page.locator('.ab-crossword-clues li')).toHaveCount(2);
    await expect(page.locator('.ab-crossword-list')).toContainText('piept');
  });

  test('zeigt Richtig/Falsch-Kästchen und kreuzt im Lösungsblatt an', async ({ page }) => {
    await insertTask(page, 'trueFalse');
    await expect(page.locator('.ab-box').first()).toBeVisible();

    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
    const id = await documentId(page);

    await openPrintView(page, id, 'worksheet');
    await expect(page.locator('.ab-box.is-marked')).toHaveCount(0);
    await openPrintView(page, id, 'solution');
    await expect(page.locator('.ab-box.is-marked').first()).toBeVisible();
  });

  test('setzt ein Piktogramm für den Arbeitsauftrag', async ({ page }) => {
    await insertFromToolbar(page, 'Piktogramm');
    await expect(page.locator('.item-pictogram')).toHaveCount(1);
    await chooseProperty(page.locator('.properties'), 'Symbol', 'paint');
    await expect(page.locator('.ab-pictogram')).toHaveAttribute('data-symbol', 'paint');
    await expect(page.locator('.item-pictogram')).toContainText('Anmalen');
  });
});

test.describe('8.2 Differenzierung', () => {
  test('zeigt Lerngruppen am Feld und blendet andere Lerngruppen aus', async ({ page }) => {
    await signInWithDocument(page);
    await insertFromToolbar(page, 'Text');
    await settingsTab(page, 'Lage');
    const erscheint = page.locator('.properties').getByRole('group', { name: 'Erscheint für' });
    await erscheint.getByRole('button', { name: '★', exact: true }).click();
    // Das neue Textfeld ist zum Schreiben geöffnet; das Zeichen erscheint danach.
    await page.keyboard.press('Escape');
    await expect(page.locator('.ab-level-mark')).toHaveText('★');

    await page.keyboard.press('Escape');
    await insertFromToolbar(page, 'Text');
    await settingsTab(page, 'Lage');
    await erscheint.getByRole('button', { name: '★★★', exact: true }).click();
    await expect(page.locator('.item')).toHaveCount(2);

    // Ansicht für ★: Das Feld für ★★★ verschwindet.
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    const view = page.getByRole('group', { name: 'Ansicht für' });
    await view.getByRole('button', { name: '★', exact: true }).click();
    await expect(page.locator('.item')).toHaveCount(1);
    await view.getByRole('button', { name: 'Alle', exact: true }).click();
    await expect(page.locator('.item')).toHaveCount(2);
  });

  test('druckt eine Niveau-Variante', async ({ page }) => {
    await signIn(page);
    const id = await createDocumentViaApi(
      page,
      testDocument([
        {
          id: 'it-1',
          type: 'text',
          x: 0,
          y: 0,
          width: 80,
          height: 10,
          rotation: 0,
          locked: false,
          padding: 1,
          content: {
            type: 'doc',
            content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Leicht' }] }],
          },
          effects: [],
          differentiation: 'basic',
        },
        {
          id: 'it-2',
          type: 'text',
          x: 0,
          y: 20,
          width: 80,
          height: 10,
          rotation: 0,
          locked: false,
          padding: 1,
          content: {
            type: 'doc',
            content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Schwer' }] }],
          },
          effects: [],
          differentiation: 'advanced',
        },
      ]),
    );

    await page.goto(`/?druck=${id}`);
    await expect(page.getByTestId('druckansicht')).toContainText('Leicht');
    await expect(page.getByTestId('druckansicht')).toContainText('Schwer');

    await page.goto(`/?druck=${id}&niveau=basic`);
    await expect(page.getByTestId('druckansicht')).toContainText('Leicht');
    await expect(page.getByTestId('druckansicht')).not.toContainText('Schwer');
  });

  test('druckt alle Lerngruppen als eigene Blätter mit Sternen', async ({ page }) => {
    await signIn(page);
    const text = (id: string, y: number, word: string, level: string) => ({
      id,
      type: 'text',
      x: 0,
      y,
      width: 80,
      height: 10,
      rotation: 0,
      locked: false,
      padding: 1,
      content: {
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: word }] }],
      },
      effects: [],
      // Altes Schema: das Niveau wird beim Laden zur Lerngruppe.
      differentiation: level,
    });
    const id = await createDocumentViaApi(
      page,
      testDocument([text('a', 0, 'Leicht', 'basic'), text('b', 20, 'Schwer', 'advanced')]),
    );
    await page.goto(`/?druck=${id}&niveau=alle`);
    const sheets = page.locator('.ab-sheet');
    await expect(sheets).toHaveCount(2);
    await expect(page.getByTestId('lerngruppe')).toHaveText(['★', '★★★']);
    await expect(sheets.nth(0)).toContainText('Leicht');
    await expect(sheets.nth(0)).not.toContainText('Schwer');
    await expect(sheets.nth(1)).toContainText('Schwer');

    await page.goto(`/?druck=${id}&niveau=alle&sterne=0`);
    await expect(page.locator('.ab-sheet')).toHaveCount(2);
    await expect(page.getByTestId('lerngruppe')).toHaveCount(0);
  });
});
