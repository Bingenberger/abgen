import { expect, test } from '@playwright/test';
import { signInWithDocument } from './helpers.js';

/** Neue Oberfläche: Federmäppchen, Karte am Feld, Farbwelt Pastell-Bunt. */

test('Farbwelt Pastell-Bunt: cremefarbener Hintergrund, Drucken in Koralle', async ({ page }) => {
  await signInWithDocument(page);
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(253, 248, 240)');
  const print = page.getByRole('button', { name: 'Drucken' });
  await expect(print).toHaveCSS('background-color', 'rgb(239, 111, 108)');
  const font = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  expect(font).toContain('Nunito');
});
