import { describe, expect, it, vi } from 'vitest';
import { connectSpeller, type SpellPort } from './remoteSpeller.js';
import { createSpellEngine, type SpellRequest } from './spellEngine.js';
import { unknownWords } from './spellcheck.js';

const FILES = {
  aff: 'SET UTF-8\nTRY esianrtolcdugmphbyfvkwzESIANRTOLCDUGMPHBYFVKWZ\n',
  dic: '4\nMaus\nlaufen\nschnell\ndie\n',
};

/** Wie ein Web Worker: Antworten kommen erst später an. */
function fakeWorker() {
  const sent: SpellRequest[] = [];
  const port: SpellPort = {
    onmessage: null,
    postMessage(request) {
      sent.push(request);
      setTimeout(() => handle(request), 0);
    },
    terminate: vi.fn(),
  };
  const handle = createSpellEngine((reply) => port.onmessage?.({ data: reply }));
  return { port, sent };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 10));

describe('Wörterbuch im Hintergrund-Thread', () => {
  it('ist erst nach dem Aufbau bereit', async () => {
    const { port, sent } = fakeWorker();
    const speller = await connectSpeller(port, 'de-DE', FILES);
    expect(sent[0]).toMatchObject({ type: 'init' });
    expect(speller.locale).toBe('de-DE');
  });

  it('gilt bis zur Antwort als richtig und meldet dann die falschen Wörter', async () => {
    const { port, sent } = fakeWorker();
    const speller = await connectSpeller(port, 'de-DE', FILES);
    const update = vi.fn();
    speller.onUpdate?.(update);

    // Noch ungeprüft: nichts markieren.
    expect(unknownWords('Die Maus lauft schnel', speller)).toEqual([]);
    await settle();
    expect(update).toHaveBeenCalled();
    expect(unknownWords('Die Maus lauft schnel', speller).map((span) => span.word)).toEqual([
      'lauft',
      'schnel',
    ]);
    // Gesammelt geprüft: eine Anfrage, nicht eine je Wort.
    expect(sent.filter((request) => request.type === 'check')).toHaveLength(1);
  });

  it('liefert Vorschläge nach', async () => {
    const { port } = fakeWorker();
    const speller = await connectSpeller(port, 'de-DE', FILES);
    const update = vi.fn();
    speller.onUpdate?.(update);
    expect(speller.suggest('schnel')).toEqual([]);
    await settle();
    expect(update).toHaveBeenCalled();
    expect(speller.suggest('schnel')).toContain('schnell');
  });

  it('nimmt eigene Wörter sofort auf', async () => {
    const { port } = fakeWorker();
    const speller = await connectSpeller(port, 'de-DE', FILES);
    speller.correct('Gruschudru');
    await settle();
    expect(speller.correct('Gruschudru')).toBe(false);
    speller.add('Gruschudru');
    expect(speller.correct('Gruschudru')).toBe(true);
  });

  it('scheitert verständlich, wenn der Aufbau misslingt', async () => {
    const port: SpellPort = {
      onmessage: null,
      postMessage() {
        setTimeout(() => port.onmessage?.({ data: { type: 'failed', message: 'kaputt' } }), 0);
      },
      terminate: vi.fn(),
    };
    await expect(connectSpeller(port, 'de-DE', FILES)).rejects.toThrow('kaputt');
  });
});
