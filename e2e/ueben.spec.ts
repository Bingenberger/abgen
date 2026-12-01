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
