import { expect, test } from '@playwright/test';
import {
  chooseProperty,
  clickPaletteTile,
  insertFromToolbar,
  signInWithDocument,
} from './helpers.js';

test.beforeEach(async ({ page }) => {
  await signInWithDocument(page);
});

test('fügt eine Form direkt aus ihrer Vorschau ein und verwirft eine abgebrochene Auswahl', async ({
  page,
}) => {
  await page
    .getByRole('navigation', { name: 'Federmäppchen' })
    .getByRole('button', { name: 'Gestalten' })
    .click();
  const trigger = page.locator('.palette-tray').getByRole('button', { name: 'Form', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Formen einfügen', exact: true });
  await expect(dialog.locator('.catalog-tile')).toHaveCount(11);
  await expect(page.locator('.item-shape')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(page.locator('.item-shape')).toHaveCount(0);
  await trigger.click();
  await dialog.getByRole('button', { name: 'Stern', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.item-shape')).toHaveCount(1);
  await expect(
    page
      .getByRole('radiogroup', { name: 'Form', exact: true })
      .getByRole('radio', { name: 'Stern', exact: true }),
  ).toBeChecked();
});

test('zeigt alle Aufgaben als Vorschau, filtert und fügt die gewählte Aufgabe sofort ein', async ({
  page,
}) => {
  await page
    .getByRole('navigation', { name: 'Federmäppchen' })
    .getByRole('button', { name: 'Üben' })
    .click();
  await page.locator('.palette-tray').getByRole('button', { name: 'Aufgabe', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Aufgaben einfügen', exact: true });
  await expect(dialog.locator('.catalog-tile')).toHaveCount(31);
  await dialog.getByRole('button', { name: 'Rechenmuster', exact: true }).click();
  await dialog.getByRole('textbox', { name: 'Aufgaben suchen', exact: true }).fill('mauer');
  await expect(dialog.locator('.catalog-tile')).toHaveCount(1);
  await dialog.getByRole('button', { name: 'Zahlenmauer', exact: true }).click();
  await expect(page.locator('.item-task')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Aufgabenart ändern' })).toContainText(
    'Zahlenmauer',
  );
  await page.getByRole('button', { name: 'Aufgabenart ändern' }).click();
  const change = page.getByRole('dialog', { name: 'Aufgabenart ändern', exact: true });
  await change.getByRole('button', { name: 'Uhr', exact: true }).click();
  await expect(page.locator('.item-task')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Aufgabenart ändern' })).toContainText('Uhr');
});

test('ändert Form, Füllung und Farbe mit sichtbaren Schaltern statt Dropdowns', async ({
  page,
}) => {
  await insertFromToolbar(page, 'Form', 'rect');
  await chooseProperty(page, 'Form', 'ellipse');
  const shape = page.getByRole('radiogroup', { name: 'Form', exact: true });
  await expect(shape.getByRole('radio', { name: 'Ellipse / Kreis', exact: true })).toBeChecked();
  await chooseProperty(page, 'Füllung', 'solid');
  await chooseProperty(page, 'Füllfarbe', '#2b9e63');
  await expect(
    page
      .getByRole('radiogroup', { name: 'Füllfarbe', exact: true })
      .getByRole('radio', { name: 'Grün', exact: true }),
  ).toBeChecked();
  await page.keyboard.press('Control+s');
  await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
  await page.reload();
  await page.locator('.item-shape').click();
  await expect(
    page
      .getByRole('radiogroup', { name: 'Füllfarbe', exact: true })
      .getByRole('radio', { name: 'Grün', exact: true }),
  ).toBeChecked();
});

test('fügt Suchtreffer direkt ein und zeigt ein mobiles Blatt nach der Auswahl', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await clickPaletteTile(page, 'Zahlenhaus');
  await expect(page.locator('.canvas')).toBeVisible();
  await expect(page.locator('.item-task')).toHaveCount(1);
  await page.getByRole('button', { name: 'Eigenschaften', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Aufgabenart ändern' })).toContainText(
    'Zahlenhaus',
  );
});
