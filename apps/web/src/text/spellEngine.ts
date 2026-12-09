import nspell from 'nspell';

/** Nachrichten an den Rechtschreib-Kern im Hintergrund-Thread. */
export type SpellRequest =
  | { type: 'init'; aff: string; dic: string }
  | { type: 'check'; id: number; words: string[] }
  | { type: 'suggest'; id: number; word: string }
  | { type: 'add'; word: string };

/** Antworten des Rechtschreib-Kerns. */
export type SpellReply =
  | { type: 'ready' }
  | { type: 'failed'; message: string }
  | { type: 'checked'; id: number; words: string[]; correct: boolean[] }
  | { type: 'suggested'; id: number; word: string; suggestions: string[] };

/** Höchstens so viele Vorschläge je Wort. */
const MAX_SUGGESTIONS = 6;

/**
 * Der Rechtschreib-Kern: baut das Hunspell-Wörterbuch auf (das dauert Sekunden)
 * und beantwortet Anfragen. Läuft im Web Worker, damit die Seite bedienbar bleibt.
 */
export function createSpellEngine(post: (reply: SpellReply) => void) {
  let checker: ReturnType<typeof nspell> | null = null;
  return (request: SpellRequest): void => {
    try {
      if (request.type === 'init') {
        checker = nspell(request.aff, request.dic);
        post({ type: 'ready' });
        return;
      }
      if (!checker) throw new Error('Das Wörterbuch ist noch nicht aufgebaut.');
      const ready = checker;
      switch (request.type) {
        case 'check':
          post({
            type: 'checked',
            id: request.id,
            words: request.words,
            correct: request.words.map((word) => ready.correct(word)),
          });
          return;
        case 'suggest':
          post({
            type: 'suggested',
            id: request.id,
            word: request.word,
            suggestions: ready.suggest(request.word).slice(0, MAX_SUGGESTIONS),
          });
          return;
        case 'add':
          ready.add(request.word);
          return;
      }
    } catch (cause) {
      post({ type: 'failed', message: cause instanceof Error ? cause.message : String(cause) });
    }
  };
}
