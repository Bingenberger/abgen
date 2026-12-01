import { expect, test } from '@playwright/test';
import { openPages, signInWithDocument } from './helpers.js';

/** Üben: Druckstile, Auswahl nach Themen, Fehler der Übungen. */

test.describe('Stil der Übungen', () => {
  test('neues Blatt ist freundlich, Bunt umschalten und zurück', async ({ page }) => {
    await signInWithDocument(page);
    const sheet = page.getByTestId('seite-1');
    await expect(sheet).toHaveAttribute('data-task-style', 'friendly');
    await openPages(page, 'Blatt');
    const styles = page.getByRole('radiogroup', { name: 'Stil der Übungen' });
    await expect(styles.getByRole('radio')).toHaveText(['Klassisch', 'Freundlich', 'Bunt']);
    await expect(styles.getByRole('radio', { name: 'Freundlich' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await styles.getByRole('radio', { name: 'Bunt' }).click();
    await expect(sheet).toHaveAttribute('data-task-style', 'colorful');
    await page.keyboard.press('ControlOrMeta+z');
    await expect(sheet).toHaveAttribute('data-task-style', 'friendly');
  });
});

test.describe('Übungen im Federmäppchen', () => {
  test('Themen-Reiter, Kachel mit Vorschau fügt die Übung ein', async ({ page }) => {
    await signInWithDocument(page);
    await page
      .getByRole('navigation', { name: 'Federmäppchen' })
      .getByRole('button', { name: 'Üben' })
      .click();
    const tray = page.locator('.palette-tray');
    const topics = tray.getByRole('tablist', { name: 'Themen' });
    await expect(topics.getByRole('tab')).toHaveText([
      'Rechnen',
      'Rechenmuster',
      'Zahlen & Mengen',
      'Größen & Geometrie',
      'Sprache & Rätsel',
      'Lösen & Prüfen',
      'Fertiges',
    ]);
    await expect(topics.getByRole('tab', { name: 'Rechnen' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(tray.getByRole('button', { name: 'Aufgabe', exact: true })).toHaveCount(0);
    await topics.getByRole('tab', { name: 'Rechenmuster' }).click();
    const panel = tray.getByRole('tabpanel', { name: 'Rechenmuster' });
    await expect(panel.locator('.palette-tile')).toHaveCount(10);
    // Jede Übung zeigt eine echte Vorschau statt eines Symbols.
    await expect(panel.locator('.palette-tile .exercise-preview .ab-field')).toHaveCount(10);
    await panel.getByRole('button', { name: 'Zahlenmauer', exact: true }).click();
    await expect(page.locator('.item-task')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Aufgabenart ändern' })).toContainText(
      'Zahlenmauer',
    );
  });

  test('Suche findet Übungen über alle Themen', async ({ page }) => {
    await signInWithDocument(page);
    await page
      .getByRole('navigation', { name: 'Federmäppchen' })
      .getByRole('button', { name: 'Üben' })
      .click();
    const tray = page.locator('.palette-tray');
    await tray.getByRole('textbox', { name: 'Felder suchen' }).fill('mauer');
    await expect(tray.getByRole('button', { name: 'Zahlenmauer', exact: true })).toBeVisible();
    await tray.getByRole('textbox', { name: 'Felder suchen' }).fill('kreuz');
    await tray.getByRole('button', { name: 'Kreuzworträtsel', exact: true }).click();
    await expect(page.locator('.item-task')).toHaveCount(1);
  });
});
