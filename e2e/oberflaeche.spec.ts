import { expect, test, type Page } from '@playwright/test';
import {
  createDocumentViaApi,
  expectValue,
  insertField,
  insertTool,
  setShape,
  openDocumentWithItems,
  openNewDocument,
  PX_PER_MM,
  readShape,
  signIn,
  signInWithDocument,
  testDocument,
  uploadTestImage,
  settingsTab,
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
    await expect(tray.getByRole('button', { name: 'Neue Seite' })).toBeVisible();
    await expect(tray.getByRole('tab', { name: 'Ebenen' })).toBeVisible();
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

  test('☰-Menü enthält nur, was es nirgends sonst gibt', async ({ page }) => {
    await page.getByRole('button', { name: 'Menü', exact: true }).click();
    const menu = page.getByRole('menu');
    const names = await menu
      .getByRole('menuitem')
      .evaluateAll((nodes) => nodes.map((node) => node.querySelector('span')?.textContent));
    expect(names).toEqual([
      'Speichern',
      'Als Datei herunterladen (.ablatt)',
      'Fassungen …',
      'Als Vorlage speichern …',
      'Druckansicht öffnen',
      'Tafelbild öffnen',
      'Ausschneiden',
      'Kopieren',
      'Einfügen',
      'Alles auswählen',
      'Tastenkürzel und Hilfe',
    ]);
    await menu.getByRole('menuitem', { name: /Tastenkürzel und Hilfe/ }).click();
    await expect(menu).toBeHidden();
    await expect(page.getByRole('dialog', { name: 'Tastenkürzel' })).toBeVisible();
  });

  test('Zoomwert antippen stellt 100 % ein', async ({ page }) => {
    await page.getByRole('button', { name: 'Vergrößern' }).click();
    await expect(page.getByTestId('zoom')).not.toHaveText('100 %');
    await page.getByTestId('zoom').click();
    await expect(page.getByTestId('zoom')).toHaveText('100 %');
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
    await drawer.getByRole('tab', { name: 'Lage' }).click();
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

test.describe('Karte am Feld', () => {
  const card = (page: Page) => page.getByRole('region', { name: 'Feld-Karte' });

  /** Umriss aller gewählten Felder (Bildschirmkoordinaten). */
  async function hull(page: Page) {
    return page.locator('.selection-outline').evaluateAll((nodes) => {
      const boxes = nodes.map((node) => node.getBoundingClientRect());
      const left = Math.min(...boxes.map((b) => b.left));
      const top = Math.min(...boxes.map((b) => b.top));
      const right = Math.max(...boxes.map((b) => b.right));
      const bottom = Math.max(...boxes.map((b) => b.bottom));
      return { x: left, y: top, width: right - left, height: bottom - top };
    });
  }

  function apart(
    a: { x: number; y: number; width: number; height: number },
    b: { x: number; y: number; width: number; height: number },
  ) {
    return (
      a.x >= b.x + b.width || a.x + a.width <= b.x || a.y >= b.y + b.height || a.y + a.height <= b.y
    );
  }

  test.beforeEach(async ({ page }) => {
    await signInFresh(page);
    await openNewDocument(page);
  });

  test('erscheint neben dem Feld und verdeckt es nicht', async ({ page }) => {
    await insertField(page);
    await expect(card(page)).toBeVisible();
    await expect(card(page)).toContainText('Form');
    expect(apart((await card(page).boundingBox())!, await hull(page))).toBe(true);
  });

  test('ohne Auswahl keine Karte', async ({ page }) => {
    await insertField(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('.editor')).toHaveAttribute('data-selection', '0');
    await expect(card(page)).toHaveCount(0);
  });

  test('Duplizieren und Löschen, Rückgängig per Tastatur', async ({ page }) => {
    await insertField(page);
    await card(page).getByRole('button', { name: 'Duplizieren' }).click();
    await expect(page.locator('.item')).toHaveCount(2);
    await page.keyboard.press('ControlOrMeta+z');
    await expect(page.locator('.item')).toHaveCount(1);
    await page.locator('.item').first().click();
    await card(page).getByRole('button', { name: 'Löschen' }).click();
    await expect(page.locator('.item')).toHaveCount(0);
  });

  test('Feld am rechten Rand: Karte weicht nach links aus', async ({ page }) => {
    // Schmales Fenster: rechts neben dem Blatt ist kein Platz für die Karte.
    await page.setViewportSize({ width: 1000, height: 720 });
    await insertField(page);
    await card(page).getByRole('button', { name: 'Alle Einstellungen …' }).click();
    await setShape(page, 'X', 160);
    await setShape(page, 'Breite', 30);
    await page
      .getByRole('complementary', { name: 'Alle Einstellungen' })
      .getByRole('button', { name: 'Einstellungen schließen' })
      .click();
    const box = (await card(page).boundingBox())!;
    const target = await hull(page);
    expect(apart(box, target)).toBe(true);
    expect(box.x + box.width).toBeLessThanOrEqual(target.x);
  });

  test('gesperrtes Feld: nur Entsperren und Alle Einstellungen', async ({ page }) => {
    await insertField(page);
    await card(page).getByRole('button', { name: 'Sperren' }).click();
    await expect(card(page).getByRole('button')).toHaveText(['Entsperren', 'Alle Einstellungen …']);
    await card(page).getByRole('button', { name: 'Entsperren' }).click();
    await expect(card(page).getByRole('button', { name: 'Löschen' })).toBeVisible();
  });

  test('mehrere Felder: Ausrichten über die Karte', async ({ page }) => {
    await insertField(page);
    await card(page).getByRole('button', { name: 'Alle Einstellungen …' }).click();
    await setShape(page, 'X', 20);
    await insertField(page);
    await setShape(page, 'X', 80);
    await setShape(page, 'Y', 150);
    await page.keyboard.press('ControlOrMeta+a');
    await expect(card(page)).toContainText('2 Felder');
    await card(page).getByRole('button', { name: 'Links ausrichten' }).click();
    await expectValue(page, 'X', 20);
  });

  test('Aufgabe: Neu würfeln in der Karte', async ({ page }) => {
    await insertTool(page, 'Aufgabe');
    const before = await page.locator('.item-task').innerText();
    await card(page).getByRole('button', { name: 'Neu würfeln' }).click();
    await expect(page.locator('.item-task')).not.toHaveText(before);
  });

  test('beim Schreiben zeigt die Karte die Textleiste', async ({ page }) => {
    await insertTool(page, 'Text');
    await expect(page.locator('.ProseMirror')).toBeFocused();
    const bar = page.getByRole('region', { name: 'Textleiste' });
    await expect(bar.getByTitle('Fett (Strg+B)')).toBeVisible();
    await expect(card(page)).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(bar).toHaveCount(0);
  });

  test('Esc in der Karte hebt die Auswahl auf', async ({ page }) => {
    await insertField(page);
    await card(page).getByRole('button', { name: 'Duplizieren' }).focus();
    await page.keyboard.press('Escape');
    await expect(page.locator('.editor')).toHaveAttribute('data-selection', '0');
  });
});

test.describe('Thema Seiten', () => {
  test.beforeEach(async ({ page }) => {
    await signInFresh(page);
  });

  test('anheften: Ebenen bleiben sichtbar, während man ein Feld wählt', async ({ page }) => {
    await openDocumentWithItems(page, 2);
    await page
      .getByRole('navigation', { name: 'Federmäppchen' })
      .getByRole('button', { name: 'Seiten' })
      .click();
    await page.getByRole('button', { name: 'Anheften' }).click();
    const pinned = page.getByRole('complementary', { name: 'Seiten' });
    await pinned.getByRole('tab', { name: 'Ebenen' }).click();
    await page.locator('.item').first().click();
    await expect(pinned.locator('.layer-list li')).toHaveCount(2);
    await page.reload();
    await expect(page.getByRole('complementary', { name: 'Seiten' })).toBeVisible();
    await page.getByRole('button', { name: 'Anheften' }).click();
    await expect(page.getByRole('complementary', { name: 'Seiten' })).toHaveCount(0);
  });

  test('angeheftet: die Karte liegt nicht unter dem Seiten-Panel', async ({ page }) => {
    await openDocumentWithItems(page, 1);
    await page
      .getByRole('navigation', { name: 'Federmäppchen' })
      .getByRole('button', { name: 'Seiten' })
      .click();
    await page.getByRole('button', { name: 'Anheften' }).click();
    // Breites, hohes Feld: rechts und unten ist kein Platz, links liegt das Panel.
    await page.locator('.item').first().click();
    await page
      .getByRole('region', { name: 'Feld-Karte' })
      .getByRole('button', { name: 'Alle Einstellungen …' })
      .click();
    await setShape(page, 'X', 20);
    await setShape(page, 'Breite', 140);
    await setShape(page, 'Höhe', 240);
    const panel = (await page.getByRole('complementary', { name: 'Seiten' }).boundingBox())!;
    const card = (await page.getByRole('region', { name: 'Feld-Karte' }).boundingBox())!;
    expect(card.x).toBeGreaterThanOrEqual(panel.x + panel.width);
  });

  test('Neue Seite im Seiten-Panel, Blättern unten rechts', async ({ page }) => {
    await openNewDocument(page);
    await page
      .getByRole('navigation', { name: 'Federmäppchen' })
      .getByRole('button', { name: 'Seiten' })
      .click();
    await page.getByRole('button', { name: 'Neue Seite' }).click();
    await expect(page.getByTestId('page-indicator')).toHaveText('Seite 2 / 2');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Vorige Seite' }).click();
    await expect(page.getByTestId('page-indicator')).toHaveText('Seite 1 / 2');
    await expect(page.getByRole('button', { name: 'Vorige Seite' })).toBeDisabled();
    await page.getByRole('button', { name: 'Nächste Seite' }).click();
    await expect(page.getByTestId('page-indicator')).toHaveText('Seite 2 / 2');
  });

  test('Blatt-Einstellungen sind im Seiten-Panel erreichbar', async ({ page }) => {
    await openNewDocument(page);
    await page
      .getByRole('navigation', { name: 'Federmäppchen' })
      .getByRole('button', { name: 'Seiten' })
      .click();
    const panel = page.getByRole('dialog', { name: 'Seiten' });
    await panel.getByRole('tab', { name: 'Blatt' }).click();
    await expect(panel.getByRole('radio', { name: 'A4' })).toHaveAttribute('aria-checked', 'true');
    await panel.getByRole('button', { name: 'eigene …' }).click();
    await expect(page.getByRole('dialog', { name: 'Seiteneinrichtung' })).toBeVisible();
    await page.keyboard.press('Escape');
    await page
      .getByRole('navigation', { name: 'Federmäppchen' })
      .getByRole('button', { name: 'Seiten' })
      .click();
    await page
      .getByRole('dialog', { name: 'Seiten' })
      .getByRole('button', { name: 'Seitenrahmen bearbeiten …' })
      .click();
    await expect(page.getByRole('dialog', { name: 'Seitenrahmen' })).toBeVisible();
  });
});

test.describe('Prüfen', () => {
  /** Textfeld einfügen und Text tippen; danach Schreiben beenden. */
  async function writeText(page: Page, text: string) {
    await insertTool(page, 'Text');
    await expect(page.locator('.ProseMirror')).toBeFocused();
    await page.keyboard.type(text);
    await page.keyboard.press('Escape');
  }

  test.beforeEach(async ({ page }) => {
    await signInWithDocument(page);
  });

  test('zählt Fehler im ganzen Blatt und springt zum Feld', async ({ page }) => {
    await writeText(page, 'Hallo Welt');
    await page
      .getByRole('navigation', { name: 'Federmäppchen' })
      .getByRole('button', { name: 'Seiten' })
      .click();
    await page.getByRole('button', { name: 'Neue Seite' }).click();
    await page.keyboard.press('Escape');
    await writeText(page, 'Ein Fehlr');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Vorige Seite' }).click();
    await expect(page.getByTestId('page-indicator')).toHaveText('Seite 1 / 2');

    const check = page.getByRole('button', { name: 'Prüfen, 1 Fund' });
    await expect(check).toBeVisible({ timeout: 20_000 });
    await check.click();
    const list = page.getByRole('dialog', { name: 'Prüfen' });
    await list.getByRole('button', { name: 'Fehlr', exact: true }).click();
    await expect(page.getByTestId('page-indicator')).toHaveText('Seite 2 / 2');
    await expect(page.locator('.editor')).toHaveAttribute('data-selection', '1');
  });

  test('Vorschlag übernehmen entfernt den Fund', async ({ page }) => {
    await writeText(page, 'Ein Fehlr');
    await page.getByRole('button', { name: 'Prüfen, 1 Fund' }).click({ timeout: 20_000 });
    await page
      .getByRole('dialog', { name: 'Prüfen' })
      .getByRole('button', { name: 'Fehler', exact: true })
      .click();
    await expect(page.locator('.item-text')).toContainText('Ein Fehler');
    await expect(page.getByRole('button', { name: 'Prüfen, keine Funde' })).toBeVisible();
  });

  test('ohne Funde: Silbentrennung bleibt erreichbar', async ({ page }) => {
    await writeText(page, 'Hallo Welt');
    await page.locator('.item-text').click();
    await page.getByRole('button', { name: 'Prüfen, keine Funde' }).click({ timeout: 20_000 });
    const list = page.getByRole('dialog', { name: 'Prüfen' });
    await expect(list).toContainText('Keine unbekannten Wörter');
    await list.getByRole('button', { name: 'Silbentrennung korrigieren …' }).click();
    await expect(page.getByRole('dialog', { name: /Silbentrennung/ })).toBeVisible();
  });
});

test.describe('Übersicht und weitere Seiten', () => {
  test('Übersicht ohne großes Banner, Aktionen im Kopf', async ({ page }) => {
    await signIn(page);
    await expect(page.locator('.workspace-intro')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Meine Arbeitsblätter' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Neues Arbeitsblatt' }).first()).toHaveCSS(
      'background-color',
      'rgb(239, 111, 108)',
    );
    await expect(page.locator('.app-header .logo')).toHaveText('abgen');
  });

  test('keine alten Oberflächenreste im Stylesheet', async ({ page }) => {
    await signIn(page);
    const selectors = await page.evaluate(() =>
      [...document.styleSheets].flatMap((sheet) => {
        try {
          return [...sheet.cssRules].map((rule) => (rule as CSSStyleRule).selectorText ?? '');
        } catch {
          return [];
        }
      }),
    );
    for (const old of [
      '.menubar',
      '.tool-list',
      '.mobile-panel-tabs',
      '.workspace-intro',
      '.canvas-controls',
      '.panel-left',
      '.editor-top',
    ])
      expect(
        selectors.some((selector) => selector.includes(old)),
        old,
      ).toBe(false);
  });
});

test.describe('Zuletzt benutzte Bilder', () => {
  test('Bilder bietet benutzte Bilder zum erneuten Einfügen an', async ({ page }) => {
    await signIn(page);
    const asset = await uploadTestImage(page, 'Hund');
    const id = await createDocumentViaApi(
      page,
      testDocument(
        [
          {
            id: 'bild-1',
            type: 'image',
            x: 20,
            y: 20,
            width: 40,
            height: 40,
            rotation: 0,
            locked: false,
            assetId: asset['id'],
            crop: { top: 0, right: 0, bottom: 0, left: 0 },
            flip: { horizontal: false, vertical: false },
            whiteToTransparent: false,
            opacity: 1,
            style: 'color',
          },
        ],
        { assets: { [asset['id'] as string]: asset } },
      ),
    );
    await page.evaluate((value) => localStorage.setItem('abgen.lastDocument', value), id);
    await page.goto('/');
    await expect(page.locator('.item')).toHaveCount(1);
    await page
      .getByRole('navigation', { name: 'Federmäppchen' })
      .getByRole('button', { name: 'Bilder' })
      .click();
    const tray = page.getByRole('dialog', { name: 'Bilder' });
    await expect(tray.getByRole('heading', { name: 'Zuletzt benutzt' })).toBeVisible();
    // Gleiche Dateien legt der Server nur einmal ab; der Name kann von dort stammen.
    const name = (asset['meta'] as { name: string }).name;
    await tray.getByRole('button', { name, exact: true }).click();
    await expect(page.locator('.item')).toHaveCount(2);
    await expect(tray).toBeHidden();
  });
});

test.describe('Vorlage einfügen', () => {
  test('setzt die Seiten einer Vorlage hinter die aktuelle Seite', async ({ page }) => {
    await signInWithDocument(page);
    await page
      .getByRole('navigation', { name: 'Federmäppchen' })
      .getByRole('button', { name: 'Üben' })
      .click();
    const tray = page.getByRole('dialog', { name: 'Üben' });
    await tray.getByRole('tab', { name: 'Fertiges' }).click();
    await tray.getByRole('button', { name: 'Vorlage einfügen' }).click();
    const picker = page.getByRole('dialog', { name: 'Vorlage einfügen' });
    await picker.locator('.document-card').first().click();
    await expect(picker).toBeHidden();
    await expect(page.getByTestId('page-indicator')).toHaveText(/^Seite 2 \/ [2-9]$/);
    await page.keyboard.press('ControlOrMeta+z');
    await expect(page.getByTestId('page-indicator')).toHaveText('Seite 1 / 1');
  });
});

test.describe('Lesbarkeit', () => {
  /** Kontrast zweier CSS-Farben nach WCAG 2. */
  function contrast(a: string, b: string): number {
    const lum = (color: string) => {
      const [r, g, bl] = color
        .match(/\d+(\.\d+)?/g)!
        .slice(0, 3)
        .map(Number);
      const lin = (value: number) => {
        const c = value / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * lin(r!) + 0.7152 * lin(g!) + 0.0722 * lin(bl!);
    };
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi! + 0.05) / (lo! + 0.05);
  }

  async function colors(page: Page, selector: string) {
    return page
      .locator(selector)
      .first()
      .evaluate((element) => {
        const style = getComputedStyle(element);
        return { color: style.color, background: style.backgroundColor };
      });
  }

  test('Text auf Kacheln, offenem Thema und Drucken erfüllt WCAG AA', async ({ page }) => {
    await signInWithDocument(page);
    const print = await colors(page, '.editor-header .primary');
    expect(contrast(print.color, print.background)).toBeGreaterThanOrEqual(4.5);
    for (const theme of ['Schreiben', 'Üben', 'Gestalten', 'Bilder', 'Seiten']) {
      const button = page
        .getByRole('navigation', { name: 'Federmäppchen' })
        .getByRole('button', { name: theme });
      await button.click();
      await expect(button).toHaveAttribute('aria-expanded', 'true');
      // Übergänge abwarten, dann Farben lesen.
      await page.waitForTimeout(250);
      const open = await button.evaluate((element) => {
        const style = getComputedStyle(element);
        return { color: style.color, background: style.backgroundColor };
      });
      expect(contrast(open.color, open.background), theme).toBeGreaterThanOrEqual(4.5);
      if (theme !== 'Seiten') {
        const tile = await colors(page, '.palette-tile');
        expect(contrast(tile.color, tile.background), `${theme} Kachel`).toBeGreaterThanOrEqual(
          4.5,
        );
      }
      await page.keyboard.press('Escape');
    }
  });
});

test.describe('Lerngruppen im Editor', () => {
  test('Erscheint für: Mehrfachauswahl und Ansicht unten rechts', async ({ page }) => {
    await signIn(page);
    await openDocumentWithItems(page, 2);
    const forItem = async (index: number) => {
      await page.locator('.item').nth(index).click();
      return (await settingsTab(page, 'Lage')).getByRole('group', { name: 'Erscheint für' });
    };
    const first = await forItem(0);
    await expect(first.getByRole('button', { name: 'allen Blättern' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await first.getByRole('button', { name: '★', exact: true }).click();
    await first.getByRole('button', { name: '★★', exact: true }).click();
    await expect(first.getByRole('button', { name: 'allen Blättern' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    const second = await forItem(1);
    await second.getByRole('button', { name: '★★★', exact: true }).click();
    await page.keyboard.press('Escape');

    const view = page.getByRole('group', { name: 'Ansicht für' });
    await view.getByRole('button', { name: '★★★', exact: true }).click();
    await expect(page.locator('.item')).toHaveCount(1);
    await view.getByRole('button', { name: '★★', exact: true }).click();
    // Erstes Feld (★, ★★) und kein weiteres: das zweite gehört nur zu ★★★.
    await expect(page.locator('.item')).toHaveCount(1);
    await view.getByRole('button', { name: 'Alle', exact: true }).click();
    await expect(page.locator('.item')).toHaveCount(2);

    const again = await forItem(0);
    await again.getByRole('button', { name: '★', exact: true }).click();
    await again.getByRole('button', { name: '★★', exact: true }).click();
    await expect(again.getByRole('button', { name: 'allen Blättern' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('ohne Lerngruppen keine Ansicht-Umschaltung, im Druckdialog keine Auswahl', async ({
    page,
  }) => {
    await signInWithDocument(page);
    await insertField(page);
    await expect(page.getByRole('group', { name: 'Ansicht für' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Drucken' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Drucken' }).getByLabel('Lerngruppe'),
    ).toHaveCount(0);
  });
});

test.describe('Seiten-Panel mit Reitern', () => {
  const openTab = async (page: Page, tab: string) => {
    if (!(await page.locator('.palette-tray[data-theme="seiten"]').isVisible()))
      await page
        .getByRole('navigation', { name: 'Federmäppchen' })
        .getByRole('button', { name: 'Seiten' })
        .click();
    await page.getByRole('tab', { name: tab, exact: true }).click();
  };

  test.beforeEach(async ({ page }) => {
    await signInWithDocument(page);
  });

  test('Seiten: Miniaturen, Neue Seite, Duplizieren, Wechseln', async ({ page }) => {
    await openTab(page, 'Seiten');
    const thumbs = page
      .getByRole('tabpanel', { name: 'Seiten' })
      .locator('.page-thumb:not(.page-thumb-add)');
    await expect(thumbs).toHaveCount(1);
    await page.getByRole('button', { name: 'Neue Seite' }).click();
    await expect(thumbs).toHaveCount(2);
    await page.getByRole('button', { name: 'Seite 1: weitere Aktionen' }).click();
    await page.getByRole('menuitem', { name: 'Duplizieren' }).click();
    await expect(thumbs).toHaveCount(3);
    await expect(page.getByTestId('page-indicator')).toHaveText('Seite 2 / 3');
    await page.getByRole('button', { name: 'Seite 3', exact: true }).click();
    await expect(page.getByTestId('page-indicator')).toHaveText('Seite 3 / 3');
    await expect(thumbs.first().locator('.page-thumb-preview svg')).toHaveCount(1);
  });

  test('Seiten: Hinweis zur Seite über das Menü der Miniatur', async ({ page }) => {
    await openTab(page, 'Seiten');
    await page.getByRole('button', { name: 'Seite 1: weitere Aktionen' }).click();
    await page.getByRole('menuitem', { name: 'Hinweis zur Seite …' }).click();
    const note = page.getByLabel('Hinweis für Lehrkräfte');
    await note.fill('Erst mündlich');
    await expect(note).toHaveValue('Erst mündlich');
  });

  test('Ebenen als eigener Reiter', async ({ page }) => {
    await insertField(page);
    await openTab(page, 'Ebenen');
    await expect(
      page.getByRole('tabpanel', { name: 'Ebenen' }).locator('.layer-list li'),
    ).toHaveCount(1);
  });

  test('Blatt: Kopfzeile aus und wieder an, Rückgängig', async ({ page }) => {
    await openTab(page, 'Blatt');
    const header = page.getByRole('switch', { name: 'Kopfzeile „Name / Datum“' });
    await expect(header).toHaveAttribute('aria-checked', 'true');
    await header.click();
    await expect(page.locator('.sheet .ab-frame')).toHaveCount(0);
    await expect(header).toHaveAttribute('aria-checked', 'false');
    await header.click();
    await expect(page.locator('.sheet .ab-frame')).toHaveCount(1);
    await page.keyboard.press('ControlOrMeta+z');
    await expect(page.locator('.sheet .ab-frame')).toHaveCount(0);
  });

  test('Blatt: Format und Ränder per Auswahl', async ({ page }) => {
    await openTab(page, 'Blatt');
    await page.getByRole('radio', { name: 'A5' }).click();
    expect((await page.getByTestId('seite-1').boundingBox())!.width).toBeCloseTo(
      (148 / 25.4) * 96,
      0,
    );
    await page.getByRole('radio', { name: 'breit' }).click();
    await expect(page.getByRole('radio', { name: 'breit' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await page.getByRole('button', { name: 'eigene …' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Seiteneinrichtung' }).getByLabel(/Oben/),
    ).toHaveValue('20');
  });
});

test.describe('Alle Einstellungen mit Reitern', () => {
  async function textWith(page: Page, text: string) {
    await insertTool(page, 'Text');
    await expect(page.locator('.ProseMirror')).toBeFocused();
    await page.keyboard.type(text);
    await page.keyboard.press('Escape');
    await page.locator('.item-text').first().click();
  }

  test.beforeEach(async ({ page }) => {
    await signInWithDocument(page);
  });

  test('Text: Silbenfarben als Schalter, nicht unter Effekte', async ({ page }) => {
    await textWith(page, 'Ameise');
    const panel = await settingsTab(page, 'Text');
    await panel.getByRole('switch', { name: 'Silbenfarben' }).click();
    await expect(page.locator('.item-text span[style*="color"]')).toHaveCount(3);
    await panel.getByRole('tab', { name: 'Effekte' }).click();
    await expect(panel.getByRole('button', { name: 'Silbenfarben', exact: true })).toHaveCount(0);
  });

  test('Text: Fett für das ganze Feld', async ({ page }) => {
    await textWith(page, 'Haus');
    const panel = await settingsTab(page, 'Text');
    const bold = panel.getByRole('button', { name: 'Fett (ganzer Text)' });
    await bold.click();
    await expect(bold).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.item-text strong')).toHaveText('Haus');
  });

  test('Effekte: Kachel fügt hinzu, aktiver Effekt mit Einstellungen und Reihenfolge', async ({
    page,
  }) => {
    await textWith(page, 'Die Oma backt Kuchen');
    const panel = await settingsTab(page, 'Effekte');
    await panel.getByRole('button', { name: 'Lückentext', exact: true }).click();
    await expect(panel.getByLabel('Was fehlt?')).toBeVisible();
    await panel.getByRole('button', { name: 'Rückwärts', exact: true }).click();
    await panel.getByRole('button', { name: 'Rückwärts', exact: true }).click();
    const active = panel.locator('.effect-list > li');
    await expect(active).toHaveCount(3);
    await expect(active.nth(0)).toHaveAttribute('data-effect', 'cloze');
    await panel.getByRole('button', { name: 'Rückwärts nach oben' }).first().click();
    await expect(active.nth(0)).toHaveAttribute('data-effect', 'reverse');
    await expect(panel.getByRole('button', { name: 'Lückentext', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('andere Felder: Reiter Feld und Lage', async ({ page }) => {
    await insertField(page);
    const panel = await settingsTab(page, 'Feld');
    await expect(panel.getByRole('tab')).toHaveText(['Feld', 'Lage']);
  });
});

test.describe('Gutachten Runde 2', () => {
  test('ein abgebrochenes Ziehen einer Miniatur verschiebt später nichts', async ({ page }) => {
    await signInWithDocument(page);
    await page
      .getByRole('navigation', { name: 'Federmäppchen' })
      .getByRole('button', { name: 'Seiten' })
      .click();
    await page.getByRole('button', { name: 'Neue Seite' }).click();
    const thumbs = page.locator('.page-thumb:not(.page-thumb-add)');
    await expect(thumbs).toHaveCount(2);
    await page.getByRole('button', { name: 'Seite 1', exact: true }).click();
    await expect(page.getByTestId('page-indicator')).toHaveText('Seite 1 / 2');
    await thumbs.nth(0).dispatchEvent('dragstart');
    await thumbs.nth(0).dispatchEvent('dragend');
    // Später landet etwas anderes (z. B. eine Datei) auf einer Miniatur.
    await thumbs.nth(1).dispatchEvent('drop');
    // Ein Verschieben würde auf die verschobene Seite (2) springen.
    await expect(page.getByTestId('page-indicator')).toHaveText('Seite 1 / 2');
  });

  test('das Sternzeichen überdeckt bei schmalen Rändern nicht die Kopfzeile', async ({ page }) => {
    await signIn(page);
    const id = await createDocumentViaApi(
      page,
      testDocument([], {
        setup: {
          output: 'paper',
          size: { width: 210, height: 297 },
          orientation: 'portrait',
          margins: { top: 10, right: 10, bottom: 10, left: 10 },
          duplex: false,
          lineWeight: 1,
          solutionColor: 'solution',
          placeValueColors: null,
          locale: 'de-DE',
          handDrawn: false,
          grid: { step: 5, visible: false },
        },
        frames: {
          f: {
            id: 'f',
            name: 'Standard',
            header: [
              {
                blocks: [
                  { kind: 'name', label: 'Name:' },
                  { kind: 'date', label: 'Datum:' },
                ],
              },
            ],
            footer: [],
            taskBlocks: 1,
            pointsColumn: { enabled: false, sumInFooter: false },
            lines: [],
            font: { family: 'andika' },
            fontSize: 11,
          },
        },
        pages: [
          {
            id: 'p-1',
            frameId: 'f',
            guides: [],
            items: [
              {
                id: 'it',
                type: 'shape',
                kind: 'rect',
                x: 0,
                y: 30,
                width: 20,
                height: 10,
                rotation: 0,
                locked: false,
                stroke: { color: '#000000', weight: 0.3 },
                fill: { kind: 'none' },
                params: {},
                differentiation: 'standard',
              },
            ],
          },
        ],
      }),
    );
    await page.goto(`/?druck=${id}&niveau=alle`);
    const badge = (await page.getByTestId('lerngruppe').boundingBox())!;
    const header = (await page.locator('.ab-frame').first().boundingBox())!;
    expect(badge.y + badge.height).toBeLessThanOrEqual(header.y + 0.5);
  });
});

test.describe('Bilder skalieren', () => {
  async function openWithImage(page: Page) {
    await signIn(page);
    const asset = await uploadTestImage(page, 'Bild');
    const id = await createDocumentViaApi(
      page,
      testDocument(
        [
          {
            id: 'bild',
            type: 'image',
            x: 20,
            y: 20,
            width: 40,
            height: 20,
            rotation: 0,
            locked: false,
            assetId: asset['id'],
            crop: { top: 0, right: 0, bottom: 0, left: 0 },
            flip: { horizontal: false, vertical: false },
            whiteToTransparent: false,
            opacity: 1,
            style: 'color',
          },
        ],
        { assets: { [asset['id'] as string]: asset } },
      ),
    );
    await page.evaluate((value) => localStorage.setItem('abgen.lastDocument', value), id);
    await page.goto('/');
    await page.locator('.item').first().click();
  }

  async function dragHandle(page: Page, handle: string, dx: number, dy: number, shift = false) {
    const box = (await page.locator(`.handle[data-handle="${handle}"]`).boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    if (shift) await page.keyboard.down('Shift');
    await page.mouse.down();
    await page.mouse.move(x + dx * PX_PER_MM, y + dy * PX_PER_MM, { steps: 6 });
    await page.mouse.up();
    if (shift) await page.keyboard.up('Shift');
  }

  test('an der Ecke bleibt das Seitenverhältnis erhalten', async ({ page }) => {
    await openWithImage(page);
    await dragHandle(page, 'se', 20, 2);
    const shape = await readShape(page);
    expect(shape.width / shape.height).toBeCloseTo(2, 1);
    expect(shape.width).toBeGreaterThan(50);
  });

  test('mit Umschalt lässt es sich an der Ecke verzerren', async ({ page }) => {
    await openWithImage(page);
    await dragHandle(page, 'se', 20, 2, true);
    const shape = await readShape(page);
    expect(shape.width / shape.height).not.toBeCloseTo(2, 1);
  });
});

test.describe('Menü an der Seitenminiatur', () => {
  test('wird vollständig gezeigt und ist bedienbar', async ({ page }) => {
    await signInWithDocument(page);
    await page
      .getByRole('navigation', { name: 'Federmäppchen' })
      .getByRole('button', { name: 'Seiten' })
      .click();
    await page.getByRole('button', { name: 'Neue Seite' }).click();
    await page.getByRole('button', { name: 'Seite 2: weitere Aktionen' }).click();
    const menu = page.getByRole('menu', { name: 'Seite 2' });
    await expect(menu).toBeVisible();
    // Jeder Eintrag ist wirklich zu sehen: Der Punkt in seiner Mitte gehört zu ihm.
    for (const item of await menu.getByRole('menuitem').all()) {
      const box = (await item.boundingBox())!;
      const hit = await page.evaluate(
        ([x, y]) => document.elementFromPoint(x!, y!)?.textContent ?? '',
        [box.x + box.width / 2, box.y + box.height / 2],
      );
      expect(hit).toBe(await item.textContent());
    }
    await menu.getByRole('menuitem', { name: 'Löschen' }).click();
    await expect(page.locator('.page-thumb:not(.page-thumb-add)')).toHaveCount(1);
  });
});

test.describe('Aufgaben neu würfeln in der Kopfzeile', () => {
  test('würfelt alle Aufgaben des Blatts neu; ohne Aufgaben ausgegraut', async ({ page }) => {
    await signInWithDocument(page);
    const reroll = page
      .locator('.editor-header')
      .getByRole('button', { name: 'Aufgaben neu würfeln' });
    await expect(reroll).toBeDisabled();
    await insertTool(page, 'Aufgabe');
    await expect(reroll).toBeEnabled();
    // Erst lesen, wenn die Aufgabe fertig erzeugt ist (Einfügen + Erzeugen = zwei Schritte).
    await expect(page.locator('.editor')).toHaveAttribute('data-history', '2');
    const before = await page.locator('.item-task').innerText();
    const text = () => page.locator('.item-task').innerText();
    await reroll.click();
    await expect.poll(text).not.toBe(before);
    await page.keyboard.press('ControlOrMeta+z');
    await expect.poll(text).toBe(before);
  });
});
