import { describe, expect, it } from 'vitest';
import { exampleDocument } from '@abgen/model';
import { attributions, printSheets, twoUpPairs } from './PrintView.js';
import { printRequest, shareRequest } from '../App.js';

const location = (search: string, pathname = '/') => ({ search, pathname }) as unknown as Location;

describe('Druckauftrag aus der Adresse', () => {
  it('liest den Weg des PDF-Dienstes (Phase 4.1)', () => {
    expect(printRequest(location('?mode=solution&variant=2&token=abc', '/print/doc-7'))).toEqual({
      documentId: 'doc-7',
      mode: 'solution',
      variants: 1,
      variantIndex: 2,
      jobSeed: 0,
      bleed: false,
      token: 'abc',
    });
  });

  it('versteht weiterhin die deutsche Kurzform aus dem Editor', () => {
    expect(printRequest(location('?druck=doc-1&variante=loesung'))).toMatchObject({
      documentId: 'doc-1',
      mode: 'solution',
      variants: 1,
    });
  });

  it('begrenzt die Anzahl der Varianten', () => {
    expect(printRequest(location('?druck=d&variants=99'))?.variants).toBe(26);
    expect(printRequest(location('?druck=d&variants=0'))?.variants).toBe(1);
  });

  it('erkennt Beschnitt und Würfeln', () => {
    const request = printRequest(location('?druck=d&bleed=1&reroll=42'));
    expect(request).toMatchObject({ bleed: true, jobSeed: 42 });
  });

  it('ist ohne Dokument kein Druckauftrag', () => {
    expect(printRequest(location('?mode=both'))).toBeNull();
  });

  it('erkennt einen Freigabe-Link', () => {
    expect(shareRequest(location('?freigabe=tok&blatt=doc-3'))).toEqual({
      documentId: 'doc-3',
      token: 'tok',
    });
    expect(shareRequest(location('?freigabe=tok'))).toBeNull();
  });
});

describe('Reihenfolge der Blätter', () => {
  const document = exampleDocument();

  it('druckt nur das Arbeitsblatt', () => {
    const sheets = printSheets(document, { mode: 'worksheet', variants: 1, jobSeed: 0 });
    expect(sheets.map((sheet) => sheet.mode)).toEqual(['print']);
    expect(sheets[0]!.label).toBeNull();
  });

  it('setzt je Variante erst das Arbeits-, dann das Lösungsblatt', () => {
    const sheets = printSheets(document, { mode: 'both', variants: 2, jobSeed: 0 });
    expect(sheets.map((sheet) => `${sheet.label}:${sheet.mode}`)).toEqual([
      'A:print',
      'A:solution',
      'B:print',
      'B:solution',
    ]);
  });

  it('druckt für den PDF-Dienst auch eine einzelne Variante', () => {
    const sheets = printSheets(document, {
      mode: 'solution',
      variants: 3,
      variantIndex: 1,
      jobSeed: 0,
    });
    expect(sheets).toHaveLength(1);
    expect(sheets[0]).toMatchObject({ mode: 'solution', variantIndex: 1, label: null });
  });
});

describe('Zwei A5-Seiten auf ein A4-Blatt', () => {
  const pages = ['a', 'b', 'c'];

  it('legt bei „doppelt“ jede Seite zweimal auf einen Bogen', () => {
    expect(twoUpPairs(pages, 'duplicate')).toEqual([
      ['a', 'a'],
      ['b', 'b'],
      ['c', 'c'],
    ]);
  });

  it('legt bei „fortlaufend“ die Seiten paarweise zusammen, die letzte Hälfte bleibt leer', () => {
    expect(twoUpPairs(pages, 'sequential')).toEqual([
      ['a', 'b'],
      ['c', null],
    ]);
  });

  it('liest die Option aus der Adresse', () => {
    expect(printRequest(location('?druck=doc-1&zweiAufA4=doppelt'))?.twoUp).toBe('duplicate');
    expect(printRequest(location('?druck=doc-1&zweiAufA4=fortlaufend'))?.twoUp).toBe('sequential');
    expect(printRequest(location('?druck=doc-1'))).not.toHaveProperty('twoUp');
  });
});

describe('Lerngruppen beim Drucken', () => {
  const document = exampleDocument();

  it('druckt je Lerngruppe nacheinander, je mit Lösungsblatt', () => {
    const sheets = printSheets(document, {
      mode: 'both',
      variants: 1,
      jobSeed: 0,
      levels: ['basic', 'advanced'],
    });
    expect(sheets.map((sheet) => `${sheet.level}-${sheet.mode}`)).toEqual([
      'basic-print',
      'basic-solution',
      'advanced-print',
      'advanced-solution',
    ]);
  });

  it('Varianten liegen innerhalb der Lerngruppe', () => {
    const sheets = printSheets(document, {
      mode: 'worksheet',
      variants: 2,
      jobSeed: 0,
      levels: ['basic', 'standard'],
    });
    expect(sheets.map((sheet) => `${sheet.level}:${sheet.label}`)).toEqual([
      'basic:A',
      'basic:B',
      'standard:A',
      'standard:B',
    ]);
  });

  it('ohne Lerngruppen wie bisher', () => {
    const sheets = printSheets(document, { mode: 'both', variants: 1, jobSeed: 0 });
    expect(sheets.map((sheet) => sheet.level)).toEqual([undefined, undefined]);
  });

  it('liest „alle Lerngruppen“ und das Abschalten der Sterne aus der Adresse', () => {
    expect(printRequest(location('?druck=d&niveau=alle&sterne=0'))).toMatchObject({
      level: 'all',
      stars: false,
    });
    expect(printRequest(location('?druck=d&niveau=standard'))).toMatchObject({ level: 'standard' });
    expect(printRequest(location('?druck=d'))).not.toHaveProperty('stars');
  });
});

describe('Namensnennungen unter der letzten Seite', () => {
  const image = (id: string, attributionText: string) => ({
    id,
    kind: 'image' as const,
    mime: 'image/png',
    hash: id.padEnd(64, '0'),
    meta: { name: id, tags: [] },
    license: { spdx: 'CC-BY-4.0', author: 'BildWort', attributionRequired: true, attributionText },
  });

  it('nennt gleiche Hinweise nur einmal, auch bei vielen Bildern derselben Quelle', () => {
    const document_ = exampleDocument();
    document_.styles.defaultFont = { family: 'grundschrift' };
    document_.frames = {};
    for (const page of document_.pages) delete page.frameId;
    document_.assets = Object.fromEntries(
      ['a1', 'b2', 'c3'].map((id) => [id, image(id, 'symbole.urff.app · CC BY 4.0')]),
    );
    document_.assets.d4 = image('d4', 'Foto von Anna, CC BY 4.0');
    expect(attributions(document_)).toEqual([
      'Grundschrift von Christian Urff, CC BY 3.0',
      'symbole.urff.app · CC BY 4.0',
      'Foto von Anna, CC BY 4.0',
    ]);
  });
});
