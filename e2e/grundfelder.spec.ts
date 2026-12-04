import { chooseProperty, openPages, runCommand, openPageNote } from './helpers.js';
import { expect, test, type Page } from '@playwright/test';
import {
  API_HEADERS,
  createDocumentViaApi,
  dragBy,
  insertFromToolbar,
  insertTool,
  PX_PER_MM,
  readShape,
  setShape,
  signInWithDocument,
  PHOTO_PNG,
  TEST_PNG,
  testDocument,
  uploadTestImage,
} from './helpers.js';

/** Phase 2: Grundfelder, Seitenrahmen und Seiteneinrichtung. */

test.beforeEach(async ({ page }) => {
  await signInWithDocument(page);
});

/** Text in das gerade ausgewählte Textfeld schreiben. */
async function typeInto(page: Page, text: string) {
  await page.locator('.item').first().dblclick();
  const editor = page.locator('.ProseMirror');
  await expect(editor).toBeVisible();
  await editor.click();
  await page.keyboard.type(text);
  return editor;
}

test.describe('2.1 Textfeld', () => {
  test('schreibt Text und zeigt ihn im Feld', async ({ page }) => {
    await insertTool(page, 'Text');
    await typeInto(page, 'Die Maus läuft.');
    await page.keyboard.press('Escape');
    await expect(page.locator('.item-text .ab-text')).toContainText('Die Maus läuft.');
  });

  test('zeichnet die Auswahl fett, kursiv und unterstrichen aus', async ({ page }) => {
    await insertTool(page, 'Text');
    const editor = await typeInto(page, 'Maus');
    // Strg+A markiert im mobilen WebKit (iPad) nicht; daher direkt markieren.
    await editor.selectText();
    await page.getByTitle('Fett (Strg+B)').click();
    await expect(page.locator('.ProseMirror strong')).toHaveText('Maus');
    await page.getByTitle('Kursiv (Strg+I)').click();
    await expect(page.locator('.ProseMirror em')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('.item-text strong')).toHaveText('Maus');
  });

  test('macht aus dem Sternchen einen Malpunkt', async ({ page }) => {
    await insertTool(page, 'Text');
    await typeInto(page, '3*4');
    await expect(page.locator('.ProseMirror')).toContainText('3·4');
  });

  test('fügt Sonderzeichen ein', async ({ page }) => {
    await insertTool(page, 'Text');
    await typeInto(page, '1 ');
    await page.getByRole('button', { name: 'Sonderzeichen anzeigen' }).click();
    await page.getByRole('button', { name: 'Zeichen ½ einfügen' }).click();
    await expect(page.locator('.ProseMirror')).toContainText('1 ½');
  });

  test('schreibt Lösungstext, der im Druck fehlt', async ({ page }) => {
    await insertTool(page, 'Text');
    await typeInto(page, '7');
    await page.keyboard.press('Control+a');
    await page.getByTitle('Nur auf dem Lösungsblatt sichtbar').click();
    await page.keyboard.press('Escape');
    // Im Editor ist der Lösungstext zu sehen …
    await expect(page.locator('.item-text')).toContainText('7');
  });

  test('zeigt Zeilennummern', async ({ page }) => {
    await insertTool(page, 'Text');
    await setShape(page, 'Breite', 40);
    await typeInto(page, 'Erste Zeile');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Zweite Zeile');
    await page.keyboard.press('Escape');
    await page.locator('.item').first().click();
    await page.getByText('Zeilennummern', { exact: true }).click();
    const numbers = page.locator('.ab-line-numbers span');
    await expect(numbers.first()).toHaveText('1');
    expect(await numbers.count()).toBeGreaterThanOrEqual(2);
  });

  test('passt die Höhe an den Inhalt an', async ({ page }) => {
    await insertTool(page, 'Text');
    // Neue Textfelder wachsen von sich aus mit dem Inhalt.
    await expect(
      page.locator('.properties').getByRole('checkbox', { name: 'Höhe folgt dem Inhalt' }),
    ).toBeChecked();
    await typeInto(page, 'Zeile eins');
    for (const line of ['Zeile zwei', 'Zeile drei', 'Zeile vier']) {
      await page.keyboard.press('Enter');
      await page.keyboard.type(line);
    }
    await page.keyboard.press('Escape');
    await page.locator('.item').first().click();
    const height = (await readShape(page)).height;
    expect(height).toBeGreaterThan(20);
  });

  test('lässt Text in ein Folgefeld laufen', async ({ page }) => {
    await insertTool(page, 'Text');
    await setShape(page, 'X', 10);
    await setShape(page, 'Y', 10);
    await setShape(page, 'Höhe', 15);
    await insertTool(page, 'Text');
    await setShape(page, 'X', 10);
    await setShape(page, 'Y', 40);
    await page.locator('.item').first().click();
    await page.getByLabel('Textfluss weiter in').selectOption({ index: 1 });
    await typeInto(page, 'Ein recht langer Text, der im ersten Feld nicht vollständig Platz hat.');
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-flow="continued"]')).toHaveCount(1);
  });
});

test.describe('Text-Ablauf', () => {
  test('schreibt sofort nach dem Einfügen', async ({ page }) => {
    await insertTool(page, 'Text');
    await expect(page.locator('.ProseMirror')).toBeFocused();
    await page.keyboard.type('Der Hund bellt.');
    await page.keyboard.press('Escape');
    await expect(page.locator('.item-text .ab-text')).toContainText('Der Hund bellt.');
  });

  test('ein leer gebliebenes neues Textfeld verschwindet wieder', async ({ page }) => {
    await insertTool(page, 'Text');
    await expect(page.locator('.ProseMirror')).toBeFocused();
    await page.locator('.sheet.is-active .sheet-content').click({ position: { x: 5, y: 5 } });
    await expect(page.locator('.item-text')).toHaveCount(0);
  });

  test('antippen oder Eingabetaste öffnet ein gewähltes Textfeld zum Schreiben', async ({
    page,
  }) => {
    await insertTool(page, 'Text');
    await expect(page.locator('.ProseMirror')).toBeFocused();
    await page.keyboard.type('Ball');
    await page.keyboard.press('Escape');
    await expect(page.locator('.ProseMirror')).toHaveCount(0);

    const item = page.locator('.item-text').first();
    await item.click();
    await expect(page.locator('.ProseMirror')).toHaveCount(0);
    await page.waitForTimeout(400); // kein Doppelklick
    await item.click();
    await expect(page.locator('.ProseMirror')).toBeVisible();

    await page.keyboard.press('Escape');
    await item.click();
    await page.keyboard.press('Enter');
    await expect(page.locator('.ProseMirror')).toBeVisible();
  });

  test('fügt Text aus einer anderen App als neues Textfeld ein', async ({ page }) => {
    await page.evaluate(() => {
      const data = new DataTransfer();
      data.setData('text/plain', 'Aus dem Netz\nZweite Zeile');
      window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data }));
    });
    await expect(page.locator('.item-text')).toHaveCount(1);
    await expect(page.locator('.item-text .ab-paragraph')).toHaveText([
      'Aus dem Netz',
      'Zweite Zeile',
    ]);
  });

  test('rastet Text auf den Schreiblinien einer Lineatur ein', async ({ page }) => {
    await insertTool(page, 'Lineatur');
    await setShape(page, 'X', 10);
    await setShape(page, 'Y', 60);
    await setShape(page, 'Breite', 170);
    await setShape(page, 'Höhe', 48);

    await page.locator('.sheet.is-active .sheet-content').click({ position: { x: 5, y: 5 } });
    await insertTool(page, 'Text');
    await expect(page.locator('.ProseMirror')).toBeFocused();
    await page.keyboard.type('Haus');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Maus');
    await page.keyboard.press('Escape');
    await page.locator('.item-text').first().click();
    await setShape(page, 'X', 30);
    await setShape(page, 'Y', 10);
    await dragBy(page, 1, 0, 52);

    const gaps = await page.evaluate(() => {
      const paragraphs = [
        ...document.querySelectorAll('.sheet.is-active .item-text .ab-paragraph'),
      ];
      const baselines = paragraphs.map((paragraph) => {
        const probe = document.createElement('span');
        probe.style.cssText = 'display:inline-block;width:0;height:0';
        paragraph.insertBefore(probe, paragraph.firstChild);
        const top = probe.getBoundingClientRect().top;
        probe.remove();
        return top;
      });
      // Die Grundlinie ist die kräftige Linie jeder Zeile (0,4 mm).
      const lines = [
        ...document.querySelectorAll(
          '.sheet.is-active .item-linedText svg line[stroke-width="0.4"]',
        ),
      ].map((line) => {
        const rect = line.getBoundingClientRect();
        return rect.top + rect.height / 2;
      });
      return baselines.map((y) => Math.min(...lines.map((line) => Math.abs(line - y))));
    });
    expect(gaps).toHaveLength(2);
    // Beide Textzeilen stehen auf einer Grundlinie (weniger als 0,4 mm daneben).
    for (const gap of gaps) expect(gap).toBeLessThan(0.4 * PX_PER_MM);

    // Beim Schreiben steht der Text genau dort, wo er danach steht.
    const baselines = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('.sheet.is-active .item-text p')].map((paragraph) => {
          const probe = document.createElement('span');
          probe.style.cssText = 'display:inline-block;width:0;height:0';
          paragraph.insertBefore(probe, paragraph.firstChild);
          const top = probe.getBoundingClientRect().top;
          probe.remove();
          return top;
        }),
      );
    const viewing = await baselines();
    await page.keyboard.press('Enter');
    await expect(page.locator('.ProseMirror')).toBeFocused();
    const writing = await baselines();
    expect(writing).toHaveLength(2);
    writing.forEach((top, index) => expect(Math.abs(top - viewing[index]!)).toBeLessThan(0.5));
  });

  test('lässt Text frei, wenn „An Lineatur einrasten“ aus ist', async ({ page }) => {
    await runCommand(page, 'An Lineatur einrasten ein / aus');
    await insertTool(page, 'Lineatur');
    await setShape(page, 'Y', 60);
    await page.locator('.sheet.is-active .sheet-content').click({ position: { x: 5, y: 5 } });
    await insertTool(page, 'Text');
    await expect(page.locator('.ProseMirror')).toBeFocused();
    await page.keyboard.type('Haus');
    await page.keyboard.press('Escape');
    await page.locator('.item-text').first().click();
    await setShape(page, 'Y', 10);
    await dragBy(page, 1, 0, 53);
    const y = (await readShape(page)).y;
    expect(y).toBeCloseTo(63, 0);
  });
});

test.describe('Lineatur ohne Text', () => {
  test('Doppelklick auf eine Lineatur öffnet keinen Texteditor', async ({ page }) => {
    await insertTool(page, 'Lineatur');
    await page.locator('.item-linedText').dblclick();
    await expect(page.locator('.ProseMirror')).toHaveCount(0);
  });

  test('Text fährt beim Ziehen der Lineatur mit', async ({ page }) => {
    await insertTool(page, 'Lineatur');
    await setShape(page, 'X', 10);
    await setShape(page, 'Y', 60);
    await setShape(page, 'Höhe', 48);
    await page.locator('.sheet.is-active .sheet-content').click({ position: { x: 5, y: 5 } });
    await insertTool(page, 'Text');
    await expect(page.locator('.ProseMirror')).toBeFocused();
    await page.keyboard.type('Haus');
    await page.keyboard.press('Escape');
    await page.locator('.item-text').click();
    await setShape(page, 'X', 30);
    await setShape(page, 'Y', 62);
    const before = await readShape(page);
    await page.locator('.sheet.is-active .sheet-content').click({ position: { x: 5, y: 5 } });

    // Die Lineatur am linken Ende greifen (dort liegt kein Text; rechts verdecken auf
    // Tablets Bedienleisten das Blatt) und 20 mm nach unten ziehen.
    const lined = (await page.locator('.item-linedText').boundingBox())!;
    const grab = { x: lined.x + 6, y: lined.y + lined.height / 2 };
    await page.mouse.move(grab.x, grab.y);
    await page.mouse.down();
    await page.mouse.move(grab.x, grab.y + 20 * PX_PER_MM, { steps: 8 });
    await page.mouse.up();

    await page.locator('.item-text').click();
    const after = await readShape(page);
    expect(after.y - before.y).toBeCloseTo(20, 0);
    expect(after.x).toBeCloseTo(before.x, 0);
  });

  test('eingerasteter Text fährt mit, auch wenn er unten über die Lineatur hinausragt', async ({
    page,
  }) => {
    await insertTool(page, 'Lineatur');
    await setShape(page, 'X', 10);
    await setShape(page, 'Y', 60);
    await setShape(page, 'Breite', 170);
    await setShape(page, 'Höhe', 24);
    await page.locator('.sheet.is-active .sheet-content').click({ position: { x: 5, y: 5 } });
    await insertTool(page, 'Text');
    await expect(page.locator('.ProseMirror')).toBeFocused();
    for (const [index, word] of ['Haus', 'Maus', 'Baum', 'Raum', 'Zaun'].entries()) {
      if (index > 0) await page.keyboard.press('Enter');
      await page.keyboard.type(word);
    }
    await page.keyboard.press('Escape');
    await page.locator('.item-text').first().click();
    await setShape(page, 'X', 30);
    await setShape(page, 'Y', 10);
    // Auf die Lineatur ziehen: Schrift und Zeilenabstand passen sich an.
    await dragBy(page, 1, 0, 52);
    const before = await readShape(page);
    expect(before.y + before.height).toBeGreaterThan(60 + 24 + 3);
    await page.locator('.sheet.is-active .sheet-content').click({ position: { x: 5, y: 5 } });

    const lined = (await page.locator('.item-linedText').boundingBox())!;
    const grab = { x: lined.x + 6, y: lined.y + lined.height / 2 };
    await page.mouse.move(grab.x, grab.y);
    await page.mouse.down();
    await page.mouse.move(grab.x, grab.y + 20 * PX_PER_MM, { steps: 8 });
    await page.mouse.up();

    await page.locator('.item-text').click({ position: { x: 20, y: 5 } });
    const after = await readShape(page);
    expect(after.y - before.y).toBeCloseTo(20, 0);
  });

  test('rastet beim Ziehen mit der Lineatur ein, nicht mit dem Text darauf', async ({ page }) => {
    // Altes Blatt: Der umgewandelte Text ragt etwas über die Oberkante der Lineatur.
    const id = await createDocumentViaApi(
      page,
      testDocument([
        {
          id: 'zeile',
          type: 'linedText',
          x: 10,
          y: 12,
          width: 160,
          height: 36,
          rotation: 0,
          locked: false,
          grade: 1,
          lineHeightPercent: 100,
          ratio: '1:2:1',
          highlightMainRow: false,
          content: {
            type: 'doc',
            content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Mama' }] }],
          },
          effects: [],
        },
      ]),
    );
    await page.evaluate((value) => localStorage.setItem('abgen.lastDocument', value), id);
    await page.goto('/');
    await expect(page.locator('[data-item-id="zeile-text"]')).toContainText('Mama');
    const textTop = await page.locator('[data-item-id="zeile-text"]').boundingBox();
    const linedBox = (await page.locator('[data-item-id="zeile"]').boundingBox())!;
    expect(textTop!.y).toBeLessThan(linedBox.y);

    // Lineatur 11 mm nach oben ziehen: Ihre Oberkante landet 1 mm unter dem Rand
    // und rastet dort ein (der Text darüber darf das Einrasten nicht bestimmen).
    const grab = { x: linedBox.x + 6, y: linedBox.y + linedBox.height / 2 };
    await page.mouse.move(grab.x, grab.y);
    await page.mouse.down();
    await page.mouse.move(grab.x, grab.y - 11 * PX_PER_MM, { steps: 8 });
    await page.mouse.up();
    // Die Lineatur bleibt nach dem Ziehen ausgewählt (der Text liegt über ihr).
    await expect(page.locator('.properties')).toContainText('Lineatur');
    expect((await readShape(page)).y).toBeCloseTo(0, 1);
  });

  test('wandelt ein altes Blatt mit Lineatur-Text um', async ({ page }) => {
    const document = testDocument([
      {
        id: 'alt',
        type: 'linedText',
        x: 0,
        y: 40,
        width: 170,
        height: 36,
        rotation: 0,
        locked: false,
        grade: 1,
        lineHeightPercent: 100,
        ratio: '1:1:1',
        highlightMainRow: false,
        content: {
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Mama' }] }],
        },
        effects: [],
      },
    ]);
    const id = await createDocumentViaApi(page, document);
    await page.evaluate((value) => localStorage.setItem('abgen.lastDocument', value), id);
    await page.goto('/');
    await expect(page.locator('[data-item-id="alt-text"]')).toContainText('Mama');
    await expect(page.getByRole('button', { name: 'Rückgängig', exact: true })).toBeDisabled();

    // Grundlinie der Schrift auf einer Grundlinie der Lineatur (1:1:1 → dritte Linie je Zeile).
    const gap = await page.evaluate(() => {
      const paragraph = document.querySelector('[data-item-id="alt-text"] .ab-paragraph')!;
      const probe = document.createElement('span');
      probe.style.cssText = 'display:inline-block;width:0;height:0';
      paragraph.prepend(probe);
      const top = probe.getBoundingClientRect().top;
      probe.remove();
      const lines = [...document.querySelectorAll('[data-item-id="alt"] svg line')]
        .filter((_, index) => index % 4 === 2)
        .map((line) => line.getBoundingClientRect().top + line.getBoundingClientRect().height / 2);
      return Math.min(...lines.map((line) => Math.abs(line - top)));
    });
    expect(gap).toBeLessThan(0.4 * PX_PER_MM);

    // Die eingemessene Lage wird gespeichert – auch der Druck hat sie dann.
    await expect(page.getByTestId('save-state')).toHaveText(/Gespeichert/, { timeout: 15_000 });
    const stored = await page.request.get(`/api/documents/${id}`, { headers: API_HEADERS });
    const body = (await stored.json()) as {
      document: { pages: { items: { id: string; pendingLineatureFit?: boolean }[] }[] };
    };
    const text = body.document.pages[0]!.items.find((item) => item.id === 'alt-text')!;
    expect(text.pendingLineatureFit).toBeUndefined();
  });
});

test.describe('Bilder hineinziehen und einfügen', () => {
  /** Bilddatei im Browser bauen und als Ziehen-und-Ablegen bzw. Einfügen auslösen. */
  async function sendImage(
    page: Page,
    how: 'drop' | 'paste',
    names: string[],
    at?: { x: number; y: number },
    png: Buffer = TEST_PNG,
    type = 'image/png',
  ) {
    await page.evaluate(
      ({ how, names, base64, at, type }) => {
        const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
        const data = new DataTransfer();
        for (const name of names) data.items.add(new File([bytes], name, { type }));
        if (how === 'paste') {
          window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data }));
          return;
        }
        const target = document.querySelector('.sheet.is-active .sheet-content')!;
        const box = target.getBoundingClientRect();
        const point = { clientX: box.left + at!.x, clientY: box.top + at!.y };
        target.dispatchEvent(
          new DragEvent('dragover', {
            dataTransfer: data,
            bubbles: true,
            cancelable: true,
            ...point,
          }),
        );
        target.dispatchEvent(
          new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true, ...point }),
        );
      },
      { how, names, base64: png.toString('base64'), at, type },
    );
  }

  test('ein hineingezogenes Bild fragt die Lizenz ab und landet an der Ablegestelle', async ({
    page,
  }) => {
    await sendImage(page, 'drop', ['apfel.png'], { x: 60 * PX_PER_MM, y: 50 * PX_PER_MM });
    const dialog = page.getByRole('dialog', { name: 'Bild einfügen' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Name', { exact: true })).toHaveValue('apfel');
    await expect(dialog.getByRole('img', { name: 'Vorschau' })).toBeVisible();
    await dialog.getByLabel(/^Urheber/).fill('Testlehrkraft');
    await dialog.getByRole('button', { name: 'Einfügen' }).click();
    await expect(page.locator('.item-image')).toHaveCount(1);
    const shape = await readShape(page);
    expect(shape.x + shape.width / 2).toBeCloseTo(60, 0);
    expect(shape.y + shape.height / 2).toBeCloseTo(50, 0);
  });

  test('ein Bild auf dem Blatt lässt sich verschieben, ohne Dialog und ohne Kopie', async ({
    page,
  }) => {
    await sendImage(page, 'drop', ['apfel.png'], { x: 40 * PX_PER_MM, y: 40 * PX_PER_MM });
    const dialog = page.getByRole('dialog', { name: 'Bild einfügen' });
    await dialog.getByLabel(/^Urheber/).fill('Testlehrkraft');
    await dialog.getByRole('button', { name: 'Einfügen' }).click();
    await expect(page.locator('.item-image')).toHaveCount(1);
    await expect(page.locator('.item-image img')).toBeVisible();
    const before = await readShape(page);

    // Echte Browser beginnen beim Ziehen eines Bildes ihr eigenes Ziehen-und-Ablegen
    // mit der Bilddatei; der Editor hielte das Bild dann für hineingezogen. Er muss
    // diesen Start unterbinden (Playwrights Maus löst ihn nicht selbst aus).
    const nativeDragBlocked = await page.locator('.item-image img').evaluate((img) => {
      const event = new DragEvent('dragstart', { bubbles: true, cancelable: true });
      img.dispatchEvent(event);
      return event.defaultPrevented;
    });
    expect(nativeDragBlocked).toBe(true);

    // Mit der Maus am Bild selbst greifen und 30 mm nach rechts ziehen.
    const image = (await page.locator('.item-image img').boundingBox())!;
    const from = { x: image.x + image.width / 2, y: image.y + image.height / 2 };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 30 * PX_PER_MM, from.y, { steps: 10 });
    await page.mouse.up();

    await expect(dialog).toBeHidden();
    await expect(page.locator('.item-image')).toHaveCount(1);
    expect((await readShape(page)).x).toBeCloseTo(before.x + 30, 0);
  });

  test('Bild bearbeiten: zuschneiden, drehen und übernehmen – ein Rückgängig-Schritt', async ({
    page,
  }) => {
    await sendImage(
      page,
      'drop',
      ['apfel.png'],
      { x: 60 * PX_PER_MM, y: 60 * PX_PER_MM },
      PHOTO_PNG,
    );
    const upload = page.getByRole('dialog', { name: 'Bild einfügen' });
    await upload.getByLabel(/^Urheber/).fill('Testlehrkraft');
    await upload.getByRole('button', { name: 'Einfügen' }).click();
    await expect(page.locator('.item-image img')).toBeVisible();
    const before = await readShape(page);

    await page.locator('.item-image').dblclick();
    const editor = page.getByRole('dialog', { name: 'Bild bearbeiten' });
    await expect(editor.getByRole('img', { name: 'Vorschau des Bildes' })).toBeVisible();
    await editor.getByRole('button', { name: 'Zuschneiden' }).click();
    await editor.getByRole('button', { name: '16:9' }).click();
    await expect(editor.getByTestId('zuschnitt')).toBeVisible();
    await editor.getByRole('button', { name: 'Zuschnitt übernehmen' }).click();
    await editor.getByRole('button', { name: /Rechts drehen/ }).click();
    await editor.getByRole('button', { name: 'Arbeitsblatt' }).click();
    await editor.getByRole('button', { name: 'Übernehmen' }).click();
    await expect(editor).toBeHidden();

    // Querformat-Ausschnitt, dann hochkant gedreht: Das Feld ist jetzt höher als breit.
    await expect
      .poll(async () => (await readShape(page)).height)
      .toBeGreaterThan(before.width * 1.5);
    expect((await readShape(page)).width).toBeCloseTo(before.width, 0);
    await expect(page.locator('.properties')).toContainText('apfel (bearbeitet)');

    await page.keyboard.press('Control+z');
    await expect.poll(async () => (await readShape(page)).height).toBeCloseTo(before.height, 0);
    await expect(page.locator('.properties')).not.toContainText('(bearbeitet)');
  });

  test('ein SVG-Symbol lässt sich bearbeiten und bleibt durchsichtig', async ({ page }) => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 10"><circle cx="5" cy="5" r="4" fill="#c00"/></svg>',
    );
    await sendImage(
      page,
      'drop',
      ['kreis.svg'],
      { x: 60 * PX_PER_MM, y: 60 * PX_PER_MM },
      svg,
      'image/svg+xml',
    );
    const upload = page.getByRole('dialog', { name: 'Bild einfügen' });
    await upload.getByLabel(/^Urheber/).fill('Testlehrkraft');
    await upload.getByRole('button', { name: 'Einfügen' }).click();
    await expect(page.locator('.item-image img')).toBeVisible();

    await page.locator('.item-image').dblclick();
    const editor = page.getByRole('dialog', { name: 'Bild bearbeiten' });
    await expect(editor.getByRole('img', { name: 'Vorschau des Bildes' })).toBeVisible();
    const uploaded = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/assets') && response.request().method() === 'POST',
    );
    await editor.getByRole('button', { name: 'Schwarzweiß' }).click();
    await editor.getByRole('button', { name: 'Übernehmen' }).click();
    const { asset } = (await (await uploaded).json()) as { asset: { mime: string } };
    expect(asset.mime).toBe('image/png');
    await expect(page.locator('.properties')).toContainText('kreis (bearbeitet)');
  });

  test('ein gesperrtes Bild öffnet keinen Bildeditor', async ({ page }) => {
    await sendImage(page, 'drop', ['apfel.png'], { x: 60 * PX_PER_MM, y: 60 * PX_PER_MM });
    const upload = page.getByRole('dialog', { name: 'Bild einfügen' });
    await upload.getByLabel(/^Urheber/).fill('Testlehrkraft');
    await upload.getByRole('button', { name: 'Einfügen' }).click();
    await expect(page.locator('.item-image img')).toBeVisible();
    await expect(
      page.locator('.properties').getByRole('button', { name: 'Bild bearbeiten …' }),
    ).toBeEnabled();
    await page.keyboard.press('Control+l');
    await expect(page.locator('.properties').getByLabel('Gesperrt')).toBeChecked();
    await expect(
      page.locator('.properties').getByRole('button', { name: 'Bild bearbeiten …' }),
    ).toHaveCount(0);
    await page.locator('.item-image').dblclick();
    await expect(page.getByRole('dialog', { name: 'Bild bearbeiten' })).toHaveCount(0);
  });

  test('Strg+V mit Bildern fügt alle mit gemeinsamer Lizenz ein und merkt sich den Urheber', async ({
    page,
  }) => {
    await sendImage(page, 'paste', ['eins.png', 'zwei.png']);
    const dialog = page.getByRole('dialog', { name: 'Bild einfügen' });
    await expect(dialog).toContainText('2 Bilder');
    await dialog.getByLabel(/^Urheber/).fill('Frau Beispiel');
    await dialog.getByRole('button', { name: 'Einfügen' }).click();
    await expect(page.locator('.item-image')).toHaveCount(2);

    // Beim nächsten Bild steht der Urheber schon da.
    await sendImage(page, 'paste', ['drei.png']);
    await expect(dialog.getByLabel(/^Urheber/)).toHaveValue('Frau Beispiel');
    await dialog.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(page.locator('.item-image')).toHaveCount(2);
  });
});

test.describe('Bildsuche in Sammlungen', () => {
  test('sucht in ARASAAC, zeigt Vorschauen über den eigenen Server und fügt das Bild ein', async ({
    page,
  }) => {
    const asset = await uploadTestImage(page, 'Hund');
    const external: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (!['127.0.0.1', 'localhost'].includes(url.hostname)) external.push(request.url());
    });
    await page.route('**/api/images/search?*', (route) =>
      route.fulfill({
        json: {
          items: [
            {
              id: '7202',
              title: 'Hund',
              thumb: 'https://static.arasaac.org/pictograms/7202/7202_300.png',
              full: 'https://static.arasaac.org/pictograms/7202/7202_500.png',
            },
          ],
          page: 1,
          more: false,
        },
      }),
    );
    await page.route('**/api/images/preview?*', (route) =>
      route.fulfill({ body: TEST_PNG, contentType: 'image/png' }),
    );
    let imported: Record<string, unknown> | null = null;
    await page.route('**/api/images/import', async (route) => {
      imported = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({ status: 201, json: { asset } });
    });

    await insertFromToolbar(page, 'Bild');
    const dialog = page.getByRole('dialog', { name: 'Bild einfügen' });
    await dialog.getByRole('tab', { name: 'ARASAAC' }).click();
    await expect(dialog).toContainText('CC BY-NC-SA 4.0');
    await dialog.getByLabel('In ARASAAC suchen').fill('Hund');
    await dialog.getByRole('button', { name: 'Suchen' }).click();
    const tile = dialog.getByRole('button', { name: 'Hund' });
    await expect(tile.locator('img')).toHaveAttribute('src', /^\/api\/images\/preview\?/);
    await tile.click();

    await expect(page.locator('.item-image')).toHaveCount(1);
    await expect(dialog).toBeHidden();
    expect(imported).toMatchObject({
      source: 'arasaac',
      id: '7202',
      url: 'https://static.arasaac.org/pictograms/7202/7202_500.png',
    });
    expect(external).toEqual([]);
  });

  test('bietet BildWort und die Schulgalerie an', async ({ page }) => {
    await insertFromToolbar(page, 'Bild');
    const dialog = page.getByRole('dialog', { name: 'Bild einfügen' });
    await dialog.getByRole('tab', { name: 'BildWort' }).click();
    await expect(dialog).toContainText('symbole.urff.app');
    await dialog.getByRole('tab', { name: 'Schulgalerie' }).click();
    await expect(dialog).toContainText('gemeinfrei');
    await dialog.getByRole('tab', { name: 'Hochladen' }).click();
    await expect(dialog.getByLabel('Bilddatei (PNG, JPG, SVG, WebP)')).toBeVisible();
  });
});

test.describe('Bilder vom Smartphone', () => {
  test('ein Foto vom Smartphone kommt im Dialog an und wird eingefügt', async ({
    page,
    browser,
  }) => {
    await insertFromToolbar(page, 'Bild');
    const dialog = page.getByRole('dialog', { name: 'Bild einfügen' });
    const phone = dialog.getByRole('group', { name: 'Vom Smartphone' });
    await expect(phone.getByRole('img', { name: /QR-Code/ })).toBeVisible();
    const link = await phone.getByRole('link').getAttribute('href');
    expect(link).toMatch(/\/handy\/[\w-]{32}$/);

    // Das Smartphone: ohne Anmeldung, eigener Browser.
    const handy = await browser.newContext();
    const mobile = await handy.newPage();
    await mobile.goto(link!);
    await expect(mobile.getByRole('heading', { name: 'Fotos an abgen senden' })).toBeVisible();
    await mobile.getByLabel('Foto aufnehmen oder auswählen').setInputFiles({
      name: 'tafel.png',
      mimeType: 'image/png',
      buffer: PHOTO_PNG,
    });
    await expect(mobile.getByRole('status')).toContainText('1 Bild gesendet');
    await handy.close();

    // Am Rechner: Das Foto steht zum Einfügen bereit, Lizenz „eigenes Werk“ vorbelegt.
    await expect(dialog.getByRole('img', { name: 'Vorschau' })).toBeVisible({ timeout: 10_000 });
    await expect(dialog.getByLabel('Lizenz')).toHaveValue('own');
    await dialog.getByLabel(/^Urheber/).fill('Testlehrkraft');
    await dialog.getByRole('button', { name: 'Einfügen' }).click();
    await expect(page.locator('.item-image')).toHaveCount(1);
  });

  test('der Smartphone-Link bleibt beim Wechsel der Reiter derselbe', async ({ page }) => {
    await insertFromToolbar(page, 'Bild');
    const dialog = page.getByRole('dialog', { name: 'Bild einfügen' });
    const link = dialog.getByRole('group', { name: 'Vom Smartphone' }).getByRole('link');
    const first = await link.getAttribute('href');
    expect(first).toMatch(/\/handy\//);
    await dialog.getByRole('tab', { name: 'ARASAAC' }).click();
    await dialog.getByRole('tab', { name: 'Hochladen' }).click();
    await expect(link).toHaveAttribute('href', first!);
  });

  test('ein abgelaufener Link sagt das auf dem Smartphone', async ({ browser }) => {
    const handy = await browser.newContext();
    const mobile = await handy.newPage();
    await mobile.goto(`/handy/${'x'.repeat(32)}`);
    await expect(mobile.getByRole('alert')).toContainText('Dieser Link ist abgelaufen');
    await handy.close();
  });
});

test.describe('2.2 Sprechblase', () => {
  test('wird eingefügt und die Spitze verschoben', async ({ page }) => {
    await insertTool(page, 'Sprechblase');
    await expect(page.locator('.item-bubble svg')).toHaveCount(1);
    await page.locator('.properties').getByLabel('Spitze X in mm').fill('30');
    await page.locator('.properties').getByLabel('Spitze X in mm').blur();
    await expect(page.locator('.item-bubble svg path').first()).toHaveAttribute('d', /L 30 /);
  });

  test('verschiebt die Spitze mit dem Anfasser', async ({ page }) => {
    await insertTool(page, 'Sprechblase');
    await setShape(page, 'X', 20);
    await setShape(page, 'Y', 20);
    const handle = page.getByRole('button', { name: 'Spitze der Sprechblase verschieben' });
    const box = (await handle.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 20 * PX_PER_MM, box.y + box.height / 2, {
      steps: 6,
    });
    await page.mouse.up();
    const tail = await page.locator('.properties').getByLabel('Spitze X in mm').inputValue();
    expect(Number.parseFloat(tail.replace(',', '.'))).toBeCloseTo(31, 0);
  });

  test('wird zur Gedankenwolke', async ({ page }) => {
    await insertTool(page, 'Sprechblase');
    await chooseProperty(page.locator('.properties'), 'Blase', 'thought');
    await expect(page.locator('.item-bubble svg ellipse')).toHaveCount(1);
    await expect(page.locator('.item-bubble svg circle')).toHaveCount(3);
  });
});

test.describe('2.7 Lineatur', () => {
  test('zeichnet vier Linien je Zeile in Klasse 1, seitlich geschlossen', async ({ page }) => {
    await insertTool(page, 'Lineatur');
    await setShape(page, 'Höhe', 12);
    // Vier waagrechte Linien und zwei seitliche Striche.
    await expect(page.locator('.item-linedText svg line')).toHaveCount(6);
  });

  test('zeichnet in Klasse 4 nur die Grundlinie', async ({ page }) => {
    await insertTool(page, 'Lineatur');
    await setShape(page, 'Höhe', 6);
    await chooseProperty(page, 'Klassenstufe', '4');
    await expect(page.locator('.item-linedText svg line')).toHaveCount(1);
  });

  test('zeigt das Schreiblernhaus und färbt die Hauptzeile', async ({ page }) => {
    await insertTool(page, 'Lineatur');
    await setShape(page, 'Höhe', 12);
    await chooseProperty(page, 'Schreiblernhaus', 'both');
    // Je Haus ein rotes Dach.
    await expect(page.locator('.item-linedText svg path[fill="#f07167"]')).toHaveCount(2);
    await page.getByText('Hauptzeile hervorheben', { exact: true }).click();
    await expect(page.locator('.item-linedText svg rect')).not.toHaveCount(0);
  });

  test('Schwungübung: Vorlage und Nachspurmuster je Zeile, Fortsetzen ohne Nachspuren', async ({
    page,
  }) => {
    await insertTool(page, 'Lineatur');
    await setShape(page, 'Höhe', 48);
    await chooseProperty(page, 'Schwungübung', 'garland');
    await expect(page.locator('.item-linedText .ab-swing-model')).toHaveCount(3);
    await expect(page.locator('.item-linedText .ab-swing-trace')).toHaveCount(3);
    await chooseProperty(page, 'Vorgabe', 'continue');
    await expect(page.locator('.item-linedText .ab-swing-trace')).toHaveCount(0);
  });

  test('streckt die Lineatur', async ({ page }) => {
    await insertTool(page, 'Lineatur');
    await setShape(page, 'Höhe', 48);
    // Klasse 1: 12 mm Zeile + 6 mm Abstand → 3 Zeilen à 6 Linien.
    await expect(page.locator('.item-linedText svg line')).toHaveCount(18);
    await page.locator('.properties').getByLabel('Lineaturhöhe in %').fill('200');
    await page.locator('.properties').getByLabel('Lineaturhöhe in %').blur();
    // 24 mm Zeile + 6 mm Abstand → 1 Zeile.
    await expect(page.locator('.item-linedText svg line')).toHaveCount(6);
  });

  test('macht die Lineatur kleiner, auch Taste für Taste getippt', async ({ page }) => {
    await insertTool(page, 'Lineatur');
    await setShape(page, 'Höhe', 48);
    const field = page.locator('.properties').getByLabel('Lineaturhöhe in %');
    await field.click();
    await field.press('ControlOrMeta+a');
    await field.pressSequentially('50');
    await field.press('Enter');
    // 6 mm Zeile + 6 mm Abstand → 4 Zeilen à 6 Linien.
    await expect(page.locator('.item-linedText svg line')).toHaveCount(24);
    await expect(field).toHaveValue('50');
    // Unter 50 % wird beim Verlassen auf 50 % begrenzt, und das Feld zeigt es.
    await field.fill('20');
    await field.blur();
    await expect(field).toHaveValue('50');
    await page.keyboard.press('Escape');
    await page.locator('.item-linedText').first().click();
    await expect(field).toHaveValue('50');
  });
});

test.describe('2.8 Karofeld', () => {
  test('zeichnet Kästchen und wechselt die Darstellung', async ({ page }) => {
    await insertTool(page, 'Karofeld');
    await expect(page.locator('.item-grid svg rect')).toHaveCount(18);
    await chooseProperty(page, 'Darstellung', 'circles');
    await expect(page.locator('.item-grid svg circle')).toHaveCount(18);
    await chooseProperty(page, 'Darstellung', 'iso');
    await expect(page.locator('.item-grid svg line')).not.toHaveCount(0);
  });

  test('schreibt ein Zeichen je Kästchen', async ({ page }) => {
    await insertTool(page, 'Karofeld');
    await page.getByLabel('Zeichen (ein Zeichen je Kästchen, je Zeile)').fill('12+3\n 45');
    await expect(page.locator('.item-grid svg text')).toHaveCount(6);
    await expect(page.locator('.item-grid svg text').first()).toHaveText('1');
  });

  test('tippt Zahlen direkt ins Kästchen', async ({ page }) => {
    await insertTool(page, 'Karofeld');
    await page.locator('.grid-cell-hit[data-cell="0:0"]').click();
    await page.keyboard.type('12+3');
    const texts = page.locator('.item-grid svg text');
    await expect(texts).toHaveText(['1', '2', '+', '3']);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.type('4');
    await expect(texts).toHaveCount(5);
    await page.keyboard.press('Backspace');
    await expect(texts).toHaveCount(4);
    await page.keyboard.press('Control+z');
    await expect(texts).toHaveCount(5);
    // Entf wirkt im Kästchen, nicht auf das ganze Feld.
    await page.keyboard.press('Delete');
    await expect(texts).toHaveCount(4);
    await expect(page.locator('.item-grid')).toHaveCount(1);
    await expect(page.getByLabel('Zeichen (ein Zeichen je Kästchen, je Zeile)')).toHaveValue(
      '12+3',
    );
  });

  test('setzt Punkte mit einem Klick ins Kästchen', async ({ page }) => {
    await insertTool(page, 'Karofeld');
    await page
      .getByRole('region', { name: 'Feld-Karte' })
      .getByRole('button', { name: 'Ausmalen' })
      .click();
    const cell = page.locator('.grid-cell-hit[data-cell="0:1"]');
    await cell.click();
    await expect(page.locator('.item-grid svg rect[fill="#1f5fbf"]')).toHaveCount(1);
    await cell.click();
    // Zweiter Klick: durchgestrichen
    await expect(page.locator('.item-grid svg g line')).toHaveCount(2);
    await cell.click();
    await expect(page.locator('.item-grid svg g line')).toHaveCount(0);
  });

  test('zeichnet Lösungsstrich und dicken Rand', async ({ page }) => {
    await insertTool(page, 'Karofeld');
    await page.getByText('Dicker Außenrand', { exact: true }).click();
    await chooseProperty(page, 'Lösungsstrich', 'double');
    await expect(page.locator('.item-grid svg line')).toHaveCount(2);
  });
});

test.describe('2.3 Formen', () => {
  test('fügt verschiedene Formen ein', async ({ page }) => {
    await insertTool(page, 'Form');
    await expect(page.locator('.item-shape svg rect')).toHaveCount(1);
    await chooseProperty(page.locator('.properties'), 'Form', 'star');
    await expect(page.locator('.item-shape svg polygon')).toHaveCount(1);
    await page.getByLabel('Spitzen').fill('6');
    await page.getByLabel('Spitzen').blur();
    await expect(page.locator('.item-shape svg polygon')).toHaveAttribute('points', /(\d|\.)+,/);
  });

  test('setzt Linienstil und Füllung', async ({ page }) => {
    await insertTool(page, 'Form');
    await chooseProperty(page, 'Linienart', 'dashed');
    await expect(page.locator('.item-shape svg rect')).toHaveAttribute('stroke-dasharray', /.+/);
    await chooseProperty(page, 'Füllung', 'solid');
    await expect(page.locator('.item-shape svg rect')).toHaveAttribute('fill', '#e8ecf4');
    await chooseProperty(page, 'Füllung', 'pattern');
    await expect(page.locator('.item-shape svg pattern')).toHaveCount(1);
  });

  test('zeichnet den Bruchkreis mit gefüllten Segmenten', async ({ page }) => {
    await insertTool(page, 'Form');
    await chooseProperty(page.locator('.properties'), 'Form', 'fractionCircle');
    await page.getByLabel('Segmente').fill('8');
    await page.getByLabel('Segmente').blur();
    // Die Segmente liegen direkt im SVG; Pfade in <defs> gehören zu den Markern.
    await expect(page.locator('.item-shape svg > path')).toHaveCount(8);
  });
});

test.describe('2.5 Tabelle', () => {
  test('fügt Zeilen und Spalten hinzu', async ({ page }) => {
    await insertTool(page, 'Tabelle');
    await expect(page.locator('.item-table td')).toHaveCount(6);
    await page.getByRole('button', { name: '+ Zeile' }).click();
    await expect(page.locator('.item-table td')).toHaveCount(9);
    await page.getByRole('button', { name: '+ Spalte' }).click();
    await expect(page.locator('.item-table td')).toHaveCount(12);
    await page.getByRole('button', { name: '− Spalte' }).click();
    await expect(page.locator('.item-table td')).toHaveCount(9);
  });

  test('schreibt Text in eine Zelle und markiert Zellen', async ({ page }) => {
    await insertTool(page, 'Tabelle');
    const cell = page.locator('.table-cell-hit[data-cell="0:0"]');
    await cell.click();
    await expect(cell).toHaveClass(/is-marked/);
    await cell.dblclick();
    const editor = page.locator('.cell-editor .ProseMirror');
    await expect(editor).toBeVisible();
    await editor.click();
    await page.keyboard.type('Tier');
    await page.keyboard.press('Escape');
    await expect(page.locator('.item-table td').first()).toContainText('Tier');
  });

  test('färbt markierte Zellen und verbindet sie', async ({ page }) => {
    await insertTool(page, 'Tabelle');
    await page.locator('.table-cell-hit[data-cell="0:0"]').click();
    await page.locator('.table-cell-hit[data-cell="0:1"]').click({ modifiers: ['Shift'] });
    await chooseProperty(page.locator('.properties'), 'Hintergrund', '#fdf3d3');
    await expect(page.locator('.item-table td').first()).toHaveCSS(
      'background-color',
      'rgb(253, 243, 211)',
    );
    await page.getByRole('button', { name: 'Zellen verbinden' }).click();
    await expect(page.locator('.item-table td').first()).toHaveAttribute('colspan', '2');
  });

  test('verteilt Zeilen gleichmäßig', async ({ page }) => {
    await insertTool(page, 'Tabelle');
    await setShape(page, 'Höhe', 60);
    await page.getByRole('button', { name: 'Zeilen verteilen' }).click();
    const heights = await page
      .locator('.item-table tr')
      .evaluateAll((rows) => rows.map((row) => (row as HTMLElement).style.height));
    expect(new Set(heights).size).toBe(1);
    expect(heights[0]).toBe('30mm');
  });
});

test.describe('2.6 Nummerierung', () => {
  test('zählt fortlaufend und kennt Formate', async ({ page }) => {
    await insertTool(page, 'Nummer');
    await expect(page.locator('.item-numbering')).toHaveText('1.');
    await insertTool(page, 'Nummer');
    await setShape(page, 'Y', 40);
    await expect(page.locator('.item-numbering').nth(1)).toHaveText('2.');
    await chooseProperty(page, 'Darstellung', '(n)');
    await expect(page.locator('.item-numbering').nth(1)).toHaveText('(2)');
  });

  test('lässt sich manuell überschreiben', async ({ page }) => {
    await insertTool(page, 'Nummer');
    await page.getByText('Fortlaufend zählen', { exact: true }).click();
    await page.getByLabel('Text').fill('A)');
    await expect(page.locator('.item-numbering')).toHaveText('A)');
  });
});

test.describe('Werkzeugleiste', () => {
  test('fügt ein Feld per Drag & Drop ein', async ({ page }) => {
    await page
      .getByRole('navigation', { name: 'Federmäppchen' })
      .getByRole('button', { name: 'Schreiben' })
      .click();
    const tool = page.locator('.palette-tray').getByRole('button', { name: 'Text', exact: true });
    const sheet = page.locator('.sheet.is-active .sheet-content');
    await tool.dragTo(sheet, { targetPosition: { x: 60 * PX_PER_MM, y: 40 * PX_PER_MM } });
    await expect(page.locator('.item')).toHaveCount(1);
    // Das Feld liegt mittig unter der Ablegestelle (80 mm breit, 20 mm hoch).
    const shape = await readShape(page);
    expect(shape.x).toBeCloseTo(20, 0);
    expect(shape.y).toBeCloseTo(30, 0);
  });

  test('fügt per Klick ein', async ({ page }) => {
    await insertFromToolbar(page, 'Karofeld');
    await expect(page.locator('.item-grid')).toHaveCount(1);
  });
});

test.describe('2.9 Seitenrahmen', () => {
  test('legt einen Rahmen an und zeigt ihn auf dem Blatt', async ({ page }) => {
    await runCommand(page, 'Seitenrahmen');
    const dialog = page.getByRole('dialog', { name: 'Seitenrahmen' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Neuer Rahmen' }).click();

    await expect(page.locator('.ab-frame-field')).toHaveCount(2);
    await dialog.getByLabel('Aufgabenblöcke').fill('3');
    await dialog.getByLabel('Aufgabenblöcke').blur();
    await expect(page.locator('.ab-frame-block-rule')).toHaveCount(2);

    await dialog.getByText('Punktespalte', { exact: true }).click();
    await expect(page.locator('.ab-frame-points')).toHaveCount(1);

    await dialog.getByLabel('Baustein in Kopfzeile').selectOption('title');
    await expect(page.locator('.ab-frame-title')).toHaveCount(1);

    await dialog.getByRole('button', { name: 'Schließen' }).click();
    await expect(dialog).toBeHidden();
  });

  test('wendet den Rahmen auf alle Seiten an', async ({ page }) => {
    await openPages(page);
    await page.getByRole('button', { name: 'Neue Seite' }).click();
    await runCommand(page, 'Seitenrahmen');
    const dialog = page.getByRole('dialog', { name: 'Seitenrahmen' });
    await dialog.getByRole('button', { name: 'Neuer Rahmen' }).click();
    await dialog.getByRole('button', { name: 'Auf alle Seiten' }).click();
    await expect(page.locator('.ab-frame')).toHaveCount(2);
  });
});

test.describe('2.10 Seiteneinrichtung', () => {
  test('ändert Format, Ausrichtung und Ränder', async ({ page }) => {
    await runCommand(page, 'Seiteneinrichtung');
    const dialog = page.getByRole('dialog', { name: 'Seiteneinrichtung' });
    await expect(dialog).toBeVisible();

    await chooseProperty(dialog, 'Format', 'A5');
    const sheet = page.getByTestId('seite-1');
    expect((await sheet.boundingBox())!.width).toBeCloseTo((148 / 25.4) * 96, 0);

    await chooseProperty(dialog, 'Ausrichtung', 'landscape');
    expect((await sheet.boundingBox())!.width).toBeCloseTo((210 / 25.4) * 96, 0);

    await dialog.getByLabel('Oben in mm').fill('25');
    await dialog.getByLabel('Oben in mm').blur();
    const content = await page.locator('.sheet.is-active .sheet-content').boundingBox();
    const sheetBox = await sheet.boundingBox();
    expect(content!.y - sheetBox!.y).toBeCloseTo((25 / 25.4) * 96, 0);
  });

  test('schaltet Stellenwertfarben ein', async ({ page }) => {
    await runCommand(page, 'Seiteneinrichtung');
    const dialog = page.getByRole('dialog', { name: 'Seiteneinrichtung' });
    await dialog.getByText('Stellenwertfarben verwenden', { exact: true }).click();
    await expect(dialog.getByRole('radiogroup', { name: 'Einer', exact: true })).toBeVisible();
    await expect(dialog.getByRole('radiogroup', { name: 'Tausender', exact: true })).toBeVisible();
  });
});

test.describe('2.11 Hinweise für Lehrkräfte', () => {
  test('speichert den Hinweis und druckt ihn nicht', async ({ page }) => {
    await openPageNote(page);
    const note = page.getByLabel('Hinweis für Lehrkräfte');
    await note.fill('Mit der Klasse zuerst mündlich üben.');
    await expect(note).toHaveValue('Mit der Klasse zuerst mündlich üben.');
    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
    await page.reload();
    await openPageNote(page);
    await expect(page.getByLabel('Hinweis für Lehrkräfte')).toHaveValue(
      'Mit der Klasse zuerst mündlich üben.',
    );
    // Auf dem Blatt steht der Hinweis nicht.
    await expect(page.locator('.sheet')).not.toContainText('mündlich');
  });
});

test.describe('Rechtschreibprüfung', () => {
  test('markiert unbekannte Wörter und schlägt Wörter vor', async ({ page }) => {
    await insertTool(page, 'Text');
    await page.locator('.item').first().dblclick();
    await page.locator('.ProseMirror').click();
    await page.keyboard.type('Die Maus lauft schnel');
    // Das Wörterbuch wird nachgeladen; die Markierung erscheint danach.
    await expect(page.locator('.ab-spell-error').first()).toBeVisible({ timeout: 20_000 });
    const falsch = await page.locator('.ab-spell-error').allTextContents();
    expect(falsch).toContain('schnel');

    await page.keyboard.press('Escape');
    await page.locator('.item').first().click();
    const panel = page.locator('.spellcheck-list');
    await expect(panel).toContainText('schnel');
    await panel.getByRole('button', { name: 'schnell', exact: true }).first().click();
    await expect(page.locator('.item-text')).toContainText('schnell');
  });

  test('nimmt eigene Wörter ins Wörterbuch auf', async ({ page }) => {
    await insertTool(page, 'Text');
    await page.locator('.item').first().dblclick();
    await page.locator('.ProseMirror').click();
    await page.keyboard.type('Gruschudru');
    await expect(page.locator('.ab-spell-error').first()).toBeVisible({ timeout: 20_000 });
    await page.keyboard.press('Escape');
    await page.locator('.item').first().click();
    await page
      .locator('.spellcheck-list')
      .getByRole('button', { name: 'ins Wörterbuch' })
      .first()
      .click();
    await expect(page.locator('.spellcheck-list li')).toHaveCount(0);
    await expect(page.locator('.properties')).toContainText('Keine unbekannten Wörter');
  });
});
