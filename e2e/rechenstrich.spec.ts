import { expect, test, type Page } from '@playwright/test';
import { chooseProperty, insertExercise, openPrintView, signInWithDocument } from './helpers.js';

/** Rechenstrich (Dezember 2026): Bögen vorgegeben oder leerer Strich. */

async function documentId(page: Page): Promise<string> {
  const response = await page.request.get('/api/documents');
  const body = (await response.json()) as { documents: { id: string }[] };
  return body.documents[0]!.id;
}

const properties = (page: Page) => page.locator('.properties');
const choices = (page: Page, label: string) =>
  properties(page).getByRole('radiogroup', { name: label, exact: true });

test.describe('Rechenstrich', () => {
  test.beforeEach(async ({ page }) => {
    await signInWithDocument(page);
    await insertExercise(page, 'calcLine');
  });

  test('fügt einen Rechenstrich ein: drei Zeilen, Bögen mit Pfeil', async ({ page }) => {
    const field = page.locator('.sheet.is-active .item-task').first();
    await expect(field.locator('.ab-calcline-row')).toHaveCount(3);
    expect(await field.locator('.ab-calcline-head').count()).toBeGreaterThanOrEqual(6);
  });

  test('leerer Strich: Druckansicht ohne Bögen, Lösungsblatt mit Bögen und Hinweis', async ({
    page,
  }) => {
    await chooseProperty(properties(page), 'Bögen', 'empty');
    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
    const id = await documentId(page);

    await openPrintView(page, id, 'worksheet');
    await expect(page.locator('.ab-calcline-row')).toHaveCount(3);
    await expect(page.locator('.ab-calcline-arc')).toHaveCount(0);
    await openPrintView(page, id, 'solution');
    expect(await page.locator('.ab-calcline-arc').count()).toBeGreaterThanOrEqual(6);
    await expect(page.locator('.ab-calcline-hint')).toHaveText('Auch andere Wege sind richtig.');
  });

  test('Zahlenraum bis 20 stellt Form und Rechenweg passend um', async ({ page }) => {
    await chooseProperty(properties(page), 'Zahlenraum', '20');
    const strategy = choices(page, 'Rechenweg');
    await expect(strategy.locator('[data-choice-value="stepwise"]')).toHaveCount(0);
    await expect(strategy.locator('[data-choice-value="tensStop"]')).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  test('Ergänzen nur mit Minus', async ({ page }) => {
    const strategy = choices(page, 'Rechenweg');
    await chooseProperty(properties(page), 'Rechenart', 'add');
    await expect(strategy.locator('[data-choice-value="complement"]')).toHaveCount(0);
    await chooseProperty(properties(page), 'Rechenart', 'sub');
    await expect(strategy.locator('[data-choice-value="complement"]')).toHaveCount(1);
  });
});
