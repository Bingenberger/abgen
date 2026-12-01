import { expect, test, type Page } from '@playwright/test';
import {
  clickPaletteTile,
  insertTool,
  openPages,
  settingsTab,
  signInWithDocument,
} from './helpers.js';

/** Üben: Druckstile, Auswahl nach Themen, Fehler der Übungen. */

test.describe('Stil der Übungen', () => {
  test('neues Blatt ist freundlich, Bunt umschalten und zurück', async ({ page }) => {
    await signInWithDocument(page);
    const sheet = page.getByTestId('seite-1');
    await expect(sheet).toHaveAttribute('data-task-style', 'friendly');
    await openPages(page, 'Blatt');
    const styles = page.getByRole('radiogroup', { name: 'Stil der Übungen' });
    await expect(styles.getByRole('radio')).toHaveText(['Klassisch', 'Freundlich', 'Bunt']);
    await expect(styles.getByRole('radio', { name: 'Freundlich' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await styles.getByRole('radio', { name: 'Bunt' }).click();
    await expect(sheet).toHaveAttribute('data-task-style', 'colorful');
    await page.keyboard.press('ControlOrMeta+z');
    await expect(sheet).toHaveAttribute('data-task-style', 'friendly');
  });
});

test.describe('Übungen im Federmäppchen', () => {
  test('Themen-Reiter, Kachel mit Vorschau fügt die Übung ein', async ({ page }) => {
    await signInWithDocument(page);
    await page
      .getByRole('navigation', { name: 'Federmäppchen' })
      .getByRole('button', { name: 'Üben' })
      .click();
    const tray = page.locator('.palette-tray');
    const topics = tray.getByRole('tablist', { name: 'Themen' });
    await expect(topics.getByRole('tab')).toHaveText([
      'Rechnen',
      'Rechenmuster',
      'Zahlen & Mengen',
      'Größen & Geometrie',
      'Sprache & Rätsel',
      'Lösen & Prüfen',
      'Fertiges',
    ]);
    await expect(topics.getByRole('tab', { name: 'Rechnen' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(tray.getByRole('button', { name: 'Aufgabe', exact: true })).toHaveCount(0);
    await topics.getByRole('tab', { name: 'Rechenmuster' }).click();
    const panel = tray.getByRole('tabpanel', { name: 'Rechenmuster' });
    await expect(panel.locator('.palette-tile')).toHaveCount(10);
    // Jede Übung zeigt eine echte Vorschau statt eines Symbols.
    await expect(panel.locator('.palette-tile .exercise-preview .ab-field')).toHaveCount(10);
    await panel.getByRole('button', { name: 'Zahlenmauer', exact: true }).click();
    await expect(page.locator('.item-task')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Aufgabenart ändern' })).toContainText(
      'Zahlenmauer',
    );
  });

  test('Suche findet Übungen über alle Themen', async ({ page }) => {
    await signInWithDocument(page);
    await page
      .getByRole('navigation', { name: 'Federmäppchen' })
      .getByRole('button', { name: 'Üben' })
      .click();
    const tray = page.locator('.palette-tray');
    await tray.getByRole('textbox', { name: 'Felder suchen' }).fill('mauer');
    await expect(tray.getByRole('button', { name: 'Zahlenmauer', exact: true })).toBeVisible();
    await tray.getByRole('textbox', { name: 'Felder suchen' }).fill('kreuz');
    await tray.getByRole('button', { name: 'Kreuzworträtsel', exact: true }).click();
    await expect(page.locator('.item-task')).toHaveCount(1);
  });
});

/** Alle Übungen mit Standardeinstellung: nichts ragt aus dem Feld, nichts überlappt. */
const KINDS = [
  'operations',
  'numberWall',
  'numberHouse',
  'numberTriangle',
  'arrowChain',
  'numberChain',
  'arithmeticTable',
  'tenFrame',
  'twentyFrame',
  'hundredFrame',
  'hundredChart',
  'numberLine',
  'clock',
  'writtenMethod',
  'partialWrittenMethod',
  'decomposition',
  'comparison',
  'magicSquare',
  'operatorWheel',
  'calcWheel',
  'multiplicationGrid',
  'geoboard',
  'placeValueTable',
  'money',
  'baseTenBlocks',
  'trueFalse',
  'multipleChoice',
  'matching',
  'crossword',
  'syllablePuzzle',
  'phonicsTable',
  'wordProblem',
];

async function overflow(page: Page) {
  return page
    .locator('.item')
    .first()
    .evaluate((item) => {
      const box = item.getBoundingClientRect();
      const tolerance = 2; // ≈ 0,5 mm bei 100 %
      const out: string[] = [];
      for (const element of item.querySelectorAll('.ab-field *')) {
        const rect = element.getBoundingClientRect();
        if (!rect.width || !rect.height) continue;
        const style = getComputedStyle(element);
        if (style.visibility === 'hidden') continue;
        // Nummern vor Listeneinträgen stehen außerhalb und würden abgeschnitten.
        if (
          element.tagName === 'LI' &&
          style.listStyleType !== 'none' &&
          style.listStylePosition === 'outside'
        )
          out.push('li-Nummer außerhalb');
        // Inline-Text: die Zeilenhöhe ist größer als die Glyphen – nur waagerecht prüfen.
        const inline = style.display === 'inline';
        if (
          rect.left < box.left - tolerance ||
          (!inline && rect.top < box.top - tolerance) ||
          rect.right > box.right + tolerance ||
          (!inline && rect.bottom > box.bottom + tolerance)
        )
          out.push(
            `${element.tagName.toLowerCase()}.${String(element.getAttribute('class') ?? '')}`,
          );
      }
      return [...new Set(out)];
    });
}

test.describe('Übungen bleiben im Feld', () => {
  for (const kind of KINDS)
    test(kind, async ({ page }) => {
      await signInWithDocument(page);
      await insertTool(page, 'Aufgabe', kind);
      await expect(page.locator('.item-task .ab-field')).toBeVisible();
      expect(await overflow(page)).toEqual([]);
    });
  for (const label of ['Wortsuche', 'Schüttelwort'])
    test(label, async ({ page }) => {
      await signInWithDocument(page);
      await clickPaletteTile(page, label);
      await expect(page.locator('.item .ab-field')).toBeVisible();
      expect(await overflow(page)).toEqual([]);
    });
});

/** Rechtecke zweier Elementgruppen dürfen sich nicht schneiden. */
async function overlaps(page: Page, a: string, b: string) {
  return page
    .locator('.item')
    .first()
    .evaluate(
      (item, [first, second]) => {
        const rects = (selector: string) =>
          [...item.querySelectorAll(selector)]
            .map((element) => element.getBoundingClientRect())
            .filter((rect) => rect.width && rect.height);
        const hits: string[] = [];
        for (const r1 of rects(first!))
          for (const r2 of rects(second!))
            if (
              r1.left < r2.right - 0.5 &&
              r2.left < r1.right - 0.5 &&
              r1.top < r2.bottom - 0.5 &&
              r2.top < r1.bottom - 0.5
            )
              hits.push(`${Math.round(r1.left)},${Math.round(r1.top)}`);
        return hits.length;
      },
      [a, b],
    );
}

test.describe('Übungen überlappen nicht', () => {
  test('Mehrsystemblöcke: Hunderterplatten und Zehnerstangen sind gegliedert und handlich', async ({
    page,
  }) => {
    await signInWithDocument(page);
    await insertTool(page, 'Aufgabe', 'baseTenBlocks');
    for (const kind of ['hundreds', 'tens']) {
      const block = page.locator(`.ab-block-${kind}`).first();
      await expect(block).toBeVisible();
      const look = await block.evaluate((element) => {
        const style = getComputedStyle(element);
        return { image: style.backgroundImage, height: element.getBoundingClientRect().height };
      });
      expect(look.image, kind).toContain('linear-gradient');
      expect(look.height, kind).toBeLessThanOrEqual(48);
    }
  });

  /** Waagerechte Lücken zwischen aufeinanderfolgenden Teilen einer Zeile (px). */
  async function gaps(page: Page, row: string) {
    return page
      .locator(row)
      .first()
      .evaluate((element) => {
        const parts: DOMRect[] = [];
        const walk = (node: Node) => {
          for (const child of node.childNodes) {
            if (child.nodeType === Node.TEXT_NODE && child.textContent?.trim()) {
              const range = document.createRange();
              range.selectNodeContents(child);
              parts.push(range.getBoundingClientRect());
            } else if (child instanceof Element) {
              if (child.classList.contains('ab-box')) parts.push(child.getBoundingClientRect());
              else walk(child);
            }
          }
        };
        walk(element);
        return parts.slice(1).map((rect, index) => rect.left - parts[index]!.right);
      });
  }

  test('Richtig/Falsch: Aufgabe, Kästchen und Beschriftung mit Abstand', async ({ page }) => {
    await signInWithDocument(page);
    await insertTool(page, 'Aufgabe', 'trueFalse');
    // Aufgabe | Kästchen | richtig | Kästchen | falsch
    const [task, box, label] = await gaps(page, '.ab-truefalse-row');
    expect(task).toBeGreaterThanOrEqual(10); // ≈ 2,5 mm
    expect(box).toBeGreaterThanOrEqual(4);
    expect(label).toBeGreaterThanOrEqual(10);
  });

  test('Ankreuzen: Aufgabe und Auswahl mit Abstand', async ({ page }) => {
    await signInWithDocument(page);
    await insertTool(page, 'Aufgabe', 'multipleChoice');
    const [task, box, option] = await gaps(page, '.ab-choice-row');
    expect(task).toBeGreaterThanOrEqual(10);
    expect(box).toBeGreaterThanOrEqual(4);
    expect(option).toBeGreaterThanOrEqual(10);
  });

  test('Rechengeld: Münzen und Scheine mit Abstand', async ({ page }) => {
    await signInWithDocument(page);
    await insertTool(page, 'Aufgabe', 'money');
    const spacing = await page
      .locator('.ab-money-pieces')
      .first()
      .evaluate((pieces) => {
        const rects = [...pieces.children].map((child) => child.getBoundingClientRect());
        return Math.min(...rects.slice(1).map((rect, index) => rect.left - rects[index]!.right));
      });
    expect(spacing).toBeGreaterThanOrEqual(5);
  });

  test('Hunderterfeld: alle Reihen im Rahmen, Rechnung darunter', async ({ page }) => {
    await signInWithDocument(page);
    await insertTool(page, 'Aufgabe', 'hundredFrame');
    expect(await overlaps(page, '.ab-frame-cell', '.ab-frame-task')).toBe(0);
    const outside = await page.locator('.ab-frame-grid').evaluate((grid) => {
      const box = grid.getBoundingClientRect();
      return [...grid.querySelectorAll('.ab-frame-cell')].filter(
        (cell) => cell.getBoundingClientRect().bottom > box.bottom + 1,
      ).length;
    });
    expect(outside).toBe(0);
  });

  test('Zehnerfeld und Uhr füllen ihr Feld', async ({ page }) => {
    await signInWithDocument(page);
    await insertTool(page, 'Aufgabe', 'tenFrame');
    const frame = await page
      .locator('.item')
      .first()
      .evaluate((item) => {
        const box = item.getBoundingClientRect();
        const grid = item.querySelector('.ab-frame-grid')!.getBoundingClientRect();
        return grid.width / box.width;
      });
    expect(frame).toBeGreaterThanOrEqual(0.6);
    await page.keyboard.press('Delete');
    await insertTool(page, 'Aufgabe', 'clock');
    const clock = await page
      .locator('.item')
      .first()
      .evaluate((item) => {
        const box = item.getBoundingClientRect();
        const face = item.querySelector('.ab-clock-face')!.getBoundingClientRect();
        return face.width / box.width;
      });
    expect(clock).toBeGreaterThanOrEqual(0.75);
  });
});

test.describe('Kreuzworträtsel', () => {
  test('zeigt alle Hinweise im Feld; Hinweis je Wort in den Einstellungen', async ({ page }) => {
    await signInWithDocument(page);
    await insertTool(page, 'Aufgabe', 'crossword');
    const field = page.locator('.item-task .ab-crossword');
    await expect(field.locator('.ab-crossword-heading')).toHaveText(['Waagerecht', 'Senkrecht']);
    await expect(field.locator('.ab-crossword-clues li')).toHaveCount(3);
    expect(await overflow(page)).toEqual([]);

    const panel = await settingsTab(page, 'Feld');
    const hint = panel.getByRole('textbox', { name: 'Hinweis zu Wort 1' });
    await expect(panel.getByRole('textbox', { name: 'Wort 1', exact: true })).toHaveValue('Hund');
    await hint.fill('Bellt und wedelt.');
    await hint.blur();
    await expect(field).toContainText('Bellt und wedelt.');
    await hint.fill('');
    await hint.blur();
    await expect(field.locator('.ab-crossword-clues .ab-write-line')).toHaveCount(1);
  });
});

test('Stil Freundlich: Lösungslinien behalten die Lösungsfarbe', async ({ page }) => {
  await signInWithDocument(page);
  await insertTool(page, 'Aufgabe', 'matching');
  const line = page.locator('.item-task .ab-matching line').first();
  await expect(line).toBeAttached();
  const colors = await line.evaluate((element) => ({
    attribute: element.getAttribute('stroke'),
    computed: getComputedStyle(element).stroke,
  }));
  const probe = await page.evaluate((color) => {
    const element = document.createElement('div');
    element.style.color = color ?? '';
    document.body.append(element);
    const value = getComputedStyle(element).color;
    element.remove();
    return value;
  }, colors.attribute);
  expect(colors.computed).toBe(probe);
});
