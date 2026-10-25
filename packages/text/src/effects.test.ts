import { describe, expect, it } from 'vitest';
import type { TextEffect } from '@abgen/model';
import {
  applyTextEffects,
  clozeParts,
  sentences,
  shuffleInner,
  shuffleLetters,
} from './effects.js';

/** Gleichbleibender Zufall für die Tests. */
function fakeRandom(values: number[]): () => number {
  let index = 0;
  return () => values[index++ % values.length]!;
}

const plain = (text: string, effects: TextEffect[], options = {}) =>
  applyTextEffects(text, effects, options)
    .segments.map((segment) => (segment.gap ? `[${segment.gapLength ?? 0}]` : segment.text))
    .join('');

describe('Text-Effekte', () => {
  it('lässt den Quelltext unverändert', () => {
    const text = 'Die Oma backt Kuchen.';
    const result = applyTextEffects(text, [{ type: 'case', to: 'upper' }]);
    expect(text).toBe('Die Oma backt Kuchen.');
    expect(result.segments.map((segment) => segment.text).join('')).toBe('DIE OMA BACKT KUCHEN.');
  });

  it('schreibt groß und klein', () => {
    expect(plain('Hallo Welt', [{ type: 'case', to: 'lower' }])).toBe('hallo welt');
  });

  it('färbt die Silben abwechselnd', () => {
    const result = applyTextEffects('Ameise', [
      { type: 'syllableColors', palette: ['#ff0000', '#0000ff'] },
    ]);
    expect(result.segments.map((segment) => `${segment.text}:${segment.color}`)).toEqual([
      'A:#ff0000',
      'mei:#0000ff',
      'se:#ff0000',
    ]);
  });

  it('zeichnet Silbenbögen', () => {
    const result = applyTextEffects('Oma', [{ type: 'syllableArcs' }]);
    expect(result.segments.map((segment) => segment.text)).toEqual(['O', 'ma']);
    expect(result.segments.map((segment) => segment.arcGroup)).toEqual([0, 1]);
  });

  it('setzt Punkte über die Vokale', () => {
    const result = applyTextEffects('Esel', [{ type: 'vowelDots' }]);
    const dotted = result.segments.filter((segment) => segment.dot).map((segment) => segment.text);
    expect(dotted).toEqual(['E', 'e']);
  });

  it('markiert Zeichen nach Regeln', () => {
    const result = applyTextEffects('Bäume', [
      {
        type: 'highlightChars',
        rules: [
          { match: 'umlauts', position: 'any', color: '#ff0000' },
          { match: 'first', position: 'any', color: '#00ff00' },
        ],
      },
    ]);
    expect(result.segments.map((segment) => `${segment.text}:${segment.color ?? '-'}`)).toEqual([
      'B:#00ff00',
      'ä:#ff0000',
      'ume:-',
    ]);
  });

  it('macht aus Wörtern Lücken und hängt die Lösungen an', () => {
    const effect: TextEffect = {
      type: 'cloze',
      mode: 'word',
      placement: 'manual',
      minWordLength: 4,
      gapStyle: 'line',
      appendSolutions: { order: 'alpha', separator: ' – ' },
      reseed: 0,
    };
    const result = applyTextEffects('Die Oma backt Kuchen heute', [effect]);
    expect(result.segments.map((segment) => (segment.gap ? '___' : segment.text)).join('')).toBe(
      'Die Oma ___ ___ ___',
    );
    expect(result.solutions).toEqual(['backt', 'heute', 'Kuchen']);
  });

  it('lässt im Lückentext nur die gewünschte Anzahl aus', () => {
    const effect: TextEffect = {
      type: 'cloze',
      mode: 'word',
      placement: 'random',
      count: 1,
      minWordLength: 3,
      gapStyle: 'box',
      reseed: 0,
    };
    const result = applyTextEffects('Hund Katze Maus', [effect], {
      random: fakeRandom([0.1, 0.9, 0.5]),
    });
    expect(result.segments.filter((segment) => segment.gap)).toHaveLength(1);
  });

  it('kennt die Lückenarten', () => {
    expect(clozeParts('Hund', 'wordStart')).toEqual([{ from: 0, to: 1 }]);
    expect(clozeParts('Hund', 'wordEnd')).toEqual([{ from: 3, to: 4 }]);
    expect(clozeParts('Hund', 'wordInner')).toEqual([{ from: 1, to: 3 }]);
    expect(clozeParts('Hund', 'letterGroup')).toEqual([{ from: 1, to: 3 }]);
  });

  it('schüttelt Buchstaben und Wortinneres', () => {
    const random = fakeRandom([0.9, 0.1, 0.5, 0.3, 0.7]);
    expect(shuffleLetters('Hund', random)).toHaveLength(4);
    const inner = shuffleInner('Haustür', fakeRandom([0.5, 0.2, 0.8, 0.1]));
    expect(inner.startsWith('H')).toBe(true);
    expect(inner.endsWith('r')).toBe(true);
    expect([...inner].sort().join('')).toBe([...'Haustür'].sort().join(''));
  });

  it('dreht Buchstaben und Wörter um', () => {
    expect(plain('Hund Katze', [{ type: 'reverse', mode: 'letters', writeLine: false }])).toBe(
      'dnuH eztaK',
    );
    expect(plain('Hund Katze', [{ type: 'reverse', mode: 'words', writeLine: false }])).toBe(
      'Katze Hund',
    );
    expect(plain('abc', [{ type: 'reverse', mode: 'all', writeLine: false }])).toBe('cba');
  });

  it('macht eine Wörterschlange', () => {
    expect(
      plain('Der Hund bellt.', [{ type: 'wordSnake', case: 'upper', stripPunctuation: true }]),
    ).toBe('DERHUNDBELLT');
  });

  it('mischt Sätze', () => {
    expect(sentences('Eins. Zwei! Drei?')).toHaveLength(3);
    const result = plain('Eins. Zwei! Drei?', [{ type: 'shuffleSentences', reseed: 0 }], {
      random: fakeRandom([0.9, 0.1, 0.4]),
    });
    expect(result.split(' ').sort().join(' ')).toBe('Drei? Eins. Zwei!');
  });

  it('merkt sich die Schreiblinie', () => {
    const result = applyTextEffects('Hund', [
      { type: 'shuffle', mode: 'letters', writeLine: true, reseed: 0 },
    ]);
    expect(result.writeLine).toBe(true);
  });

  it('blasst aus, spiegelt und zeichnet nur Striche', () => {
    const faded = applyTextEffects('Hund', [{ type: 'eraser', strength: 0.4 }]);
    expect(faded.segments[0]!.opacity).toBeCloseTo(0.6);
    expect(applyTextEffects('Hund', [{ type: 'mirror' }]).segments[0]!.mirrored).toBe(true);
    expect(applyTextEffects('Hund', [{ type: 'strokesOnly' }]).segments[0]!.outline).toBe(true);
  });

  it('lässt sich kombinieren und abschalten', () => {
    const effects: TextEffect[] = [
      { type: 'case', to: 'upper' },
      { type: 'syllableColors', palette: ['#111111', '#222222'] },
    ];
    const combined = applyTextEffects('Oma', effects);
    expect(combined.segments.map((segment) => segment.text)).toEqual(['O', 'MA']);
    expect(combined.segments[0]!.color).toBe('#111111');
    // Ohne Effekte bleibt der Text, wie er ist.
    expect(applyTextEffects('Oma', []).segments).toEqual([{ text: 'Oma' }]);
  });

  it('nimmt Silben aus dem Wörterbuch', () => {
    const result = applyTextEffects('Ameise', [{ type: 'syllableArcs' }], {
      overrides: { Ameise: 'Amei=se' },
    });
    expect(result.segments.map((segment) => segment.text)).toEqual(['Amei', 'se']);
  });
});
