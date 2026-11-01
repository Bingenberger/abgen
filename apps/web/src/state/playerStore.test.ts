import { beforeEach, describe, expect, it } from 'vitest';
import type { SolutionTargetWithPage } from '@abgen/model';
import { attemptsLeft, DEFAULT_ASSISTANCE, usePlayerStore } from './playerStore.js';

const target = (overrides: Partial<SolutionTargetWithPage> = {}): SolutionTargetWithPage => ({
  itemId: 'it-1',
  expected: 7,
  input: 'typed',
  pageIndex: 0,
  label: '7',
  ...overrides,
});

describe('Player-Zustand (7.2)', () => {
  beforeEach(() => {
    localStorage.clear();
    usePlayerStore.getState().start('ABC234');
  });

  it('merkt sich Antworten und speichert sie im Browser', () => {
    usePlayerStore.getState().setAnswer('it-1', '7');
    expect(usePlayerStore.getState().answers['it-1']).toBe('7');
    expect(localStorage.getItem('abgen.play.ABC234')).toContain('"it-1":"7"');
  });

  it('prüft eine Seite und zählt Fehlversuche', () => {
    const store = usePlayerStore.getState();
    store.setAnswer('it-1', '7');
    store.setAnswer('it-2', '3');
    const result = store.check([target(), target({ itemId: 'it-2', expected: 9 })]);
    expect(result).toEqual({ correct: 1, total: 2 });
    expect(usePlayerStore.getState().checked).toEqual({ 'it-1': true, 'it-2': false });
    expect(usePlayerStore.getState().attempts['it-2']).toBe(1);
  });

  it('nimmt eine Markierung zurück, sobald neu geantwortet wird', () => {
    const store = usePlayerStore.getState();
    store.setAnswer('it-1', '5');
    store.check([target()]);
    expect(usePlayerStore.getState().checked['it-1']).toBe(false);
    usePlayerStore.getState().setAnswer('it-1', '7');
    expect(usePlayerStore.getState().checked['it-1']).toBeUndefined();
  });

  it('holt den Stand nach dem Neuladen zurück', () => {
    usePlayerStore.getState().setAnswer('it-1', '7');
    usePlayerStore.getState().start('ABC234');
    expect(usePlayerStore.getState().answers['it-1']).toBe('7');
  });

  it('zählt die verbleibenden Versuche', () => {
    expect(attemptsLeft('it-1', { 'it-1': 2 }, DEFAULT_ASSISTANCE)).toBeNull();
    expect(attemptsLeft('it-1', { 'it-1': 2 }, { ...DEFAULT_ASSISTANCE, maxAttempts: 3 })).toBe(1);
    expect(attemptsLeft('it-1', { 'it-1': 5 }, { ...DEFAULT_ASSISTANCE, maxAttempts: 3 })).toBe(0);
  });

  it('setzt auf Wunsch alles zurück', () => {
    const store = usePlayerStore.getState();
    store.setAnswer('it-1', '7');
    store.reset();
    expect(usePlayerStore.getState().answers).toEqual({});
  });

  it('trennt Kinder und übernimmt keine Antworten beim Kürzelwechsel', () => {
    const store = usePlayerStore.getState();
    store.setPseudonym('Hase-7');
    store.setAnswer('it-1', '999');
    store.check([target()]);
    store.setPseudonym('Igel-2');
    expect(usePlayerStore.getState()).toMatchObject({
      answers: {},
      attempts: {},
      checked: {},
      pageIndex: 0,
      pseudonym: 'Igel-2',
    });
  });
  it('übernimmt keine Antworten in eine geänderte Blattfassung', () => {
    const store = usePlayerStore.getState();
    store.start('ABC234', 1);
    store.setAnswer('it-1', '7');
    store.start('ABC234', 2);
    expect(usePlayerStore.getState().answers).toEqual({});
  });
});
