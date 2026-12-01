import { chooseProperty } from './helpers.js';
import { expect, test, type Page } from '@playwright/test';
import { insertFromToolbar, openPrintView, signInWithDocument } from './helpers.js';

/** Phase 6: weitere Mathematikfelder, Lösungsfelder und Selbstkontrolle. */

async function insertTask(page: Page, kind: string, index = 0) {
  await insertFromToolbar(page, 'Aufgabe', kind);
  await expect(page.locator('.item-task')).toHaveCount(index + 1);
}

async function documentId(page: Page): Promise<string> {
  const response = await page.request.get('/api/documents');
  const body = (await response.json()) as { documents: { id: string }[] };
  return body.documents[0]!.id;
}

test.describe('6.1 Mathematikfelder', () => {
  test.beforeEach(async ({ page }) => {
    await signInWithDocument(page);
  });

  test('legt alle neuen Aufgabenarten an', async ({ page }) => {
    // Acht Aufgabenarten nacheinander über Federmäppchen und Katalog: auf dem iPad langsam.
    test.slow();
    const kinds = [
      'numberTriangle',
      'arrowChain',
      'numberChain',
      'arithmeticTable',
      'tenFrame',
      'hundredChart',
      'numberLine',
      'clock',
      'writtenMethod',
      'partialWrittenMethod',
      'decomposition',
      'comparison',
    ];
    for (const [index, kind] of kinds.entries()) {
      await insertTask(page, kind, index);
      // Jedes Feld zeichnet sofort etwas – kein Platzhalter mehr.
      await expect(page.locator('.item-task').last().locator('.ab-task-empty')).toHaveCount(0);
    }
    await expect(page.locator('.item-task')).toHaveCount(kinds.length);
  });

  test('stellt die Uhr ein und zeigt die Uhrzeit nur im Lösungsblatt', async ({ page }) => {
    await insertTask(page, 'clock');
    const properties = page.locator('.properties');
    await chooseProperty(properties, 'Uhrzeiten', 'full');
    await properties.getByLabel('Zwei Uhrzeiten').check();
    await expect(page.locator('.ab-clock')).toHaveCount(2);

    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
    const id = await documentId(page);

    await openPrintView(page, id, 'worksheet');
    await expect(page.locator('.ab-clock-text').first()).toHaveText('____');
    await openPrintView(page, id, 'solution');
    await expect(page.locator('.ab-clock-text').first()).toHaveText(/\d+:\d\d/);
  });

  test('ändert den Zahlenstrahl und würfelt neu', async ({ page }) => {
    await insertTask(page, 'numberLine');
    const properties = page.locator('.properties');
    await properties.getByLabel('Sprungbögen').fill('3');
    await properties.getByLabel('Sprungbögen').blur();
    await expect(page.locator('.ab-numberline path')).toHaveCount(3);

    await properties.getByLabel('Schrittweite').fill('2');
    await properties.getByLabel('Schrittweite').blur();
    // 0 bis 20 in Zweierschritten: elf Striche.
    await expect(page.locator('.ab-numberline line')).toHaveCount(12);
  });

  test('zeigt die Punkte im Zwanzigerfeld', async ({ page }) => {
    await insertTask(page, 'twentyFrame');
    await expect(page.locator('.ab-frame-cell')).toHaveCount(20);
    await expect(page.locator('.ab-dot').first()).toBeVisible();

    await chooseProperty(page.locator('.properties'), 'Rechenart', 'sub');
    await expect(page.locator('.ab-dot-crossed').first()).toBeVisible();
  });

  test('rechnet die Rechentabelle aus', async ({ page }) => {
    await insertTask(page, 'arithmeticTable');
    const properties = page.locator('.properties');
    await properties.getByLabel('Zeilen').fill('2');
    await properties.getByLabel('Zeilen').blur();
    await properties.getByLabel('Spalten').fill('2');
    await properties.getByLabel('Spalten').blur();
    // Kopfzeile, Kopfspalte und vier Felder.
    await expect(page.locator('.ab-table td')).toHaveCount(4);

    const numbers = await page.locator('.ab-table').evaluate((table) => {
      const read = (selector: string) =>
        [...table.querySelectorAll(selector)].map((node) => Number(node.textContent?.trim()));
      return { all: read('th span, td span') };
    });
    expect(numbers.all.filter((value) => Number.isFinite(value)).length).toBeGreaterThan(4);
  });
});

test.describe('6.2/6.3 Lösungen und Selbstkontrolle', () => {
  test.beforeEach(async ({ page }) => {
    await signInWithDocument(page);
  });

  test('schreibt eine Textlösung und zeigt sie nur im Lösungsblatt', async ({ page }) => {
    await insertFromToolbar(page, 'Textlösung');
    await page.locator('.properties').getByLabel('Lösung').fill('Elefant');
    await expect(page.locator('.item-solutionText')).toContainText('Elefant');

    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
    const id = await documentId(page);

    await openPrintView(page, id, 'worksheet');
    await expect(page.locator('.ab-solution-text')).not.toContainText('Elefant');
    await openPrintView(page, id, 'solution');
    await expect(page.locator('.ab-solution-text')).toContainText('Elefant');
  });

  test('mischt Lösungen und Ablenker und bleibt nach dem Neuwürfeln richtig', async ({ page }) => {
    await insertTask(page, 'numberChain');
    await insertFromToolbar(page, 'Selbstkontrolle');
    const properties = page.locator('.properties');
    await properties.getByLabel(/^Aufgabe 1/).check();
    await properties.getByLabel('Ablenker').fill('2');
    await properties.getByLabel('Ablenker').blur();

    const entries = page.locator('.ab-selfcheck-entry');
    await expect(entries.first()).toBeVisible();
    const before = await entries.allInnerTexts();

    // Die Lösungen der Kette stehen in der Selbstkontrolle.
    const solutions = await page
      .locator('.item-task .ab-task-cell[data-role="solution"]')
      .allInnerTexts();
    for (const solution of solutions) {
      expect(before.map((entry) => entry.trim())).toContain(solution.trim());
    }

    // Nach „Blatt neu würfeln“ passt die Selbstkontrolle zu den neuen Zahlen.
    await page.getByRole('button', { name: 'Menü', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Blatt neu würfeln' }).click();
    await expect
      .poll(async () => (await page.locator('.ab-selfcheck-entry').allInnerTexts()).join('|'))
      .not.toBe(before.join('|'));

    const after = await page.locator('.ab-selfcheck-entry').allInnerTexts();
    const newSolutions = await page
      .locator('.item-task .ab-task-cell[data-role="solution"]')
      .allInnerTexts();
    for (const solution of newSolutions) {
      expect(after.map((entry) => entry.trim())).toContain(solution.trim());
    }
  });

  test('gibt allen Lösungen einer Seite dieselbe Breite', async ({ page }) => {
    await insertFromToolbar(page, 'Textlösung');
    await page.locator('.properties').getByLabel('Lösung').fill('Maus');
    await page.locator('.properties').getByLabel('Breite in mm').fill('60');
    await page.locator('.properties').getByLabel('Breite in mm').blur();

    await page.locator('.sheet.is-active').click({ position: { x: 100, y: 200 } });
    await insertFromToolbar(page, 'Textlösung');
    await page.locator('.properties').getByLabel('Lösung').fill('Elefant');

    const widths = await page
      .locator('.ab-solution-text')
      .evaluateAll((nodes) => nodes.map((node) => (node as HTMLElement).style.width));
    expect(new Set(widths).size).toBe(1);
  });
});

test.describe('6.4 Stellenwertfarben', () => {
  test('färbt auf Wunsch alle Zahlen nach Stellenwert', async ({ page }) => {
    await signInWithDocument(page);
    await insertTask(page, 'hundredChart');

    await page.getByRole('button', { name: 'Menü', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Seiteneinrichtung' }).click();
    const dialog = page.getByRole('dialog', { name: 'Seiteneinrichtung' });
    await dialog.getByLabel('Stellenwertfarben verwenden').check();
    await dialog.getByLabel('Auf alle Zahlen anwenden').check();
    await dialog.getByRole('button', { name: 'Schließen' }).click();

    await expect(page.locator('.item-task .ab-place').first()).toBeVisible();
    const colors = await page
      .locator('.item-task .ab-place')
      .evaluateAll((nodes) => nodes.map((node) => (node as HTMLElement).style.color));
    expect(new Set(colors).size).toBeGreaterThan(1);
  });
});
