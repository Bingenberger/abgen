import { expect, test, type Page } from '@playwright/test';
import {
  dragBy,
  expectValue,
  insertField,
  POINTER,
  PX_PER_MM,
  readShape,
  setShape,
  signInWithDocument,
  openPages,
  runCommand,
  openGuides,
  settingsTab,
} from './helpers.js';

test.beforeEach(async ({ page }) => {
  await signInWithDocument(page);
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
    await openPages(page);
    await page.getByRole('button', { name: 'Neue Seite' }).click();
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

test.describe('1.1 Zoom mit zwei Fingern', () => {
  test.use({ hasTouch: true });

  test('zoomt mit einer Pinch-Geste', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Touch-Ereignisse über CDP nur in Chromium');
    await expect(page.getByTestId('zoom')).toHaveText('100 %');
    const canvas = (await page.locator('.canvas').boundingBox())!;
    const center = { x: canvas.x + canvas.width / 2, y: canvas.y + canvas.height / 2 };
    const client = await page.context().newCDPSession(page);

    const touch = (type: string, spread: number | null) =>
      client.send('Input.dispatchTouchEvent', {
        type,
        touchPoints:
          spread === null
            ? []
            : [
                { x: center.x - spread, y: center.y, id: 1 },
                { x: center.x + spread, y: center.y, id: 2 },
              ],
      });

    // Zwei Finger 60 px auseinander aufsetzen und auf 180 px spreizen.
    await touch('touchStart', 30);
    for (const spread of [60, 90]) {
      await touch('touchMove', spread);
    }
    await touch('touchEnd', null);

    // 180/60 = dreifacher Abstand, also etwa 300 %.
    await expect(page.getByTestId('zoom')).toHaveText('300 %');
  });
});

test.describe('1.2 Felder bearbeiten', () => {
  test('wählt, verschiebt und skaliert ein Feld', async ({ page }) => {
    await insertField(page);
    await expect(page.locator('.item')).toHaveCount(1);
    await expect(page.locator('.selection-outline')).toHaveCount(1);

    const before = await readShape(page);
    await dragBy(page, 0, 30, 20);
    await expectValue(page, 'X', before.x + 30, POINTER);
    await expectValue(page, 'Y', before.y + 20, POINTER);
    const after = await readShape(page);

    // Rechten Anfasser greifen und 10 mm nach außen ziehen
    const handle = page.locator('.handle[data-handle="e"]');
    const box = (await handle.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 10 * PX_PER_MM, box.y + box.height / 2, {
      steps: 6,
    });
    await page.mouse.up();
    await expectValue(page, 'Breite', after.width + 10, POINTER);
  });

  test('wählt mehrere Felder mit dem Auswahlrechteck und mit Umschalt', async ({ page }) => {
    await insertField(page);
    await setShape(page, 'X', 10);
    await setShape(page, 'Y', 10);
    await insertField(page);
    await setShape(page, 'X', 10);
    await setShape(page, 'Y', 60);

    // Auswahlrechteck über beide Felder ziehen (nur im sichtbaren Bereich,
    // damit die Zeigerereignisse im Fenster liegen; rechts neben dem Federmäppchen).
    const sheet = (await page.locator('.sheet.is-active .sheet-content').boundingBox())!;
    // Auswahl aufheben: Die Karte am Feld läge sonst über dem Startpunkt.
    await page.keyboard.press('Escape');
    await page.mouse.move(sheet.x + 160 * PX_PER_MM, sheet.y + 100 * PX_PER_MM);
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
    await expectValue(page, 'X', 25);
    await page.keyboard.press('Tab');
    // Nun ist das darunterliegende Feld ausgewählt.
    await expectValue(page, 'X', 20);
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
      await expectValue(page, 'X', before.x + 20);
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
    await expectValue(page, 'Y', 40);
    await expectValue(page, 'X', 100);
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
    await expect(page.getByTestId('snap-state')).toHaveAttribute('aria-pressed', 'false');
    await dragBy(page, 1, 0, -49);
    await expectValue(page, 'Y', 41, POINTER);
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
    await runCommand(page, 'Links ausrichten');
    await expectValue(page, 'X', 20);
  });

  test('verschiebt mit den Pfeiltasten um 1 mm und 5 mm', async ({ page }) => {
    await insertField(page);
    await setShape(page, 'X', 50);
    await page.locator('.canvas').click({ position: { x: 5, y: 5 } });
    await page.locator('.item').first().click();
    await page.keyboard.press('ArrowRight');
    await expectValue(page, 'X', 51);
    await page.keyboard.press('Shift+ArrowRight');
    await expectValue(page, 'X', 56);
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
    await openPages(page);
    await page.getByRole('button', { name: 'Neue Seite' }).click();
    await page.keyboard.press('Control+v');
    await expect(page.locator('.sheet.is-active .item')).toHaveCount(1);
    await expect(page.locator('.item')).toHaveCount(2);
  });

  test('ändert die Ebenenreihenfolge', async ({ page }) => {
    await insertField(page);
    await insertField(page);
    await openPages(page, 'Ebenen');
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

  test('ordnet Ebenen per Drag & Drop in der Liste um', async ({ page }) => {
    await insertField(page);
    await setShape(page, 'X', 10);
    await insertField(page);
    await setShape(page, 'X', 90);

    await openPages(page, 'Ebenen');
    const entries = page.locator('.layer-list li');
    await expect(entries).toHaveCount(2);
    // Oben in der Liste steht das vorderste Feld – das zuletzt eingefügte.
    await expect(entries.first().locator('.layer-pos')).toContainText('90');

    await entries.first().dragTo(entries.last());
    await expect(page.locator('.layer-list li').first().locator('.layer-pos')).toContainText('10');
  });

  test('verankert die Auswahl an einer Layoutlinie', async ({ page }) => {
    await insertField(page);
    await setShape(page, 'X', 20);
    await openGuides(page);
    await page.getByRole('button', { name: 'Senkrechte Linie' }).click();
    await page.getByRole('button', { name: 'Verankern' }).click();
    await expect(page.locator('.layout-guide-vertical')).toHaveCount(1);
    // Seiten-Auswahl schließen: Sie liegt sonst über der Mitte der Zeichenfläche.
    await page.keyboard.press('Escape');

    // Linie um 20 mm nach rechts ziehen; das verankerte Feld geht mit.
    // Der Greifpunkt liegt in der sichtbaren Mitte der Zeichenfläche.
    const guide = page.locator('.layout-guide-vertical');
    const box = (await guide.boundingBox())!;
    const canvas = (await page.locator('.canvas').boundingBox())!;
    const y = canvas.y + canvas.height / 2;
    await page.mouse.move(box.x + box.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 20 * PX_PER_MM, y, { steps: 6 });
    await page.mouse.up();
    await expectValue(page, 'X', 40, POINTER);
  });

  test('zeigt die Tastenkürzel im Hilfe-Dialog', async ({ page }) => {
    const dialog = page.getByRole('dialog', { name: 'Hilfe' });
    // Direkt nach dem Öffnen des Editors geht im mobilen WebKit (iPad) gelegentlich
    // der erste Tastendruck verloren; F1 öffnet nur, daher ist Wiederholen sicher.
    await expect(async () => {
      await page.keyboard.press('F1');
      await expect(dialog).toBeVisible({ timeout: 1000 });
    }).toPass();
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
    await expectValue(page, 'X', start.x + 25, POINTER);

    await page.keyboard.press('Control+z');
    await expectValue(page, 'X', start.x);

    await page.keyboard.press('Control+Shift+z');
    await expectValue(page, 'X', start.x + 25, POINTER);

    await page.keyboard.press('Delete');
    await expect(page.locator('.item')).toHaveCount(0);
    await page.keyboard.press('Control+z');
    await expect(page.locator('.item')).toHaveCount(1);
  });

  test('fasst einen Ziehvorgang zu einem Schritt zusammen', async ({ page }) => {
    await insertField(page);
    const start = await readShape(page);
    await dragBy(page, 0, 40, 30, 20);
    await expectValue(page, 'X', start.x + 40, POINTER);
    await expectValue(page, 'Y', start.y + 30, POINTER);
    await page.keyboard.press('Control+z');
    await expectValue(page, 'X', start.x);
    await expectValue(page, 'Y', start.y);
  });
});

test.describe('1.6 Eigenschaften-Panel', () => {
  test('ändert Werte beim Tippen', async ({ page }) => {
    await insertField(page);
    await setShape(page, 'X', 42.5);
    const item = page.locator('.item').first();
    await expect(item).toHaveAttribute('style', /left: 42.5mm/);
  });

  test('ändert Werte mit dem Mausrad über dem Feld', async ({ page, browserName, isMobile }) => {
    test.skip(browserName === 'webkit' && isMobile, 'Mobiles WebKit (iPad) hat kein Mausrad.');
    await insertField(page);
    await setShape(page, 'X', 30);
    const field = (await settingsTab(page, 'Lage')).getByLabel('X in mm');
    await field.hover();
    await page.mouse.wheel(0, -100);
    await expectValue(page, 'X', 30.1);
  });

  test('zeigt bei Mehrfachauswahl nur gemeinsame Werte', async ({ page }) => {
    await insertField(page);
    await setShape(page, 'X', 20);
    await insertField(page);
    await setShape(page, 'X', 60);
    await page.keyboard.press('Control+a');
    await settingsTab(page, 'Lage');
    await expect(page.locator('.properties').getByLabel('X in mm')).toHaveValue('');
    // Formen sind 40 × 30 mm groß; Breite ist also gemeinsam, X nicht.
    await expect(page.locator('.properties').getByLabel('Breite in mm')).toHaveValue('40');
    await setShape(page, 'Breite', 40);
    const widths = await page
      .locator('.item')
      .evaluateAll((nodes) => nodes.map((node) => (node as HTMLElement).style.width));
    expect(widths).toEqual(['40mm', '40mm']);
  });
});

test.describe('1.1 Scrollen und Auswählen mit dem Finger (Tablet)', () => {
  test.use({ hasTouch: true });

  type Spot = { x: number; y: number };
  const fingers = async (page: Page) => {
    const client = await page.context().newCDPSession(page);
    const send = (type: string, points: Spot[]) =>
      client.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map((point, index) => ({ ...point, id: index + 1 })),
      });
    return {
      /** Finger aufsetzen, in Schritten um (dx, dy) ziehen, loslassen. */
      async swipe(from: Spot[], dx: number, dy: number, { holdMs = 0 } = {}) {
        await send('touchStart', from);
        if (holdMs) await page.waitForTimeout(holdMs);
        for (let step = 1; step <= 8; step += 1) {
          await send(
            'touchMove',
            from.map((point) => ({ x: point.x + (dx * step) / 8, y: point.y + (dy * step) / 8 })),
          );
        }
        await send('touchEnd', []);
      },
      async tap(at: Spot) {
        await send('touchStart', [at]);
        await send('touchEnd', []);
      },
      send,
    };
  };
  const scrollTop = (page: Page) =>
    page.locator('.canvas').evaluate((element) => element.scrollTop);
  /** Freie Stelle auf dem Blatt, unten im sichtbaren Bereich (über dem Federmäppchen). */
  const paperSpot = async (page: Page) => {
    const canvas = (await page.locator('.canvas').boundingBox())!;
    const sheet = (await page.getByTestId('seite-1').boundingBox())!;
    return { x: sheet.x + sheet.width / 2, y: canvas.y + canvas.height - 150 };
  };

  test('ein Finger auf freiem Papier scrollt, statt ein Rechteck zu ziehen', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Touch-Ereignisse über CDP nur in Chromium');
    const touch = await fingers(page);
    expect(await scrollTop(page)).toBe(0);
    await touch.swipe([await paperSpot(page)], 0, -200);
    await expect.poll(() => scrollTop(page)).toBeGreaterThan(150);
    await expect(page.locator('.marquee')).toHaveCount(0);
  });

  test('ein Finger auf einem nicht ausgewählten Feld scrollt; Tippen wählt es aus', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Touch-Ereignisse über CDP nur in Chromium');
    const touch = await fingers(page);
    await insertField(page);
    await setShape(page, 'Y', 80);
    const before = await readShape(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('.selection-outline')).toHaveCount(0);

    const box = (await page.locator('.item').first().boundingBox())!;
    const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await touch.swipe([center], 0, -150);
    await expect.poll(() => scrollTop(page)).toBeGreaterThan(100);
    await expect(page.locator('.selection-outline')).toHaveCount(0);

    const moved = (await page.locator('.item').first().boundingBox())!;
    await touch.tap({ x: moved.x + moved.width / 2, y: moved.y + moved.height / 2 });
    await expect(page.locator('.selection-outline')).toHaveCount(1);
    const after = await readShape(page);
    expect(after.x).toBeCloseTo(before.x, 1);
    expect(after.y).toBeCloseTo(before.y, 1);
  });

  test('Finger halten und ziehen zieht ein Auswahlrechteck', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Touch-Ereignisse über CDP nur in Chromium');
    const touch = await fingers(page);
    await insertField(page);
    await setShape(page, 'X', 20);
    await setShape(page, 'Y', 20);
    await page.keyboard.press('Escape');
    const box = (await page.locator('.item').first().boundingBox())!;
    const from = { x: box.x + box.width + 30, y: box.y + box.height + 30 };
    await touch.swipe([from], -(box.width + 45), -(box.height + 45), { holdMs: 700 });
    await expect(page.locator('.selection-outline')).toHaveCount(1);
    expect(await scrollTop(page)).toBe(0);
  });

  test('zwei Finger verschieben die Ansicht', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Touch-Ereignisse über CDP nur in Chromium');
    const touch = await fingers(page);
    const spot = await paperSpot(page);
    await touch.swipe(
      [
        { x: spot.x - 40, y: spot.y },
        { x: spot.x + 40, y: spot.y },
      ],
      0,
      -200,
    );
    await expect.poll(() => scrollTop(page)).toBeGreaterThan(150);
    await expect(page.getByTestId('zoom')).toHaveText('100 %');
  });

  /** Wie Chrome auf Android nach langem Drücken: Kontextmenü-Ereignis an dieser Stelle. */
  const longPressMenu = (page: Page, at: Spot) =>
    page.evaluate(({ x, y }) => {
      document.elementFromPoint(x, y)?.dispatchEvent(
        new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          clientX: x,
          clientY: y,
        }),
      );
    }, at);

  test('langes Drücken auf ein Feld öffnet das Kontextmenü für dieses Feld (Android)', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Touch-Ereignisse über CDP nur in Chromium');
    const touch = await fingers(page);
    await insertField(page);
    await page.keyboard.press('Escape');
    const box = (await page.locator('.item').first().boundingBox())!;
    const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await touch.send('touchStart', [center]);
    await longPressMenu(page, center);
    // Schon beim Öffnen gilt das Menü dem Feld, auch wenn der Browser den Finger danach abbricht.
    const menu = page.getByRole('menu', { name: 'Kontextmenü' });
    await expect(menu).toBeVisible();
    await expect(page.locator('.selection-outline')).toHaveCount(1);
    await touch.send('touchCancel', []);
    await expect(page.locator('.selection-outline')).toHaveCount(1);
    await menu.getByRole('menuitem', { name: 'Duplizieren' }).click();
    await expect(page.locator('.item')).toHaveCount(2);
  });

  test('beim Auswahlrechteck nach langem Halten erscheint kein Kontextmenü (Android)', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Touch-Ereignisse über CDP nur in Chromium');
    const touch = await fingers(page);
    await insertField(page);
    await setShape(page, 'X', 20);
    await setShape(page, 'Y', 20);
    await page.keyboard.press('Escape');
    const box = (await page.locator('.item').first().boundingBox())!;
    const from = { x: box.x + box.width + 30, y: box.y + box.height + 30 };
    await touch.send('touchStart', [from]);
    await page.waitForTimeout(700);
    await longPressMenu(page, from);
    await touch.send('touchMove', [{ x: box.x - 15, y: box.y - 15 }]);
    await touch.send('touchEnd', []);
    await expect(page.getByRole('menu', { name: 'Kontextmenü' })).toHaveCount(0);
    await expect(page.locator('.selection-outline')).toHaveCount(1);
  });
});
