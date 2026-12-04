import { describe, expect, it } from 'vitest';
import {
  EXCHANGE_EXTENSION,
  EXCHANGE_VERSION,
  exchangeFileName,
  importedDocument,
  parseIncomingDocument,
} from './exchange.js';
import { createDocument } from './factory.js';

describe('Austauschformat .ablatt', () => {
  it('benennt die Datei nach dem Titel', () => {
    expect(exchangeFileName('Silben üben')).toBe('Silben-üben.ablatt');
    expect(exchangeFileName('???')).toBe('Arbeitsblatt.ablatt');
    expect(EXCHANGE_EXTENSION).toBe('.ablatt');
    expect(EXCHANGE_VERSION).toBe(1);
  });

  it('prüft ein eingehendes Dokument samt Migration', () => {
    const document = createDocument({ title: 'Herbst' });
    const result = parseIncomingDocument(document);
    expect(result.ok && result.document.meta.title).toBe('Herbst');
  });

  it('nennt die Probleme eines ungültigen Dokuments', () => {
    const result = parseIncomingDocument({ ...createDocument(), pages: 'kaputt' });
    expect(result.ok).toBe(false);
    expect(!result.ok && result.problems.length).toBeGreaterThan(0);
  });

  it('gibt eingelesenen Blättern eine neue ID und den eigenen Namen', () => {
    const document = createDocument({ title: 'Herbst' });
    const copy = importedDocument(document, 'lokal');
    expect(copy.id).not.toBe(document.id);
    expect(copy.meta.authorId).toBe('lokal');
    expect(copy.meta.title).toBe('Herbst');
  });
});
