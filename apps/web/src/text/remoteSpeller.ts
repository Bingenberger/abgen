import type { Locale } from '@abgen/model';
import type { SpellReply, SpellRequest } from './spellEngine.js';
import type { Speller } from './spellcheck.js';

/** Verbindung zum Rechtschreib-Kern (ein Web Worker oder im Test ein Ersatz). */
export interface SpellPort {
  postMessage(request: SpellRequest): void;
  onmessage: ((event: { data: SpellReply }) => void) | null;
  terminate(): void;
}

/**
 * Wörterbuch, dessen Kern im Hintergrund läuft. Die Antworten kommen aus einem
 * Zwischenspeicher; ungeprüfte Wörter gelten bis zur Antwort als richtig (keine
 * falschen Markierungen) und werden gesammelt nachgefragt. `onUpdate` meldet,
 * wenn neue Ergebnisse da sind – dann neu markieren.
 */
export function connectSpeller(
  port: SpellPort,
  locale: Locale,
  files: { aff: string; dic: string },
): Promise<Speller> {
  const known = new Map<string, boolean>();
  const asked = new Set<string>();
  const suggestions = new Map<string, string[]>();
  const listeners = new Set<() => void>();
  let queue: string[] = [];
  let nextId = 1;

  const notify = () => {
    for (const listener of listeners) listener();
  };

  const ask = (word: string) => {
    if (known.has(word) || asked.has(word)) return;
    asked.add(word);
    if (queue.length === 0) {
      setTimeout(() => {
        const words = queue;
        queue = [];
        port.postMessage({ type: 'check', id: nextId++, words });
      }, 0);
    }
    queue.push(word);
  };

  const speller: Speller = {
    locale,
    correct(word) {
      const result = known.get(word);
      if (result !== undefined) return result;
      ask(word);
      // Für „Maus“ am Satzanfang fragt die Prüfung gleich danach die Kleinschreibung.
      ask(word.toLocaleLowerCase('de-DE'));
      return true;
    },
    suggest(word) {
      const found = suggestions.get(word);
      if (found) return found;
      if (!asked.has(`suggest:${word}`)) {
        asked.add(`suggest:${word}`);
        port.postMessage({ type: 'suggest', id: nextId++, word });
      }
      return [];
    },
    add(word) {
      known.set(word, true);
      suggestions.clear();
      for (const key of [...asked]) if (key.startsWith('suggest:')) asked.delete(key);
      port.postMessage({ type: 'add', word });
      notify();
    },
    onUpdate(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };

  return new Promise<Speller>((resolve, reject) => {
    let ready = false;
    port.onmessage = ({ data }) => {
      switch (data.type) {
        case 'ready':
          ready = true;
          resolve(speller);
          return;
        case 'failed':
          if (!ready) {
            port.terminate();
            reject(new Error(data.message));
          }
          return;
        case 'checked': {
          let wrong = false;
          data.words.forEach((word, index) => {
            const correct = data.correct[index] ?? true;
            asked.delete(word);
            if (!known.has(word)) known.set(word, correct);
            if (!correct) wrong = true;
          });
          if (wrong) notify();
          return;
        }
        case 'suggested':
          suggestions.set(data.word, data.suggestions);
          notify();
          return;
      }
    };
    port.postMessage({ type: 'init', aff: files.aff, dic: files.dic });
  });
}
