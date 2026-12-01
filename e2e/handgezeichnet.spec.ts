import { test, type Page } from '@playwright/test';
import { insertExercise, insertTool, runCommand, signInWithDocument } from './helpers.js';

/** Handgezeichneter Stil (Vorhaben 3). */

async function setHandDrawn(page: Page, on: boolean): Promise<void> {
  await runCommand(page, 'Seiteneinrichtung');
  const dialog = page.getByRole('dialog', { name: 'Seiteneinrichtung' });
  const box = dialog.getByRole('checkbox', { name: 'Handgezeichneter Stil' });
  if (on) await box.check();
  else await box.uncheck();
  await dialog.getByRole('button', { name: 'Schließen' }).click();
}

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
    'wordProblem',
    'multipleChoice',
  ];
  for (const kind of kinds) {
    await insertExercise(page, kind);
    const item = page.locator('.item.is-selected');
    await page.waitForTimeout(150);
    await item.screenshot({ path: `${process.env.SICHTPROBE}/${kind}.png` });
    await page.keyboard.press('Delete');
  }
  for (const tool of ['Tabelle', 'Form', 'Lineatur', 'Karofeld', 'Sprechblase']) {
    await insertTool(page, tool);
    const item = page.locator('.item.is-selected');
    await page.waitForTimeout(150);
    await item.screenshot({ path: `${process.env.SICHTPROBE}/${tool}.png` });
    await page.keyboard.press('Delete');
  }
});
