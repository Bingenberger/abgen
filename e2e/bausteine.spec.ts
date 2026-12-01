import { expect, test } from '@playwright/test';
import { fieldOverflow, insertExercise, settingsTab, signInWithDocument } from './helpers.js';

/** Fehlende Bausteine: Textaufgabe, Pfeilbild beidseitig, Bild als Lösung. */

test.describe('Textaufgabe', () => {
  test('Kachel unter Rechnen fügt eine fertige Textaufgabe ein, Würfeln ändert sie', async ({
    page,
  }) => {
    await signInWithDocument(page);
    await insertExercise(page, 'wordProblem');
    const field = page.locator('.item-task .ab-wordproblem');
    await expect(field).toBeVisible();
    const labels = field.locator('.ab-wordproblem-label');
    await expect(labels.first()).toHaveText('F:');
    await expect(labels.nth(1)).toHaveText('R:');
    await expect(labels.last()).toHaveText('A:');
    await expect(field.locator('.ab-wordproblem-grid')).toHaveCount(1);
    const text = await field.locator('.ab-wordproblem-text').innerText();
    expect(text).not.toContain('{');

    const panel = await settingsTab(page, 'Feld');
    await panel.getByRole('button', { name: 'Neu würfeln' }).click();
    await expect(field.locator('.ab-wordproblem-text')).not.toHaveText(text);
  });

  test('eigener Text: Fehler in der Rechnung steht am Eingabefeld', async ({ page }) => {
    await signInWithDocument(page);
    await insertExercise(page, 'wordProblem');
    const panel = await settingsTab(page, 'Feld');
    await panel.getByRole('combobox', { name: 'Vorlage' }).selectOption('sach-murmeln');
    await panel.getByRole('button', { name: 'Text bearbeiten' }).click();
    const textBox = panel.getByRole('textbox', { name: 'Text', exact: true });
    await textBox.fill('Ali hat {a} Murmeln.');
    await textBox.blur();
    const calc = panel.getByRole('textbox', { name: 'Rechnung 1' });
    await calc.fill('{a} +');
    await calc.blur();
    await expect(panel.getByRole('alert')).toContainText('Rechnung 1');
    await calc.fill('{a} + 3');
    await calc.blur();
    await expect(panel.getByRole('alert')).toHaveCount(0);
    await expect(page.locator('.item-task .ab-wordproblem-text')).toContainText('Ali hat');
    await expect(page.locator('.item-task .ab-wordproblem-text')).toContainText('Murmeln.');
  });

  test('Anzeige: Zeichenplatz an, Rechenkaro aus', async ({ page }) => {
    await signInWithDocument(page);
    await insertExercise(page, 'wordProblem');
    const panel = await settingsTab(page, 'Feld');
    await panel.getByRole('checkbox', { name: 'Platz für eine Zeichnung' }).check();
    await panel.getByRole('checkbox', { name: 'Rechenkaro' }).uncheck();
    const field = page.locator('.item-task .ab-wordproblem');
    await expect(field.locator('.ab-wordproblem-drawing')).toHaveCount(1);
    await expect(field.locator('.ab-wordproblem-grid')).toHaveCount(0);
  });
});

test('Pfeilbild beidseitig: Rückwärtspfeile mit Umkehraufgabe, alles im Feld', async ({ page }) => {
  await signInWithDocument(page);
  await insertExercise(page, 'arrowChain');
  const field = page.locator('.item-task .ab-chain');
  await expect(field).toBeVisible();
  await expect(field).not.toContainText('←');
  const panel = await settingsTab(page, 'Feld');
  await panel.getByRole('checkbox', { name: 'Beidseitig' }).check();
  await expect(field.locator('.ab-chain-back')).toHaveCount(3);
  await expect(field).toContainText('←');
  expect(await fieldOverflow(page)).toEqual([]);
});
