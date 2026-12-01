import { describe, expect, it } from 'vitest';
import { emptyRichText, type RichText } from '@abgen/model';
import { allTextHas, textColor, withMarkEverywhere } from './wholeText.js';

const doc = (...runs: { text: string; marks?: unknown[] }[]): RichText =>
  ({
    type: 'doc',
    content: [{ type: 'paragraph', content: runs.map((run) => ({ type: 'text', ...run })) }],
  }) as RichText;

describe('Auszeichnung für das ganze Feld', () => {
  it('erkennt, ob der ganze Text fett ist', () => {
    expect(allTextHas(doc({ text: 'Ha', marks: [{ type: 'bold' }] }), 'bold')).toBe(true);
    expect(allTextHas(doc({ text: 'Ha', marks: [{ type: 'bold' }] }, { text: 'us' }), 'bold')).toBe(
      false,
    );
    expect(allTextHas(emptyRichText(''), 'bold')).toBe(false);
  });

  it('setzt und entfernt eine Auszeichnung überall, andere bleiben', () => {
    const start = doc({ text: 'Ha', marks: [{ type: 'italic' }] }, { text: 'us' });
    const bold = withMarkEverywhere(start, { type: 'bold' }, true);
    expect(allTextHas(bold, 'bold')).toBe(true);
    expect(allTextHas(bold, 'italic')).toBe(false);
    const plain = withMarkEverywhere(bold, { type: 'bold' }, false);
    expect(allTextHas(plain, 'bold')).toBe(false);
    expect(JSON.stringify(plain)).toContain('italic');
  });

  it('ersetzt die Farbe statt sie zu stapeln', () => {
    const red = withMarkEverywhere(
      doc({ text: 'Haus' }),
      { type: 'color', attrs: { color: '#c0392b' } },
      true,
    );
    const blue = withMarkEverywhere(red, { type: 'color', attrs: { color: '#1f5fbf' } }, true);
    expect(textColor(blue)).toBe('#1f5fbf');
    expect(JSON.stringify(blue).match(/"color"/g)).toHaveLength(2); // type + attr key
    expect(textColor(doc({ text: 'Haus' }))).toBeNull();
  });
});
