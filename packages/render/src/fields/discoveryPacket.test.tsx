import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createDocument, type Cell, type Item } from '@abgen/model';
import { numberingMap, type RenderContext, type RenderMode } from '../context.js';
import { FieldContent } from './index.js';
import { wrapText } from './discoveryPacket.js';

const doc = createDocument({ seed: 1, now: new Date(0) });
const context = (mode: RenderMode): RenderContext => ({
  document: doc,
  pageIndex: 0,
  mode,
  numbers: numberingMap(doc),
});

function packet(breakPattern: boolean, writingLines = 2): Item {
  const resolved: Cell[] = [];
  for (let k = 0; k < 5; k += 1) {
    const a = 3 + k;
    const b = k === 3 && breakPattern ? 9 - k : 8 - k;
    resolved.push(
      { slot: `p0.t${k}.a`, value: a, role: 'given' },
      { slot: `p0.t${k}.op`, value: '+', role: 'given' },
      { slot: `p0.t${k}.b`, value: b, role: 'given' },
      { slot: `p0.t${k}.result`, value: a + b, role: 'solution' },
    );
  }
  if (breakPattern) resolved.push({ slot: 'p0.break', value: 3, role: 'solution' });
  resolved.push({
    slot: 'p0.rule',
    value: 'Die erste Zahl wird um 1 größer, die zweite um 1 kleiner. Das Ergebnis bleibt gleich.',
    role: 'solution',
  });
  return {
    id: 'it-dp',
    x: 0,
    y: 0,
    width: 60,
    height: 70,
    rotation: 0,
    locked: false,
    type: 'task',
    kind: 'discoveryPacket',
    mode: 'generated',
    config: { range: { min: 0, max: 20 }, taskType: 'fill', breakPattern, writingLines },
    generator: { version: 'discoveryPacket@1.0.0', reseed: 0 },
    display: {},
    resolved,
  } as Item;
}

const render = (item: Item, mode: RenderMode) => {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(<FieldContent item={item} context={context(mode)} />);
  return host;
};

describe('Entdeckerpäckchen: Zeichnung', () => {
  it('Arbeitsblatt: fünf Aufgaben ohne Ergebnis, Frage und Schreiblinien', () => {
    const host = render(packet(false), 'print');
    expect(host.querySelectorAll('.ab-packet-task')).toHaveLength(5);
    expect(host.querySelector('[data-slot="p0.t0.result"]')!.textContent).toBe('');
    expect(host.textContent).toContain('3+8=');
    expect(host.textContent).toContain('Was fällt dir auf?');
    expect(host.querySelectorAll('.ab-packet-line')).toHaveLength(2);
    expect(host.textContent).not.toContain('Die erste Zahl');
  });

  it('Lösungsblatt: Ergebnisse, Regel und eingekreister Musterbruch', () => {
    const host = render(packet(true), 'solution');
    expect(host.querySelector('[data-slot="p0.t0.result"]')!.textContent).toBe('11');
    expect(host.textContent).toContain('bleibt gleich.');
    expect(host.querySelectorAll('.ab-packet-break')).toHaveLength(1);
  });

  it('ohne Schreiblinien keine Frage', () => {
    const host = render(packet(false, 0), 'print');
    expect(host.textContent).not.toContain('Was fällt dir auf?');
  });

  it('bricht lange Sätze an Wortgrenzen um', () => {
    expect(wrapText('Die erste Zahl wird um 1 größer.', 17)).toEqual([
      'Die erste Zahl',
      'wird um 1 größer.',
    ]);
  });
});
