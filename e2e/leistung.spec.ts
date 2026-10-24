import { expect, test } from '@playwright/test';
import { openDocumentWithItems, signIn } from './helpers.js';

/** Akzeptanz 1.1: „Zoom bleibt flüssig bei 50 Feldern.“ */
test('zoomt mit 50 Feldern flüssig', async ({ page }) => {
  await signIn(page);
  await openDocumentWithItems(page, 50);
  await expect(page.locator('.sheet.is-active .item')).toHaveCount(50);

  const steps = await page.evaluate(async () => {
    const frame = () => new Promise(requestAnimationFrame);
    await frame();
    const times: number[] = [];
    for (let i = 0; i < 8; i += 1) {
      const start = performance.now();
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: i % 2 === 0 ? '+' : '-', bubbles: true }),
      );
      await frame();
      times.push(performance.now() - start);
    }
    return times;
  });

  const sorted = [...steps].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)]!;
  const worst = sorted[sorted.length - 1]!;
  // Ein Zoomschritt umfasst Rendern und einen Frame; deutlich unter 100 ms.
  expect(
    median,
    `Zoomschritte: ${steps.map((value) => value.toFixed(1)).join(', ')} ms`,
  ).toBeLessThan(100);
  expect(worst).toBeLessThan(250);
  await expect(page.getByTestId('zoom')).toHaveText('100 %');
});
