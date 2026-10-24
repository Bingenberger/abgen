import { expect, test, type Page } from '@playwright/test';
import {
  createDocumentViaApi,
  insertFromToolbar,
  openPrintView,
  setShape,
  signIn,
  signInWithDocument,
  testDocument,
} from './helpers.js';

/** Phase 3: Aufgaben-Framework, erste Aufgabenfelder und Lösungsblatt. */

async function insertTask(page: Page, kind: string) {
  await page.getByLabel('Aufgabenart für neue Felder').selectOption(kind);
  await insertFromToolbar(page, 'Aufgabe');
  await expect(page.locator('.item-task')).toHaveCount(1);
}

/** Kennung des zuletzt gespeicherten Arbeitsblatts. */
async function documentId(page: Page): Promise<string> {
  const response = await page.request.get('/api/documents');
  const body = (await response.json()) as { documents: { id: string }[] };
  return body.documents[0]!.id;
}

/** Alle Zellen der Druckansicht als ein Text. */
async function printedText(
  page: Page,
  id: string,
  variant: 'worksheet' | 'solution',
): Promise<string> {
  await openPrintView(page, id, variant);
  return (
    await page
      .locator('.ab-task-cell')
      .evaluateAll((nodes) => nodes.map((node) => node.textContent?.trim() ?? ''))
  ).join('|');
}

/** Zahlen der Aufgabe in Dokumentreihenfolge. */
async function cellValues(page: Page): Promise<string[]> {
  return page
    .locator('.item-task .ab-task-cell')
    .evaluateAll((nodes) => nodes.map((node) => node.textContent?.trim() ?? ''));
}

test.describe('3.2 Aufgabenfelder im Editor', () => {
  test.beforeEach(async ({ page }) => {
    await signInWithDocument(page);
  });

  test('fügt eine Zahlenmauer ein und zeigt Vorgaben und Lösungen', async ({ page }) => {
    await insertTask(page, 'numberWall');
    const cells = await cellValues(page);
    // Drei Ebenen: 3 + 2 + 1 Zellen
    expect(cells).toHaveLength(6);
    expect(cells.every((value) => value !== '')).toBe(true);
    // Die Grundreihe ist vorgegeben, darüber stehen Lösungen.
    const roles = await page
      .locator('.item-task .ab-task-cell')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-role')));
    expect(roles[0]).toBe('solution');
    expect(roles.slice(-3).every((role) => role === 'given')).toBe(true);
  });

  test('würfelt eine Aufgabe neu', async ({ page }) => {
    await insertTask(page, 'numberWall');
    const before = await cellValues(page);
    await page.getByRole('button', { name: 'Neu würfeln' }).click();
    await expect.poll(async () => (await cellValues(page)).join(',')).not.toBe(before.join(','));
  });

  test('stellt Zahlenraum und Ebenen ein', async ({ page }) => {
    await insertTask(page, 'numberWall');
    await page.locator('.properties').getByLabel('Ebenen').fill('4');
    await page.locator('.properties').getByLabel('Ebenen').blur();
    await expect.poll(async () => (await cellValues(page)).length).toBe(10);

    await page.locator('.properties').getByLabel('bis', { exact: true }).fill('100');
    await page.locator('.properties').getByLabel('bis', { exact: true }).blur();
    await expect
      .poll(async () => Math.max(...(await cellValues(page)).map(Number)))
      .toBeLessThanOrEqual(100);
  });

  test('zeigt Warnungen statt einer unmöglichen Aufgabe', async ({ page }) => {
    await insertTask(page, 'numberWall');
    await page.locator('.properties').getByLabel('Ebenen').fill('6');
    await page.locator('.properties').getByLabel('Ebenen').blur();
    await expect(page.locator('.task-warnings li[data-severity="error"]')).not.toHaveCount(0);
  });

  test('füllt Zellen von Hand und ergänzt die Lösungen', async ({ page }) => {
    await insertTask(page, 'numberWall');
    await page.locator('.properties').getByLabel('Modus').selectOption('manual');
    await page.locator('.item-task').first().dblclick();

    const inputs = page.locator('.ab-task-input');
    await expect(inputs.first()).toBeVisible();
    // Von unten nach oben füllen: die Grundreihe steht zuletzt im Layout.
    const count = await inputs.count();
    for (let index = count - 3; index < count; index += 1) {
      await inputs.nth(index).fill('');
    }
    await inputs.nth(count - 3).fill('3');
    await inputs.nth(count - 2).fill('5');
    await inputs.nth(count - 1).fill('4');
    // Das Dach wird berechnet.
    await expect.poll(async () => inputs.first().inputValue()).toBe('17');
  });

  test('springt mit Eingabe zur nächsten Zelle und verlässt mit Esc das Feld', async ({ page }) => {
    await insertTask(page, 'numberWall');
    await page.locator('.item-task').first().dblclick();
    const inputs = page.locator('.ab-task-input');
    await inputs.first().focus();
    await page.keyboard.press('Enter');
    await expect(inputs.nth(1)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('.ab-task-input')).toHaveCount(0);
  });

  test('fügt ein Rechenpäckchen mit gewählten Rechenarten ein', async ({ page }) => {
    await insertTask(page, 'operations');
    await setShape(page, 'Höhe', 32);
    await page.locator('.properties').getByText('Minus', { exact: true }).click();
    await page.locator('.properties').getByText('Plus', { exact: true }).click();
    await expect
      .poll(async () =>
        page
          .locator('.item-task .ab-task-plain')
          .evaluateAll((nodes) => nodes.map((node) => node.textContent?.trim())),
      )
      .toContain('−');
  });

  test('würfelt das ganze Blatt neu', async ({ page }) => {
    await insertTask(page, 'numberWall');
    await setShape(page, 'X', 10);
    const before = await cellValues(page);
    await page.getByRole('button', { name: 'Bearbeiten', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Blatt neu würfeln' }).click();
    await expect.poll(async () => (await cellValues(page)).join(',')).not.toBe(before.join(','));
  });
});

test.describe('3.4 Lösungsblatt', () => {
  test('zeigt Lösungen nur auf dem Lösungsblatt', async ({ page }) => {
    await signIn(page);
    const id = await createDocumentViaApi(
      page,
      testDocument([
        {
          id: 'it-1',
          type: 'task',
          kind: 'numberWall',
          mode: 'generated',
          x: 0,
          y: 0,
          width: 60,
          height: 45,
          rotation: 0,
          locked: false,
          config: { range: { min: 0, max: 20 }, taskType: 'base', levels: 3, operation: 'add' },
          generator: { version: 'numberWall@1.0.0', reseed: 0 },
          display: { cellWidth: 12, cellHeight: 8, placeholder: 'box' },
          resolved: [
            { slot: 'r0c0', value: 3, role: 'given' },
            { slot: 'r0c1', value: 5, role: 'given' },
            { slot: 'r0c2', value: 4, role: 'given' },
            { slot: 'r1c0', value: 8, role: 'solution' },
            { slot: 'r1c1', value: 9, role: 'solution' },
            { slot: 'r2c0', value: 17, role: 'solution' },
          ],
        },
      ]),
    );

    await openPrintView(page, id, 'worksheet');
    await expect(page.getByTestId('druckansicht')).toContainText('3');
    await expect(page.getByTestId('druckansicht')).not.toContainText('17');
    await expect(page.locator('.ab-sheet')).toHaveScreenshot('aufgabe-arbeitsblatt.png');

    await openPrintView(page, id, 'solution');
    await expect(page.getByTestId('druckansicht')).toContainText('17');
    await expect(page.locator('.ab-sheet')).toHaveScreenshot('aufgabe-loesungsblatt.png');
  });

  test('erzeugt mit allen drei Feldern dasselbe Arbeits- und Lösungsblatt', async ({ page }) => {
    await signInWithDocument(page);
    const kinds = ['operations', 'numberWall', 'numberHouse'];
    for (const [index, kind] of kinds.entries()) {
      await page.getByLabel('Aufgabenart für neue Felder').selectOption(kind);
      await insertFromToolbar(page, 'Aufgabe');
      await expect(page.locator('.item-task')).toHaveCount(index + 1);
      await setShape(page, 'Y', 20 + index * 60);
    }
    const before = await cellValues(page);
    expect(before.length).toBeGreaterThan(12);

    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
    const id = await documentId(page);
    const worksheet = await printedText(page, id, 'worksheet');
    const solution = await printedText(page, id, 'solution');
    // Auf dem Arbeitsblatt fehlen die Lösungen, auf dem Lösungsblatt stehen sie.
    expect(solution.length).toBeGreaterThan(worksheet.length);

    await page.goto('/');
    await expect(page.getByTestId('zoom')).toBeVisible();
    await expect(page.locator('.item-task')).toHaveCount(3);
    expect(await cellValues(page)).toEqual(before);
    expect(await printedText(page, id, 'worksheet')).toBe(worksheet);
    expect(await printedText(page, id, 'solution')).toBe(solution);
  });
});
