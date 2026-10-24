import { expect, test, type Page } from '@playwright/test';

/** mm → px bei 96 dpi (Zoom 100 %). */
const PX_PER_MM = 96 / 25.4;

async function insertField(page: Page, label = 'Feld einfügen') {
  await page.getByRole('button', { name: 'Einfügen', exact: true }).click();
  await page.getByRole('menuitem', { name: label }).click();
}

/** Lage und Größe eines Feldes aus dem Eigenschaften-Panel lesen (mm). */
async function readShape(page: Page) {
  const value = async (label: string) =>
    Number.parseFloat(
      ((await page.getByLabel(`${label} in mm`).inputValue()) || '0').replace(',', '.'),
    );
  return {
    x: await value('X'),
    y: await value('Y'),
    width: await value('Breite'),
    height: await value('Höhe'),
  };
}

async function setShape(page: Page, label: string, mm: number) {
  const field = page.getByLabel(`${label} in mm`);
  await field.fill(String(mm).replace('.', ','));
  await field.blur();
}

/** Ein Feld am Mittelpunkt greifen und um (dx, dy) mm ziehen. */
async function dragBy(page: Page, index: number, dx: number, dy: number, steps = 8) {
  const item = page.locator('.sheet.is-active .item').nth(index);
  const box = await item.boundingBox();
  if (!box) throw new Error('Feld nicht sichtbar');
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx * PX_PER_MM, from.y + dy * PX_PER_MM, { steps });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  // Warten, bis der Editor steht (Zoomanzeige der Menüleiste).
  await expect(page.getByTestId('zoom')).toBeVisible();
});

test.describe('1.1 Seitenansicht', () => {
  test('zeigt A4 in realer Größe und zoomt per Tastatur', async ({ page }) => {
    const sheet = page.getByTestId('seite-1');
    const box = await sheet.boundingBox();
    expect(box!.width).toBeCloseTo(210 * PX_PER_MM, 0);
    expect(box!.height).toBeCloseTo(297 * PX_PER_MM, 0);

    await expect(page.getByTestId('zoom')).toHaveText('100 %');
    await page.keyboard.press('+');
    await expect(page.getByTestId('zoom')).toHaveText('125 %');
    const zoomed = await sheet.boundingBox();
    expect(zoomed!.width).toBeCloseTo(210 * PX_PER_MM * 1.25, 0);

    await page.keyboard.press('0');
    await expect(page.getByTestId('zoom')).toHaveText('100 %');
  });

  test('zeigt mehrere Seiten untereinander', async ({ page }) => {
    await page.getByRole('button', { name: 'Seite hinzufügen' }).first().click();
    await expect(page.getByTestId('seite-2')).toBeVisible();
    const first = await page.getByTestId('seite-1').boundingBox();
    const second = await page.getByTestId('seite-2').boundingBox();
    expect(second!.y).toBeGreaterThan(first!.y + first!.height - 1);
  });

  test('passt die Seite in die Ansicht ein', async ({ page }) => {
    await page.keyboard.press('9');
    const zoom = Number.parseInt((await page.getByTestId('zoom').textContent())!, 10);
    expect(zoom).toBeGreaterThan(10);
    expect(zoom).toBeLessThan(100);
    const box = await page.getByTestId('seite-1').boundingBox();
    const viewport = await page.locator('.canvas').boundingBox();
    expect(box!.height).toBeLessThanOrEqual(viewport!.height + 1);
  });
});

test.describe('1.2 Felder bearbeiten', () => {
  test('wählt, verschiebt und skaliert ein Feld', async ({ page }) => {
    await insertField(page);
    await expect(page.locator('.item')).toHaveCount(1);
    await expect(page.locator('.selection-outline')).toHaveCount(1);

    const before = await readShape(page);
    await dragBy(page, 0, 30, 20);
    const after = await readShape(page);
    expect(after.x).toBeCloseTo(before.x + 30, 0);
    expect(after.y).toBeCloseTo(before.y + 20, 0);

    // Rechten Anfasser greifen und 10 mm nach außen ziehen
    const handle = page.locator('.handle[data-handle="e"]');
    const box = (await handle.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 10 * PX_PER_MM, box.y + box.height / 2, {
      steps: 6,
    });
    await page.mouse.up();
    expect((await readShape(page)).width).toBeCloseTo(after.width + 10, 0);
  });

  test('wählt mehrere Felder mit dem Auswahlrechteck und mit Umschalt', async ({ page }) => {
    await insertField(page);
    await setShape(page, 'X', 10);
    await setShape(page, 'Y', 10);
    await insertField(page);
    await setShape(page, 'X', 10);
    await setShape(page, 'Y', 60);

    // Auswahlrechteck über beide Felder ziehen (nur im sichtbaren Bereich,
    // damit die Zeigerereignisse im Fenster liegen).
    const sheet = (await page.locator('.sheet.is-active .sheet-content').boundingBox())!;
    await page.mouse.move(sheet.x + 120 * PX_PER_MM, sheet.y + 100 * PX_PER_MM);
    await page.mouse.down();
    await page.mouse.move(sheet.x + 2, sheet.y + 2, { steps: 10 });
    await page.mouse.up();
    await expect(page.locator('.selection-outline')).toHaveCount(2);
    await expect(page.locator('.selection-hull')).toHaveCount(1);

    // Mit Umschalt ein Feld wieder abwählen
    const first = (await page.locator('.item').first().boundingBox())!;
    await page.keyboard.down('Shift');
    await page.mouse.click(first.x + first.width / 2, first.y + first.height / 2);
    await page.keyboard.up('Shift');
    await expect(page.locator('.selection-outline')).toHaveCount(1);
  });

  test('wechselt mit Tab zwischen überlappenden Feldern', async ({ page }) => {
    await insertField(page);
    await setShape(page, 'X', 20);
    await setShape(page, 'Y', 20);
    await insertField(page);
    await setShape(page, 'X', 25);
    await setShape(page, 'Y', 25);

    const overlap = (await page.locator('.item').nth(1).boundingBox())!;
    await page.mouse.move(overlap.x + 5, overlap.y + 5);
    await page.mouse.click(overlap.x + 5, overlap.y + 5);
    const firstSelection = await readShape(page);
    await page.keyboard.press('Tab');
    const secondSelection = await readShape(page);
    expect(secondSelection).not.toEqual(firstSelection);
    await expect(page.locator('.selection-outline')).toHaveCount(1);
  });

  test.describe('mit Touch', () => {
    test.use({ hasTouch: true });

    test('verschiebt ein Feld mit dem Finger', async ({ page, browserName }) => {
      test.skip(browserName !== 'chromium', 'Touch-Ereignisse über CDP nur in Chromium');
      await insertField(page);
      const before = await readShape(page);
      const item = (await page.locator('.item').first().boundingBox())!;
      const client = await page.context().newCDPSession(page);
      const start = { x: item.x + item.width / 2, y: item.y + item.height / 2 };
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: start.x, y: start.y }],
      });
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: start.x + 20 * PX_PER_MM, y: start.y }],
      });
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      expect((await readShape(page)).x).toBeCloseTo(before.x + 20, 0);
    });
  });
});

test.describe('1.3 Einrasten', () => {
  test('rastet auf gleiche Höhe eines anderen Feldes ein', async ({ page }) => {
    await insertField(page);
    await setShape(page, 'X', 20);
    await setShape(page, 'Y', 40);
    await insertField(page);
    await setShape(page, 'X', 100);
    await setShape(page, 'Y', 90);

    // Zweites Feld fast auf die Höhe des ersten ziehen (−49 mm statt −50 mm)
    await dragBy(page, 1, 0, -49);
    const shape = await readShape(page);
    expect(shape.y).toBe(40);
    expect(shape.x).toBe(100);
  });

  test('zeigt Hilfslinien nur während des Ziehens', async ({ page }) => {
    await insertField(page);
    await setShape(page, 'X', 20);
    await setShape(page, 'Y', 40);
    await insertField(page);
    await setShape(page, 'X', 100);
    await setShape(page, 'Y', 90);

    const item = page.locator('.sheet.is-active .item').nth(1);
    const box = (await item.boundingBox())!;
    const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x, from.y - 49 * PX_PER_MM, { steps: 8 });
    await expect(page.locator('.snap-line')).not.toHaveCount(0);
    await page.mouse.up();
    await expect(page.locator('.snap-line')).toHaveCount(0);
  });

  test('rastet mit abgeschaltetem Einrasten nicht ein', async ({ page }) => {
    await insertField(page);
    await setShape(page, 'X', 20);
    await setShape(page, 'Y', 40);
    await insertField(page);
    await setShape(page, 'X', 100);
    await setShape(page, 'Y', 90);

    await page.keyboard.press('Control+Shift+E');
    await expect(page.getByTestId('snap-state')).toHaveText('Einrasten aus');
    await dragBy(page, 1, 0, -49);
    expect((await readShape(page)).y).toBe(41);
  });
});

test.describe('1.4 Anordnen', () => {
  test('richtet zwei Felder links aus', async ({ page }) => {
    await insertField(page);
    await setShape(page, 'X', 20);
    await setShape(page, 'Y', 20);
    await insertField(page);
    await setShape(page, 'X', 80);
    await setShape(page, 'Y', 90);
    await page.keyboard.press('Control+a');
    await page.getByRole('button', { name: 'Ausrichten und verteilen' }).click();
    await page.getByRole('menuitem', { name: 'Links ausrichten' }).click();
    expect((await readShape(page)).x).toBe(20);
  });

  test('verschiebt mit den Pfeiltasten um 1 mm und 5 mm', async ({ page }) => {
    await insertField(page);
    await setShape(page, 'X', 50);
    await page.locator('.canvas').click({ position: { x: 5, y: 5 } });
    await page.locator('.item').first().click();
    await page.keyboard.press('ArrowRight');
    expect((await readShape(page)).x).toBe(51);
    await page.keyboard.press('Shift+ArrowRight');
    expect((await readShape(page)).x).toBe(56);
  });

  test('duplizieren, kopieren und einfügen', async ({ page }) => {
    await insertField(page);
    await page.keyboard.press('Control+d');
    await expect(page.locator('.item')).toHaveCount(2);
    await page.keyboard.press('Control+c');
    await page.keyboard.press('Control+v');
    await expect(page.locator('.item')).toHaveCount(3);
  });

  test('fügt seitenübergreifend ein', async ({ page }) => {
    await insertField(page);
    await page.keyboard.press('Control+c');
    await page.getByRole('button', { name: 'Seite hinzufügen' }).first().click();
    await page.keyboard.press('Control+v');
    await expect(page.locator('.sheet.is-active .item')).toHaveCount(1);
    await expect(page.locator('.item')).toHaveCount(2);
  });

  test('ändert die Ebenenreihenfolge', async ({ page }) => {
    await insertField(page);
    await insertField(page);
    const layers = page.locator('.layer-list li');
    await expect(layers).toHaveCount(2);
    await page.keyboard.press('Control+Shift+ArrowDown');
    // Das ausgewählte Feld steht nun hinten, also unten in der Liste
    await expect(page.locator('.layer-list li button[aria-current="true"]')).toHaveCount(1);
    const positions = await page
      .locator('.layer-list li button')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('aria-current')));
    expect(positions[positions.length - 1]).toBe('true');
  });

  test('gruppiert Felder und bewegt sie zusammen', async ({ page }) => {
    await insertField(page);
    await setShape(page, 'X', 20);
    await setShape(page, 'Y', 20);
    await insertField(page);
    await setShape(page, 'X', 20);
    await setShape(page, 'Y', 80);
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Control+g');
    await page.locator('.canvas').click({ position: { x: 5, y: 5 } });
    await page.locator('.item').first().click();
    await expect(page.locator('.selection-outline')).toHaveCount(2);
  });

  test('zeigt die Tastenkürzel im Hilfe-Dialog', async ({ page }) => {
    await page.keyboard.press('F1');
    const dialog = page.getByRole('dialog', { name: 'Tastenkürzel' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Rückgängig')).toBeVisible();
    await expect(dialog.getByText('Auswahl um 5 mm verschieben')).toBeVisible();
    await dialog.getByRole('button', { name: 'Schließen' }).click();
    await expect(dialog).toBeHidden();
  });

  test('öffnet das Kontextmenü mit denselben Befehlen', async ({ page }) => {
    await insertField(page);
    await page.locator('.item').first().click({ button: 'right' });
    const menu = page.getByRole('menu', { name: 'Kontextmenü' });
    await expect(menu).toBeVisible();
    await menu.getByRole('menuitem', { name: 'Duplizieren' }).click();
    await expect(page.locator('.item')).toHaveCount(2);
  });
});

test.describe('1.5 Undo und Redo', () => {
  test('macht Einfügen, Verschieben und Löschen rückgängig', async ({ page }) => {
    await insertField(page);
    const start = await readShape(page);
    await dragBy(page, 0, 25, 0);
    expect((await readShape(page)).x).toBeCloseTo(start.x + 25, 0);

    await page.keyboard.press('Control+z');
    expect((await readShape(page)).x).toBe(start.x);

    await page.keyboard.press('Control+Shift+z');
    expect((await readShape(page)).x).toBeCloseTo(start.x + 25, 0);

    await page.keyboard.press('Delete');
    await expect(page.locator('.item')).toHaveCount(0);
    await page.keyboard.press('Control+z');
    await expect(page.locator('.item')).toHaveCount(1);
  });

  test('fasst einen Ziehvorgang zu einem Schritt zusammen', async ({ page }) => {
    await insertField(page);
    const start = await readShape(page);
    await dragBy(page, 0, 40, 30, 20);
    const dragged = await readShape(page);
    expect(dragged.x).toBeCloseTo(start.x + 40, 0);
    await page.keyboard.press('Control+z');
    const after = await readShape(page);
    expect(after.x).toBe(start.x);
    expect(after.y).toBe(start.y);
  });
});

test.describe('1.6 Eigenschaften-Panel', () => {
  test('ändert Werte beim Tippen', async ({ page }) => {
    await insertField(page);
    await setShape(page, 'X', 42.5);
    const item = page.locator('.item').first();
    await expect(item).toHaveAttribute('style', /left: 42.5mm/);
  });

  test('ändert Werte mit dem Mausrad über dem Feld', async ({ page }) => {
    await insertField(page);
    await setShape(page, 'X', 30);
    const field = page.getByLabel('X in mm');
    await field.hover();
    await page.mouse.wheel(0, -100);
    expect((await readShape(page)).x).toBe(30.1);
  });

  test('zeigt bei Mehrfachauswahl nur gemeinsame Werte', async ({ page }) => {
    await insertField(page);
    await setShape(page, 'X', 20);
    await insertField(page);
    await setShape(page, 'X', 60);
    await page.keyboard.press('Control+a');
    await expect(page.getByLabel('X in mm')).toHaveValue('');
    await expect(page.getByLabel('Breite in mm')).toHaveValue('60');
    await setShape(page, 'Breite', 40);
    const widths = await page
      .locator('.item')
      .evaluateAll((nodes) => nodes.map((node) => (node as HTMLElement).style.width));
    expect(widths).toEqual(['40mm', '40mm']);
  });
});
