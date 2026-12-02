import { expect, test, type Page } from '@playwright/test';
import {
  chooseProperty,
  insertFromToolbar,
  openPrintView,
  runCommand,
  signInWithDocument,
} from './helpers.js';

/** Piktogramme für die Grundschule: Tabler-Symbole, Bildraster, farbige Kachel. */

async function documentId(page: Page): Promise<string> {
  const response = await page.request.get('/api/documents');
  const body = (await response.json()) as { documents: { id: string }[] };
  return body.documents[0]!.id;
}

async function save(page: Page): Promise<void> {
  await page.keyboard.press('Control+s');
  await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
}

test.describe('Piktogramme', () => {
  test.beforeEach(async ({ page }) => {
    await signInWithDocument(page);
    await insertFromToolbar(page, 'Piktogramm');
    await expect(page.locator('.item-pictogram')).toHaveCount(1);
  });

  test('Lineal im Bildraster wählen, Beschriftung zieht mit', async ({ page }) => {
    const props = page.locator('.properties');
    await expect(props.getByRole('radiogroup', { name: 'Symbol', exact: true })).toContainText(
      'Material',
    );
    await chooseProperty(props, 'Symbol', 'ruler');
    await expect(page.locator('.ab-pictogram')).toHaveAttribute('data-symbol', 'ruler');
    await expect(page.locator('.item-pictogram')).toContainText('Lineal');
  });

  test('blaue Kachel mit weißem Symbol erscheint in der Druckansicht', async ({ page }) => {
    const props = page.locator('.properties');
    await chooseProperty(props, 'Hintergrund', '#1f5fbf');
    await chooseProperty(props, 'Symbolfarbe', '#ffffff');
    await expect(page.locator('.item-pictogram .ab-pictogram-tile')).toHaveCount(1);
    await save(page);
    await openPrintView(page, await documentId(page));
    await expect(page.locator('[data-print-ready]')).toBeAttached();
    const tile = page.locator('.ab-pictogram-tile');
    const look = await tile.evaluate((element) => {
      const box = element.getBoundingClientRect();
      return {
        background: element.getAttribute('fill'),
        radius: Number(element.getAttribute('rx')),
        square: Math.abs(box.width - box.height),
        stroke: element.closest('svg')!.querySelector('path')!.getAttribute('stroke'),
      };
    });
    expect(look.background).toBe('#1f5fbf');
    expect(look.radius).toBeGreaterThan(0);
    expect(look.square).toBeLessThan(1);
    expect(look.stroke).toBe('#ffffff');
  });

  test('handgezeichneter Stil: Piktogramm ohne krumme Linien', async ({ page }) => {
    await chooseProperty(page.locator('.properties'), 'Symbol', 'abacus');
    await runCommand(page, 'Seiteneinrichtung');
    const dialog = page.getByRole('dialog', { name: 'Seiteneinrichtung' });
    await dialog.getByRole('checkbox', { name: 'Handgezeichneter Stil' }).check();
    await dialog.getByRole('button', { name: 'Schließen' }).click();
    await expect(page.locator('.item-pictogram .ab-rough-overlay')).toHaveCount(1);
    await expect(page.locator('.item-pictogram [data-ab-rough-gen] path')).toHaveCount(0);
    await expect(page.locator('.item-pictogram path[data-ab-exact]')).toHaveCount(1);
  });
});

test('Sichtprobe aller Piktogramme', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop-chromium' || !process.env.SICHTPROBE);
  await signInWithDocument(page);
  await insertFromToolbar(page, 'Piktogramm');
  const props = page.locator('.properties');
  await props
    .getByRole('radiogroup', { name: 'Symbol', exact: true })
    .screenshot({ path: `${process.env.SICHTPROBE}/zz-auswahl.png` });
  const symbols = await props
    .locator('[role="radiogroup"][aria-label="Symbol"] [data-choice-value]')
    .evaluateAll((buttons) => buttons.map((button) => button.getAttribute('data-choice-value')!));
  expect(symbols).toHaveLength(39);
  for (const symbol of symbols) {
    await chooseProperty(props, 'Symbol', symbol);
    await page.locator('.item-pictogram').screenshot({
      path: `${process.env.SICHTPROBE}/${String(symbols.indexOf(symbol)).padStart(2, '0')}-${symbol}.png`,
    });
  }
  await chooseProperty(props, 'Hintergrund', '#1f5fbf');
  await chooseProperty(props, 'Symbolfarbe', '#ffffff');
  await page
    .locator('.item-pictogram')
    .screenshot({ path: `${process.env.SICHTPROBE}/zz-kachel.png` });
});
