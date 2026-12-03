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

test.describe('Entdeckerpäckchen', () => {
  test('drei Päckchen nebeneinander, Musterbruch schaltbar', async ({ page }) => {
    await signInWithDocument(page);
    await insertExercise(page, 'discoveryPacket');
    await expect(field(page).locator('.ab-packet-unit')).toHaveCount(3);
    await expect(field(page).locator('.ab-packet-task')).toHaveCount(15);
    await expect(field(page).locator('.ab-packet-break')).toHaveCount(0);
    await properties(page).getByLabel('Musterbruch (eine Aufgabe passt nicht)').check();
    // Im Editor ist die Lösung sichtbar: je Päckchen ein eingekreister Bruch.
    await expect(field(page).locator('.ab-packet-break')).toHaveCount(3);
  });
});

test.describe('Kästchenmuster', () => {
  test('Spiegeln mit Achse, Wechsel zum Bandornament ohne Achswahl', async ({ page }) => {
    await signInWithDocument(page);
    await insertExercise(page, 'gridPattern');
    await expect(field(page).locator('.ab-grid-axis')).toHaveCount(1);
    await expect(properties(page).getByText('Zahlenraum von')).toHaveCount(0);
    await chooseProperty(properties(page), 'Aufgabe', 'ornament');
    await expect(field(page).locator('.ab-grid-band')).toHaveCount(1);
    await expect(field(page).locator('.ab-grid-axis')).toHaveCount(0);
    await expect(properties(page).getByText('Spiegelachse')).toHaveCount(0);
  });
});

test.describe('Lesemalblatt', () => {
  test('Sätze und Bilder; mehr Sätze ergeben mehr Bilder', async ({ page }) => {
    await signInWithDocument(page);
    await insertExercise(page, 'readColor');
    await expect(field(page).locator('.ab-readcolor-sentence')).toHaveCount(4);
    await expect(field(page).locator('.ab-readcolor-picture')).toHaveCount(6);
    await expect(properties(page).getByText('Zahlenraum von')).toHaveCount(0);
    const sentences = properties(page).getByLabel('Sätze', { exact: true });
    await sentences.fill('6');
    await sentences.blur();
    await expect(field(page).locator('.ab-readcolor-sentence')).toHaveCount(6);
    await expect(field(page).locator('.ab-readcolor-picture')).toHaveCount(8);
  });
});

test.describe('Silbenteppich', () => {
  test('geordnet je Konsonant, eigene Konsonanten übernehmen', async ({ page }) => {
    await signInWithDocument(page);
    await insertExercise(page, 'syllableCarpet');
    await expect(field(page).locator('.ab-carpet-cell')).toHaveCount(10);
    const consonants = properties(page).getByLabel('Konsonanten', { exact: true });
    await consonants.fill('M L S');
    await consonants.blur();
    await expect(field(page).locator('.ab-carpet-cell')).toHaveCount(15);
    await expect(field(page).locator('[data-slot="c2_0"]')).toHaveText('Sa');
  });
});

test.describe('Satzpuzzle', () => {
  test('Beispielsätze, dann eigener Satz mit Lösung', async ({ page }) => {
    await signInWithDocument(page);
    await insertExercise(page, 'sentencePuzzle');
    await expect(field(page).locator('.ab-puzzle-line')).toHaveCount(3);
    const texts = properties(page).getByLabel('Eigene Sätze', { exact: true });
    await texts.fill('Tim liest ein Buch.');
    await texts.blur();
    await expect(field(page).locator('.ab-puzzle-line')).toHaveCount(1);
    await expect(field(page).locator('.ab-puzzle-card')).toHaveCount(5);
    await expect(field(page).locator('[data-slot="s0.solution"]')).toHaveText(
      'Tim liest ein Buch.',
    );
  });
});
