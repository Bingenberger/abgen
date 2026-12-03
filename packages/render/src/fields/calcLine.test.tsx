import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  createDocument,
  type Cell,
  type Item,
  type SelfCheckItem,
  type WorksheetDocument,
} from '@abgen/model';
import { numberingMap, type RenderContext, type RenderMode } from '../context.js';
import { FieldContent } from './index.js';
import { calcLineLayout } from './calcLine.js';
import { linkedAnswers } from './solutions.js';

const doc = createDocument({ seed: 1, now: new Date(0) });
const context = (mode: RenderMode): RenderContext => ({
  document: doc,
  pageIndex: 0,
  mode,
  numbers: numberingMap(doc),
});

/** 47 + 38 schrittweise; `arcs` legt die Rollen fest wie der Generator. */
function row(index: number, arcs: 'given' | 'empty'): Cell[] {
  const p = `r${index}`;
  const given = arcs === 'given';
  return [
    { slot: `${p}.a`, value: 47, role: 'given' },
    { slot: `${p}.op`, value: '+', role: 'given' },
    { slot: `${p}.b`, value: 38, role: 'given' },
    { slot: `${p}.result`, value: 85, role: 'solution' },
    { slot: `${p}.s0`, value: 47, role: given ? 'given' : 'solution' },
    { slot: `${p}.s1`, value: 77, role: 'solution' },
    { slot: `${p}.s2`, value: 85, role: 'solution' },
    { slot: `${p}.j0`, value: '+30', role: given ? 'given' : 'solution' },
    { slot: `${p}.j1`, value: '+8', role: given ? 'given' : 'solution' },
  ];
}

function calcLine(arcs: 'given' | 'empty', overrides: Partial<Item> = {}): Item {
  return {
    id: 'it-cl',
    x: 0,
    y: 0,
    width: 170,
    height: 44,
    rotation: 0,
    locked: false,
    type: 'task',
    kind: 'calcLine',
    mode: 'generated',
    config: { range: { min: 0, max: 100 }, taskType: 'fill', arcs },
    generator: { version: 'calcLine@1.0.0', reseed: 0 },
    display: {},
    resolved: [...row(0, arcs), ...row(1, arcs)],
    ...overrides,
  } as Item;
}

const render = (item: Item, mode: RenderMode) => {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(<FieldContent item={item} context={context(mode)} />);
  return host;
};

describe('Rechenstrich: Lage der Stationen', () => {
  it('Plus: nach rechts, größerer Sprung breiter, aber nicht maßstäblich', () => {
    const { x } = calcLineLayout([47, 77, 85], 130, 8);
    expect(x[1]).toBeGreaterThan(x[0]!);
    expect(x[2]).toBeGreaterThan(x[1]!);
    expect(x[1]! - x[0]!).toBeGreaterThan(x[2]! - x[1]!);
    expect((x[1]! - x[0]!) / (x[2]! - x[1]!)).toBeLessThan(30 / 8);
  });

  it('Minus: Start rechts', () => {
    const { x } = calcLineLayout([83, 43, 36], 130, 8);
    expect(x[0]).toBeGreaterThan(x[2]!);
  });

  it('Ausgleich liegt unter dem Strich', () => {
    expect(calcLineLayout([47, 87, 85], 130, 8).below).toEqual([false, true]);
    expect(calcLineLayout([83, 43, 36], 130, 8).below).toEqual([false, false]);
  });

  it('fünf Sprünge: Stationen mindestens minGap auseinander, alles im Strich', () => {
    const { x } = calcLineLayout([478, 480, 500, 600, 610, 612], 130, 8);
    const sorted = [...x].sort((p, q) => p - q);
    sorted.slice(1).forEach((v, i) => expect(v - sorted[i]!).toBeGreaterThanOrEqual(8 - 1e-6));
    expect(Math.min(...x)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...x)).toBeLessThanOrEqual(130 + 1e-6);
  });
});

describe('Rechenstrich: Zeichnung', () => {
  it('Bögen vorgegeben: Bögen mit Pfeilspitze, Stationen nach dem Start leer', () => {
    const host = render(calcLine('given'), 'print');
    expect(host.querySelectorAll('.ab-calcline-row')).toHaveLength(2);
    expect(host.querySelectorAll('.ab-calcline-arc')).toHaveLength(4);
    expect(host.querySelectorAll('.ab-calcline-head')).toHaveLength(4);
    expect(host.querySelector('[data-slot="r0.s0"]')!.textContent).toBe('47');
    expect(host.querySelector('[data-slot="r0.s1"]')!.textContent).toBe('');
    expect(host.textContent).toContain('+30');
  });

  it('leerer Strich: Arbeitsblatt ohne Bögen, Lösungsblatt mit Bögen und Hinweis', () => {
    const sheet = render(calcLine('empty'), 'print');
    expect(sheet.querySelectorAll('.ab-calcline-arc')).toHaveLength(0);
    expect(sheet.textContent).not.toContain('Auch andere Wege');
    const solution = render(calcLine('empty'), 'solution');
    expect(solution.querySelectorAll('.ab-calcline-arc')).toHaveLength(4);
    expect(solution.querySelectorAll('.ab-calcline-hint')).toHaveLength(1);
    expect(solution.textContent).toContain('Auch andere Wege sind richtig.');
  });

  it('jede Zahl trägt ihren Slot: Gleichung und Sprungbeschriftungen', () => {
    const host = render(calcLine('given'), 'print');
    expect(host.querySelector('[data-slot="r0.a"]')!.textContent).toBe('47');
    expect(host.querySelector('[data-slot="r0.op"]')!.textContent).toBe('+');
    expect(host.querySelector('[data-slot="r0.b"]')!.textContent).toBe('38');
    expect(host.querySelector('[data-slot="r0.j0"]')!.textContent).toBe('+30');
    expect(host.querySelector('[data-slot="r0.j1"]')!.textContent).toBe('+8');
  });

  it('Bögen vorgegeben: kein Hinweis im Lösungsblatt', () => {
    expect(render(calcLine('given'), 'solution').querySelector('.ab-calcline-hint')).toBeNull();
  });

  it('zeichnet in Rahmen ÷ Größe', () => {
    const svg = render(
      calcLine('given', { contentScale: 2 } as Partial<Item>),
      'print',
    ).querySelector<SVGSVGElement>('svg.ab-calcline')!;
    expect(svg.getAttribute('viewBox')).toBe('0 0 85 22');
  });
});

describe('Rechenstrich: Ausgleichsbogen', () => {
  it('liegt unter den Stationszahlen, nicht in ihnen', () => {
    const p = 'r0';
    const item = calcLine('given', {
      resolved: [
        { slot: `${p}.a`, value: 47, role: 'given' },
        { slot: `${p}.op`, value: '+', role: 'given' },
        { slot: `${p}.b`, value: 38, role: 'given' },
        { slot: `${p}.result`, value: 85, role: 'solution' },
        { slot: `${p}.s0`, value: 47, role: 'given' },
        { slot: `${p}.s1`, value: 87, role: 'solution' },
        { slot: `${p}.s2`, value: 85, role: 'solution' },
        { slot: `${p}.j0`, value: '+40', role: 'given' },
        { slot: `${p}.j1`, value: '−2', role: 'given' },
      ],
    } as Partial<Item>);
    const host = render(item, 'print');
    const boxes = [...host.querySelectorAll('[data-slot="r0.s1"] rect, [data-slot="r0.s2"] rect')];
    const boxBottom = Math.max(
      ...boxes.map((box) => Number(box.getAttribute('y')) + Number(box.getAttribute('height'))),
    );
    const below = host.querySelectorAll('.ab-calcline-arc')[1]!;
    const ys = below
      .getAttribute('d')!
      .match(/-?[\d.]+/gu)!
      .map(Number)
      .filter((_, index) => index % 2 === 1);
    for (const y of ys) expect(y).toBeGreaterThan(boxBottom);
    // Die Beschriftung „−2“ steht ganz im Feld (Station 87 liegt am rechten Rand).
    const label = [...host.querySelectorAll('text')].find((text) => text.textContent === '−2')!;
    expect(Number(label.getAttribute('x')) + 2.5).toBeLessThanOrEqual(170);
  });
});

describe('Rechenstrich: Selbstkontrolle', () => {
  it('nimmt nur die Ergebnisse', () => {
    const check = {
      id: 'it-check',
      x: 0,
      y: 0,
      width: 60,
      height: 30,
      rotation: 0,
      locked: false,
      type: 'selfCheck',
      linkedItemIds: ['it-cl'],
      motif: 'rect',
      distractorCount: 0,
      reseed: 0,
    } as Item;
    const document_ = {
      ...doc,
      pages: [{ ...doc.pages[0]!, items: [calcLine('empty'), check] }],
    } as WorksheetDocument;
    expect(linkedAnswers(check as SelfCheckItem, document_)).toEqual(['85', '85']);
  });
});
