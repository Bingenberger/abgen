import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createDocument, type Cell, type Item } from '@abgen/model';
import { READ_COLOR_WORDS } from '@abgen/generators';
import { numberingMap, type RenderContext, type RenderMode } from '../context.js';
import { FieldContent } from './index.js';
import { hasPhonicsPicture } from './phonicsPictures.js';
import { READ_COLOR_FILL } from './readColor.js';

const doc = createDocument({ seed: 1, now: new Date(0) });
const context = (mode: RenderMode): RenderContext => ({
  document: doc,
  pageIndex: 0,
  mode,
  numbers: numberingMap(doc),
});

const resolved: Cell[] = [
  { slot: 's0', value: 'Male den Ball rot an.', role: 'given' },
  { slot: 's1', value: 'Male die Sonne gelb an.', role: 'given' },
  { slot: 'p0.word', value: 'Sonne', role: 'given' },
  { slot: 'p0.color', value: 'gelb', role: 'solution' },
  { slot: 'p1.word', value: 'Fisch', role: 'given' },
  { slot: 'p1.color', value: null, role: 'solution' },
  { slot: 'p2.word', value: 'Ball', role: 'given' },
  { slot: 'p2.color', value: 'rot', role: 'solution' },
];

const item = {
  id: 'it-rc',
  x: 0,
  y: 0,
  width: 170,
  height: 90,
  rotation: 0,
  locked: false,
  type: 'task',
  kind: 'readColor',
  mode: 'generated',
  config: { range: { min: 0, max: 0 }, taskType: 'color' },
  generator: { version: 'readColor@1.0.0', reseed: 0 },
  display: {},
  resolved,
} as Item;

const render = (mode: RenderMode) => {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(<FieldContent item={item} context={context(mode)} />);
  return host;
};

describe('Lesemalblatt', () => {
  it('jedes Wort der Liste hat ein Bild', () => {
    for (const entry of READ_COLOR_WORDS) expect(hasPhonicsPicture(entry.word)).toBe(true);
  });

  it('Arbeitsblatt: nummerierte Sätze und weiße Umrissbilder', () => {
    const host = render('print');
    expect(host.querySelectorAll('.ab-readcolor-sentence')).toHaveLength(2);
    expect(host.textContent).toContain('1. Male den Ball rot an.');
    const pictures = host.querySelectorAll('.ab-readcolor-picture');
    expect(pictures).toHaveLength(3);
    for (const picture of pictures) {
      expect(picture.querySelector('path')!.getAttribute('fill')).toBe('none');
    }
  });

  it('Lösungsblatt: Bilder in der genannten Farbe, Bild ohne Satz bleibt weiß', () => {
    const host = render('solution');
    const fill = (slot: string) =>
      host.querySelector(`[data-slot="${slot}"] path`)!.getAttribute('fill');
    expect(fill('p0.color')).toBe(READ_COLOR_FILL.gelb);
    expect(fill('p2.color')).toBe(READ_COLOR_FILL.rot);
    expect(fill('p1.color')).toBe('none');
  });
});
