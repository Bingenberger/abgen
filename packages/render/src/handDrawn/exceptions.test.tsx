import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createDocument, type Item } from '@abgen/model';
import { numberingMap, type RenderMode } from '../context.js';
import { FieldContent } from '../fields/index.js';
import { collectHtmlOutlines, offsetMeasure, roughenSvg, ROUGH_SOURCE } from './collect.js';

/** Was beim handgezeichneten Stil exakt bleiben muss (Lineatur, Abgelesenes). */

const doc = createDocument({ seed: 1, now: new Date(0) });
const base = { id: 'it-1', x: 0, y: 0, width: 80, height: 60, rotation: 0, locked: false };

function render(item: Item, mode: RenderMode = 'print'): HTMLElement {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(
    <FieldContent
      item={item}
      context={{ document: doc, pageIndex: 0, mode, numbers: numberingMap(doc) }}
    />,
  );
  return host;
}

const task = (kind: string, resolved: Record<string, unknown>[]) =>
  ({
    ...base,
    type: 'task',
    kind,
    mode: 'generated',
    config: { range: { min: 0, max: 100 }, taskType: 'x' },
    generator: { version: `${kind}@1.0.0`, reseed: 0 },
    display: { cellWidth: 12, cellHeight: 8, placeholder: 'box' },
    resolved,
  }) as Item;

/** Nach dem Krummzeichnen: welche Elemente wurden ersetzt? */
function roughened(host: HTMLElement): { kept: Element[]; replaced: Element[] } {
  for (const svg of Array.from(host.querySelectorAll('svg'))) roughenSvg(svg, 'k', 0);
  const shapes = Array.from(host.querySelectorAll('svg line, svg circle, svg polygon, svg path'));
  return {
    kept: shapes.filter((el) => !el.hasAttribute(ROUGH_SOURCE)),
    replaced: shapes.filter((el) => el.hasAttribute(ROUGH_SOURCE)),
  };
}

describe('Ausnahmen des handgezeichneten Stils', () => {
  it('Lineatur bleibt glatt', () => {
    const host = render({
      ...base,
      type: 'linedText',
      grade: 1,
      lineHeightPercent: 100,
      ratio: '1:2:1',
      highlightMainRow: false,
    } as Item);
    expect(host.querySelector('.ab-lined')!.hasAttribute('data-ab-straight')).toBe(true);
  });

  it('QR-Code und Formel bleiben glatt', () => {
    const qr = render({ ...base, type: 'qr', content: 'https://schule.example/x' } as Item);
    expect(qr.querySelector('.ab-qr')!.closest('[data-ab-straight]')).not.toBeNull();
    const formula = render({ ...base, type: 'formula', source: '1/2' } as Item);
    expect(formula.querySelector('.ab-formula')!.hasAttribute('data-ab-straight')).toBe(true);
  });

  it('Uhr: Zeiger und Striche exakt, Zifferblatt krumm', () => {
    const host = render(
      task('clock', [
        { slot: 't0.hour', value: 3, role: 'given' },
        { slot: 't0.minute', value: 15, role: 'given' },
      ]),
    );
    const { kept, replaced } = roughened(host);
    expect(replaced.map((el) => el.tagName.toLowerCase())).toEqual(['circle']);
    expect(kept.filter((el) => el.tagName.toLowerCase() === 'line')).toHaveLength(62);
  });

  it('Zahlenstrahl: Grundlinie krumm, Striche und Bögen exakt', () => {
    const host = render(
      task('numberLine', [
        { slot: 't0', value: 0, role: 'given' },
        { slot: 't1', value: null, role: 'blank' },
        { slot: 't2', value: 10, role: 'given' },
        { slot: 'j0', value: '0→10', role: 'given' },
      ]),
    );
    const { kept, replaced } = roughened(host);
    expect(replaced).toHaveLength(1);
    expect(replaced[0]!.tagName.toLowerCase()).toBe('line');
    expect(kept.some((el) => el.tagName.toLowerCase() === 'path')).toBe(true);
  });

  it('Geobrett: Gummiband exakt', () => {
    const host = render(
      task('geoboard', [
        { slot: 'pins', value: 5, role: 'given' },
        { slot: 'p0', value: '0,0', role: 'given' },
        { slot: 'p1', value: '2,0', role: 'given' },
        { slot: 'p2', value: '0,2', role: 'given' },
      ]),
    );
    expect(roughened(host).replaced).toHaveLength(0);
  });

  it('Kreisdiagramm: Tortenstücke exakt, Achsen krumm', () => {
    const chart = (kind: string) =>
      render({
        ...base,
        type: 'chart',
        kind,
        points: [
          { value: 3, label: 'Hund' },
          { value: 5, label: 'Katze' },
        ],
        legend: true,
        axes: { showX: true, showY: true },
      } as Item);
    const pie = roughened(chart('pie'));
    expect(pie.replaced.every((el) => el.tagName.toLowerCase() !== 'path')).toBe(true);
    expect(roughened(chart('column')).replaced.length).toBeGreaterThan(0);
  });

  it('Lösungsstriche bleiben exakt', () => {
    const host = document.createElement('div');
    host.innerHTML =
      '<svg viewBox="0 0 10 10"><line class="ab-solution-stroke" x1="0" y1="0" x2="5" y2="0" stroke="red"/></svg>';
    expect(roughened(host).replaced).toHaveLength(0);
  });

  it('Schreiblinien der Textaufgabe bleiben glatt', () => {
    const host = render({
      ...base,
      type: 'task',
      kind: 'wordProblem',
      mode: 'generated',
      config: {
        range: { min: 0, max: 20 },
        template: 'sach-murmeln',
        themes: [],
        operations: [],
        steps: [1],
        decimals: 0,
      },
      generator: { version: 'wordProblem@1.0.0', reseed: 0 },
      display: {
        cellWidth: 12,
        cellHeight: 8,
        placeholder: 'box',
        question: 'line',
        calc: 'line',
        answer: 'line',
      },
      resolved: [
        { slot: 'text', value: 'Lena hat 5 Murmeln.', role: 'given' },
        { slot: 'question', value: 'Wie viele?', role: 'solution' },
        { slot: 'calc0.expr', value: '5 + 3', role: 'solution' },
        { slot: 'calc0.result', value: '8', role: 'solution' },
        { slot: 'answer', value: 'Sie hat 8.', role: 'solution' },
        { slot: 'result', value: '8', role: 'solution' },
      ],
    } as Item);
    const lines = Array.from(host.querySelectorAll('.ab-write-line'));
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) expect(line.closest('[data-ab-straight]')).not.toBeNull();
  });

  it('Piktogramm bleibt exakt, Kachel bleibt glatt', () => {
    const host = render({
      ...base,
      type: 'pictogram',
      symbol: 'abacus',
      label: 'Rechenrahmen',
      background: '#1f5fbf',
    } as Item);
    expect(host.querySelector('.ab-pictogram-tile')).not.toBeNull();
    expect(roughened(host).replaced).toHaveLength(0);
    expect(collectHtmlOutlines(host, offsetMeasure).outlines).toHaveLength(0);
  });
});
