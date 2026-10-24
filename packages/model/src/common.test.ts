import { describe, expect, it } from 'vitest';
import { colorSchema, newId, roundMm } from './common.js';

describe('newId', () => {
  it('erzeugt UUIDv7 mit Version und Variante', () => {
    const id = newId(1_700_000_000_000, () => 0.5);
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('sortiert nach Zeit', () => {
    const early = newId(1_000, () => 0);
    const late = newId(2_000, () => 0);
    expect(early < late).toBe(true);
  });
});

describe('Farben', () => {
  it('akzeptiert Hex und Token', () => {
    expect(colorSchema.parse('#1a2b3c')).toBe('#1a2b3c');
    expect(colorSchema.parse('solution')).toBe('solution');
  });

  it('lehnt alles andere mit deutscher Meldung ab', () => {
    const result = colorSchema.safeParse('rot');
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toContain('Farbe muss');
  });
});

describe('roundMm', () => {
  it('rundet kaufmännisch auf 0,1 mm', () => {
    expect(roundMm(0.05)).toBe(0.1);
    expect(roundMm(0.04)).toBe(0);
    expect(roundMm(297)).toBe(297);
  });
});
