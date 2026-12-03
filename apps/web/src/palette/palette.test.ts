import { describe, expect, it } from 'vitest';
import { createDocument, type WorksheetDocument } from '@abgen/model';
import { createItemOfType, TASK_KINDS } from '../state/factories.js';
import {
  entriesFor,
  recentImages,
  searchPalette,
  THEMES,
  TOOLS,
  UEBEN_TOPICS,
  type ThemeId,
} from './palette.js';

const INSERT_THEMES = ['schreiben', 'ueben', 'gestalten', 'bilder'] as const;
const labels = (theme: Exclude<ThemeId, 'seiten'>) => entriesFor(theme).map((e) => e.label);

describe('Federmäppchen: Themen und Einträge', () => {
  it('Themen in der Reihenfolge Schreiben, Üben, Gestalten, Bilder, Seiten', () => {
    expect(THEMES.map((t) => t.label)).toEqual([
      'Schreiben',
      'Üben',
      'Gestalten',
      'Bilder',
      'Seiten',
    ]);
  });

  it('jeder bisherige Feldtyp steht in genau einem Thema', () => {
    const all = INSERT_THEMES.flatMap((theme) => entriesFor(theme));
    for (const tool of TOOLS) {
      const hits = all.filter((e) =>
        tool.type === 'image'
          ? e.action.kind === 'image'
          : 'type' in e.action && e.action.type === tool.type,
      );
      expect(hits.length, tool.label).toBeGreaterThanOrEqual(1);
      expect(new Set(hits.map((e) => e.theme)).size, tool.label).toBe(1);
    }
  });

  it('Schreiben enthält genau Text, Sprechblase, Lineatur, Karofeld, Formel', () => {
    expect(labels('schreiben')).toEqual(['Text', 'Sprechblase', 'Lineatur', 'Karofeld', 'Formel']);
  });

  it('Üben: Themen in fester Reihenfolge mit den Übungen laut Entwurf', () => {
    expect(UEBEN_TOPICS.map((topic) => topic.label)).toEqual([
      'Rechnen',
      'Rechenmuster',
      'Zahlen & Mengen',
      'Größen & Geometrie',
      'Sprache & Rätsel',
      'Lösen & Prüfen',
      'Fertiges',
    ]);
    const labels = (id: string) =>
      UEBEN_TOPICS.find((topic) => topic.label === id)!.entries.map((entry) => entry.label);
    expect(labels('Rechnen')).toEqual([
      'Rechenpäckchen',
      'Schriftliches Rechnen',
      'Halbschriftliches Rechnen',
      'Zerlegungsaufgabe',
      'Vergleichsaufgabe',
      'Textaufgabe',
    ]);
    expect(labels('Rechenmuster')).toEqual([
      'Zahlenmauer',
      'Zahlenhaus',
      'Rechendreieck',
      'Pfeilbild',
      'Zahlenkette',
      'Rechentabelle',
      'Magisches Quadrat',
      'Operatorfeld',
      'Rechenrad',
      'Mal-Tabelle mit Summen',
      'Entdeckerpäckchen',
    ]);
    expect(labels('Zahlen & Mengen')).toEqual([
      'Zehnerfeld',
      'Zwanzigerfeld',
      'Hunderterfeld',
      'Hundertertafel',
      'Zahlenstrahl',
      'Rechenstrich',
      'Rechenrahmen',
      'Stellenwerttafel',
      'Mehrsystemblöcke',
    ]);
    expect(labels('Größen & Geometrie')).toEqual([
      'Uhr',
      'Rechengeld',
      'Geobrett',
      'Kästchenmuster',
    ]);
    expect(labels('Sprache & Rätsel')).toEqual([
      'Wortsuche',
      'Schüttelwort',
      'Kreuzworträtsel',
      'Silbenrätsel',
      'Anlauttabelle',
      'Lesemalblatt',
      'Silbenteppich',
      'Satzpuzzle',
      'Lückenwörter',
      'ABC-Ordnen',
      'Wort zum Bild',
      'Wort und Bild',
    ]);
    expect(labels('Lösen & Prüfen')).toEqual([
      'Richtig/Falsch',
      'Ankreuzen',
      'Zuordnen',
      'Textlösung',
      'Bild als Lösung',
      'Selbstkontrolle',
      'Nummer',
    ]);
    expect(labels('Fertiges')).toEqual(['Wortlisten', 'Bibliothek', 'Vorlage einfügen']);
  });

  it('jede Aufgabenart steht genau einmal unter Üben, keine Sammelkachel „Aufgabe“', () => {
    const entries = entriesFor('ueben');
    for (const kind of TASK_KINDS)
      expect(
        entries.filter(
          (entry) => entry.action.kind === 'insert' && entry.action.options?.taskKind === kind.kind,
        ),
        kind.label,
      ).toHaveLength(1);
    expect(entries.map((entry) => entry.label)).not.toContain('Aufgabe');
  });

  it('Gestalten enthält Form, Tabelle, Diagramm, Piktogramm, QR-Code', () => {
    expect(labels('gestalten')).toEqual(['Form', 'Tabelle', 'Diagramm', 'Piktogramm', 'QR-Code']);
  });

  it('Bilder enthält Bild suchen, Hochladen, Vom Smartphone', () => {
    expect(labels('bilder')).toEqual(['Bild suchen', 'Hochladen', 'Vom Smartphone']);
    expect(entriesFor('bilder').map((e) => e.action)).toEqual([
      { kind: 'image', tab: 'arasaac' },
      { kind: 'image', tab: 'upload' },
      { kind: 'image', tab: 'upload' },
    ]);
  });
});

describe('Suche im Federmäppchen', () => {
  it('findet über alle Themen', () => {
    expect(searchPalette('wort').map((e) => e.label)).toEqual(
      expect.arrayContaining(['Wortsuche', 'Schüttelwort']),
    );
    expect(searchPalette('tabelle').map((e) => e.label)).toContain('Tabelle');
  });

  it('findet Varianten ohne Rücksicht auf Groß- und Kleinschreibung', () => {
    expect(
      searchPalette('KREIS').some((e) => e.action.kind === 'insert' && e.action.type === 'shape'),
    ).toBe(true);
    expect(
      searchPalette('zahlenmauer').some(
        (e) => e.action.kind === 'insert' && e.action.type === 'task',
      ),
    ).toBe(true);
  });

  it('leere Suche liefert nichts', () => {
    expect(searchPalette('  ')).toEqual([]);
  });
});

describe('Zuletzt benutzte Bilder', () => {
  const asset = (id: string, name: string) => ({
    id,
    kind: 'image' as const,
    mime: 'image/png',
    hash: 'a'.repeat(64),
    meta: { name, tags: [] },
    license: { spdx: 'CC0-1.0', author: 'Test', attributionRequired: false },
  });
  const image = (id: string, assetId: string) => ({
    ...createItemOfType('image', { x: 0, y: 0, width: 20, height: 20 }, { assetId }),
    id,
  });

  it('neueste zuerst, ohne Doppelte, nur benutzte Bilder', () => {
    const base = createDocument({ seed: 1, now: new Date(0) });
    const doc = {
      ...base,
      assets: { a1: asset('a1', 'Hund'), a2: asset('a2', 'Katze'), a3: asset('a3', 'Maus') },
      pages: [
        { ...base.pages[0]!, items: [image('i1', 'a1'), image('i2', 'a2')] },
        { ...base.pages[0]!, id: 'p-2', items: [image('i3', 'a1')] },
      ],
    } as WorksheetDocument;
    const entries = recentImages(doc);
    expect(entries.map((entry) => entry.label)).toEqual(['Hund', 'Katze']);
    expect(entries[0]!.action).toEqual({ kind: 'recentImage', assetId: 'a1' });
    expect(entries[0]!.section).toBe('Zuletzt benutzt');
    expect(recentImages(doc, 1)).toHaveLength(1);
  });
});

describe('Schüttelwort', () => {
  it('neu eingefügt erscheint es als Wolke', () => {
    const item = createItemOfType('letterCloud', { x: 0, y: 0, width: 80, height: 50 });
    expect(item.type === 'letterCloud' && item.motif).toBe('cloud');
  });
});
