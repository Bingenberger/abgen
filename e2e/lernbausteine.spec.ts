import { expect, test, type Page } from '@playwright/test';
import { chooseProperty, insertExercise, signInWithDocument } from './helpers.js';

/** Lernbausteine (Dezember 2026): Rechenrahmen, Entdeckerpäckchen, Kästchenmuster, Lesemalblatt. */

const properties = (page: Page) => page.locator('.properties');
const field = (page: Page) => page.locator('.sheet.is-active .item-task').first();

test.describe('Rechenrahmen', () => {
  test('füllt das Feld mit Zwanzigerrahmen und wechselt zum Hunderterrahmen', async ({ page }) => {
    await signInWithDocument(page);
    await insertExercise(page, 'abacus');
    await expect(field(page).locator('.ab-abacus-frame')).toHaveCount(6);
    await expect(
      field(page).locator('.ab-abacus-frame').first().locator('.ab-abacus-rod'),
    ).toHaveCount(2);
    await chooseProperty(properties(page), 'Rechenrahmen', '100');
    await expect(
      field(page).locator('.ab-abacus-frame').first().locator('.ab-abacus-rod'),
    ).toHaveCount(10);
  });
});
