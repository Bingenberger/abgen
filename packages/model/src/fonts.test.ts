import { describe, expect, it } from 'vitest';
import { attributionTexts, availableFonts, FONT_IDS, FONTS } from './fonts.js';

describe('Schrift-Registry (Anhang B)', () => {
  it('kennt genau die Allowlist', () => {
    expect(Object.keys(FONTS).sort()).toEqual([...FONT_IDS].sort());
  });

  it('hinterlegt zu jeder Schrift Lizenz und Dateien', () => {
    for (const id of FONT_IDS) {
      const entry = FONTS[id];
      expect(entry.files.length, id).toBeGreaterThan(0);
      expect(entry.license.spdx, id).toBeTruthy();
      expect(entry.license.file, id).toBeTruthy();
      for (const file of entry.files) {
        expect(file.woff2, `${id} woff2`).toMatch(/\.woff2$/);
        expect(file.print, `${id} print`).toMatch(/\.(ttf|otf)$/);
      }
    }
  });

  it('nennt für ausstehende Schriften einen Grund', () => {
    for (const id of FONT_IDS) {
      if (FONTS[id].status === 'pending') {
        expect(FONTS[id].pendingReason, id).toBeTruthy();
      }
    }
  });

  it('bietet nur Schriften an, deren Dateien vorliegen', () => {
    const ids = availableFonts().map((f) => f.id);
    expect(ids).not.toContain('gruschudru-basic');
    expect(ids).toContain('andika');
  });

  it('sammelt Pflichtangaben zur Namensnennung', () => {
    expect(attributionTexts(['grundschrift', 'andika'])).toEqual([
      'Grundschrift von Christian Urff, CC BY 3.0',
    ]);
    expect(attributionTexts(['andika'])).toEqual([]);
  });
});
