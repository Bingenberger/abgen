import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  createDocumentViaApi,
  dragBy,
  insertExercise,
  insertTool,
  openDocumentWithItems,
  openPrintView,
  PX_PER_MM,
  runCommand,
  signIn,
  signInWithDocument,
  testDocument,
} from './helpers.js';

/** Handgezeichneter Stil (Vorhaben 3): Kästchen und Formen krumm, Lineatur und Abgelesenes exakt. */

async function setHandDrawn(page: Page, on: boolean): Promise<void> {
  await runCommand(page, 'Seiteneinrichtung');
  const dialog = page.getByRole('dialog', { name: 'Seiteneinrichtung' });
  const box = dialog.getByRole('checkbox', { name: 'Handgezeichneter Stil' });
  if (on) await box.check();
  else await box.uncheck();
  await dialog.getByRole('button', { name: 'Schließen' }).click();
}

async function documentId(page: Page): Promise<string> {
  const response = await page.request.get('/api/documents');
  const body = (await response.json()) as { documents: { id: string }[] };
  return body.documents[0]!.id;
}

const item = (page: Page, type: string) => page.locator(`.sheet.is-active .item-${type}`).first();

/** Alle krummen Pfade eines Feldes (Overlay und in SVGs eingefügt). */
const roughPaths = (field: Locator) => field.locator('[data-ab-rough-gen] path');
const pathData = (field: Locator) =>
  roughPaths(field).evaluateAll((paths) => paths.map((path) => path.getAttribute('d')));

/** Ein paar Frames warten, bis neu gezeichnet ist. */
const frames = (page: Page) =>
  page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve(null))),
      ),
  );

test.describe('Handgezeichneter Stil', () => {
  test.beforeEach(async ({ page }) => {
    await signInWithDocument(page);
  });

  test('Kästchen und Formen werden krumm, Lineatur bleibt glatt', async ({ page }) => {
    await insertTool(page, 'Form');
    await insertTool(page, 'Tabelle');
    await insertExercise(page, 'numberWall');
    await insertTool(page, 'Lineatur');
    await expect(page.locator('.ab-rough-overlay')).toHaveCount(0);

    await setHandDrawn(page, true);
    for (const type of ['shape', 'table', 'task'])
      await expect(roughPaths(item(page, type)).first(), type).toBeAttached();
    await expect(roughPaths(item(page, 'linedText'))).toHaveCount(0);

    const cell = item(page, 'table').locator('td').first();
    await expect(cell).toHaveAttribute('data-ab-rough', '');
    expect(await cell.evaluate((el) => getComputedStyle(el).borderTopColor)).toBe(
      'rgba(0, 0, 0, 0)',
    );
  });

  test('Knopf in der Kopfzeile schaltet den Stil ein und aus', async ({ page }) => {
    await insertTool(page, 'Form');
    const toggle = page.getByRole('banner').getByRole('button', { name: 'Handgezeichneter Stil' });
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(roughPaths(item(page, 'shape')).first()).toBeAttached();
    await runCommand(page, 'Seiteneinrichtung');
    const dialog = page.getByRole('dialog', { name: 'Seiteneinrichtung' });
    await expect(dialog.getByRole('checkbox', { name: 'Handgezeichneter Stil' })).toBeChecked();
    await dialog.getByRole('button', { name: 'Schließen' }).click();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(roughPaths(item(page, 'shape'))).toHaveCount(0);
  });

  test('Tabelle ohne Doppelstriche', async ({ page }) => {
    await insertTool(page, 'Tabelle');
    await setHandDrawn(page, true);
    // 2 × 3 Zellen: 3 waagrechte und 4 senkrechte Linien, je ein Pfad.
    await expect(roughPaths(item(page, 'table'))).toHaveCount(7);
  });

  test('Uhr: Zeiger und Minutenstriche exakt, Zifferblatt krumm', async ({ page }) => {
    await insertExercise(page, 'clock');
    await setHandDrawn(page, true);
    const clock = item(page, 'task');
    await expect(clock.locator('circle[data-ab-rough]')).toHaveCount(1);
    await expect(clock.locator('line[data-ab-rough]')).toHaveCount(0);
    expect(await clock.locator('line[data-ab-exact]').count()).toBeGreaterThanOrEqual(60);
  });

  test('Stil aus: keine krummen Linien, Rahmen wieder sichtbar', async ({ page }) => {
    await insertTool(page, 'Tabelle');
    await setHandDrawn(page, true);
    await expect(roughPaths(item(page, 'table')).first()).toBeAttached();
    await setHandDrawn(page, false);
    await expect(page.locator('.ab-rough-overlay')).toHaveCount(0);
    await expect(page.locator('[data-ab-rough]')).toHaveCount(0);
    const cell = item(page, 'table').locator('td').first();
    expect(await cell.evaluate((el) => getComputedStyle(el).borderTopColor)).not.toBe(
      'rgba(0, 0, 0, 0)',
    );
  });

  test('Linien bleiben gleich: Aus- und Einschalten, Ziehen eines anderen Feldes', async ({
    page,
  }) => {
    await insertTool(page, 'Tabelle');
    await insertTool(page, 'Form');
    await setHandDrawn(page, true);
    const table = item(page, 'table');
    await expect(roughPaths(table)).toHaveCount(7);
    const before = await pathData(table);

    await dragBy(page, 1, 30, 40);
    await frames(page);
    expect(await pathData(table)).toEqual(before);

    await setHandDrawn(page, false);
    await setHandDrawn(page, true);
    await expect(roughPaths(table)).toHaveCount(7);
    expect(await pathData(table)).toEqual(before);
  });

  test('Zoom und Drehung: krumme Linien liegen auf dem Feld', async ({ page }) => {
    await insertTool(page, 'Tabelle');
    await setHandDrawn(page, true);
    /** Umriss aller krummen Linien im Overlay gegen den Umriss der Originale. */
    const check = async (field: Locator, label: string) => {
      await frames(page);
      const { lines, box } = await field.evaluate((root) => {
        const union = (rects: DOMRect[]) => ({
          left: Math.min(...rects.map((r) => r.left)),
          top: Math.min(...rects.map((r) => r.top)),
          right: Math.max(...rects.map((r) => r.right)),
          bottom: Math.max(...rects.map((r) => r.bottom)),
        });
        return {
          lines: union(
            Array.from(root.querySelectorAll('.ab-rough-overlay path')).map((path) =>
              path.getBoundingClientRect(),
            ),
          ),
          box: union(
            Array.from(root.querySelectorAll('[data-ab-rough]')).map((el) =>
              el.getBoundingClientRect(),
            ),
          ),
        };
      });
      const zoom = Number.parseFloat((await page.getByTestId('zoom').innerText()) || '100') / 100;
      const tolerance = 1.2 * PX_PER_MM * zoom;
      for (const side of ['left', 'top', 'right', 'bottom'] as const)
        expect(Math.abs(lines[side] - box[side]), `${label} ${side}`).toBeLessThan(tolerance);
    };
    const table = item(page, 'table');
    await check(table, 'Tabelle 100 %');
    await page.getByRole('button', { name: 'Vergrößern', exact: true }).click();
    await page.getByRole('button', { name: 'Vergrößern', exact: true }).click();
    await check(table, 'Tabelle Zoom');

    // Gedrehtes Textfeld mit Rahmen (HTML-Rahmen, nicht SVG).
    const id = await createDocumentViaApi(
      page,
      testDocument(
        [
          {
            id: 'it-1',
            type: 'text',
            x: 40,
            y: 40,
            width: 60,
            height: 25,
            rotation: 90,
            locked: false,
            border: { kind: 'box', weight: 0.4, color: '#1a1a1a' },
            content: {
              type: 'doc',
              content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Gedreht' }] }],
            },
            effects: [],
            padding: 1,
          },
        ],
        {
          setup: {
            ...(testDocument([]) as { setup: Record<string, unknown> }).setup,
            handDrawn: true,
          },
        },
      ),
    );
    await page.evaluate((value) => localStorage.setItem('abgen.lastDocument', value), id);
    await page.goto('/');
    const text = item(page, 'text');
    await expect(text.locator('.ab-rough-overlay path')).toHaveCount(4);
    await check(text, 'Text gedreht');
  });

  test('Druckansicht zeichnet krumm und meldet sich danach fertig', async ({ page }) => {
    await insertTool(page, 'Tabelle');
    await setHandDrawn(page, true);
    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
    const id = await documentId(page);
    await openPrintView(page, id);
    await expect(page.locator('[data-print-ready]')).toBeAttached();
    const table = page.locator('[data-item-id]').filter({ has: page.locator('table') });
    await expect(table.locator('.ab-rough-overlay path')).toHaveCount(7);
    // Kopfzeile (Name, Datum, Trennlinie) ist ebenfalls krumm.
    await expect(page.locator('.ab-frame > .ab-rough-overlay path')).toHaveCount(3);
  });

  test('Vorschau im Federmäppchen zeigt den Stil', async ({ page }) => {
    await setHandDrawn(page, true);
    await page
      .getByRole('navigation', { name: 'Federmäppchen' })
      .getByRole('button', { name: 'Üben' })
      .click();
    const tile = page.locator('.palette-tray .palette-tile[data-task-kind="operations"]');
    await expect(tile.locator('.ab-rough-overlay')).toHaveCount(1);
  });
});

test.describe('Handgezeichneter Stil: Leistung und PDF', () => {
  test('volles Blatt: ein Durchgang je Feld, zusammen unter 150 ms', async ({ page }) => {
    await signIn(page);
    await openDocumentWithItems(page, 30);
    await setHandDrawn(page, true);
    await frames(page);
    await frames(page);
    const durations = await page.evaluate(() =>
      performance.getEntriesByName('ab-rough').map((entry) => entry.duration),
    );
    expect(durations).toHaveLength(30);
    expect(durations.reduce((sum, value) => sum + value, 0)).toBeLessThan(150);
  });

  test('PDF bleibt Vektor und höchstens doppelt so groß', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop-chromium', 'PDF-Druck nur in Chromium');
    await signInWithDocument(page);
    await insertTool(page, 'Tabelle');
    await insertExercise(page, 'numberWall');
    await insertTool(page, 'Form');
    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
    const id = await documentId(page);

    const pdf = async () => {
      await openPrintView(page, id);
      await expect(page.locator('[data-print-ready]')).toBeAttached();
      return (await page.pdf({ printBackground: true, preferCSSPageSize: true })).toString(
        'latin1',
      );
    };
    const plain = await pdf();
    await page.goBack();
    await setHandDrawn(page, true);
    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
    const sketched = await pdf();
    const images = (text: string) => (text.match(/\/Subtype\s*\/Image/g) ?? []).length;
    expect(images(sketched)).toBe(images(plain));
    expect(sketched.length).toBeLessThanOrEqual(plain.length * 2);
  });
});

test('Sichtprobe', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop-chromium' || !process.env.SICHTPROBE);
  await signInWithDocument(page);
  await setHandDrawn(page, true);
  const kinds = [
    'numberWall',
    'clock',
    'numberLine',
    'numberHouse',
    'arrowChain',
    'tenFrame',
    'hundredChart',
    'writtenMethod',
    'geoboard',
    'calcWheel',
    'operatorWheel',
    'wordProblem',
    'multipleChoice',
  ];
  for (const kind of kinds) {
    await insertExercise(page, kind);
    const selected = page.locator('.item.is-selected');
    await page.waitForTimeout(150);
    await selected.screenshot({ path: `${process.env.SICHTPROBE}/${kind}.png` });
    await page.keyboard.press('Delete');
  }
  await page
    .getByRole('navigation', { name: 'Federmäppchen' })
    .getByRole('button', { name: 'Üben' })
    .click();
  await page
    .locator('.palette-tray')
    .screenshot({ path: `${process.env.SICHTPROBE}/zz-federmaeppchen.png` });
  for (const tool of ['Tabelle', 'Form', 'Lineatur', 'Karofeld', 'Sprechblase']) {
    await insertTool(page, tool);
    const selected = page.locator('.item.is-selected');
    await page.waitForTimeout(150);
    await selected.screenshot({ path: `${process.env.SICHTPROBE}/${tool}.png` });
    await page.keyboard.press('Delete');
  }
});
