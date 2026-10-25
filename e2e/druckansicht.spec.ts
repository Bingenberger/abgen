import { expect, test } from '@playwright/test';
import {
  createDocumentViaApi,
  openPrintView,
  signIn,
  testDocument,
  uploadTestImage,
} from './helpers.js';

/**
 * Akzeptanz Phase 2: für jeden Feldtyp ein visueller Regressionstest der
 * Druckansicht. Die Referenzbilder entstehen auf Chromium.
 */

const base = { rotation: 0, locked: false };

const richText = (text: string, marks: unknown[] = []) => ({
  type: 'doc',
  content: [
    { type: 'paragraph', content: [{ type: 'text', text, ...(marks.length ? { marks } : {}) }] },
  ],
});

test.beforeEach(async ({ page }) => {
  await signIn(page);
});

test('Textfeld', async ({ page }) => {
  const id = await createDocumentViaApi(
    page,
    testDocument([
      {
        ...base,
        id: 'it-1',
        type: 'text',
        x: 0,
        y: 0,
        width: 180,
        height: 30,
        content: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [
                { type: 'text', text: 'Die ' },
                { type: 'text', text: 'Maus', marks: [{ type: 'bold' }] },
                { type: 'text', text: ' läuft ' },
                { type: 'text', text: 'schnell', marks: [{ type: 'italic' }] },
                { type: 'text', text: ' über die ' },
                { type: 'text', text: 'Wiese', marks: [{ type: 'underline' }] },
                { type: 'text', text: '.' },
              ],
            },
            {
              type: 'paragraph',
              attrs: { align: 'center' },
              content: [
                { type: 'text', text: '3 · 4 = 12', marks: [{ type: 'size', attrs: { pt: 20 } }] },
              ],
            },
          ],
        },
        effects: [],
        padding: 1,
      },
      {
        ...base,
        id: 'it-2',
        type: 'text',
        x: 0,
        y: 40,
        width: 120,
        height: 40,
        lineNumbers: true,
        border: { kind: 'box', weight: 0.4, color: '#1f5fbf' },
        content: {
          type: 'doc',
          content: [
            { type: 'paragraph', content: [{ type: 'text', text: 'Erste Zeile mit Rahmen' }] },
            { type: 'paragraph', content: [{ type: 'text', text: 'Zweite Zeile' }] },
            {
              type: 'bulletList',
              content: [
                { type: 'listItem', content: [{ type: 'text', text: 'Punkt eins' }] },
                { type: 'listItem', content: [{ type: 'text', text: 'Punkt zwei' }] },
              ],
            },
          ],
        },
        effects: [],
        padding: 1.5,
      },
      {
        ...base,
        id: 'it-3',
        type: 'text',
        x: 0,
        y: 90,
        width: 150,
        height: 16,
        content: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [
                { type: 'text', text: 'Die Hauptstadt ist ' },
                {
                  type: 'text',
                  text: 'Berlin',
                  marks: [{ type: 'gap', attrs: { id: 'g1', length: 25 } }],
                },
                { type: 'text', text: '.' },
              ],
            },
          ],
        },
        effects: [],
      },
    ]),
  );
  await openPrintView(page, id);
  await expect(page.locator('.ab-sheet')).toHaveScreenshot('text.png');
});

test('Sprechblase und Gedankenwolke', async ({ page }) => {
  const id = await createDocumentViaApi(
    page,
    testDocument([
      {
        ...base,
        id: 'it-1',
        type: 'bubble',
        x: 0,
        y: 0,
        width: 70,
        height: 40,
        shape: 'speech',
        tail: { x: 14, y: 39 },
        fillBackground: true,
        padding: 2,
        content: richText('Guten Morgen!'),
        effects: [],
      },
      {
        ...base,
        id: 'it-2',
        type: 'bubble',
        x: 90,
        y: 0,
        width: 70,
        height: 40,
        shape: 'thought',
        tail: { x: 20, y: 39 },
        fillBackground: true,
        padding: 2,
        content: richText('Ich überlege.'),
        effects: [],
      },
    ]),
  );
  await openPrintView(page, id);
  await expect(page.locator('.ab-sheet')).toHaveScreenshot('sprechblase.png');
});

test('Lineaturen der Klassen 1 bis 4', async ({ page }) => {
  const id = await createDocumentViaApi(
    page,
    testDocument(
      [1, 2, 3, 4].map((grade, index) => ({
        ...base,
        id: `it-${grade}`,
        type: 'linedText',
        x: 0,
        y: index * 40,
        width: 180,
        height: 30,
        grade,
        lineHeightPercent: 100,
        ratio: '1:2:1',
        highlightMainRow: grade === 1,
        ...(grade === 1 ? { writingHouse: 'left' } : {}),
        content: grade === 2 ? richText('Mama') : { type: 'doc', content: [{ type: 'paragraph' }] },
        effects: [],
      })),
    ),
  );
  await openPrintView(page, id);
  await expect(page.locator('.ab-sheet')).toHaveScreenshot('lineatur.png');
});

test('Karofeld', async ({ page }) => {
  const id = await createDocumentViaApi(
    page,
    testDocument([
      {
        ...base,
        id: 'it-1',
        type: 'grid',
        x: 0,
        y: 0,
        width: 60,
        height: 40,
        cellWidth: 10,
        cellHeight: 10,
        display: 'squares',
        thickBorder: true,
        solutionRule: 'single',
        cells: [
          { row: 0, col: 1, state: 'empty', label: '4' },
          { row: 0, col: 2, state: 'empty', label: '7' },
          { row: 1, col: 0, state: 'empty', label: '+' },
          { row: 1, col: 1, state: 'empty', label: '1' },
          { row: 1, col: 2, state: 'empty', label: '8' },
        ],
      },
      {
        ...base,
        id: 'it-2',
        type: 'grid',
        x: 80,
        y: 0,
        width: 50,
        height: 40,
        cellWidth: 10,
        cellHeight: 10,
        display: 'circles',
        cells: [
          { row: 0, col: 0, state: 'filled', color: '#1f5fbf' },
          { row: 0, col: 1, state: 'filled', color: '#1f5fbf' },
          { row: 1, col: 0, state: 'crossed' },
        ],
      },
      {
        ...base,
        id: 'it-3',
        type: 'grid',
        x: 0,
        y: 50,
        width: 60,
        height: 40,
        cellWidth: 8,
        cellHeight: 8,
        display: 'iso',
        cells: [],
      },
      {
        ...base,
        id: 'it-4',
        type: 'grid',
        x: 80,
        y: 50,
        width: 50,
        height: 30,
        cellWidth: 6,
        cellHeight: 6,
        display: 'dots',
        cells: [],
      },
    ]),
  );
  await openPrintView(page, id);
  await expect(page.locator('.ab-sheet')).toHaveScreenshot('karofeld.png');
});

test('Tabelle', async ({ page }) => {
  const cell = (text: string, extra: Record<string, unknown> = {}) => ({
    content: richText(text),
    borders: {
      top: { kind: 'line', weight: 0.3 },
      right: { kind: 'line', weight: 0.3 },
      bottom: { kind: 'line', weight: 0.3 },
      left: { kind: 'line', weight: 0.3 },
    },
    ...extra,
  });
  const id = await createDocumentViaApi(
    page,
    testDocument([
      {
        ...base,
        id: 'it-1',
        type: 'table',
        x: 0,
        y: 0,
        width: 120,
        height: 40,
        rows: [12, 14, 14],
        cols: [40, 40, 40],
        padding: 1.5,
        cells: [
          [
            cell('Tier', { fill: '#eceef2', span: { rows: 1, cols: 2 } }),
            cell(''),
            cell('Anzahl', { fill: '#eceef2' }),
          ],
          [cell('Maus'), cell('grau'), cell('7')],
          [cell('Katze'), cell('schwarz'), cell('2')],
        ],
      },
    ]),
  );
  await openPrintView(page, id);
  await expect(page.locator('.ab-sheet')).toHaveScreenshot('tabelle.png');
});

test('Formen', async ({ page }) => {
  const kinds = [
    'line',
    'arrow',
    'arc',
    'rect',
    'roundRect',
    'diamond',
    'ellipse',
    'polygon',
    'star',
    'pyramid',
    'fractionCircle',
  ];
  const id = await createDocumentViaApi(
    page,
    testDocument(
      kinds.map((kind, index) => ({
        ...base,
        id: `it-${index}`,
        type: 'shape',
        kind,
        x: (index % 4) * 45,
        y: Math.floor(index / 4) * 45,
        width: 35,
        height: 35,
        stroke: { color: '#1a1a1a', weight: 0.4, ...(kind === 'arrow' ? { endCap: 'arrow' } : {}) },
        fill:
          kind === 'fractionCircle'
            ? { kind: 'solid', color: '#1f5fbf' }
            : index % 3 === 0
              ? { kind: 'pattern', pattern: 'hatch', color: '#6b7280' }
              : { kind: 'none' },
        params:
          kind === 'polygon'
            ? { sides: 6 }
            : kind === 'star'
              ? { points: 5 }
              : kind === 'fractionCircle'
                ? { segments: 8, filled: 3 }
                : kind === 'roundRect'
                  ? { radius: 4 }
                  : {},
      })),
    ),
  );
  await openPrintView(page, id);
  await expect(page.locator('.ab-sheet')).toHaveScreenshot('formen.png');
});

test('Bild', async ({ page }) => {
  const asset = await uploadTestImage(page);
  const id = await createDocumentViaApi(
    page,
    testDocument(
      [
        { style: 'color', x: 0 },
        { style: 'bw', x: 45 },
        { style: 'outline', x: 90 },
      ].map((variant, index) => ({
        ...base,
        id: `it-${index}`,
        type: 'image',
        x: variant.x,
        y: 0,
        width: 35,
        height: 35,
        assetId: asset.id as string,
        crop: { top: 0, right: 0, bottom: 0, left: 0 },
        flip: { horizontal: index === 2, vertical: false },
        whiteToTransparent: false,
        opacity: 1,
        style: variant.style,
        border: index === 0 ? { kind: 'box', weight: 0.4, color: '#1a1a1a' } : undefined,
      })),
      { assets: { [asset.id as string]: asset } },
    ),
  );
  await openPrintView(page, id);
  await expect(page.locator('.ab-sheet')).toHaveScreenshot('bild.png');
});

test('Nummerierung', async ({ page }) => {
  const id = await createDocumentViaApi(
    page,
    testDocument(
      ['n.', 'n)', '(n)', 'n'].map((format, index) => ({
        ...base,
        id: `it-${index}`,
        type: 'numbering',
        x: index * 20,
        y: 0,
        width: 12,
        height: 10,
        auto: true,
        format,
        fontSize: 16,
      })),
    ),
  );
  await openPrintView(page, id);
  await expect(page.locator('.ab-sheet')).toHaveScreenshot('nummerierung.png');
});

test('Seitenrahmen', async ({ page }) => {
  const id = await createDocumentViaApi(
    page,
    testDocument(
      [
        {
          ...base,
          id: 'it-1',
          type: 'text',
          x: 0,
          y: 15,
          width: 120,
          height: 12,
          content: richText('Aufgabe im ersten Block'),
          effects: [],
        },
      ],
      {
        frames: {
          'fr-1': {
            id: 'fr-1',
            name: 'Standard',
            header: [
              {
                blocks: [
                  { kind: 'name', label: 'Name:' },
                  { kind: 'date', label: 'Datum:' },
                  { kind: 'pageNumber', format: 'n/m' },
                ],
              },
              { blocks: [{ kind: 'title' }] },
            ],
            footer: [{ blocks: [{ kind: 'selfAssessment', style: 'smileys' }] }],
            taskBlocks: 3,
            pointsColumn: { enabled: true, sumInFooter: true },
            lines: [],
            font: { family: 'andika' },
            fontSize: 11,
          },
        },
        pages: [
          {
            id: 'p-1',
            frameId: 'fr-1',
            guides: [],
            items: [
              {
                ...base,
                id: 'it-1',
                type: 'text',
                x: 0,
                y: 25,
                width: 120,
                height: 12,
                content: richText('Aufgabe im ersten Block'),
                effects: [],
              },
            ],
          },
        ],
      },
    ),
  );
  await openPrintView(page, id);
  await expect(page.locator('.ab-sheet')).toHaveScreenshot('seitenrahmen.png');
});

test('Lösungsblatt zeigt Lösungen und gefüllte Lücken', async ({ page }) => {
  const id = await createDocumentViaApi(
    page,
    testDocument([
      {
        ...base,
        id: 'it-1',
        type: 'text',
        x: 0,
        y: 0,
        width: 160,
        height: 30,
        content: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [
                { type: 'text', text: '7 + 5 = ' },
                { type: 'text', text: '12', marks: [{ type: 'solution' }] },
              ],
            },
            {
              type: 'paragraph',
              content: [
                { type: 'text', text: 'Die Maus ist ' },
                {
                  type: 'text',
                  text: 'grau',
                  marks: [{ type: 'gap', attrs: { id: 'g1', length: 20 } }],
                },
                { type: 'text', text: '.' },
              ],
            },
          ],
        },
        effects: [],
      },
    ]),
  );

  await openPrintView(page, id, 'worksheet');
  await expect(page.getByTestId('druckansicht')).not.toContainText('12');
  await expect(page.locator('.ab-sheet')).toHaveScreenshot('arbeitsblatt-luecken.png');

  await openPrintView(page, id, 'solution');
  await expect(page.getByTestId('druckansicht')).toContainText('12');
  await expect(page.locator('.ab-sheet')).toHaveScreenshot('loesungsblatt.png');
});

test('Impressum nennt Lizenzen mit Namensnennung', async ({ page }) => {
  const id = await createDocumentViaApi(
    page,
    testDocument(
      [
        {
          ...base,
          id: 'it-1',
          type: 'text',
          x: 0,
          y: 0,
          width: 100,
          height: 12,
          content: richText('Mit Grundschrift'),
          effects: [],
          font: { family: 'grundschrift' },
        },
      ],
      {
        styles: {
          defaultFont: { family: 'grundschrift' },
          defaultFontSize: 14,
          textColor: '#1a1a1a',
        },
      },
    ),
  );
  await openPrintView(page, id);
  await expect(page.getByTestId('impressum')).toContainText('Grundschrift von Christian Urff');
});

/** Phase 5: Text-Effekte, Wortsuchrätsel und Schüttelwort. */
test('Text-Effekte', async ({ page }) => {
  const id = await createDocumentViaApi(
    page,
    testDocument([
      {
        ...base,
        id: 'it-1',
        type: 'text',
        x: 0,
        y: 0,
        width: 180,
        height: 18,
        padding: 1,
        content: richText('Die Ameise und die Biene sitzen auf der Blume.'),
        effects: [{ type: 'syllableColors', palette: ['#c0392b', '#1f5fbf', '#2b9e63'] }],
      },
      {
        ...base,
        id: 'it-2',
        type: 'text',
        x: 0,
        y: 24,
        width: 180,
        height: 18,
        padding: 1,
        content: richText('Die Ameise und die Biene sitzen auf der Blume.'),
        effects: [{ type: 'syllableArcs' }, { type: 'vowelDots' }],
      },
      {
        ...base,
        id: 'it-3',
        type: 'text',
        x: 0,
        y: 48,
        width: 180,
        height: 24,
        padding: 1,
        content: richText('Die Ameise und die Biene sitzen auf der Blume.'),
        effects: [
          {
            type: 'cloze',
            mode: 'word',
            placement: 'manual',
            minWordLength: 5,
            gapStyle: 'line',
            appendSolutions: { order: 'alpha', separator: ' · ' },
            reseed: 0,
          },
        ],
      },
      {
        ...base,
        id: 'it-4',
        type: 'text',
        x: 0,
        y: 78,
        width: 180,
        height: 18,
        padding: 1,
        content: richText('Die Ameise schläft.'),
        // Radierer: ausgeblasster Text zum Nachspuren. „Nur Striche“ nutzt
        // `-webkit-text-stroke`; das zeichnet Playwright im Vergleichsbild
        // nicht mit, deshalb steht es nur in den Unit-Tests.
        effects: [{ type: 'eraser', strength: 0.6 }],
      },
    ]),
  );
  await openPrintView(page, id);
  await expect(page.locator('.ab-sheet')).toHaveScreenshot('text-effekte.png');
});

test('Wortsuchrätsel und Schüttelwort', async ({ page }) => {
  const id = await createDocumentViaApi(
    page,
    testDocument([
      {
        ...base,
        id: 'it-1',
        type: 'wordSearch',
        x: 0,
        y: 0,
        width: 90,
        height: 100,
        cols: 10,
        rows: 10,
        difficulty: 'medium',
        words: ['Hund', 'Katze', 'Maus', 'Pferd'],
        umlauts: 'keep',
        case: 'upper',
        appendWords: true,
        highlightFirst: true,
        reseed: 0,
      },
      {
        ...base,
        id: 'it-2',
        type: 'letterCloud',
        x: 100,
        y: 0,
        width: 80,
        height: 60,
        text: 'Schmetterling',
        motif: 'circle',
        highlightFirst: true,
        colorVariant: 'syllables',
        reseed: 0,
      },
    ]),
  );
  await openPrintView(page, id);
  await expect(page.locator('.ab-sheet')).toHaveScreenshot('sprachraetsel.png');
});
