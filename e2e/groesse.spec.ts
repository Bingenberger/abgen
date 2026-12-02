import { expect, test, type Page } from '@playwright/test';
import {
  insertExercise,
  insertTool,
  PX_PER_MM,
  readShape,
  runCommand,
  setShape,
  signInWithDocument,
  withSettingsTab,
} from './helpers.js';

/** Größe ändern: Ecken proportional, Inhalt wächst bei Übungen, Tabelle und Karofeld mit. */

async function dragHandle(page: Page, handle: string, dx: number, dy: number, shift = false) {
  const box = (await page.locator(`.handle[data-handle="${handle}"]`).boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  if (shift) await page.keyboard.down('Shift');
  await page.mouse.down();
  await page.mouse.move(x + dx * PX_PER_MM, y + dy * PX_PER_MM, { steps: 6 });
  await page.mouse.up();
  if (shift) await page.keyboard.up('Shift');
}

/** Breite des ersten Kästchens der ausgewählten Übung in Bildschirmpixeln. */
const firstCellWidth = (page: Page) =>
  page
    .locator('.sheet.is-active .item-task .ab-task-cell')
    .first()
    .evaluate((cell) => cell.getBoundingClientRect().width);

test.describe('Größe ändern', () => {
  test.beforeEach(async ({ page }) => {
    await signInWithDocument(page);
  });

  test('Übung an der Ecke: Kästchen wachsen mit, Größe in %', async ({ page }) => {
    await insertExercise(page, 'numberWall');
    await setShape(page, 'X', 20);
    await setShape(page, 'Y', 20);
    const before = await readShape(page);
    const cell = await firstCellWidth(page);
    await dragHandle(page, 'se', before.width * 0.5, before.height * 0.5);
    const after = await readShape(page);
    const factor = after.width / before.width;
    expect(factor).toBeGreaterThan(1.3);
    expect(after.width / after.height).toBeCloseTo(before.width / before.height, 1);
    expect((await firstCellWidth(page)) / cell).toBeCloseTo(factor, 1);
    await withSettingsTab(page, 'Lage', () =>
      expect(page.locator('.properties').getByLabel('Größe in %')).toHaveValue(
        String(Math.round(factor * 100)),
      ),
    );
  });

  test('Übung am Seitenanfasser: nur der Rahmen', async ({ page }) => {
    await insertExercise(page, 'numberWall');
    await setShape(page, 'X', 20);
    const cell = await firstCellWidth(page);
    await dragHandle(page, 'e', 20, 0);
    expect(Math.abs((await firstCellWidth(page)) - cell)).toBeLessThan(1);
  });

  test('Tabelle an der Ecke: Spalten werden breiter', async ({ page }) => {
    await insertTool(page, 'Tabelle');
    await setShape(page, 'X', 20);
    await setShape(page, 'Y', 20);
    const column = () =>
      page
        .locator('.sheet.is-active .item-table td')
        .first()
        .evaluate((cell) => cell.getBoundingClientRect().width);
    const before = await column();
    await dragHandle(page, 'se', 45, 15);
    expect((await column()) / before).toBeGreaterThan(1.3);
  });

  test('Textfeld an der Ecke: breiter, Schrift gleich (Höhe folgt dem Text)', async ({ page }) => {
    await insertTool(page, 'Text');
    await expect(page.locator('.ProseMirror')).toBeFocused();
    await page.keyboard.type('Hallo');
    await page.keyboard.press('Escape');
    await page.locator('.sheet.is-active .item-text').first().click();
    await setShape(page, 'X', 20);
    await setShape(page, 'Y', 20);
    const font = () =>
      page
        .locator('.sheet.is-active .item-text .ab-paragraph')
        .first()
        .evaluate((paragraph) => getComputedStyle(paragraph).fontSize);
    const before = await readShape(page);
    const size = await font();
    await dragHandle(page, 'se', 30, 3);
    const after = await readShape(page);
    // Textfelder passen ihre Höhe dem Inhalt an; ein festes Verhältnis gibt es dort nicht.
    expect(after.width).toBeGreaterThan(before.width + 20);
    expect(await font()).toBe(size);
  });

  test('Größe in den Eigenschaften vergrößert Inhalt und Rahmen', async ({ page }) => {
    await insertExercise(page, 'numberWall');
    await setShape(page, 'X', 20);
    await setShape(page, 'Y', 20);
    const before = await readShape(page);
    const cell = await firstCellWidth(page);
    await withSettingsTab(page, 'Lage', async () => {
      const field = page.locator('.properties').getByLabel('Größe in %');
      await field.fill('150');
      await field.blur();
    });
    await expect.poll(async () => (await firstCellWidth(page)) / cell).toBeCloseTo(1.5, 1);
    const after = await readShape(page);
    expect(after.width).toBeCloseTo(before.width * 1.5, 0);
  });

  test('handgezeichneter Stil liegt auf der vergrößerten Übung', async ({ page }) => {
    await insertExercise(page, 'numberWall');
    await setShape(page, 'X', 20);
    await setShape(page, 'Y', 20);
    await withSettingsTab(page, 'Lage', async () => {
      const field = page.locator('.properties').getByLabel('Größe in %');
      await field.fill('150');
      await field.blur();
    });
    await runCommand(page, 'Seiteneinrichtung');
    const dialog = page.getByRole('dialog', { name: 'Seiteneinrichtung' });
    await dialog.getByRole('checkbox', { name: 'Handgezeichneter Stil' }).check();
    await dialog.getByRole('button', { name: 'Schließen' }).click();
    const task = page.locator('.sheet.is-active .item-task').first();
    await expect(task.locator('.ab-scaled > .ab-rough-overlay path').first()).toBeAttached();
    const { lines, boxes } = await task.evaluate((root) => {
      const union = (rects: DOMRect[]) => ({
        left: Math.min(...rects.map((r) => r.left)),
        top: Math.min(...rects.map((r) => r.top)),
        right: Math.max(...rects.map((r) => r.right)),
        bottom: Math.max(...rects.map((r) => r.bottom)),
      });
      return {
        lines: union(
          [...root.querySelectorAll('.ab-rough-overlay path')].map((path) =>
            path.getBoundingClientRect(),
          ),
        ),
        boxes: union(
          [...root.querySelectorAll('[data-ab-rough]')].map((element) =>
            element.getBoundingClientRect(),
          ),
        ),
      };
    });
    for (const side of ['left', 'top', 'right', 'bottom'] as const)
      expect(Math.abs(lines[side] - boxes[side]), side).toBeLessThan(1.5 * 1.5 * PX_PER_MM);
  });
});
