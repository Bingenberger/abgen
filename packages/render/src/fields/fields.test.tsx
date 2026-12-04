import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  createDocument,
  emptyRichText,
  type GridItem,
  type ImageItem,
  type Item,
  type LinedTextItem,
  type NumberingItem,
  type SelfCheckItem,
  type ShapeItem,
  type TableItem,
  type TextItem,
  type WorksheetDocument,
} from '@abgen/model';
import { numberingMap, resolveColor, type RenderContext, type RenderMode } from '../context.js';
import { contentScaleOf, FieldContent, SCALES_CONTENT } from './index.js';
import { lineatureGeometry, GRADE_ROW_HEIGHT } from './lineature.js';
import { gridGeometry } from './grid.js';
import { fractionSectors, polygonPoints, starPoints } from './shapes.js';
import { distractorFor, equalSolutionWidth, linkedAnswers } from './solutions.js';
import { qrMatrix } from './media.js';
import { asciiMathToMathML } from './chart.js';
import { inverseOperator } from './math.js';

const doc = createDocument({ seed: 1, now: new Date(0) });

const context = (mode: RenderMode = 'print', document: WorksheetDocument = doc): RenderContext => ({
  document,
  pageIndex: 0,
  mode,
  numbers: numberingMap(document),
});

const markup = (item: Item, mode: RenderMode = 'print', document = doc) =>
  renderToStaticMarkup(<FieldContent item={item} context={context(mode, document)} />);

const base = {
  id: 'it-1',
  x: 0,
  y: 0,
  width: 60,
  height: 30,
  rotation: 0,
  locked: false,
};

const textItem = (overrides: Partial<TextItem> = {}): TextItem => ({
  ...base,
  type: 'text',
  content: emptyRichText('Die Maus läuft.'),
  effects: [],
  ...overrides,
});

describe('Textfeld (2.1)', () => {
  it('zeichnet Absätze', () => {
    expect(markup(textItem())).toContain('Die Maus läuft.');
    expect(markup(textItem())).toContain('ab-paragraph');
  });

  it('setzt Auszeichnungen um', () => {
    const item = textItem({
      content: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: 'fett', marks: [{ type: 'bold' }] },
              { type: 'text', text: 'kursiv', marks: [{ type: 'italic' }] },
              { type: 'text', text: 'unter', marks: [{ type: 'underline' }] },
              { type: 'text', text: 'groß', marks: [{ type: 'size', attrs: { pt: 24 } }] },
              {
                type: 'text',
                text: 'rot',
                marks: [{ type: 'color', attrs: { color: '#c0392b' } }],
              },
              { type: 'text', text: 'weit', marks: [{ type: 'spacing', attrs: { letter: 0.2 } }] },
            ],
          },
        ],
      },
    });
    const html = markup(item);
    expect(html).toContain('<strong>fett</strong>');
    expect(html).toContain('<em>kursiv</em>');
    expect(html).toContain('text-decoration:underline');
    expect(html).toContain('font-size:24pt');
    expect(html).toContain('color:#c0392b');
    expect(html).toContain('letter-spacing:0.2em');
  });

  it('richtet Absätze aus und rückt sie ein', () => {
    const item = textItem({
      content: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            attrs: { align: 'center', indent: 2 },
            content: [{ type: 'text', text: 'Mitte' }],
          },
        ],
      },
    });
    const html = markup(item);
    expect(html).toContain('text-align:center');
    expect(html).toContain('margin-inline-start:10mm');
  });

  it('zeichnet Listen', () => {
    const item = textItem({
      content: {
        type: 'doc',
        content: [
          {
            type: 'bulletList',
            content: [{ type: 'listItem', content: [{ type: 'text', text: 'Punkt' }] }],
          },
        ],
      },
    });
    expect(markup(item)).toContain('<ul class="ab-list"><li>');
  });

  it('zeigt Lösungstext nur auf dem Lösungsblatt', () => {
    const item = textItem({
      content: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: 'Frage: ' },
              { type: 'text', text: '7', marks: [{ type: 'solution' }] },
            ],
          },
        ],
      },
    });
    expect(markup(item, 'print')).not.toContain('>7<');
    const solution = markup(item, 'solution');
    expect(solution).toContain('>7<');
    expect(solution).toContain(resolveColor('solution', doc.setup));
  });

  it('zeichnet Lücken im Druck als Linie und im Lösungsblatt mit Text', () => {
    const item = textItem({
      content: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'Maus',
                marks: [{ type: 'gap', attrs: { id: 'g1', length: 20 } }],
              },
            ],
          },
        ],
      },
    });
    const print = markup(item, 'print');
    expect(print).toContain('ab-gap');
    expect(print).not.toContain('Maus');
    expect(markup(item, 'solution')).toContain('Maus');
  });

  it('setzt Rahmen, Zeilenabstand und Innenabstand', () => {
    const html = markup(
      textItem({
        border: { kind: 'roundBox', weight: 0.5, color: '#1f5fbf', radius: 3 },
        lineHeightPercent: 150,
        padding: 2.5,
      }),
    );
    expect(html).toContain('0.5mm solid #1f5fbf');
    expect(html).toContain('border-radius:3mm');
    expect(html).toContain('line-height:150%');
    expect(html).toContain('padding:2.5mm');
  });

  it('nutzt Schrift und Größe des Feldes', () => {
    const html = markup(textItem({ font: { family: 'andika' }, fontSize: 20 }));
    expect(html).toContain('Andika');
    expect(html).toContain('font-size:20pt');
  });
});

describe('Sprechblase (2.2)', () => {
  const bubble = {
    ...base,
    type: 'bubble' as const,
    content: emptyRichText('Hallo!'),
    effects: [],
    shape: 'speech' as const,
    tail: { x: 10, y: 28 },
    fillBackground: true,
  };

  it('zeichnet Blase, Spitze und Text', () => {
    const html = markup(bubble);
    expect(html).toContain('<rect');
    expect(html).toContain('Hallo!');
    // Spitze als Pfad zur angegebenen Position
    expect(html).toContain('L 10 28');
  });

  it('zeichnet die Gedankenwolke mit Kreisen', () => {
    const html = markup({ ...bubble, shape: 'thought' });
    expect(html).toContain('<ellipse');
    expect(html.match(/<circle/g)?.length).toBe(3);
  });
});

describe('Lineatur (2.7)', () => {
  const lined = (overrides: Partial<LinedTextItem> = {}): LinedTextItem => ({
    ...base,
    height: 60,
    type: 'linedText',
    grade: 1,
    lineHeightPercent: 100,
    ratio: '1:2:1',
    highlightMainRow: false,
    ...overrides,
  });

  it('zeichnet keinen Text in die Lineatur', () => {
    // Auch ein altes Feld mit Inhalt (vor Schemaversion 2) zeigt nur Linien.
    const legacy = { ...lined(), content: emptyRichText('Mama') } as LinedTextItem;
    const html = markup(legacy);
    expect(html).not.toContain('ab-lined-text');
    expect(html).not.toContain('Mama');
  });

  it('teilt die Zeile in Ober-, Mittel- und Unterband', () => {
    const geometry = lineatureGeometry(lined());
    const row = geometry.rows[0]!;
    expect(geometry.rowHeight).toBe(GRADE_ROW_HEIGHT[1]);
    expect(row.xHeight - row.ascender).toBeCloseTo(3, 1);
    expect(row.baseline - row.xHeight).toBeCloseTo(6, 1);
    expect(row.descender - row.baseline).toBeCloseTo(3, 1);
  });

  it('zählt die Zeilen aus der Feldhöhe', () => {
    expect(lineatureGeometry(lined({ height: 60 })).rows).toHaveLength(5);
    // Klasse 4: Grundlinie alle 10 mm (3,5 mm + 6,5 mm Abstand).
    expect(lineatureGeometry(lined({ grade: 4, height: 60 })).rows).toHaveLength(6);
  });

  it('streckt die Zeilen mit lineHeightPercent', () => {
    expect(lineatureGeometry(lined({ lineHeightPercent: 200 })).rowHeight).toBe(24);
  });

  it('teilt gleichmäßig bei 1:1:1', () => {
    const row = lineatureGeometry(lined({ ratio: '1:1:1' })).rows[0]!;
    expect(row.xHeight - row.ascender).toBeCloseTo(4, 1);
    expect(row.baseline - row.xHeight).toBeCloseTo(4, 1);
  });

  /** Linien der Lineatur, getrennt nach waagrecht und senkrecht. */
  const linesOf = (item: LinedTextItem) => {
    const host = document.createElement('div');
    host.innerHTML = markup(item);
    const all = Array.from(host.querySelectorAll('line'));
    const horizontal = all.filter((line) => line.getAttribute('y1') === line.getAttribute('y2'));
    const vertical = all.filter((line) => line.getAttribute('x1') === line.getAttribute('x2'));
    return { host, horizontal, vertical };
  };

  it('zeichnet in Klasse 4 nur die Grundlinie, ohne seitliche Striche', () => {
    const { horizontal, vertical } = linesOf(lined({ grade: 4, height: 10 }));
    expect(horizontal).toHaveLength(1);
    expect(horizontal[0]!.getAttribute('y1')).toBe('3.5');
    expect(vertical).toHaveLength(0);
  });

  it('zeichnet in Klasse 1 vier Linien je Zeile und schließt seitlich', () => {
    const { horizontal, vertical } = linesOf(lined({ grade: 1, height: 12, width: 80 }));
    expect(horizontal).toHaveLength(4);
    expect(
      vertical.map((line) => [
        line.getAttribute('x1'),
        line.getAttribute('y1'),
        line.getAttribute('y2'),
      ]),
    ).toEqual([
      ['0', '0', '12'],
      ['80', '0', '12'],
    ]);
  });

  it('Klasse 3: geschlossener 5-mm-Kasten mit kräftiger Grundlinie, ohne Ober- und Unterlinie', () => {
    const { host, horizontal, vertical } = linesOf(lined({ grade: 3, height: 22 }));
    const boxes = Array.from(host.querySelectorAll('rect.ab-lined-band'));
    expect(boxes).toHaveLength(2);
    expect(boxes.map((box) => [box.getAttribute('y'), box.getAttribute('height')])).toEqual([
      ['0', '5'],
      ['17', '5'],
    ]);
    expect(boxes[0]!.getAttribute('stroke-width')).toBe('0.2');
    expect(boxes[0]!.getAttribute('fill')).toBe('none');
    // Nur die Grundlinien (kräftig); seitlich schließt der Kasten selbst.
    expect(horizontal.map((line) => line.getAttribute('y1'))).toEqual(['5', '22']);
    expect(horizontal[0]!.getAttribute('stroke-width')).toBe('0.4');
    expect(vertical).toHaveLength(0);
  });

  it('kein Schreiblernhaus bei Klasse 3 und 4', () => {
    for (const grade of [3, 4] as const)
      expect(markup(lined({ grade, writingHouse: 'both', height: 20 }))).not.toContain('#f07167');
  });

  it('Hintergrund: Rechteck über das ganze Feld, Zeilen eingerückt und weiß hinterlegt', () => {
    const { host, horizontal, vertical } = linesOf(
      lined({ grade: 1, height: 18, width: 80, backdrop: '#e8ecf4' }),
    );
    const backdrop = host.querySelector('rect.ab-lined-backdrop')!;
    expect(backdrop).not.toBeNull();
    expect(['x', 'y', 'width', 'height', 'fill'].map((key) => backdrop.getAttribute(key))).toEqual([
      '0',
      '0',
      '80',
      '18',
      '#e8ecf4',
    ]);
    expect(host.querySelector('svg')!.firstElementChild).toBe(backdrop);
    const paper = host.querySelector('rect.ab-lined-paper')!;
    expect(['x', 'y', 'width', 'height', 'fill'].map((key) => paper.getAttribute(key))).toEqual([
      '3',
      '3',
      '74',
      '12',
      '#ffffff',
    ]);
    expect(horizontal[0]!.getAttribute('x1')).toBe('3');
    expect(horizontal[0]!.getAttribute('x2')).toBe('77');
    expect(vertical.map((line) => line.getAttribute('x1'))).toEqual(['3', '77']);
  });

  it('Klasse 3: hervorgehobene oder gefärbte Hauptzeile füllt den Kasten', () => {
    const fill = (item: LinedTextItem) => {
      const host = document.createElement('div');
      host.innerHTML = markup(item);
      return Array.from(host.querySelectorAll('rect'))
        .filter((rect) => rect.getAttribute('y') === '0' && rect.getAttribute('height') === '5')
        .map((rect) => rect.getAttribute('fill'));
    };
    expect(fill(lined({ grade: 3, height: 5, highlightMainRow: true }))).toContain('#fdf3d3');
    expect(fill(lined({ grade: 3, height: 5, rowFill: '#ff0000' }))).toContain('#ff0000');
  });

  it('ohne Hintergrund kein Rechteck dahinter', () => {
    expect(markup(lined({ height: 12 }))).not.toContain('ab-lined-backdrop');
  });

  it('zeichnet das Schreiblernhaus', () => {
    const html = markup(lined({ writingHouse: 'both', height: 12 }));
    // Je Haus ein rotes Dach.
    expect(html.match(/fill="#f07167"/g)?.length).toBe(2);
  });

  it('tönt mit Zeilenhaus Himmel, Haus und Keller', () => {
    const html = markup(lined({ writingHouse: 'left', height: 12 }));
    for (const color of ['#dbeefc', '#fff4c2', '#efe3d6']) expect(html).toContain(color);
  });

  it('zeichnet das Haus schwarz-weiß ohne getönte Bänder', () => {
    const html = markup(lined({ writingHouse: 'left', writingHouseStyle: 'mono', height: 12 }));
    expect(html).not.toContain('#f07167');
    for (const color of ['#dbeefc', '#fff4c2', '#efe3d6']) expect(html).not.toContain(color);
    expect(html).toContain('stroke-dasharray="0.8 0.6"');
  });

  it('lässt eigene Bandfarben vor den Hausfarben gelten', () => {
    const html = markup(lined({ writingHouse: 'left', rowFill: '#ff0000', height: 12 }));
    expect(html).toContain('#ff0000');
    expect(html).not.toContain('#fff4c2');
  });

  it('färbt die Hauptzeile ein', () => {
    expect(markup(lined({ highlightMainRow: true, height: 12 }))).toContain('<rect');
  });
});

describe('Karofeld (2.8)', () => {
  const grid = (overrides: Partial<GridItem> = {}): GridItem => ({
    ...base,
    type: 'grid',
    width: 50,
    height: 30,
    cellWidth: 10,
    cellHeight: 10,
    display: 'squares',
    cells: [],
    ...overrides,
  });

  it('leitet Spalten und Zeilen aus der Größe ab', () => {
    expect(gridGeometry(grid())).toMatchObject({ cols: 5, rows: 3 });
  });

  it('macht Komma- und Klammerspalten halb so breit', () => {
    const geometry = gridGeometry(grid({ narrowColumns: [2] }));
    expect(geometry.columnWidths).toEqual([10, 10, 5, 10, 10]);
  });

  it('zeichnet ein Zeichen je Kästchen', () => {
    const html = markup(grid({ cells: [{ row: 0, col: 1, state: 'empty', label: '7' }] }));
    expect(html).toContain('>7<');
  });

  it('kreuzt Kästchen durch und füllt sie', () => {
    const html = markup(
      grid({
        cells: [
          { row: 0, col: 0, state: 'crossed' },
          { row: 1, col: 1, state: 'filled', color: '#1f5fbf' },
        ],
      }),
    );
    expect(html).toContain('fill="#1f5fbf"');
    expect((html.match(/<line/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it('zeichnet Punkte, Kreise und isometrisches Raster', () => {
    expect(markup(grid({ display: 'dots' }))).toContain('<circle');
    expect(markup(grid({ display: 'circles' }))).toContain('<circle');
    expect(markup(grid({ display: 'iso' }))).toContain('<line');
  });

  it('zeichnet dicken Rand und Lösungsstrich', () => {
    const html = markup(grid({ thickBorder: true, solutionRule: 'double' }));
    expect(html).toContain('stroke-width="0.63"');
    expect((html.match(/<line/g) ?? []).length).toBe(2);
  });
});

describe('Formen (2.3)', () => {
  const shape = (overrides: Partial<ShapeItem> = {}): ShapeItem => ({
    ...base,
    type: 'shape',
    kind: 'rect',
    stroke: { color: '#1a1a1a', weight: 0.4 },
    fill: { kind: 'none' },
    params: {},
    ...overrides,
  });

  it('rechnet Vieleck, Stern und Bruchkreis', () => {
    expect(polygonPoints(60, 60, 3).split(' ')).toHaveLength(3);
    expect(starPoints(60, 60, 5).split(' ')).toHaveLength(10);
    const sectors = fractionSectors(60, 60, 4, 1);
    expect(sectors).toHaveLength(4);
    expect(sectors.filter((sector) => sector.filled)).toHaveLength(1);
  });

  it('zeichnet jede Form', () => {
    expect(markup(shape({ kind: 'line' }))).toContain('<line');
    expect(markup(shape({ kind: 'arrow' }))).toContain('marker-end');
    expect(markup(shape({ kind: 'arc' }))).toContain('<path');
    expect(markup(shape({ kind: 'rect' }))).toContain('<rect');
    expect(markup(shape({ kind: 'roundRect', params: { radius: 4 } }))).toContain('rx="4"');
    expect(markup(shape({ kind: 'diamond' }))).toContain('<polygon');
    expect(markup(shape({ kind: 'ellipse' }))).toContain('<ellipse');
    expect(markup(shape({ kind: 'polygon', params: { sides: 6 } }))).toContain('<polygon');
    expect(markup(shape({ kind: 'star', params: { points: 6 } }))).toContain('<polygon');
    expect(markup(shape({ kind: 'pyramid' }))).toContain('<polygon');
    expect(markup(shape({ kind: 'fractionCircle', params: { segments: 8, filled: 3 } }))).toContain(
      '<path',
    );
  });

  it('setzt Linienstil und Füllung', () => {
    expect(markup(shape({ stroke: { color: '#1f5fbf', weight: 0.6, dash: 'dashed' } }))).toContain(
      'stroke-dasharray',
    );
    expect(markup(shape({ fill: { kind: 'solid', color: '#e8ecf4' } }))).toContain(
      'fill="#e8ecf4"',
    );
    expect(
      markup(shape({ fill: { kind: 'pattern', pattern: 'hatch', color: '#1a1a1a' } })),
    ).toContain('<pattern');
    expect(markup(shape({ fill: { kind: 'grid', step: 5, color: '#9aa3b2' } }))).toContain(
      '<pattern',
    );
  });
});

describe('Tabelle (2.5)', () => {
  const table: TableItem = {
    ...base,
    type: 'table',
    rows: [10, 10],
    cols: [20, 20],
    padding: 1,
    cells: [
      [
        {
          content: emptyRichText('A1'),
          borders: { top: { kind: 'line' }, left: { kind: 'line' } },
          span: { rows: 1, cols: 2 },
        },
        { content: emptyRichText('A2'), borders: {} },
      ],
      [
        { content: emptyRichText('B1'), borders: { bottom: { kind: 'line' } }, fill: '#eceef2' },
        { content: emptyRichText('B2'), borders: {} },
      ],
    ],
  };

  it('zeichnet Zellen, Verbund und Hintergrund', () => {
    const html = markup(table).toLowerCase();
    expect(html).toContain('colspan="2"');
    expect(html).toContain('a1');
    expect(html).toContain('background:#eceef2');
    expect(html).not.toContain('a2'); // von der verbundenen Zelle überdeckt
  });

  it('setzt Rahmen je Linie', () => {
    const html = markup(table);
    expect(html).toContain('border-top:0.3mm solid');
    expect(html).toContain('border-bottom:0.3mm solid');
  });
});

describe('Bild (2.4)', () => {
  const image: ImageItem = {
    ...base,
    type: 'image',
    assetId: 'a-1',
    crop: { top: 0, right: 0, bottom: 0, left: 0 },
    flip: { horizontal: false, vertical: false },
    whiteToTransparent: false,
    opacity: 1,
    style: 'color',
  };

  it('meldet ein fehlendes Bild', () => {
    expect(markup(image)).toContain('Bild fehlt');
  });

  it('zeichnet das Bild mit Stil und Spiegelung', () => {
    const withAsset: WorksheetDocument = {
      ...doc,
      assets: {
        'a-1': {
          id: 'a-1',
          kind: 'image',
          mime: 'image/png',
          hash: 'a'.repeat(64),
          meta: { name: 'Maus', tags: [] },
          license: { spdx: 'CC0-1.0', attributionRequired: false },
        },
      },
    };
    const html = renderToStaticMarkup(
      <FieldContent
        item={{ ...image, style: 'bw', flip: { horizontal: true, vertical: false }, opacity: 0.5 }}
        context={{ ...context('print', withAsset), assetUrl: () => '/assets/a.png' }}
      />,
    );
    expect(html).toContain('src="/assets/a.png"');
    expect(html).toContain('alt="Maus"');
    expect(html).toContain('grayscale(1)');
    expect(html).toContain('scale(-1, 1)');
    expect(html).toContain('opacity:0.5');
  });

  const croppedHtml = (crop: ImageItem['crop']) =>
    renderToStaticMarkup(
      <FieldContent
        item={{ ...image, crop }}
        context={{ ...context('print', doc), assetUrl: () => '/assets/a.png' }}
      />,
    );

  it('schneidet einseitig zu, ohne das Bild zu verschieben', () => {
    const html = croppedHtml({ top: 0, right: 0, bottom: 0, left: 0.2 });
    expect(html).toContain('width:125%');
    expect(html).toContain('left:-25%');
    expect(html).toContain('height:100%');
    expect(html).toContain('top:0%');
    expect(html).not.toContain('clip-path');
  });

  it('spiegelt am Bild selbst, damit „Weiß transparent“ mit dem Hintergrund mischt', () => {
    const html = renderToStaticMarkup(
      <FieldContent
        item={{
          ...image,
          crop: { top: 0, right: 0.2, bottom: 0, left: 0 },
          flip: { horizontal: true, vertical: false },
          whiteToTransparent: true,
        }}
        context={{ ...context('print', doc), assetUrl: () => '/assets/a.png' }}
      />,
    );
    // Kein Zwischen-Element mit eigener Transformation (das würde das Mischen isolieren).
    expect(html).not.toMatch(/<div[^>]*transform/);
    expect(html).toMatch(
      /<img[^>]*transform:scale\(-1, 1\)[^>]*mix-blend-mode:multiply|<img[^>]*mix-blend-mode:multiply[^>]*transform:scale\(-1, 1\)/,
    );
    // Gespiegelt zeigt das Feld den Ausschnitt links vom rechten Rand: Versatz aus „rechts“.
    expect(html).toContain('left:-25%');
  });

  it('schneidet oben zu', () => {
    const html = croppedHtml({ top: 0.5, right: 0, bottom: 0, left: 0 });
    expect(html).toContain('height:200%');
    expect(html).toContain('top:-100%');
  });
});

describe('Silbenbögen und Zeilenumbruch', () => {
  const words = (text: string, effects: TextItem['effects']) => {
    const host = document.createElement('div');
    host.innerHTML = markup(textItem({ content: emptyRichText(text), effects }));
    return [...host.querySelectorAll('.ab-word')].map((word) => word.textContent);
  };

  it('hält die Silben eines Wortes samt Satzzeichen zusammen', () => {
    expect(words('Haufen Blätter. Im Winter', [{ type: 'syllableArcs' }])).toEqual([
      'Haufen',
      'Blätter.',
      'Im',
      'Winter',
    ]);
  });

  it('auch bei Silbenfarben mit Bögen', () => {
    expect(
      words('Er schläft.', [
        { type: 'syllableColors', palette: ['#c0392b', '#2f6fd0'] },
        { type: 'syllableArcs' },
      ]),
    ).toEqual(['Er', 'schläft.']);
  });
});

describe('Nummerierung (2.6)', () => {
  const numbering = (overrides: Partial<NumberingItem> = {}): NumberingItem => ({
    ...base,
    type: 'numbering',
    auto: true,
    ...overrides,
  });

  it('nimmt eine eigene Schriftfarbe, sonst die Textfarbe', () => {
    expect(markup(numbering({ color: '#ffffff' }))).toContain('color:#ffffff');
    expect(markup(numbering())).toContain(`color:${doc.styles.textColor}`);
  });

  it('zählt über Seiten hinweg', () => {
    const document: WorksheetDocument = {
      ...doc,
      pages: [
        { id: 'p1', items: [numbering({ id: 'n1' }), numbering({ id: 'n2' })], guides: [] },
        { id: 'p2', items: [numbering({ id: 'n3' })], guides: [] },
      ],
    };
    const numbers = numberingMap(document);
    expect(numbers.get('n1')).toBe('1.');
    expect(numbers.get('n2')).toBe('2.');
    expect(numbers.get('n3')).toBe('3.');
  });

  it('lässt manuelle Werte stehen und kennt Formate', () => {
    const document: WorksheetDocument = {
      ...doc,
      pages: [
        {
          id: 'p1',
          items: [
            numbering({ id: 'n1', auto: false, value: 'A' }),
            numbering({ id: 'n2', format: 'n)' }),
            numbering({ id: 'n3', format: '(n)', start: 10 }),
          ],
          guides: [],
        },
      ],
    };
    const numbers = numberingMap(document);
    expect(numbers.get('n1')).toBe('A');
    expect(numbers.get('n2')).toBe('1)');
    expect(numbers.get('n3')).toBe('(10)');
  });

  it('zeichnet die Nummer', () => {
    const document: WorksheetDocument = {
      ...doc,
      pages: [{ id: 'p1', items: [numbering({ id: 'it-1' })], guides: [] }],
    };
    expect(markup(numbering({ id: 'it-1' }), 'print', document)).toContain('1.');
  });
});

describe('Platzhalter', () => {
  it('nennt im Editor die Phase, bleibt im Druck leer', () => {
    // Textaufgaben bekommen ihre Darstellung erst später (Anhang D).
    const task: Item = {
      ...base,
      type: 'task',
      kind: 'wordProblem',
      mode: 'manual',
      config: { range: { min: 0, max: 20 }, taskType: 'text' },
      generator: { version: 'wordProblem@1.0.0', reseed: 0 },
      resolved: [],
      display: { cellWidth: 12, cellHeight: 8, placeholder: 'box' },
    } as Item;
    expect(markup(task, 'edit')).toContain('noch nicht erzeugt');
    expect(markup(task, 'print')).not.toContain('noch nicht erzeugt');
  });
});

describe('Farb-Token', () => {
  it('löst Lösungs- und Stellenwertfarben auf', () => {
    expect(resolveColor('#123456', doc.setup)).toBe('#123456');
    expect(resolveColor('solution', doc.setup)).toBe('#c0392b');
    const withColors = {
      ...doc.setup,
      placeValueColors: {
        ones: '#111111',
        tens: '#222222',
        hundreds: '#333333',
        thousands: '#444444',
      },
    };
    expect(resolveColor('placeValue.tens', withColors)).toBe('#222222');
    expect(resolveColor('placeValue.ones', doc.setup)).toBe('#1f5fbf');
  });
});

describe('Aufgabenfelder (3.2)', () => {
  const task = (overrides: Partial<Extract<Item, { type: 'task' }>> = {}) =>
    ({
      ...base,
      type: 'task',
      kind: 'numberWall',
      mode: 'generated',
      config: { range: { min: 0, max: 20 }, taskType: 'base', levels: 3, operation: 'add' },
      generator: { version: 'numberWall@1.0.0', reseed: 0 },
      display: { cellWidth: 12, cellHeight: 8, placeholder: 'box' },
      resolved: [
        { slot: 'r0c0', value: 3, role: 'given' },
        { slot: 'r0c1', value: 5, role: 'given' },
        { slot: 'r0c2', value: 4, role: 'given' },
        { slot: 'r1c0', value: 8, role: 'solution' },
        { slot: 'r1c1', value: 9, role: 'solution' },
        { slot: 'r2c0', value: 17, role: 'solution' },
      ],
      ...overrides,
    }) as Item;

  it('zeigt vorgegebene Zahlen und leere Kästchen im Druck', () => {
    const html = markup(task(), 'print');
    expect(html).toContain('>3<');
    expect(html).not.toContain('>17<');
    // In der Zahlenmauer steht jede Zahl in einem Kästchen.
    expect(html.match(/ab-task-box/g)).toHaveLength(6);
  });

  it('rahmt im Rechenpäckchen nur die Lücke ein', () => {
    const html = markup(
      task({
        kind: 'operations',
        resolved: [
          { slot: 'r0.first', value: 7, role: 'given' },
          { slot: 'r0.operator', value: '+', role: 'given' },
          { slot: 'r0.second', value: 5, role: 'given' },
          { slot: 'r0.result', value: 12, role: 'solution' },
        ],
      }),
      'print',
    );
    expect(html.match(/ab-task-box/g)).toHaveLength(1);
  });

  it('zeigt die Lösungen auf dem Lösungsblatt in der Lösungsfarbe', () => {
    const html = markup(task(), 'solution');
    expect(html).toContain('>17<');
    expect(html).toContain(resolveColor('solution', doc.setup));
  });

  it('zeigt die Lösungen auch im Editor', () => {
    expect(markup(task(), 'edit')).toContain('>17<');
  });

  it('zeichnet die Mauer von oben nach unten', () => {
    const html = markup(task(), 'solution');
    const order = [...html.matchAll(/data-slot="(r\dc\d)"/g)].map((match) => match[1]);
    expect(order).toEqual(['r2c0', 'r1c0', 'r1c1', 'r0c0', 'r0c1', 'r0c2']);
  });

  it('zeichnet Rechenpäckchen mit Rechenzeichen und Gleichheitszeichen', () => {
    const html = markup(
      task({
        kind: 'operations',
        resolved: [
          { slot: 'r0.first', value: 7, role: 'given' },
          { slot: 'r0.operator', value: '+', role: 'given' },
          { slot: 'r0.second', value: 5, role: 'given' },
          { slot: 'r0.result', value: 12, role: 'solution' },
        ],
      }),
      'print',
    );
    expect(html).toContain('>7<');
    expect(html).toContain('>+<');
    expect(html).toContain('>=<');
    expect(html).not.toContain('>12<');
  });

  it('zeichnet das Zahlenhaus mit Dach und Stockwerken', () => {
    const html = markup(
      task({
        kind: 'numberHouse',
        resolved: [
          { slot: 'roof', value: 8, role: 'given' },
          { slot: 'f0.left', value: 3, role: 'given' },
          { slot: 'f0.right', value: 5, role: 'solution' },
        ],
      }),
      'solution',
    );
    expect(html).toContain('ab-task-roof');
    expect(html).toContain('>8<');
    expect(html).toContain('>5<');
  });

  it('meldet im Editor, wenn noch nichts erzeugt wurde', () => {
    expect(markup(task({ resolved: [] }), 'edit')).toContain('Aufgabe noch nicht erzeugt');
    expect(markup(task({ resolved: [] }), 'print')).not.toContain('Aufgabe');
  });
});

describe('Text-Effekte (5.2)', () => {
  it('färbt die Silben und lässt den Quelltext stehen', () => {
    const item = textItem({
      content: emptyRichText('Ameise'),
      effects: [{ type: 'syllableColors', palette: ['#ff0000', '#0000ff'] }],
    });
    const html = markup(item);
    expect(html).toContain('color:#ff0000');
    expect(html).toContain('color:#0000ff');
    expect(item.content.content[0]).toMatchObject({
      content: [{ type: 'text', text: 'Ameise' }],
    });
  });

  it('zeichnet Silbenbögen und Vokalpunkte', () => {
    expect(
      markup(textItem({ content: emptyRichText('Oma'), effects: [{ type: 'syllableArcs' }] })),
    ).toContain('ab-syllable');
    expect(
      markup(textItem({ content: emptyRichText('Esel'), effects: [{ type: 'vowelDots' }] })),
    ).toContain('ab-vowel-dot');
  });

  it('macht Lücken und hängt die Lösungswörter an', () => {
    const html = markup(
      textItem({
        content: emptyRichText('Die Oma backt Kuchen'),
        effects: [
          {
            type: 'cloze',
            mode: 'word',
            placement: 'manual',
            minWordLength: 5,
            gapStyle: 'line',
            appendSolutions: { order: 'alpha', separator: ' – ' },
            reseed: 0,
          },
        ],
      }),
    );
    expect(html).toContain('ab-gap-line');
    expect(html).toContain('ab-solution-words');
    expect(html).toContain('Kuchen');
  });

  it('kombiniert Effekte', () => {
    const html = markup(
      textItem({
        content: emptyRichText('Oma'),
        effects: [{ type: 'case', to: 'upper' }, { type: 'strokesOnly' }, { type: 'mirror' }],
      }),
    );
    expect(html).toContain('OMA');
    expect(html).toContain('ab-outline');
    expect(html).toContain('ab-mirrored');
  });

  it('ohne Effekte bleibt die Darstellung unverändert', () => {
    expect(markup(textItem({ content: emptyRichText('Oma'), effects: [] }))).toContain('Oma');
  });
});

describe('Wortsuchrätsel und Schüttelwort (5.3/5.4)', () => {
  const wordSearch = (overrides: Record<string, unknown> = {}) =>
    ({
      ...base,
      width: 80,
      height: 80,
      type: 'wordSearch',
      cols: 8,
      rows: 8,
      difficulty: 'easy',
      words: ['Hund', 'Maus'],
      umlauts: 'keep',
      case: 'upper',
      appendWords: true,
      highlightFirst: true,
      reseed: 0,
      ...overrides,
    }) as Item;

  it('zeichnet ein Raster mit allen Feldern und die Wortliste', () => {
    const html = markup(wordSearch());
    expect([...html.matchAll(/ab-wordsearch-cell/g)]).toHaveLength(64);
    expect(html).toContain('ab-wordsearch-words');
    expect(html).toContain('ab-wordsearch-first');
  });

  it('hebt die Lösung nur auf dem Lösungsblatt hervor', () => {
    expect(markup(wordSearch(), 'print')).not.toContain('ab-found');
    expect(markup(wordSearch(), 'solution')).toContain('ab-found');
  });

  it('verteilt die Buchstaben des Schüttelworts', () => {
    const item = {
      ...base,
      type: 'letterCloud',
      text: 'Ameise',
      highlightFirst: true,
      colorVariant: 'syllables',
      reseed: 0,
    } as Item;
    const html = markup(item);
    expect([...html.matchAll(/ab-cloud-piece/g)]).toHaveLength(6);
    expect(html).toContain('ab-cloud-first');
    expect(markup(item, 'solution')).toContain('Ameise');
  });

  it('Schüttelwort ohne eigene Größe ist gut lesbar (mindestens 20 pt)', () => {
    const item = {
      ...base,
      type: 'letterCloud',
      text: 'Ameise',
      highlightFirst: true,
      colorVariant: 'none',
      reseed: 0,
    } as Item;
    expect(markup(item)).toMatch(/font-size:\s*20pt/);
    expect(markup({ ...item, fontSize: 12 } as Item)).toMatch(/font-size:\s*12pt/);
  });

  it('Schüttelwort als Wolke zeigt den Umriss der Wolke', () => {
    const item = {
      ...base,
      type: 'letterCloud',
      text: 'Ameise',
      motif: 'cloud',
      highlightFirst: true,
      colorVariant: 'none',
      reseed: 0,
    } as Item;
    expect(markup(item)).toContain('ab-cloud-outline');
    expect(markup({ ...item, motif: 'heart' } as Item)).not.toContain('ab-cloud-outline');
  });
});

describe('Mathematikfelder (6.1)', () => {
  const task = (
    kind: string,
    resolved: Record<string, unknown>[],
    extra: Record<string, unknown> = {},
  ) =>
    ({
      ...base,
      width: 80,
      height: 60,
      type: 'task',
      kind,
      mode: 'generated',
      config: { range: { min: 0, max: 100 }, taskType: 'x' },
      generator: { version: `${kind}@1.0.0`, reseed: 0 },
      display: { cellWidth: 12, cellHeight: 8, placeholder: 'box' },
      resolved,
      ...extra,
    }) as Item;

  it('zeichnet das Zwanzigerfeld mit Punkten in zwei Farben', () => {
    const dots = Array.from({ length: 20 }, (_, index) => ({
      slot: `p${index}`,
      value: index < 3 ? 'a' : index < 7 ? 'b' : null,
      role: 'given',
    }));
    const html = markup(
      task('twentyFrame', [
        ...dots,
        { slot: 'task.first', value: 3, role: 'solution' },
        { slot: 'task.operator', value: '+', role: 'given' },
        { slot: 'task.second', value: 4, role: 'solution' },
        { slot: 'task.result', value: 7, role: 'solution' },
      ]),
    );
    expect([...html.matchAll(/ab-frame-cell/g)]).toHaveLength(20);
    expect([...html.matchAll(/ab-dot/g)]).toHaveLength(7);
  });

  it('streicht abgezogene Punkte durch', () => {
    const html = markup(
      task('tenFrame', [
        { slot: 'p0', value: 'a', role: 'given' },
        { slot: 'p1', value: 'x', role: 'given' },
      ]),
    );
    expect(html).toContain('ab-dot-crossed');
  });

  it('zeichnet die Hundertertafel mit Lücken', () => {
    const cells = [
      { slot: 'c0_0', value: 1, role: 'given' },
      { slot: 'c0_1', value: 2, role: 'solution' },
    ];
    expect(markup(task('hundredChart', cells), 'print')).not.toContain('>2<');
    expect(markup(task('hundredChart', cells), 'solution')).toContain('>2<');
  });

  it('zeichnet den Zahlenstrahl samt Sprungbogen', () => {
    const html = markup(
      task('numberLine', [
        { slot: 't0', value: 0, role: 'given' },
        { slot: 't1', value: null, role: 'blank' },
        { slot: 't2', value: 10, role: 'solution' },
        { slot: 'j0', value: '0→10', role: 'given' },
      ]),
    );
    expect(html).toContain('<svg');
    expect(html).toContain('<path');
    expect(html).toContain('+10');
  });

  it('zeichnet die Uhr mit Zeigern', () => {
    const cells = [
      { slot: 't0.hour', value: 3, role: 'given' },
      { slot: 't0.minute', value: 15, role: 'given' },
      { slot: 't0.text', value: '3:15', role: 'solution' },
    ];
    expect(markup(task('clock', cells), 'print')).toContain('ab-clock-face');
    expect(markup(task('clock', cells), 'solution')).toContain('3:15');
    expect(markup(task('clock', cells), 'print')).not.toContain('3:15');
  });

  it('zeichnet das Rechendreieck', () => {
    const html = markup(
      task('numberTriangle', [
        { slot: 'corner0', value: 3, role: 'given' },
        { slot: 'edge0', value: 8, role: 'solution' },
      ]),
    );
    expect(html).toContain('ab-triangle');
    expect(html).toContain('>3<');
  });

  it('zeichnet Pfeilbild und Zahlenkette', () => {
    const arrow = markup(
      task('arrowChain', [
        { slot: 'n0', value: 4, role: 'given' },
        { slot: 'op0', value: '+3', role: 'given' },
        { slot: 'n1', value: 7, role: 'solution' },
      ]),
    );
    expect(arrow).toContain('ab-chain-arrow');
    expect(arrow).toContain('+3');

    const chain = markup(
      task('numberChain', [
        { slot: 'n0', value: 2, role: 'given' },
        { slot: 'n1', value: 4, role: 'solution' },
        { slot: 'step', value: 2, role: 'given' },
      ]),
    );
    expect(chain).toContain('+2');
  });

  it('zeichnet beim beidseitigen Pfeilbild die Umkehraufgabe', () => {
    expect(inverseOperator('+3')).toBe('−3');
    expect(inverseOperator('−3')).toBe('+3');
    expect(inverseOperator('·4')).toBe(':4');
    expect(inverseOperator(':4')).toBe('·4');
    const cells = [
      { slot: 'n0', value: 4, role: 'given' },
      { slot: 'op0', value: '+3', role: 'given' },
      { slot: 'n1', value: 7, role: 'solution' },
    ];
    const both = markup(
      task('arrowChain', [...cells, { slot: 'direction', value: 'both', role: 'given' }]),
    );
    expect(both).toContain('←');
    expect(both).toContain('−3');
    expect(markup(task('arrowChain', cells))).not.toContain('←');
    // Gesuchte Operatoren bleiben auch rückwärts leer.
    const hidden = markup(
      task('arrowChain', [
        { slot: 'n0', value: 4, role: 'given' },
        { slot: 'op0', value: '+3', role: 'solution' },
        { slot: 'n1', value: 7, role: 'given' },
        { slot: 'direction', value: 'both', role: 'given' },
      ]),
    );
    expect(hidden).toContain('←');
    expect(hidden).not.toContain('−3');
  });

  it('zeichnet die Rechentabelle', () => {
    const html = markup(
      task('arithmeticTable', [
        { slot: 'operator', value: '+', role: 'given' },
        { slot: 'h.r0', value: 3, role: 'given' },
        { slot: 'h.c0', value: 4, role: 'given' },
        { slot: 'c0_0', value: 7, role: 'solution' },
      ]),
    );
    expect(html).toContain('ab-table');
    expect(html).toContain('>+<');
  });

  it('stellt das schriftliche Rechnen stellengerecht dar', () => {
    const html = markup(
      task('writtenMethod', [
        { slot: 'operator', value: '+', role: 'given' },
        { slot: 'a0.d0', value: 1, role: 'given' },
        { slot: 'a0.d1', value: 2, role: 'given' },
        { slot: 'a1.d1', value: 9, role: 'given' },
        { slot: 'c.d0', value: 1, role: 'solution' },
        { slot: 'r.d0', value: 2, role: 'solution' },
        { slot: 'r.d1', value: 1, role: 'solution' },
      ]),
      'solution',
    );
    expect(html).toContain('ab-written');
    expect(html).toContain('ab-carry');
  });

  it('zeigt Zerlegung und Vergleich', () => {
    const decomposition = markup(
      task('decomposition', [
        { slot: 'r0.first', value: 8, role: 'given' },
        { slot: 'r0.operator', value: '+', role: 'given' },
        { slot: 'r0.second', value: 5, role: 'given' },
        { slot: 'r0.partA', value: 2, role: 'solution' },
        { slot: 'r0.partB', value: 3, role: 'solution' },
        { slot: 'r0.result', value: 13, role: 'solution' },
      ]),
    );
    expect(decomposition).toContain('ab-decomposition');
    expect(decomposition).toContain('____');

    const comparison = markup(
      task('comparison', [
        { slot: 'r0.left', value: 12, role: 'given' },
        { slot: 'r0.sign', value: '<', role: 'solution' },
        { slot: 'r0.right', value: 20, role: 'given' },
      ]),
    );
    expect(comparison).toContain('ab-comparison');
    expect(comparison).toContain('>12<');
  });

  it('färbt mit der Seitenoption alle Ziffern nach Stellenwert', () => {
    const coloured: WorksheetDocument = {
      ...doc,
      setup: {
        ...doc.setup,
        placeValueColors: {
          ones: '#1f5fbf',
          tens: '#c0392b',
          hundreds: '#2b9e63',
          thousands: '#8e44ad',
        },
        placeValueAll: true,
      },
    };
    const html = markup(
      task('arithmeticTable', [{ slot: 'h.r0', value: 123, role: 'given' }]),
      'print',
      coloured,
    );
    expect([...html.matchAll(/ab-place/g)]).toHaveLength(3);
    expect(html).toContain('#2b9e63');
  });
});

describe('Lösungsfelder und Selbstkontrolle (6.2/6.3)', () => {
  const solution = (overrides: Record<string, unknown> = {}) =>
    ({
      ...base,
      width: 40,
      height: 10,
      type: 'solutionText',
      answer: 'Haus',
      distractors: [],
      frame: 'underline',
      equalWidthOnPage: false,
      ...overrides,
    }) as Item;

  it('zeigt die Lösung nur auf dem Lösungsblatt', () => {
    expect(markup(solution(), 'print')).not.toContain('Haus');
    expect(markup(solution(), 'solution')).toContain('Haus');
    expect(markup(solution(), 'edit')).toContain('Haus');
  });

  it('kennt die drei Rahmen', () => {
    expect(markup(solution({ frame: 'box' }))).toContain('ab-solution-box');
    expect(markup(solution({ frame: 'none' }))).toContain('ab-solution-none');
  });

  it('gibt allen Lösungen einer Seite dieselbe Breite', () => {
    const page = {
      ...doc.pages[0]!,
      items: [
        solution({ id: 'it-1', width: 30, equalWidthOnPage: true }),
        solution({ id: 'it-2', width: 55, answer: 'Baum', equalWidthOnPage: true }),
      ],
    };
    const document_: WorksheetDocument = { ...doc, pages: [page] };
    expect(equalSolutionWidth(document_, 0)).toBe(55);
    const html = markup(page.items[0]!, 'print', document_);
    expect(html).toContain('width:55mm');
  });

  it('mischt Lösungen und Ablenker in der Selbstkontrolle', () => {
    const page = {
      ...doc.pages[0]!,
      items: [
        solution({ id: 'it-1', answer: '12' }),
        solution({ id: 'it-2', answer: '34' }),
        {
          ...base,
          id: 'it-3',
          type: 'selfCheck',
          linkedItemIds: ['it-1', 'it-2'],
          motif: 'snake',
          distractorCount: 2,
          reseed: 0,
        } as Item,
      ],
    };
    const document_: WorksheetDocument = { ...doc, pages: [page] };
    const html = markup(page.items[2]!, 'print', document_);
    expect([...html.matchAll(/ab-selfcheck-entry/g)]).toHaveLength(4);
    expect(html).toContain('12');
    expect(html).toContain('ab-motif-snake');
  });

  it('leere Textlösung und Selbstkontrolle erklären sich im Editor, nicht im Druck', () => {
    const empty = solution({ answer: '' });
    expect(markup(empty, 'edit')).toContain('Lösungswort eintragen');
    expect(markup(empty, 'print')).not.toContain('Lösungswort eintragen');
    const check = {
      ...base,
      type: 'selfCheck',
      linkedItemIds: [],
      motif: 'snake',
      distractorCount: 3,
      reseed: 0,
    } as Item;
    const hint = 'Mit Aufgaben verknüpfen: Alle Einstellungen → Verknüpfte Felder';
    expect(markup(check, 'edit')).toContain(hint);
    // Ohne Lösungen gibt es auch keine Ablenker („?“).
    expect(markup(check, 'edit')).not.toContain('ab-selfcheck-entry');
    expect(markup(check, 'print')).not.toContain(hint);
  });

  it('baut Ablenker aus der Lösung', () => {
    expect(distractorFor('12', 2)).toBe('14');
    expect(distractorFor('Haus', 1)).toBe('Huas');
  });
});

describe('QR-Code (7.4)', () => {
  it('zeichnet einen lesbaren QR-Code', () => {
    const matrix = qrMatrix('https://schule.example/play/ABC234');
    expect(matrix.length).toBeGreaterThanOrEqual(21);
    // Die drei Suchmuster sind dunkel.
    expect(matrix[0]![0]).toBe(true);
    expect(matrix[0]![matrix.length - 1]).toBe(true);
    expect(matrix[matrix.length - 1]![0]).toBe(true);

    const html = markup({
      ...base,
      type: 'qr',
      content: 'https://schule.example/play/ABC234',
    } as Item);
    expect(html).toContain('ab-qr');
    expect(html).toContain('<rect');
  });
});

describe('Weitere Mathematikfelder (8.1)', () => {
  const task = (kind: string, resolved: Record<string, unknown>[]) =>
    ({
      ...base,
      width: 70,
      height: 70,
      type: 'task',
      kind,
      mode: 'generated',
      config: { range: { min: 0, max: 100 }, taskType: 'x' },
      generator: { version: `${kind}@1.0.0`, reseed: 0 },
      display: { cellWidth: 12, cellHeight: 8, placeholder: 'box' },
      resolved,
    }) as Item;

  it('zeichnet das magische Quadrat samt Zauberzahl', () => {
    const cells = [
      { slot: 'sum', value: 15, role: 'given' },
      ...[0, 1, 2].flatMap((row) =>
        [0, 1, 2].map((col) => ({
          slot: `c${row}_${col}`,
          value: row * 3 + col + 1,
          role: row === 0 ? 'given' : 'solution',
        })),
      ),
    ];
    const html = markup(task('magicSquare', cells));
    expect(html).toContain('Zauberzahl');
    expect([...html.matchAll(/<td/g)]).toHaveLength(9);
  });

  it('zeichnet Operatorfeld und Rechenrad', () => {
    const operator = markup(
      task('operatorWheel', [
        { slot: 'center', value: '+5', role: 'given' },
        { slot: 'in0', value: 3, role: 'given' },
        { slot: 'out0', value: 8, role: 'solution' },
      ]),
      'solution',
    );
    expect(operator).toContain('ab-operator');
    expect(operator).toContain('+5');
    expect(operator).toContain('>8<');

    const wheel = markup(
      task('calcWheel', [
        { slot: 'op0', value: '+2', role: 'given' },
        { slot: 'r0s0', value: 4, role: 'given' },
        { slot: 'r1s0', value: 6, role: 'solution' },
      ]),
    );
    expect(wheel).toContain('ab-wheel');
    expect(wheel).toContain('+2');
  });

  it('zeichnet die Mal-Tabelle mit Summen', () => {
    const html = markup(
      task('multiplicationGrid', [
        { slot: 'f.r0', value: 3, role: 'given' },
        { slot: 'f.c0', value: 4, role: 'given' },
        { slot: 'c0_0', value: 12, role: 'solution' },
        { slot: 's.r0', value: 12, role: 'solution' },
        { slot: 's.c0', value: 12, role: 'solution' },
        { slot: 'check', value: 12, role: 'given' },
      ]),
    );
    expect(html).toContain('ab-malgrid');
    expect(html).toContain('ab-check');
  });

  it('zeichnet das Geobrett mit Gummiband', () => {
    const html = markup(
      task('geoboard', [
        { slot: 'pins', value: 5, role: 'given' },
        { slot: 'p0', value: '0,0', role: 'given' },
        { slot: 'p1', value: '2,0', role: 'given' },
        { slot: 'p2', value: '0,2', role: 'given' },
        { slot: 'answer', value: 2, role: 'solution' },
      ]),
      'solution',
    );
    expect(html).toContain('ab-geoboard');
    expect(html).toContain('<polygon');
    expect([...html.matchAll(/<circle/g)]).toHaveLength(25);
  });
});

describe('Diagramm und Formel (8.1)', () => {
  it('zeichnet Säulen, Balken und Kreis', () => {
    const chart = (kind: string) =>
      markup({
        ...base,
        width: 80,
        height: 60,
        type: 'chart',
        kind,
        points: [
          { value: 3, label: 'Hund' },
          { value: 5, label: 'Katze' },
        ],
        legend: true,
      } as Item);
    expect(chart('column')).toContain('<rect');
    expect(chart('bar')).toContain('Hund');
    expect(chart('pie')).toContain('<path');
    expect(chart('column')).toContain('ab-chart-legend');
  });

  it('übersetzt AsciiMath in MathML', () => {
    expect(asciiMathToMathML('1/2')).toContain('<mfrac><mn>1</mn><mn>2</mn></mfrac>');
    expect(asciiMathToMathML('x^2')).toContain('<msup>');
    expect(asciiMathToMathML('sqrt 9')).toContain('<msqrt>');
    expect(asciiMathToMathML('3 xx 4')).toContain('×');
    expect(asciiMathToMathML('(1+2)/3')).toContain('<mfrac><mrow>');

    const html = markup({
      ...base,
      type: 'formula',
      source: '1/2 + 1/4',
      fontSize: 16,
    } as Item);
    expect(html).toContain('<math');
    expect(html).toContain('mfrac');
  });
});

describe('Neue Formate (8.2)', () => {
  const task = (kind: string, resolved: Record<string, unknown>[]) =>
    ({
      ...base,
      width: 90,
      height: 60,
      type: 'task',
      kind,
      mode: 'generated',
      config: { range: { min: 0, max: 100 }, taskType: 'x' },
      generator: { version: `${kind}@1.0.0`, reseed: 0 },
      display: { cellWidth: 12, cellHeight: 8, placeholder: 'box' },
      resolved,
    }) as Item;

  it('zeichnet die Stellenwerttafel mit Köpfen', () => {
    const html = markup(
      task('placeValueTable', [
        { slot: 'places', value: 3, role: 'given' },
        { slot: 'r0.number', value: 345, role: 'given' },
        { slot: 'r0.p0', value: 5, role: 'solution' },
        { slot: 'r0.p1', value: 4, role: 'solution' },
        { slot: 'r0.p2', value: 3, role: 'solution' },
      ]),
    );
    expect(html).toContain('ab-places');
    expect(html).toContain('>H<');
    expect(html).toContain('>Z<');
    expect(html).toContain('>E<');
  });

  it('zeigt Rechengeld als Münzen und Scheine', () => {
    const html = markup(
      task('money', [
        { slot: 'r0.amount', value: '3,50 €', role: 'given' },
        { slot: 'r0.c0', value: 200, role: 'solution' },
        { slot: 'r0.c1', value: 100, role: 'solution' },
        { slot: 'r0.c2', value: 50, role: 'solution' },
      ]),
      'solution',
    );
    expect(html).toContain('ab-coin');
    expect(html).toContain('2 €');
  });

  it('zeichnet Mehrsystemblöcke', () => {
    const html = markup(
      task('baseTenBlocks', [
        { slot: 'r0.number', value: 123, role: 'solution' },
        { slot: 'r0.thousands', value: 0, role: 'given' },
        { slot: 'r0.hundreds', value: 1, role: 'given' },
        { slot: 'r0.tens', value: 2, role: 'given' },
        { slot: 'r0.ones', value: 3, role: 'given' },
      ]),
    );
    expect([...html.matchAll(/ab-block-hundreds/g)]).toHaveLength(1);
    expect([...html.matchAll(/ab-block-tens/g)]).toHaveLength(2);
    expect([...html.matchAll(/ab-block-ones/g)]).toHaveLength(3);
  });

  it('kreuzt bei Richtig/Falsch nur auf dem Lösungsblatt an', () => {
    const cells = [
      { slot: 'r0.text', value: '3 + 4 = 7', role: 'given' },
      { slot: 'r0.answer', value: 'richtig', role: 'solution' },
    ];
    expect(markup(task('trueFalse', cells), 'print')).not.toContain('is-marked');
    expect(markup(task('trueFalse', cells), 'solution')).toContain('is-marked');
  });

  it('zeigt Multiple Choice mit drei Kästchen', () => {
    const html = markup(
      task('multipleChoice', [
        { slot: 'r0.text', value: '3 + 4', role: 'given' },
        { slot: 'r0.o0', value: '7', role: 'given' },
        { slot: 'r0.o1', value: '8', role: 'given' },
        { slot: 'r0.o2', value: '6', role: 'given' },
        { slot: 'r0.answer', value: '7', role: 'solution' },
      ]),
      'solution',
    );
    expect([...html.matchAll(/ab-choice-option/g)]).toHaveLength(3);
    expect(html).toContain('is-marked');
  });

  it('zieht die Linien beim Zuordnen nur im Lösungsblatt', () => {
    const cells = [
      { slot: 'l0', value: '2 + 3', role: 'given' },
      { slot: 'r0', value: '5', role: 'given' },
      { slot: 'match0', value: 0, role: 'solution' },
    ];
    expect(markup(task('matching', cells), 'print')).not.toContain('<line');
    expect(markup(task('matching', cells), 'solution')).toContain('<line');
  });

  it('zeichnet das Kreuzworträtsel mit Nummern und Fragen', () => {
    const html = markup(
      task('crossword', [
        { slot: 'size', value: 5, role: 'given' },
        { slot: 'c0_0', value: 'H', role: 'solution' },
        { slot: 'c0_1', value: 'U', role: 'solution' },
        { slot: 'n0_0', value: 1, role: 'given' },
        { slot: 'q1', value: 'waagerecht: bellt', role: 'given' },
      ]),
    );
    // Nur der benutzte Teil des Gitters (1 × 2 Felder) wird gezeichnet.
    expect([...html.matchAll(/ab-crossword-cell/g)]).toHaveLength(2);
    expect(html).toContain('ab-crossword-number');
    expect(html).toContain('bellt');
    // Die Buchstaben stehen nur auf dem Lösungsblatt.
    expect(html).not.toContain('>H<');
  });

  it('Kreuzworträtsel: Hinweise nach Waagerecht und Senkrecht, ohne Hinweis eine Schreiblinie', () => {
    const html = markup(
      task('crossword', [
        { slot: 'size', value: 11, role: 'given' },
        { slot: 'c2_3', value: 'H', role: 'solution' },
        { slot: 'c2_4', value: 'U', role: 'solution' },
        { slot: 'c3_3', value: 'A', role: 'solution' },
        { slot: 'n2_3', value: 1, role: 'given' },
        { slot: 'n2_3', value: 2, role: 'given' },
        { slot: 'q1', value: 'waagerecht: Er bellt.', role: 'given' },
        { slot: 'q2', value: 'senkrecht: ', role: 'given' },
      ]),
    );
    // Zeilen 2–3, Spalten 3–4 → 2 × 2 Felder.
    expect([...html.matchAll(/ab-crossword-cell/g)]).toHaveLength(4);
    const across = html.indexOf('Waagerecht');
    const down = html.indexOf('Senkrecht');
    expect(across).toBeGreaterThan(-1);
    expect(down).toBeGreaterThan(across);
    expect(html.slice(across, down)).toContain('Er bellt.');
    expect(html.slice(down)).toContain('ab-write-line');
    expect(html).not.toContain('waagerecht:');
  });

  it('Kreuzworträtsel: Hinweis ohne Richtungsangabe bleibt erhalten', () => {
    const html = markup(
      task('crossword', [
        { slot: 'size', value: 5, role: 'given' },
        { slot: 'c0_0', value: 'H', role: 'solution' },
        { slot: 'n0_0', value: 1, role: 'given' },
        { slot: 'q1', value: 'Ein Tier mit vier Pfoten', role: 'given' },
      ]),
    );
    expect(html).toContain('Ein Tier mit vier Pfoten');
    expect(html).not.toContain('ab-write-line');
  });

  it('zeigt Silbenkärtchen und Schreiblinien', () => {
    const html = markup(
      task('syllablePuzzle', [
        { slot: 's0', value: 'sche', role: 'given' },
        { slot: 's1', value: 'Ta', role: 'given' },
        { slot: 'w0', value: 'Tasche', role: 'solution' },
      ]),
    );
    expect([...html.matchAll(/ab-syllable-card"/g)]).toHaveLength(2);
    expect(html).not.toContain('Tasche');
  });

  it('zeichnet die Anlauttabelle', () => {
    const html = markup(
      task('phonicsTable', [
        { slot: 'cols', value: 2, role: 'given' },
        { slot: 'c0.letter', value: 'A', role: 'given' },
        { slot: 'c0.word', value: 'Affe', role: 'given' },
      ]),
    );
    expect(html).toContain('ab-phonics');
    expect(html).toContain('Affe');
  });

  it('zeichnet Piktogramme mit Beschriftung', () => {
    const html = markup({
      ...base,
      width: 20,
      height: 24,
      type: 'pictogram',
      symbol: 'cut',
      label: 'Ausschneiden',
    } as Item);
    expect(html).toContain('ab-pictogram');
    expect(html).toContain('Ausschneiden');
    expect(html).toContain('<path');
  });

  const pictogram = (extra: Record<string, unknown> = {}) => {
    const host = document.createElement('div');
    host.innerHTML = markup({
      ...base,
      width: 20,
      height: 24,
      type: 'pictogram',
      symbol: 'ruler',
      label: 'Lineal',
      ...extra,
    } as Item);
    return host;
  };

  it('Piktogramm ohne Hintergrund: keine Kachel', () => {
    expect(pictogram().querySelector('.ab-pictogram-tile')).toBeNull();
  });

  it('Piktogramm mit Hintergrund: Kachel in Farbe, Beschriftung außerhalb', () => {
    const host = pictogram({ background: '#1f5fbf', color: '#ffffff' });
    const tile = host.querySelector('.ab-pictogram-tile')!;
    expect(tile).not.toBeNull();
    expect(tile.getAttribute('fill')).toBe('#1f5fbf');
    expect(host.querySelector('svg path')!.getAttribute('stroke')).toBe('#ffffff');
    const label = host.querySelector('.ab-pictogram-label')!;
    expect(label.textContent).toBe('Lineal');
    expect(host.querySelector('svg')!.contains(label)).toBe(false);
  });

  it('Kachel-Token wird aufgelöst', () => {
    const tile = pictogram({ background: 'accent' }).querySelector('.ab-pictogram-tile')!;
    expect(tile.getAttribute('fill')).toBe(resolveColor('accent', doc.setup));
  });

  it('Kachel: quadratisch im Symbolraster, runde Ecken, Symbol mit 15 % Abstand', () => {
    const host = pictogram({ background: '#1f5fbf' });
    const tile = host.querySelector('.ab-pictogram-tile')!;
    expect(tile.tagName.toLowerCase()).toBe('rect');
    expect([tile.getAttribute('width'), tile.getAttribute('height')]).toEqual(['24', '24']);
    expect(Number(tile.getAttribute('rx'))).toBeCloseTo(24 * 0.22, 2);
    expect(host.querySelector('svg g')!.getAttribute('transform')).toBe(
      'translate(3.6 3.6) scale(0.7)',
    );
    // Ohne Kachel bleibt das Symbol in voller Größe.
    expect(pictogram().querySelector('svg g')).toBeNull();
  });
});

describe('Textaufgabe', () => {
  const oneStep = [
    { slot: 'template', value: 'geld-buch', role: 'given' },
    { slot: 'text', value: 'Mia hat 14 €. Sie kauft ein Buch für 6 €.', role: 'given' },
    { slot: 'question', value: 'Wie viel Geld hat Mia noch?', role: 'given' },
    { slot: 'calc0.expr', value: '14 € − 6 €', role: 'given' },
    { slot: 'calc0.result', value: '8 €', role: 'solution' },
    { slot: 'answer', value: 'Mia hat noch {=1} übrig.', role: 'given' },
    { slot: 'result', value: '8 €', role: 'solution' },
  ];
  const twoSteps = [
    { slot: 'template', value: 'sach-turnhalle', role: 'given' },
    { slot: 'text', value: 'In der Turnhalle sind 12 Kinder.', role: 'given' },
    { slot: 'question', value: 'Wie viele?', role: 'given' },
    { slot: 'calc0.expr', value: '12 − 5', role: 'given' },
    { slot: 'calc0.result', value: '7', role: 'solution' },
    { slot: 'calc1.expr', value: '{=1} + 3', role: 'given' },
    { slot: 'calc1.result', value: '10', role: 'solution' },
    { slot: 'answer', value: 'Jetzt sind {=2} Kinder da.', role: 'given' },
    { slot: 'result', value: '10', role: 'solution' },
  ];
  const problem = (resolved: Record<string, unknown>[], display: Record<string, unknown> = {}) =>
    ({
      ...base,
      width: 170,
      height: 80,
      type: 'task',
      kind: 'wordProblem',
      mode: 'generated',
      config: { range: { min: 0, max: 100 }, taskType: 'text' },
      generator: { version: 'wordProblem@1.0.0', reseed: 0 },
      display,
      resolved,
    }) as Item;
  const plain = (html: string) => html.replace(/<[^>]+>/gu, ' ').replace(/\s+/gu, ' ');

  it('zeigt im Druck Text und Frage, aber keine Lösung', () => {
    const html = plain(markup(problem(oneStep)));
    expect(html).toContain('Mia hat 14 €.');
    expect(html).toContain('Wie viel Geld hat Mia noch?');
    expect(html).toContain('F:');
    expect(html).toContain('R:');
    expect(html).toContain('A:');
    expect(html).not.toContain('8 €');
    expect(html).not.toContain('{=');
    expect(markup(problem(oneStep))).toContain('ab-wordproblem-grid');
  });

  it('füllt auf dem Lösungsblatt alles aus', () => {
    const html = plain(markup(problem(oneStep), 'solution'));
    expect(html).toContain('14 € − 6 € = 8 €');
    expect(html).toContain('Mia hat noch 8 € übrig.');
  });

  it('lässt bei „Rechnung ohne Ergebnis“ alle Ergebnisse frei', () => {
    const html = plain(markup(problem(twoSteps, { calc: 'noResult' })));
    expect(html).toContain('12 − 5 =');
    expect(html).toContain('+ 3 =');
    expect(html).not.toContain('7');
    expect(html).not.toContain('10');
    const solved = plain(markup(problem(twoSteps, { calc: 'noResult' }), 'solution'));
    expect(solved).toContain('7 + 3 = 10');
  });

  it('zeigt beim Satzanfang nur den Anfang', () => {
    const html = plain(markup(problem(oneStep, { answer: 'start' })));
    expect(html).toContain('Mia hat noch');
    expect(html).not.toContain('übrig');
  });

  it('kann die Frage offen lassen', () => {
    expect(plain(markup(problem(oneStep, { question: 'line' })))).not.toContain('Wie viel Geld');
    expect(plain(markup(problem(oneStep, { question: 'line' }), 'solution'))).toContain(
      'Wie viel Geld',
    );
  });

  it('zeigt Zeichenplatz und Rechenkaro nach Wahl', () => {
    expect(markup(problem(oneStep, { drawing: true }))).toContain('ab-wordproblem-drawing');
    expect(markup(problem(oneStep))).not.toContain('ab-wordproblem-drawing');
    expect(markup(problem(oneStep, { grid: false }))).not.toContain('ab-wordproblem-grid');
  });

  it('gibt der Selbstkontrolle nur das Endergebnis', () => {
    const linked = { ...problem(oneStep), id: 'it-wp' } as Item;
    const check = {
      ...base,
      id: 'it-check',
      type: 'selfCheck',
      linkedItemIds: ['it-wp'],
      motif: 'rect',
      distractorCount: 0,
      reseed: 0,
    } as Item;
    const document_ = {
      ...doc,
      pages: [{ ...doc.pages[0]!, items: [linked, check] }],
    } as WorksheetDocument;
    expect(linkedAnswers(check as SelfCheckItem, document_)).toEqual(['8 €']);
  });

  it('bildet Ablenker im gleichen Format', () => {
    const euro = distractorFor('8 €', 3);
    expect(euro).toMatch(/^\d+ €$/u);
    expect(euro).not.toBe('8 €');
    expect(distractorFor('2,50 €', 2)).toMatch(/^\d+,\d{2} €$/u);
    expect(distractorFor('15:30 Uhr', 2)).toMatch(/^\d{1,2}:\d{2} Uhr$/u);
    expect(distractorFor('15:30 Uhr', 2)).not.toBe('15:30 Uhr');
    expect(distractorFor('1 h 15 min', 1)).toMatch(/(min|h)$/u);
    expect(distractorFor('45 min', 1)).toMatch(/min$/u);
    expect(distractorFor('2,5', 1)).toContain(',');
    expect(distractorFor('2,5', 1)).not.toBe('2,5');
  });
});

describe('Bild als Lösung', () => {
  const asset = (id: string, name: string) => ({
    id,
    kind: 'image' as const,
    mime: 'image/png',
    hash: 'a'.repeat(64),
    meta: { name, tags: [] },
    license: { spdx: 'CC0-1.0', attributionRequired: false },
  });
  const withImages: WorksheetDocument = {
    ...doc,
    assets: {
      'as-r': asset('as-r', 'Richtig'),
      'as-f1': asset('as-f1', 'Falsch1'),
      'as-f2': asset('as-f2', 'Falsch2'),
    },
  };
  const item = (overrides: Record<string, unknown> = {}) =>
    ({
      ...base,
      width: 80,
      height: 40,
      type: 'solutionImage',
      correctAssetId: 'as-r',
      distractorAssetIds: ['as-f1', 'as-f2'],
      ...overrides,
    }) as Item;
  const render = (entry: Item, mode: RenderMode = 'print') =>
    renderToStaticMarkup(
      <FieldContent
        item={entry}
        context={{ ...context(mode, withImages), assetUrl: (id) => `/assets/${id}.png` }}
      />,
    );
  const order = (html: string) => [...html.matchAll(/alt="(\w+)"/gu)].map((match) => match[1]);

  it('zeigt alle Bilder mit Ankreuzkästchen, ohne Kreuz im Druck', () => {
    const html = render(item());
    expect(order(html)).toHaveLength(3);
    expect(html.match(/ab-solution-image-box/gu)).toHaveLength(3);
    expect(html).not.toContain('is-correct');
  });

  it('kreuzt auf dem Lösungsblatt genau das richtige Bild an', () => {
    const html = render(item(), 'solution');
    expect(html.match(/is-correct/gu)).toHaveLength(1);
  });

  it('mischt fest je Feld und neu beim Würfeln', () => {
    expect(order(render(item()))).toEqual(order(render(item())));
    const orders = new Set(
      [0, 1, 2, 3, 4, 5].map((reseed) => order(render(item({ reseed }))).join(',')),
    );
    expect(orders.size).toBeGreaterThan(1);
  });

  it('überspringt fehlende Bilder', () => {
    expect(order(render(item({ distractorAssetIds: ['as-f1', 'fehlt'] })))).toHaveLength(2);
  });

  it('bleibt ohne falsche Bilder wie bisher', () => {
    const html = render(item({ distractorAssetIds: [] }));
    expect(html).toContain('ab-solution-blank');
    expect(html).not.toContain('<img');
    expect(render(item({ distractorAssetIds: [] }), 'solution')).toContain('<img');
  });

  it('bittet im Editor um ein Bild, wenn keins gewählt ist', () => {
    expect(render(item({ correctAssetId: '', distractorAssetIds: [] }), 'edit')).toContain(
      'Bild wählen',
    );
    expect(render(item({ correctAssetId: '', distractorAssetIds: [] }))).not.toContain(
      'Bild wählen',
    );
  });
});

describe('Inhalt skalieren (Größe in %)', () => {
  const exercise = (extra: Record<string, unknown> = {}) =>
    ({
      ...base,
      width: 80,
      height: 40,
      type: 'task',
      kind: 'operations',
      mode: 'generated',
      config: { range: { min: 0, max: 20 }, taskType: 'x' },
      generator: { version: 'operations@1.0.0', reseed: 0 },
      display: { cellWidth: 12, cellHeight: 8, placeholder: 'box' },
      resolved: [],
      ...extra,
    }) as Item;
  const host = (item: Item) => {
    const element = document.createElement('div');
    element.innerHTML = markup(item);
    return element;
  };

  it('ohne contentScale kein Wrapper (alte Blätter unverändert)', () => {
    expect(host(exercise()).querySelector('.ab-scaled')).toBeNull();
    expect(contentScaleOf(exercise())).toBe(1);
  });

  it('Übung mit 125 %: Inhalt in 80 % Breite gelegt und um 1,25 vergrößert', () => {
    const wrapper = host(exercise({ contentScale: 1.25 })).querySelector<HTMLElement>(
      '.ab-scaled',
    )!;
    expect(wrapper).not.toBeNull();
    expect(wrapper.style.transform).toBe('scale(1.25)');
    expect(wrapper.style.width).toBe('80%');
    expect(wrapper.style.height).toBe('80%');
  });

  it('handgezeichnete Linien liegen im skalierten Inhalt', () => {
    const document_ = { ...doc, setup: { ...doc.setup, handDrawn: true } };
    const element = document.createElement('div');
    element.innerHTML = markup(exercise({ contentScale: 2 }), 'print', document_);
    expect(element.querySelector('.ab-scaled > .ab-rough-overlay')).not.toBeNull();
  });

  it('Textfeld skaliert seinen Inhalt nicht', () => {
    const text = {
      ...base,
      type: 'text',
      content: emptyRichText('Hallo'),
      effects: [],
      padding: 1,
      contentScale: 2,
    } as Item;
    expect(host(text).querySelector('.ab-scaled')).toBeNull();
    expect(contentScaleOf(text)).toBe(1);
  });

  it('gilt für alle Übungstypen aus „Üben“', () => {
    expect([...SCALES_CONTENT].sort()).toEqual(
      ['letterCloud', 'selfCheck', 'solutionImage', 'solutionText', 'task', 'wordSearch'].sort(),
    );
  });
});

describe('Größe: Felder, die selbst mit der Rahmengröße rechnen', () => {
  it('Zahlenstrahl zeichnet sich in Rahmen ÷ Größe (sonst doppelt skaliert)', () => {
    const item = {
      ...base,
      width: 90,
      height: 30,
      contentScale: 1.5,
      type: 'task',
      kind: 'numberLine',
      mode: 'generated',
      config: { range: { min: 0, max: 20 }, taskType: 'x' },
      generator: { version: 'numberLine@1.0.0', reseed: 0 },
      display: { cellWidth: 12, cellHeight: 8, placeholder: 'box' },
      resolved: [
        { slot: 't0', value: 0, role: 'given' },
        { slot: 't1', value: 10, role: 'given' },
      ],
    } as Item;
    const host = document.createElement('div');
    host.innerHTML = markup(item);
    const svg = host.querySelector<SVGSVGElement>('svg.ab-numberline')!;
    expect(svg.getAttribute('viewBox')).toBe('0 0 60 20');
    expect(svg.style.width).toBe('60mm');
  });

  it('Lösungstext: Breite in Rahmen ÷ Größe; gleiche sichtbare Breite pro Seite', () => {
    const solution = (id: string, width: number, contentScale?: number) =>
      ({
        ...base,
        id,
        width,
        height: 10,
        type: 'solutionText',
        answer: 'Haus',
        frame: 'line',
        equalWidthOnPage: true,
        ...(contentScale ? { contentScale } : {}),
      }) as Item;
    const a = solution('a', 40, 2);
    const b = solution('b', 30);
    const page = { ...doc, pages: [{ ...doc.pages[0]!, items: [a, b] }] };
    const width = (item: Item) => {
      const host = document.createElement('div');
      host.innerHTML = markup(item, 'print', page);
      return host.querySelector<HTMLElement>('.ab-solution-text')!.style.width;
    };
    // Sichtbar beide 40 mm: a liegt in 20 mm und wird verdoppelt, b liegt in 40 mm.
    expect(width(a)).toBe('20mm');
    expect(width(b)).toBe('40mm');
  });
});
