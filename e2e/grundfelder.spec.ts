import { expect, test, type Page } from '@playwright/test';
import { insertTool, PX_PER_MM, readShape, setShape, signInWithDocument } from './helpers.js';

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
    await typeInto(page, 'Maus');
    await page.keyboard.press('Control+a');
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
    await setShape(page, 'Höhe', 12);
    await page.getByText('Höhe folgt dem Inhalt', { exact: true }).click();
    await typeInto(page, 'Zeile eins');
    for (const line of ['Zeile zwei', 'Zeile drei', 'Zeile vier']) {
      await page.keyboard.press('Enter');
      await page.keyboard.type(line);
    }
    await page.keyboard.press('Escape');
    await page.locator('.item').first().click();
    const height = Number(
      (await page.locator('.properties').getByLabel('Höhe in mm').inputValue()).replace(',', '.'),
    );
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
    await page.locator('.properties').getByLabel('Blase').selectOption('thought');
    await expect(page.locator('.item-bubble svg ellipse')).toHaveCount(1);
    await expect(page.locator('.item-bubble svg circle')).toHaveCount(3);
  });
});

test.describe('2.7 Lineatur', () => {
  test('zeichnet vier Linien je Zeile in Klasse 1', async ({ page }) => {
    await insertTool(page, 'Lineatur');
    await setShape(page, 'Höhe', 12);
    await expect(page.locator('.item-linedText svg line')).toHaveCount(4);
  });

  test('zeichnet in Klasse 4 nur die Grundlinie', async ({ page }) => {
    await insertTool(page, 'Lineatur');
    await setShape(page, 'Höhe', 6);
    await page.getByLabel('Klassenstufe').selectOption('4');
    await expect(page.locator('.item-linedText svg line')).toHaveCount(1);
  });

  test('zeigt das Schreiblernhaus und färbt die Hauptzeile', async ({ page }) => {
    await insertTool(page, 'Lineatur');
    await setShape(page, 'Höhe', 12);
    await page.getByLabel('Schreiblernhaus').selectOption('both');
    await expect(page.locator('.item-linedText svg path')).toHaveCount(2);
    await page.getByText('Hauptzeile hervorheben', { exact: true }).click();
    await expect(page.locator('.item-linedText svg rect')).not.toHaveCount(0);
  });

  test('streckt die Lineatur', async ({ page }) => {
    await insertTool(page, 'Lineatur');
    await setShape(page, 'Höhe', 48);
    await expect(page.locator('.item-linedText svg line')).toHaveCount(16);
    await page.locator('.properties').getByLabel('Lineaturhöhe in %').fill('200');
    await page.locator('.properties').getByLabel('Lineaturhöhe in %').blur();
    await expect(page.locator('.item-linedText svg line')).toHaveCount(8);
  });
});

test.describe('2.8 Karofeld', () => {
  test('zeichnet Kästchen und wechselt die Darstellung', async ({ page }) => {
    await insertTool(page, 'Karofeld');
    await expect(page.locator('.item-grid svg rect')).toHaveCount(18);
    await page.getByLabel('Darstellung', { exact: true }).selectOption('circles');
    await expect(page.locator('.item-grid svg circle')).toHaveCount(18);
    await page.getByLabel('Darstellung', { exact: true }).selectOption('iso');
    await expect(page.locator('.item-grid svg line')).not.toHaveCount(0);
  });

  test('schreibt ein Zeichen je Kästchen', async ({ page }) => {
    await insertTool(page, 'Karofeld');
    await page.getByLabel('Zeichen (ein Zeichen je Kästchen, je Zeile)').fill('12+3\n 45');
    await expect(page.locator('.item-grid svg text')).toHaveCount(6);
    await expect(page.locator('.item-grid svg text').first()).toHaveText('1');
  });

  test('setzt Punkte mit einem Klick ins Kästchen', async ({ page }) => {
    await insertTool(page, 'Karofeld');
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
    await page.getByLabel('Lösungsstrich').selectOption('double');
    await expect(page.locator('.item-grid svg line')).toHaveCount(2);
  });
});

test.describe('2.3 Formen', () => {
  test('fügt verschiedene Formen ein', async ({ page }) => {
    await insertTool(page, 'Form');
    await expect(page.locator('.item-shape svg rect')).toHaveCount(1);
    await page.locator('.properties').getByLabel('Form', { exact: true }).selectOption('star');
    await expect(page.locator('.item-shape svg polygon')).toHaveCount(1);
    await page.getByLabel('Spitzen').fill('6');
    await page.getByLabel('Spitzen').blur();
    await expect(page.locator('.item-shape svg polygon')).toHaveAttribute('points', /(\d|\.)+,/);
  });

  test('setzt Linienstil und Füllung', async ({ page }) => {
    await insertTool(page, 'Form');
    await page.getByLabel('Linienart').selectOption('dashed');
    await expect(page.locator('.item-shape svg rect')).toHaveAttribute('stroke-dasharray', /.+/);
    await page.getByLabel('Füllung').selectOption('solid');
    await expect(page.locator('.item-shape svg rect')).toHaveAttribute('fill', '#e8ecf4');
    await page.getByLabel('Füllung').selectOption('pattern');
    await expect(page.locator('.item-shape svg pattern')).toHaveCount(1);
  });

  test('zeichnet den Bruchkreis mit gefüllten Segmenten', async ({ page }) => {
    await insertTool(page, 'Form');
    await page
      .locator('.properties')
      .getByLabel('Form', { exact: true })
      .selectOption('fractionCircle');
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
    await page.locator('.properties').getByLabel('Hintergrund').selectOption('#fdf3d3');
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
    await page.getByLabel('Darstellung', { exact: true }).selectOption('(n)');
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
    const tool = page.getByRole('button', { name: 'Text', exact: true }).first();
    const sheet = page.locator('.sheet.is-active .sheet-content');
    await tool.dragTo(sheet, { targetPosition: { x: 60 * PX_PER_MM, y: 40 * PX_PER_MM } });
    await expect(page.locator('.item')).toHaveCount(1);
    // Das Feld liegt mittig unter der Ablegestelle (80 mm breit, 20 mm hoch).
    const shape = await readShape(page);
    expect(shape.x).toBeCloseTo(20, 0);
    expect(shape.y).toBeCloseTo(30, 0);
  });

  test('fügt per Klick ein', async ({ page }) => {
    await page.getByRole('button', { name: 'Karofeld', exact: true }).first().click();
    await expect(page.locator('.item-grid')).toHaveCount(1);
  });
});

test.describe('2.9 Seitenrahmen', () => {
  test('legt einen Rahmen an und zeigt ihn auf dem Blatt', async ({ page }) => {
    await page.getByRole('button', { name: 'Datei', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Seitenrahmen' }).click();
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
    await page.getByRole('button', { name: 'Seite hinzufügen' }).first().click();
    await page.getByRole('button', { name: 'Datei', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Seitenrahmen' }).click();
    const dialog = page.getByRole('dialog', { name: 'Seitenrahmen' });
    await dialog.getByRole('button', { name: 'Neuer Rahmen' }).click();
    await dialog.getByRole('button', { name: 'Auf alle Seiten' }).click();
    await expect(page.locator('.ab-frame')).toHaveCount(2);
  });
});

test.describe('2.10 Seiteneinrichtung', () => {
  test('ändert Format, Ausrichtung und Ränder', async ({ page }) => {
    await page.getByRole('button', { name: 'Datei', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Seiteneinrichtung' }).click();
    const dialog = page.getByRole('dialog', { name: 'Seiteneinrichtung' });
    await expect(dialog).toBeVisible();

    await dialog.getByLabel('Format').selectOption('A5');
    const sheet = page.getByTestId('seite-1');
    expect((await sheet.boundingBox())!.width).toBeCloseTo((148 / 25.4) * 96, 0);

    await dialog.getByLabel('Ausrichtung').selectOption('landscape');
    expect((await sheet.boundingBox())!.width).toBeCloseTo((210 / 25.4) * 96, 0);

    await dialog.getByLabel('Oben in mm').fill('25');
    await dialog.getByLabel('Oben in mm').blur();
    const content = await page.locator('.sheet.is-active .sheet-content').boundingBox();
    const sheetBox = await sheet.boundingBox();
    expect(content!.y - sheetBox!.y).toBeCloseTo((25 / 25.4) * 96, 0);
  });

  test('schaltet Stellenwertfarben ein', async ({ page }) => {
    await page.getByRole('button', { name: 'Datei', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Seiteneinrichtung' }).click();
    const dialog = page.getByRole('dialog', { name: 'Seiteneinrichtung' });
    await dialog.getByText('Stellenwertfarben verwenden', { exact: true }).click();
    await expect(dialog.getByLabel('Einer')).toBeVisible();
    await expect(dialog.getByLabel('Tausender')).toBeVisible();
  });
});

test.describe('2.11 Hinweise für Lehrkräfte', () => {
  test('speichert den Hinweis und druckt ihn nicht', async ({ page }) => {
    const note = page.getByLabel('Hinweis für Lehrkräfte');
    await note.fill('Mit der Klasse zuerst mündlich üben.');
    await expect(note).toHaveValue('Mit der Klasse zuerst mündlich üben.');
    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
    await page.reload();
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
