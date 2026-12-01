import { expect, test, type Page } from '@playwright/test';
import {
  insertField,
  openDocumentWithItems,
  openNewDocument,
  PX_PER_MM,
  signIn,
  signInWithDocument,
} from './helpers.js';

/** Neue Oberfläche: Federmäppchen, Karte am Feld, Farbwelt Pastell-Bunt. */

/**
 * Anmelden mit den Voreinstellungen einer neuen Lehrkraft (die übrigen Tests
 * lassen „Alle Einstellungen“ offen, siehe helpers.signIn).
 */
async function signInFresh(page: Page): Promise<void> {
  await signIn(page);
  await page.evaluate(() => localStorage.removeItem('abgen.ui'));
  await page.reload();
}

test('Farbwelt Pastell-Bunt: cremefarbener Hintergrund, Drucken in Koralle', async ({ page }) => {
  await signInWithDocument(page);
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(253, 248, 240)');
  const print = page.getByRole('button', { name: 'Drucken' });
  await expect(print).toHaveCSS('background-color', 'rgb(239, 111, 108)');
  const font = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  expect(font).toContain('Nunito');
});

test.describe('Federmäppchen', () => {
  test.beforeEach(async ({ page }) => {
    await signInWithDocument(page);
  });

  const pencilCase = (page: Page) => page.getByRole('navigation', { name: 'Federmäppchen' });

  test('zeigt die fünf Themen in fester Reihenfolge', async ({ page }) => {
    await expect(pencilCase(page).getByRole('button')).toHaveText([
      'Schreiben',
      'Üben',
      'Gestalten',
      'Bilder',
      'Seiten',
    ]);
  });

  test('Thema öffnen, Kachel einfügen, Auswahl schließt', async ({ page }) => {
    await pencilCase(page).getByRole('button', { name: 'Schreiben' }).click();
    const tray = page.getByRole('dialog', { name: 'Schreiben' });
    await tray.getByRole('button', { name: 'Text', exact: true }).click();
    await expect(tray).toBeHidden();
    await expect(page.locator('.item')).toHaveCount(1);
  });

  test('Suche findet Felder aus allen Themen und Varianten', async ({ page }) => {
    await pencilCase(page).getByRole('button', { name: 'Üben' }).click();
    const tray = page.getByRole('dialog', { name: 'Üben' });
    await tray.getByRole('textbox', { name: 'Felder suchen' }).fill('tabelle');
    await expect(tray.getByRole('button', { name: 'Tabelle', exact: true })).toBeVisible();
    await tray.getByRole('textbox', { name: 'Felder suchen' }).fill('Zahlenhaus');
    await tray.getByRole('button', { name: 'Zahlenhaus', exact: true }).click();
    await expect(page.locator('.item-task')).toHaveCount(1);
    await expect(tray).toBeHidden();
  });

  test('Esc schließt die Auswahl, ohne die Feldauswahl aufzuheben', async ({ page }) => {
    await insertField(page);
    await expect(page.locator('.editor')).toHaveAttribute('data-selection', '1');
    await pencilCase(page).getByRole('button', { name: 'Gestalten' }).click();
    await expect(page.getByRole('dialog', { name: 'Gestalten' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Gestalten' })).toBeHidden();
    await expect(page.locator('.editor')).toHaveAttribute('data-selection', '1');
    await expect(pencilCase(page).getByRole('button', { name: 'Gestalten' })).toBeFocused();
  });

  test('aus der Auswahl aufs Blatt ziehen', async ({ page }) => {
    await pencilCase(page).getByRole('button', { name: 'Schreiben' }).click();
    const tile = page.getByRole('dialog', { name: 'Schreiben' }).getByRole('button', {
      name: 'Text',
      exact: true,
    });
    const sheet = page.locator('.sheet.is-active .sheet-content');
    await tile.dragTo(sheet, { targetPosition: { x: 60 * PX_PER_MM, y: 40 * PX_PER_MM } });
    await expect(page.locator('.item')).toHaveCount(1);
    await expect(page.getByRole('dialog', { name: 'Schreiben' })).toBeHidden();
  });

  test('Bilder → Hochladen öffnet den Dialog auf dem Reiter Hochladen', async ({ page }) => {
    await pencilCase(page).getByRole('button', { name: 'Bilder' }).click();
    await page
      .getByRole('dialog', { name: 'Bilder' })
      .getByRole('button', { name: 'Hochladen' })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Bild einfügen' });
    await expect(dialog.getByRole('tab', { name: 'Hochladen' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  test('Bilder → Bild suchen öffnet die erste Bildquelle', async ({ page }) => {
    await pencilCase(page).getByRole('button', { name: 'Bilder' }).click();
    await page
      .getByRole('dialog', { name: 'Bilder' })
      .getByRole('button', { name: 'Bild suchen' })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Bild einfügen' });
    await expect(dialog.getByRole('tab', { name: 'Hochladen' })).toHaveAttribute(
      'aria-selected',
      'false',
    );
  });

  test('Seiten zeigt Seitenliste und Ebenen', async ({ page }) => {
    await pencilCase(page).getByRole('button', { name: 'Seiten' }).click();
    const tray = page.getByRole('dialog', { name: 'Seiten' });
    await expect(tray.getByRole('button', { name: 'Seite hinzufügen' })).toBeVisible();
    await expect(tray.getByRole('heading', { name: 'Ebenen' })).toBeVisible();
  });
});

test.describe('Kopfzeile und Ecken', () => {
  test.beforeEach(async ({ page }) => {
    await signInWithDocument(page);
  });

  test('eine Kopfzeile: kein App-Kopf, keine Menüleiste im Editor', async ({ page }) => {
    await expect(page.locator('.editor-header')).toHaveCount(1);
    await expect(page.locator('.app-header')).toHaveCount(0);
    await expect(page.locator('.menubar')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Felder', exact: true })).toHaveCount(0);
  });

  test('☰-Menü enthält alle Gruppen außer Einfügen und führt Befehle aus', async ({ page }) => {
    await page.getByRole('button', { name: 'Menü', exact: true }).click();
    const menu = page.getByRole('menu');
    for (const heading of [
      'Datei',
      'Bearbeiten',
      'Anordnen',
      'Ausrichten und verteilen',
      'Ansicht',
      'Hilfe',
    ])
      await expect(menu.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    await expect(menu.getByRole('heading', { name: 'Einfügen', exact: true })).toHaveCount(0);
    await menu.getByRole('menuitem', { name: /Tastenkürzel anzeigen/ }).click();
    await expect(menu).toBeHidden();
    await expect(page.getByRole('dialog', { name: 'Tastenkürzel' })).toBeVisible();
  });

  test('Esc schließt das Menü', async ({ page }) => {
    await page.getByRole('button', { name: 'Menü', exact: true }).click();
    await expect(page.getByRole('menu')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Menü', exact: true })).toBeFocused();
  });

  test('Logo führt zur Übersicht', async ({ page }) => {
    await page.getByRole('button', { name: 'Zur Übersicht' }).click();
    await expect(page.getByRole('heading', { name: 'Meine Arbeitsblätter' })).toBeVisible();
  });

  test('Hilfen unten links schalten um', async ({ page }) => {
    const hilfen = page.getByRole('group', { name: 'Hilfen' });
    const snap = hilfen.getByRole('button', { name: 'Einrasten', exact: true });
    await expect(snap).toHaveAttribute('aria-pressed', 'true');
    await snap.click();
    await expect(snap).toHaveAttribute('aria-pressed', 'false');
    for (const name of ['An Lineatur einrasten', 'Raster', 'Layoutlinien'])
      await expect(hilfen.getByRole('button', { name, exact: true })).toBeVisible();
    const corner = await hilfen.boundingBox();
    const zoom = await page.getByTestId('zoom').boundingBox();
    expect(corner!.x).toBeLessThan(zoom!.x);
  });

  test('Gemeinsam bearbeiten sitzt in der Kopfzeile', async ({ page }) => {
    await page
      .locator('.editor-header')
      .getByRole('button', { name: 'Gemeinsam bearbeiten' })
      .click();
    await expect(page.getByRole('checkbox', { name: 'Gemeinsam bearbeiten' })).toBeVisible();
  });
});

test.describe('Alle Einstellungen', () => {
  test('ist zu Beginn zu, bleibt beim Auswahlwechsel offen und ist ohne Auswahl weg', async ({
    page,
  }) => {
    await signInFresh(page);
    await openDocumentWithItems(page, 2);
    const drawer = page.getByRole('complementary', { name: 'Alle Einstellungen' });
    await page.locator('.item').first().click();
    await expect(drawer).toBeHidden();
    await page.getByRole('button', { name: 'Alle Einstellungen …' }).click();
    await expect(drawer.getByLabel('X in mm')).toBeVisible();
    await page.locator('.item').nth(1).click();
    await expect(drawer).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.editor')).toHaveAttribute('data-selection', '0');
    await expect(drawer).toBeHidden();
    await page.locator('.item').first().click();
    await expect(drawer).toBeVisible();
    await drawer.getByRole('button', { name: 'Einstellungen schließen' }).click();
    await expect(drawer).toBeHidden();
  });

  test('ohne Auswahl keine technischen Blattwerte', async ({ page }) => {
    await signInFresh(page);
    await openNewDocument(page);
    await expect(page.getByText('Seed', { exact: true })).toHaveCount(0);
    await expect(page.locator('.panel-right')).toHaveCount(0);
  });

  test('das Blatt springt nicht, wenn die Leiste beim Wählen erscheint', async ({ page }) => {
    await signIn(page);
    await openDocumentWithItems(page, 1);
    const sheet = page.getByTestId('seite-1');
    const before = (await sheet.boundingBox())!.x;
    await page.locator('.item').first().click();
    await expect(page.getByRole('complementary', { name: 'Alle Einstellungen' })).toBeVisible();
    expect((await sheet.boundingBox())!.x).toBeCloseTo(before, 0);
  });
});
