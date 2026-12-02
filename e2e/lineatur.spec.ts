import { expect, test, type Page } from '@playwright/test';
import { createDocumentViaApi, openPrintView, PX_PER_MM, signIn, testDocument } from './helpers.js';

/** Lineatur je Klassenstufe (Klasse 3 nach der Vorlage der Lehrkraft), Abstand, Hintergrund. */

const lineature = (grade: number, extra: Record<string, unknown> = {}) => ({
  id: `l-${grade}`,
  type: 'linedText',
  x: 20,
  y: 20,
  width: 170,
  height: 60,
  rotation: 0,
  locked: false,
  grade,
  lineHeightPercent: 100,
  ratio: 'auto',
  highlightMainRow: false,
  ...extra,
});

async function printed(page: Page, items: Record<string, unknown>[]): Promise<void> {
  await signIn(page);
  const id = await createDocumentViaApi(page, testDocument(items));
  await openPrintView(page, id);
  await expect(page.locator('[data-print-ready]')).toBeAttached();
}

/** Mitte der kräftigen Grundlinien in mm, von oben. */
const baselinesMm = (page: Page) =>
  page.locator('.ab-lined line[stroke-width="0.4"]').evaluateAll(
    (lines, pxPerMm) =>
      lines.map((line) => {
        const rect = line.getBoundingClientRect();
        return (rect.top + rect.height / 2) / pxPerMm;
      }),
    PX_PER_MM,
  );

test.describe('Lineatur', () => {
  test('Klasse 3 im Druck: 5-mm-Kästen, neue Zeile alle 17 mm', async ({ page }) => {
    await printed(page, [lineature(3)]);
    const baselines = await baselinesMm(page);
    expect(baselines).toHaveLength(4);
    for (let index = 1; index < baselines.length; index += 1)
      expect(Math.abs(baselines[index]! - baselines[index - 1]! - 17)).toBeLessThan(0.3);
    const box = await page
      .locator('.ab-lined rect.ab-lined-band')
      .first()
      .evaluate((rect, pxPerMm) => rect.getBoundingClientRect().height / pxPerMm, PX_PER_MM);
    expect(Math.abs(box - 5)).toBeLessThan(0.3);
  });

  test('Klasse 4 im Druck: nur Grundlinien im Abstand 10 mm', async ({ page }) => {
    await printed(page, [lineature(4, { height: 40 })]);
    const baselines = await baselinesMm(page);
    expect(baselines).toHaveLength(4);
    expect(Math.abs(baselines[1]! - baselines[0]! - 10)).toBeLessThan(0.3);
    await expect(page.locator('.ab-lined line')).toHaveCount(4);
  });

  test('Hintergrund liegt hinter dem Block, Zeilen eingerückt', async ({ page }) => {
    await printed(page, [lineature(1, { rowGap: 6, height: 54, backdrop: '#e8ecf4' })]);
    const backdrop = page.locator('.ab-lined rect.ab-lined-backdrop');
    await expect(backdrop).toHaveAttribute('fill', '#e8ecf4');
    const [field, firstLine] = await Promise.all([
      backdrop.boundingBox(),
      page.locator('.ab-lined line').first().boundingBox(),
    ]);
    expect(Math.abs(firstLine!.x - field!.x - 3 * PX_PER_MM)).toBeLessThan(0.3 * PX_PER_MM);
  });
});

test('Sichtprobe Lineatur', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop-chromium' || !process.env.SICHTPROBE);
  await printed(page, [
    lineature(1, { rowGap: 6, y: 10, height: 54 }),
    lineature(2, { rowGap: 5, y: 70, height: 40, backdrop: '#fdf3d3', writingHouse: 'left' }),
    lineature(3, { y: 115, height: 75 }),
    lineature(4, { y: 195, height: 40, backdrop: '#e8ecf4' }),
  ]);
  await page.locator('.ab-sheet').screenshot({ path: `${process.env.SICHTPROBE}/lineatur.png` });
});
