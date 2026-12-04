import { describe, expect, it } from 'vitest';
import { boardUrl } from './addresses.js';

describe('Adresse des Tafelbilds', () => {
  it('bleibt bei der lokal geöffneten Datei', () => {
    expect(boardUrl('abc', 'file:///home/lehrkraft/abgen.html?druck=x')).toBe(
      'file:///home/lehrkraft/abgen.html?tafel=abc',
    );
  });

  it('funktioniert unter einem Unterordner (GitHub Pages) und auf dem Server', () => {
    expect(boardUrl('abc', 'https://bingenberger.github.io/abgen/')).toBe(
      'https://bingenberger.github.io/abgen/?tafel=abc',
    );
    expect(boardUrl('a b', 'https://abgen.schule.example/')).toBe(
      'https://abgen.schule.example/?tafel=a%20b',
    );
  });
});
