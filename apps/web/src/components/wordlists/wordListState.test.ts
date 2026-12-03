import { beforeEach, describe, expect, it } from 'vitest';
import { useWordListStore } from './wordListState.js';

const store = () => useWordListStore.getState();

beforeEach(() => store().reset());

describe('Auswahl der Werkstatt', () => {
  it('Vorgabe: Grundwortschatz NRW, nichts ausgewählt', () => {
    expect(store().listId).toBe('nrw');
    expect(store().selected).toEqual([]);
  });

  it('an- und abwählen, alle, keine', () => {
    store().toggle('Hund');
    store().toggle('Katze');
    store().toggle('Hund');
    expect(store().selected).toEqual(['Katze']);
    store().selectAll(['Maus', 'Katze', 'Ei']);
    expect(store().selected).toEqual(['Katze', 'Maus', 'Ei']);
    store().clear();
    expect(store().selected).toEqual([]);
  });

  it('Listenwechsel: Auswahl bleibt für Wörter, die es auch in der neuen Liste gibt', () => {
    store().selectAll(['Hund', 'Katze', 'Quark']);
    store().setList('bw', ['Hund', 'Quark', 'Zebra']);
    expect(store().listId).toBe('bw');
    expect(store().selected).toEqual(['Hund', 'Quark']);
  });

  it('Filter ändern und zurücksetzen; Bilder je Wort merken', () => {
    store().setFilter({ containsAll: 'ie' });
    store().setFilter({ nouns: 'only' });
    expect(store().filter).toEqual({ containsAll: 'ie', nouns: 'only' });
    store().resetFilter();
    expect(store().filter).toEqual({});
    store().setPicture('Hund', null);
    expect(store().pictures).toEqual({ Hund: null });
  });
});
