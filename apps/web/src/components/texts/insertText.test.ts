import { describe, expect, it } from 'vitest';
import { copyLayout, copyRows, textContent, type LibraryTextEntry } from './insertText.js';

const entry = (patch: Partial<LibraryTextEntry>): LibraryTextEntry => ({
  id: 'x',
  title: 'Der Hund',
  topic: 'tiere',
  grade: 1,
  type: 'erzaehlung',
  focus: [],
  variants: { kurz: 'Bello bellt.\n\nEr schläft.' },
  ...patch,
});

type Block = { content?: { text?: string; marks?: unknown[] }[] };
const blocksOf = (doc: ReturnType<typeof textContent>) => doc.content as Block[];
const plain = (doc: ReturnType<typeof textContent>) =>
  blocksOf(doc).map((block) => (block.content ?? []).map((node) => node.text).join(''));

describe('textContent', () => {
  it('Titel fett als erster Absatz, dann die Absätze', () => {
    const doc = textContent(entry({}), 'kurz');
    expect(plain(doc)).toEqual(['Der Hund', 'Bello bellt.', 'Er schläft.']);
    expect(blocksOf(doc)[0]!.content![0]!.marks).toEqual([{ type: 'bold' }]);
  });

  it('Gedicht: jede Zeile ein Absatz', () => {
    const poem = entry({ type: 'gedicht', variants: { mittel: 'Eins\nZwei\nDrei\nVier' } });
    expect(plain(textContent(poem, 'mittel'))).toEqual([
      'Der Hund',
      'Eins',
      'Zwei',
      'Drei',
      'Vier',
    ]);
  });

  it('Rätsel: die Lösung kommt nicht aufs Blatt', () => {
    const riddle = entry({
      type: 'raetsel',
      solution: 'Der Mond',
      variants: { kurz: 'Wer bin ich?' },
    });
    expect(JSON.stringify(textContent(riddle, 'kurz'))).not.toContain('Mond');
  });
});

describe('Abschreibtext', () => {
  const text = 'Der Hund läuft über die Wiese und holt den Ball. '.repeat(4);

  it('Zeilenzahl wächst mit dem Text; Klasse 1 braucht mehr Zeilen als Klasse 4', () => {
    expect(copyRows(text + text, 2, 170)).toBeGreaterThan(copyRows(text, 2, 170));
    expect(copyRows(text, 1, 170)).toBeGreaterThan(copyRows(text, 4, 170));
    expect(copyRows('Kurz.', 3, 170)).toBe(2);
  });

  it('Lage: mittig um die Wunschhöhe, nie über die Seite hinaus', () => {
    expect(
      copyLayout({ textHeight: 30, rows: 4, pitch: 10, boxHeight: 250, preferredTop: 50 }),
    ).toEqual({
      top: 50,
      rows: 4,
    });
    // fast volle Seite: weiter oben
    const low = copyLayout({
      textHeight: 30,
      rows: 4,
      pitch: 10,
      boxHeight: 250,
      preferredTop: 240,
    });
    expect(low.top + 30 + 2 + low.rows * 10).toBeLessThanOrEqual(250);
    // zu viele Zeilen: Zeilen kürzen, bis alles passt; mindestens eine
    const many = copyLayout({
      textHeight: 200,
      rows: 30,
      pitch: 10,
      boxHeight: 250,
      preferredTop: 80,
    });
    expect(many.top + 200 + 2 + many.rows * 10).toBeLessThanOrEqual(250);
    expect(many.rows).toBe(4);
    expect(
      copyLayout({ textHeight: 260, rows: 3, pitch: 10, boxHeight: 250, preferredTop: 0 }).rows,
    ).toBe(1);
  });

  it('Kopfzeile des Rahmens bleibt frei', () => {
    const layout = copyLayout({
      textHeight: 40,
      rows: 3,
      pitch: 10,
      boxHeight: 250,
      preferredTop: 0,
      minTop: 12,
    });
    expect(layout.top).toBe(12);
    const tight = copyLayout({
      textHeight: 200,
      rows: 9,
      pitch: 10,
      boxHeight: 250,
      preferredTop: 0,
      minTop: 12,
    });
    expect(tight.top + 200 + 2 + tight.rows * 10).toBeLessThanOrEqual(250);
    expect(tight.top).toBeGreaterThanOrEqual(12);
  });
});
