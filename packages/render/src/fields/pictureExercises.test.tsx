import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createDocument, type Cell, type Item } from '@abgen/model';
import { numberingMap, type RenderContext, type RenderMode } from '../context.js';
import { FieldContent } from './index.js';

const doc = createDocument({ seed: 1, now: new Date(0) });
const context = (mode: RenderMode, urls = true): RenderContext => ({
  document: doc,
  pageIndex: 0,
  mode,
  numbers: numberingMap(doc),
  assetUrl: (id) => (urls ? `/api/assets/${id}` : undefined),
});

const task = (kind: string, resolved: Cell[], config: Record<string, unknown> = {}): Item =>
  ({
    id: `it-${kind}`,
    x: 0,
    y: 0,
    width: 170,
    height: 80,
    rotation: 0,
    locked: false,
    type: 'task',
    kind,
    mode: 'generated',
    config: { range: { min: 0, max: 0 }, taskType: 'write', ...config },
    generator: { version: `${kind}@1.0.0`, reseed: 0 },
    display: {},
    resolved,
  }) as Item;

const render = (item: Item, mode: RenderMode, urls = true) => {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(<FieldContent item={item} context={context(mode, urls)} />);
  return host;
};

const write = task('pictureWrite', [
  { slot: 'w0.img', value: 'a-hund', role: 'given' },
  { slot: 'w0.word', value: 'Hund', role: 'solution' },
  { slot: 'w1.img', value: 'a-maus', role: 'given' },
  { slot: 'w1.word', value: 'Maus', role: 'solution' },
]);

describe('Schreib das Wort zum Bild', () => {
  it('Bild aus dem Bildlager, leere Schreiblinie', () => {
    const host = render(write, 'print');
    const images = host.querySelectorAll('image');
    expect(images).toHaveLength(2);
    expect(images[0]!.getAttribute('href')).toBe('/api/assets/a-hund');
    expect(host.querySelectorAll('.ab-picture-line')).toHaveLength(2);
    expect(host.querySelector('[data-slot="w0.word"]')!.textContent).toBe('');
  });

  it('Lösungsblatt: Wort auf der Linie', () => {
    expect(render(write, 'solution').querySelector('[data-slot="w1.word"]')!.textContent).toBe(
      'Maus',
    );
  });

  it('Kästchen je Buchstabe statt Linie', () => {
    const boxes = task('pictureWrite', write.type === 'task' ? write.resolved : [], {
      lines: false,
    });
    expect(render(boxes, 'print').querySelectorAll('.ab-picture-box')).toHaveLength(8);
  });

  it('zu langes Wort für Kästchen: Schreiblinie', () => {
    const long = task(
      'pictureWrite',
      [
        { slot: 'w0.img', value: 'a', role: 'given' },
        { slot: 'w0.word', value: 'Schmetterling', role: 'solution' },
      ],
      { lines: false },
    );
    const host = render(long, 'print');
    expect(host.querySelectorAll('.ab-picture-box')).toHaveLength(0);
    expect(host.querySelectorAll('.ab-picture-line')).toHaveLength(1);
  });

  it('fehlendes Bild: Platzhalter im Editor, im Druck nichts', () => {
    expect(render(write, 'edit', false).textContent).toContain('Bild fehlt');
    const print = render(write, 'print', false);
    expect(print.textContent).not.toContain('Bild fehlt');
    expect(print.querySelectorAll('image')).toHaveLength(0);
  });
});

describe('Wort und Bild verbinden', () => {
  const match = task('wordPictureMatch', [
    { slot: 'l0', value: 'a-hund', role: 'given' },
    { slot: 'l1', value: 'a-maus', role: 'given' },
    { slot: 'r0', value: 'Maus', role: 'given' },
    { slot: 'r1', value: 'Hund', role: 'given' },
    { slot: 'm0', value: 1, role: 'solution' },
    { slot: 'm1', value: 0, role: 'solution' },
  ]);

  it('Bilder links, Wörter rechts, Punkte zum Verbinden', () => {
    const host = render(match, 'print');
    expect(host.querySelectorAll('image')).toHaveLength(2);
    expect(host.querySelector('[data-slot="r0"]')!.textContent).toBe('Maus');
    expect(host.querySelectorAll('.ab-match-dot')).toHaveLength(4);
    expect(host.querySelectorAll('.ab-match-solution')).toHaveLength(0);
  });

  it('Lösungsblatt: Linie vom Bild zum richtigen Wort', () => {
    const lines = render(match, 'solution').querySelectorAll('.ab-match-solution');
    expect(lines).toHaveLength(2);
    // Bild 0 (Hund) oben links → Wort 1 (Hund) unten rechts
    expect(Number(lines[0]!.getAttribute('y2'))).toBeGreaterThan(
      Number(lines[0]!.getAttribute('y1')),
    );
  });
});
