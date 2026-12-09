import { describe, expect, it } from 'vitest';
import { createSpellEngine, type SpellReply } from './spellEngine.js';

const AFF = 'SET UTF-8\nTRY esianrtolcdugmphbyfvkwzESIANRTOLCDUGMPHBYFVKWZ\n';
const DIC = '3\nMaus\nlaufen\nschnell\n';

function engine() {
  const replies: SpellReply[] = [];
  const handle = createSpellEngine((reply) => replies.push(reply));
  return { handle, replies };
}

describe('Rechtschreib-Kern (läuft im Hintergrund-Thread)', () => {
  it('baut das Wörterbuch auf, prüft Wörter und schlägt vor', () => {
    const { handle, replies } = engine();
    handle({ type: 'init', aff: AFF, dic: DIC });
    expect(replies).toEqual([{ type: 'ready' }]);

    handle({ type: 'check', id: 1, words: ['Maus', 'schnel'] });
    expect(replies.at(-1)).toEqual({
      type: 'checked',
      id: 1,
      words: ['Maus', 'schnel'],
      correct: [true, false],
    });

    handle({ type: 'suggest', id: 2, word: 'schnel' });
    expect(replies.at(-1)).toMatchObject({ type: 'suggested', id: 2, word: 'schnel' });
    expect((replies.at(-1) as { suggestions: string[] }).suggestions).toContain('schnell');
  });

  it('nimmt eigene Wörter auf', () => {
    const { handle, replies } = engine();
    handle({ type: 'init', aff: AFF, dic: DIC });
    handle({ type: 'add', word: 'Gruschudru' });
    handle({ type: 'check', id: 1, words: ['Gruschudru'] });
    expect(replies.at(-1)).toMatchObject({ correct: [true] });
  });

  it('meldet Fehler statt still zu scheitern', () => {
    const { handle, replies } = engine();
    handle({ type: 'check', id: 1, words: ['Maus'] });
    expect(replies.at(-1)).toMatchObject({ type: 'failed' });
  });
});
