import { describe, expect, it } from 'vitest';
import { entriesFor, searchPalette, THEMES, TOOLS, type ThemeId } from './palette.js';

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

  it('Üben enthält die Übungen und die Bibliothek als fertigen Baustein', () => {
    expect(labels('ueben')).toEqual([
      'Aufgabe',
      'Wortsuche',
      'Schüttelwort',
      'Textlösung',
      'Selbstkontrolle',
      'Nummer',
      'Bibliothek',
    ]);
    expect(entriesFor('ueben').find((e) => e.label === 'Bibliothek')?.section).toBe(
      'Fertige Bausteine',
    );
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
