import { describe, expect, it } from 'vitest';
import { seedFor } from '../rng.js';
import {
  buildWordSearch,
  DIRECTIONS,
  normalizeWord,
  solutionCells,
  type WordSearchConfig,
} from './wordSearch.js';
import { buildLetterCloud, MOTIFS, pieces } from './letterCloud.js';

const rng = (reseed = 0) => seedFor({ documentSeed: 4711, itemId: 'it-1', reseed });

const config = (patch: Partial<WordSearchConfig> = {}): WordSearchConfig => ({
  cols: 12,
  rows: 12,
  words: ['Hund', 'Katze', 'Maus', 'Pferd', 'Vogel'],
  difficulty: 'medium',
  umlauts: 'keep',
  case: 'upper',
  ...patch,
});

describe('5.3 Wortsuchrätsel', () => {
  it('trägt alle Wörter ein und füllt den Rest auf', () => {
    const result = buildWordSearch(config(), rng());
    expect(result.missing).toEqual([]);
    expect(result.placed).toHaveLength(5);
    expect(result.grid).toHaveLength(12);
    for (const row of result.grid) {
      expect(row).toHaveLength(12);
      for (const cell of row) expect(cell).toMatch(/^[A-ZÄÖÜ]$/);
    }
  });

  it('schreibt die Wörter tatsächlich ins Raster', () => {
    const result = buildWordSearch(config(), rng());
    for (const entry of result.placed) {
      const read = [...entry.word]
        .map(
          (_, index) =>
            result.grid[entry.row + entry.dRow * index]![entry.col + entry.dCol * index],
        )
        .join('');
      expect(read).toBe(entry.word);
    }
  });

  it('bleibt bei gleichem Seed gleich und ändert sich beim Neuwürfeln', () => {
    const first = buildWordSearch(config(), rng()).grid.join('|');
    expect(buildWordSearch(config(), rng()).grid.join('|')).toBe(first);
    expect(buildWordSearch(config(), rng(1)).grid.join('|')).not.toBe(first);
  });

  it('hält sich an die Richtungen der Schwierigkeit', () => {
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      const result = buildWordSearch(config({ difficulty }), rng());
      for (const entry of result.placed) {
        expect(
          DIRECTIONS[difficulty].some(
            (direction) => direction.dRow === entry.dRow && direction.dCol === entry.dCol,
          ),
        ).toBe(true);
      }
    }
  });

  it('meldet Wörter, die nicht passen', () => {
    const result = buildWordSearch(
      config({ cols: 4, rows: 4, words: ['Schmetterlingswiese'] }),
      rng(),
    );
    expect(result.missing).toEqual(['SCHMETTERLINGSWIESE']);
  });

  it('schreibt Umlaute auf Wunsch aus', () => {
    expect(normalizeWord('Bäume', { umlauts: 'expand', case: 'upper' })).toBe('BAEUME');
    expect(normalizeWord('Bäume', { umlauts: 'keep', case: 'lower' })).toBe('bäume');
    expect(normalizeWord('Straße', { umlauts: 'expand', case: 'keep' })).toBe('Strasse');
  });

  it('nennt die Felder der Lösung', () => {
    const result = buildWordSearch(config({ words: ['Hund'] }), rng());
    expect(solutionCells(result.placed).size).toBe(4);
  });
});

describe('5.4 Schüttelwort', () => {
  it('verteilt alle Buchstaben und kennt die Lösung', () => {
    const result = buildLetterCloud({ text: 'Ameise', highlightFirst: true }, rng());
    expect(result.solution).toBe('Ameise');
    expect(result.pieces).toHaveLength(6);
    expect(
      result.pieces
        .map((piece) => piece.text)
        .sort()
        .join(''),
    ).toBe([...'Ameise'].sort().join(''));
    expect(result.pieces.filter((piece) => piece.first)).toHaveLength(1);
  });

  it('fasst Buchstaben zu Gruppen zusammen', () => {
    expect(pieces('Schmetterling', 3)).toEqual(['Sch', 'met', 'ter', 'lin', 'g']);
    const result = buildLetterCloud(
      { text: 'Schmetterling', highlightFirst: false, groupSize: 3 },
      rng(),
    );
    expect(result.pieces).toHaveLength(5);
  });

  it('setzt die Stücke ins Motiv', () => {
    const result = buildLetterCloud({ text: 'Herz', highlightFirst: false, motif: 'heart' }, rng());
    expect(MOTIFS.heart).toBeDefined();
    for (const piece of result.pieces) {
      expect(piece.x).toBeGreaterThanOrEqual(5);
      expect(piece.x).toBeLessThanOrEqual(95);
      expect(piece.y).toBeGreaterThanOrEqual(5);
      expect(piece.y).toBeLessThanOrEqual(95);
    }
  });

  it('bleibt bei gleichem Seed gleich', () => {
    const first = JSON.stringify(buildLetterCloud({ text: 'Blume', highlightFirst: false }, rng()));
    expect(JSON.stringify(buildLetterCloud({ text: 'Blume', highlightFirst: false }, rng()))).toBe(
      first,
    );
  });
});
