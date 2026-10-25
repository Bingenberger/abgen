import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { nuclei, splitChunk, syllables, toOverride } from './syllables.js';

/** Testkorpus aus `corpus/grundwortschatz.txt` (Phase 5.1). */
function corpus(): { word: string; expected: string[] }[] {
  const file = fileURLToPath(new URL('./corpus/grundwortschatz.txt', import.meta.url));
  return readFileSync(file, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'))
    .map((line) => ({ word: line.replaceAll('=', ''), expected: line.split('=') }));
}

describe('Sprechsilben', () => {
  it('trennt die Fälle aus dem Auftrag', () => {
    expect(syllables('Ameise')).toEqual(['A', 'mei', 'se']);
    expect(syllables('Oma')).toEqual(['O', 'ma']);
    expect(syllables('Eier')).toEqual(['Ei', 'er']);
  });

  it('erkennt Silbenkerne samt Zwielauten', () => {
    expect(nuclei('Haus')).toHaveLength(1);
    expect(nuclei('Eier')).toHaveLength(2);
    // Das „u“ in „qu“ ist kein eigener Kern.
    expect(nuclei('Qualle')).toHaveLength(2);
  });

  it('lässt Anlautgruppen zusammen', () => {
    expect(splitChunk('April')).toEqual(['A', 'pril']);
    expect(splitChunk('Ecke')).toEqual(['E', 'cke']);
  });

  it('nimmt zuerst die Korrektur im Dokument, dann das Wörterbuch', () => {
    const overrides = { Ameise: 'Amei=se' };
    const personal = { Ameise: 'A=mei=se', Fahrrad: 'Fahr=rad' };
    expect(syllables('Ameise', { overrides, personal })).toEqual(['Amei', 'se']);
    expect(syllables('ameise', { personal })).toEqual(['A', 'mei', 'se']);
    // Groß- und Kleinschreibung spielt beim Nachschlagen keine Rolle.
    expect(syllables('FAHRRAD', { personal })).toEqual(['Fahr', 'rad']);
  });

  it('schreibt Silben für das Wörterbuch', () => {
    expect(toOverride(syllables('Ameise'))).toBe('A=mei=se');
  });

  it('lässt kurze und einsilbige Wörter unverändert', () => {
    for (const word of ['Uhr', 'Hund', 'Strumpf', 'Herbst', 'und', 'im']) {
      expect(syllables(word)).toEqual([word]);
    }
  });

  it('trifft mindestens 98 % des Testkorpus', () => {
    const words = corpus();
    expect(words.length).toBeGreaterThanOrEqual(2000);
    const wrong = words.filter(
      ({ word, expected }) => syllables(word).join('=') !== expected.join('='),
    );
    const rate = (words.length - wrong.length) / words.length;
    if (rate < 0.98) {
      console.error(
        wrong
          .slice(0, 40)
          .map(
            ({ word, expected }) => `${word}: ${expected.join('=')} ≠ ${syllables(word).join('=')}`,
          )
          .join('\n'),
      );
    }
    expect(rate).toBeGreaterThanOrEqual(0.98);
  });
});
