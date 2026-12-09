import { describe, expect, it, vi } from 'vitest';
import type { Speller } from '../text/spellcheck.js';

const listeners = new Set<() => void>();
const fake: Speller = {
  locale: 'de-DE',
  correct: () => true,
  suggest: () => [],
  add: () => undefined,
  onUpdate: (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

vi.mock('../text/spellcheck.js', () => ({ speller: vi.fn(async () => fake) }));

describe('Wörterbuch-Speicher', () => {
  it('zählt hoch, wenn das Wörterbuch Ergebnisse nachliefert', async () => {
    const { useSpellStore } = await import('./spellStore.js');
    await useSpellStore.getState().load('de-DE');
    expect(useSpellStore.getState().checker).toBe(fake);
    const before = useSpellStore.getState().revision;
    for (const listener of listeners) listener();
    expect(useSpellStore.getState().revision).toBe(before + 1);
  });
});
