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

/** Phase 6: Mathematikfelder, Lösungsfelder und Selbstkontrolle. */
const taskItem = (
  id: string,
  kind: string,
  rect: { x: number; y: number; width: number; height: number },
  config: Record<string, unknown>,
  resolved: Record<string, unknown>[],
) => ({
  ...base,
  id,
  type: 'task',
  kind,
  mode: 'generated',
  x: rect.x,
  y: rect.y,
  width: rect.width,
  height: rect.height,
  config: { range: { min: 0, max: 100 }, taskType: 'x', ...config },
  generator: { version: `${kind}@1.0.0`, reseed: 0 },
  display: { cellWidth: 12, cellHeight: 8, placeholder: 'box' },
  resolved,
});

test('Strukturierte Mathefelder', async ({ page }) => {
  const id = await createDocumentViaApi(
    page,
    testDocument([
      taskItem('it-1', 'numberTriangle', { x: 0, y: 0, width: 55, height: 55 }, {}, [
        { slot: 'corner0', value: 4, role: 'given' },
        { slot: 'corner1', value: 6, role: 'given' },
        { slot: 'corner2', value: 3, role: 'given' },
        { slot: 'edge0', value: 10, role: 'solution' },
        { slot: 'edge1', value: 9, role: 'solution' },
        { slot: 'edge2', value: 7, role: 'solution' },
      ]),
      taskItem('it-2', 'arithmeticTable', { x: 70, y: 0, width: 70, height: 50 }, {}, [
        { slot: 'operator', value: '+', role: 'given' },
        { slot: 'h.r0', value: 3, role: 'given' },
        { slot: 'h.r1', value: 5, role: 'given' },
        { slot: 'h.c0', value: 4, role: 'given' },
        { slot: 'h.c1', value: 7, role: 'given' },
        { slot: 'c0_0', value: 7, role: 'solution' },
        { slot: 'c0_1', value: 10, role: 'solution' },
        { slot: 'c1_0', value: 9, role: 'solution' },
        { slot: 'c1_1', value: 12, role: 'solution' },
      ]),
      taskItem('it-3', 'arrowChain', { x: 0, y: 62, width: 150, height: 20 }, {}, [
        { slot: 'n0', value: 4, role: 'given' },
        { slot: 'op0', value: '+5', role: 'given' },
        { slot: 'n1', value: 9, role: 'solution' },
        { slot: 'op1', value: '−3', role: 'given' },
        { slot: 'n2', value: 6, role: 'solution' },
      ]),
      taskItem('it-4', 'numberChain', { x: 0, y: 88, width: 150, height: 20 }, {}, [
        { slot: 'n0', value: 2, role: 'given' },
        { slot: 'n1', value: 4, role: 'given' },
        { slot: 'n2', value: 6, role: 'solution' },
        { slot: 'n3', value: 8, role: 'solution' },
        { slot: 'step', value: 2, role: 'given' },
      ]),
    ]),
  );
  await openPrintView(page, id);
  await expect(page.locator('.ab-sheet')).toHaveScreenshot('mathe-struktur.png');
});

test('Zahlvorstellung und Größen', async ({ page }) => {
  const dots = Array.from({ length: 20 }, (_, index) => ({
    slot: `p${index}`,
    value: index < 7 ? 'a' : index < 12 ? 'b' : null,
    role: 'given',
  }));
  const chart = Array.from({ length: 30 }, (_, index) => ({
    slot: `c${Math.floor(index / 10)}_${index % 10}`,
    value: index + 1,
    role: index % 3 === 0 ? 'given' : 'solution',
  }));
  const id = await createDocumentViaApi(
    page,
    testDocument([
      taskItem('it-1', 'twentyFrame', { x: 0, y: 0, width: 90, height: 35 }, {}, [
        ...dots,
        { slot: 'task.first', value: 7, role: 'solution' },
        { slot: 'task.operator', value: '+', role: 'given' },
        { slot: 'task.second', value: 5, role: 'solution' },
        { slot: 'task.result', value: 12, role: 'solution' },
      ]),
      taskItem('it-2', 'clock', { x: 100, y: 0, width: 45, height: 55 }, {}, [
        { slot: 't0.hour', value: 7, role: 'given' },
        { slot: 't0.minute', value: 45, role: 'given' },
        { slot: 't0.text', value: '7:45', role: 'solution' },
      ]),
      taskItem('it-3', 'hundredChart', { x: 0, y: 45, width: 100, height: 30 }, {}, chart),
      taskItem('it-4', 'numberLine', { x: 0, y: 82, width: 170, height: 32 }, {}, [
        ...Array.from({ length: 21 }, (_, index) => ({
          slot: `t${index}`,
          value: index % 5 === 0 ? index : null,
          role: index % 5 === 0 ? (index === 10 ? 'solution' : 'given') : 'blank',
        })),
        { slot: 'j0', value: '0→5', role: 'given' },
        { slot: 'j1', value: '5→15', role: 'given' },
      ]),
    ]),
  );
  await openPrintView(page, id);
  await expect(page.locator('.ab-sheet')).toHaveScreenshot('mathe-zahlvorstellung.png');
});

test('Rechenverfahren', async ({ page }) => {
  const id = await createDocumentViaApi(
    page,
    testDocument([
      taskItem('it-1', 'writtenMethod', { x: 0, y: 0, width: 50, height: 40 }, {}, [
        { slot: 'operator', value: '+', role: 'given' },
        { slot: 'a0.d0', value: 2, role: 'given' },
        { slot: 'a0.d1', value: 4, role: 'given' },
        { slot: 'a0.d2', value: 7, role: 'given' },
        { slot: 'a1.d0', value: 1, role: 'given' },
        { slot: 'a1.d1', value: 8, role: 'given' },
        { slot: 'a1.d2', value: 6, role: 'given' },
        { slot: 'c.d0', value: 1, role: 'solution' },
        { slot: 'c.d1', value: 1, role: 'solution' },
        { slot: 'r.d0', value: 4, role: 'solution' },
        { slot: 'r.d1', value: 3, role: 'solution' },
        { slot: 'r.d2', value: 3, role: 'solution' },
      ]),
      taskItem('it-2', 'partialWrittenMethod', { x: 60, y: 0, width: 90, height: 30 }, {}, [
        { slot: 'task.first', value: 47, role: 'given' },
        { slot: 'task.operator', value: '+', role: 'given' },
        { slot: 'task.second', value: 25, role: 'given' },
        { slot: 's0.text', value: '47 + 20 = 67', role: 'solution' },
        { slot: 's1.text', value: '67 + 5 = 72', role: 'solution' },
        { slot: 'task.result', value: 72, role: 'solution' },
      ]),
      taskItem('it-3', 'decomposition', { x: 0, y: 48, width: 120, height: 40 }, {}, [
        { slot: 'r0.first', value: 8, role: 'given' },
        { slot: 'r0.operator', value: '+', role: 'given' },
        { slot: 'r0.second', value: 5, role: 'given' },
        { slot: 'r0.partA', value: 2, role: 'solution' },
        { slot: 'r0.partB', value: 3, role: 'solution' },
        { slot: 'r0.middle', value: 10, role: 'solution' },
        { slot: 'r0.result', value: 13, role: 'solution' },
      ]),
      taskItem('it-4', 'comparison', { x: 130, y: 48, width: 50, height: 40 }, {}, [
        { slot: 'r0.left', value: 23, role: 'given' },
        { slot: 'r0.sign', value: '<', role: 'solution' },
        { slot: 'r0.right', value: 32, role: 'given' },
        { slot: 'r1.left', value: 45, role: 'given' },
        { slot: 'r1.sign', value: '>', role: 'solution' },
        { slot: 'r1.right', value: 40, role: 'given' },
      ]),
    ]),
  );
  await openPrintView(page, id);
  await expect(page.locator('.ab-sheet')).toHaveScreenshot('mathe-verfahren.png');
});

test('Lösungsfelder und Selbstkontrolle', async ({ page }) => {
  const id = await createDocumentViaApi(
    page,
    testDocument([
      {
        ...base,
        id: 'it-1',
        type: 'solutionText',
        x: 0,
        y: 0,
        width: 30,
        height: 10,
        answer: 'Haus',
        distractors: [],
        frame: 'underline',
        equalWidthOnPage: true,
      },
      {
        ...base,
        id: 'it-2',
        type: 'solutionText',
        x: 0,
        y: 14,
        width: 55,
        height: 10,
        answer: 'Baum',
        distractors: [],
        frame: 'box',
        equalWidthOnPage: true,
      },
      {
        ...base,
        id: 'it-3',
        type: 'selfCheck',
        x: 0,
        y: 30,
        width: 150,
        height: 25,
        linkedItemIds: ['it-1', 'it-2'],
        motif: 'snake',
        distractorCount: 3,
        reseed: 0,
      },
    ]),
  );
  await openPrintView(page, id, 'solution');
  await expect(page.locator('.ab-sheet')).toHaveScreenshot('loesungsfelder.png');
});

/** Phase 8: restliche Mathefelder und neue Formate. */
test('Weitere Mathefelder', async ({ page }) => {
  const id = await createDocumentViaApi(
    page,
    testDocument([
      taskItem('it-1', 'magicSquare', { x: 0, y: 0, width: 55, height: 60 }, {}, [
        { slot: 'sum', value: 15, role: 'given' },
        ...[
          [8, 1, 6],
          [3, 5, 7],
          [4, 9, 2],
        ].flatMap((row, rowIndex) =>
          row.map((value, colIndex) => ({
            slot: `c${rowIndex}_${colIndex}`,
            value,
            role: rowIndex === 0 ? 'given' : 'solution',
          })),
        ),
      ]),
      taskItem('it-2', 'operatorWheel', { x: 65, y: 0, width: 60, height: 60 }, {}, [
        { slot: 'center', value: '+5', role: 'given' },
        ...[3, 7, 9].flatMap((value, index) => [
          { slot: `in${index}`, value, role: 'given' },
          { slot: `out${index}`, value: value + 5, role: 'solution' },
        ]),
      ]),
      taskItem('it-3', 'multiplicationGrid', { x: 0, y: 70, width: 80, height: 55 }, {}, [
        { slot: 'f.r0', value: 3, role: 'given' },
        { slot: 'f.r1', value: 4, role: 'given' },
        { slot: 'f.c0', value: 2, role: 'given' },
        { slot: 'f.c1', value: 5, role: 'given' },
        { slot: 'c0_0', value: 6, role: 'solution' },
        { slot: 'c0_1', value: 15, role: 'solution' },
        { slot: 'c1_0', value: 8, role: 'solution' },
        { slot: 'c1_1', value: 20, role: 'solution' },
        { slot: 's.r0', value: 21, role: 'solution' },
        { slot: 's.r1', value: 28, role: 'solution' },
        { slot: 's.c0', value: 14, role: 'solution' },
        { slot: 's.c1', value: 35, role: 'solution' },
        { slot: 'check', value: 49, role: 'given' },
      ]),
      taskItem('it-4', 'geoboard', { x: 90, y: 70, width: 60, height: 60 }, {}, [
        { slot: 'pins', value: 5, role: 'given' },
        { slot: 'p0', value: '1,1', role: 'given' },
        { slot: 'p1', value: '3,1', role: 'given' },
        { slot: 'p2', value: '3,3', role: 'given' },
        { slot: 'p3', value: '1,3', role: 'given' },
        { slot: 'answer', value: 4, role: 'solution' },
      ]),
      {
        ...base,
        id: 'it-5',
        type: 'chart',
        x: 0,
        y: 135,
        width: 85,
        height: 50,
        kind: 'column',
        points: [
          { value: 4, label: 'Hund' },
          { value: 7, label: 'Katze' },
          { value: 2, label: 'Maus' },
        ],
        axes: { showX: true, showY: true },
        legend: false,
      },
      {
        ...base,
        id: 'it-6',
        type: 'formula',
        x: 95,
        y: 140,
        width: 60,
        height: 18,
        source: '1/2 + 1/4',
        fontSize: 18,
      },
    ]),
  );
  await openPrintView(page, id);
  await expect(page.locator('.ab-sheet')).toHaveScreenshot('mathe-endausbau.png');
});

test('Neue Formate', async ({ page }) => {
  const id = await createDocumentViaApi(
    page,
    testDocument([
      taskItem('it-1', 'placeValueTable', { x: 0, y: 0, width: 80, height: 30 }, {}, [
        { slot: 'places', value: 3, role: 'given' },
        { slot: 'r0.number', value: 345, role: 'given' },
        { slot: 'r0.p0', value: 5, role: 'solution' },
        { slot: 'r0.p1', value: 4, role: 'solution' },
        { slot: 'r0.p2', value: 3, role: 'solution' },
      ]),
      taskItem('it-2', 'money', { x: 90, y: 0, width: 90, height: 25 }, {}, [
        { slot: 'r0.amount', value: '3,50 €', role: 'given' },
        { slot: 'r0.c0', value: 200, role: 'solution' },
        { slot: 'r0.c1', value: 100, role: 'solution' },
        { slot: 'r0.c2', value: 50, role: 'solution' },
      ]),
      taskItem('it-3', 'baseTenBlocks', { x: 0, y: 35, width: 120, height: 30 }, {}, [
        { slot: 'r0.number', value: 123, role: 'solution' },
        { slot: 'r0.thousands', value: 0, role: 'given' },
        { slot: 'r0.hundreds', value: 1, role: 'given' },
        { slot: 'r0.tens', value: 2, role: 'given' },
        { slot: 'r0.ones', value: 3, role: 'given' },
      ]),
      taskItem('it-4', 'multipleChoice', { x: 0, y: 70, width: 110, height: 25 }, {}, [
        { slot: 'r0.text', value: '7 + 8', role: 'given' },
        { slot: 'r0.o0', value: '15', role: 'given' },
        { slot: 'r0.o1', value: '16', role: 'given' },
        { slot: 'r0.o2', value: '14', role: 'given' },
        { slot: 'r0.answer', value: '15', role: 'solution' },
      ]),
      taskItem('it-5', 'crossword', { x: 0, y: 100, width: 70, height: 85 }, {}, [
        { slot: 'size', value: 5, role: 'given' },
        ...[...'HUND'].map((char, index) => ({
          slot: `c2_${index}`,
          value: char,
          role: 'solution',
        })),
        { slot: 'n2_0', value: 1, role: 'given' },
        { slot: 'q1', value: 'waagerecht: Er bellt.', role: 'given' },
      ]),
      taskItem('it-6', 'syllablePuzzle', { x: 80, y: 100, width: 100, height: 45 }, {}, [
        { slot: 's0', value: 'sche', role: 'given' },
        { slot: 's1', value: 'Blu', role: 'given' },
        { slot: 's2', value: 'Ta', role: 'given' },
        { slot: 's3', value: 'me', role: 'given' },
        { slot: 'w0', value: 'Tasche', role: 'solution' },
        { slot: 'w1', value: 'Blume', role: 'solution' },
      ]),
      {
        ...base,
        id: 'it-7',
        type: 'pictogram',
        x: 150,
        y: 35,
        width: 16,
        height: 22,
        symbol: 'cut',
        label: 'Ausschneiden',
      },
      {
        ...base,
        id: 'it-8',
        type: 'pictogram',
        x: 150,
        y: 62,
        width: 16,
        height: 22,
        symbol: 'partner',
        label: 'Zu zweit',
      },
    ]),
  );
  await openPrintView(page, id);
  await expect(page.locator('.ab-sheet')).toHaveScreenshot('neue-formate.png');
});
