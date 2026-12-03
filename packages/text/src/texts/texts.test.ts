import { describe, expect, it } from 'vitest';
import {
  FOCI,
  findTexts,
  libraryTexts,
  LENGTH_RANGES,
  TEXT_TYPES,
  textFacets,
  TOPICS,
  type LibraryText,
} from './index.js';
import { checkCoverage, checkText } from './check.js';

const base = (patch: Partial<LibraryText>): LibraryText => ({
  id: 'probe',
  title: 'Probe',
  topic: 'tiere',
  grade: 1,
  type: 'erzaehlung',
  focus: [],
  variants: {
    kurz: 'Der Hund ist klein. Er bellt laut. Er läuft schnell. Er schläft im Korb. Er mag Wurst.',
  },
  ...patch,
});

const SAMPLE: LibraryText[] = [
  base({
    id: 'a',
    title: 'Die Ameise',
    grade: 3,
    variants: { kurz: 'Ameisen sind stark.', lang: 'Eine lange Fassung über Ameisen.' },
  }),
  base({ id: 'b', title: 'Bello', focus: ['praeteritum'], variants: { kurz: 'Bello bellte.' } }),
  base({
    id: 'c',
    title: 'Zebra',
    topic: 'reisen',
    type: 'gedicht',
    variants: { mittel: 'Ein Zebra im Zoo.' },
  }),
];

describe('Textbibliothek: Daten', () => {
  it('Bezeichnungen für Themen, Textsorten und Schwerpunkte', () => {
    expect(TOPICS).toHaveLength(15);
    expect(TEXT_TYPES.map((t) => t.id)).toEqual([
      'erzaehlung',
      'sachtext',
      'brief',
      'tagebuch',
      'anleitung',
      'gedicht',
      'raetsel',
    ]);
    expect(FOCI).toHaveLength(12);
    expect(LENGTH_RANGES[2].mittel).toEqual([51, 90]);
  });

  it('lädt die Dateien, IDs eindeutig, jeder Text besteht die Prüfung', () => {
    const texts = libraryTexts();
    expect(texts.length).toBeGreaterThanOrEqual(12);
    expect(new Set(texts.map((t) => t.id)).size).toBe(texts.length);
    const problems = texts.flatMap((text) => checkText(text).map((p) => `${text.id}: ${p}`));
    expect(problems).toEqual([]);
  });
});

describe('findTexts', () => {
  it('Länge: nur Texte mit dieser Fassung', () => {
    expect(findTexts({ length: 'lang' }, SAMPLE).map((t) => t.id)).toEqual(['a']);
  });

  it('Enthält: Titel und alle Fassungen, Groß/klein egal', () => {
    expect(findTexts({ contains: 'ameise' }, SAMPLE).map((t) => t.id)).toEqual(['a']);
    expect(findTexts({ contains: 'LANGE' }, SAMPLE).map((t) => t.id)).toEqual(['a']);
    expect(findTexts({ contains: 'zoo' }, SAMPLE).map((t) => t.id)).toEqual(['c']);
  });

  it('Thema, Klasse, Textsorte, Schwerpunkt; sortiert nach Klasse und Titel', () => {
    expect(findTexts({ focus: 'praeteritum' }, SAMPLE).map((t) => t.id)).toEqual(['b']);
    expect(findTexts({ type: 'gedicht' }, SAMPLE).map((t) => t.id)).toEqual(['c']);
    expect(findTexts({ topic: 'tiere', grade: 1 }, SAMPLE).map((t) => t.id)).toEqual(['b']);
    expect(findTexts({}, SAMPLE).map((t) => t.id)).toEqual(['b', 'c', 'a']);
  });

  it('Facetten zählen', () => {
    const facets = textFacets(SAMPLE);
    expect(facets.topics.find((f) => f.id === 'tiere')!.count).toBe(2);
    expect(facets.types.find((f) => f.id === 'gedicht')!.count).toBe(1);
    expect(facets.foci.find((f) => f.id === 'praeteritum')!.count).toBe(1);
  });
});

const words = (n: number, sentence = 'Der Hund läuft weit') =>
  Array.from({ length: Math.ceil(n / 4) }, () => `${sentence}.`).join(' ');

describe('checkText', () => {
  it('ein ordentlicher Text hat keine Probleme', () => {
    expect(checkText(base({}))).toEqual([]);
  });

  it('Wortzahl außerhalb des Bereichs und Reihenfolge der Fassungen', () => {
    expect(checkText(base({ variants: { kurz: words(40) } })).join()).toMatch(/kurz.*40/u);
    expect(
      checkText(
        base({ grade: 2, variants: { kurz: words(48), mittel: words(52), lang: words(92) } }),
      ),
    ).toEqual([]);
  });

  it('Schwerpunkte: Klassengrenzen, höchstens zwei, bekannte IDs', () => {
    expect(checkText(base({ grade: 2, focus: ['futur'] })).join()).toMatch(/futur/u);
    expect(checkText(base({ grade: 1, focus: ['perfekt'] })).join()).toMatch(/perfekt/u);
    expect(checkText(base({ focus: ['nomen', 'verben', 'adjektive'] })).join()).toMatch(/zwei/u);
    expect(checkText(base({ topic: 'mond' as never })).join()).toMatch(/mond/u);
  });

  it('wörtliche Rede braucht Anführungszeichen, Satzarten Fragen und Ausrufe', () => {
    expect(checkText(base({ focus: ['woertliche-rede'] })).join()).toMatch(/Rede/u);
    expect(
      checkText(
        base({
          focus: ['woertliche-rede'],
          variants: {
            kurz: 'Mia ruft: „Komm her!“ Tim sagt: „Ich komme.“ Sie lachen laut. Sie spielen im Garten. Dann gehen sie heim.',
          },
        }),
      ),
    ).toEqual([]);
    expect(checkText(base({ focus: ['satzarten'] })).join()).toMatch(/Satzarten/u);
  });

  it('Klasse 1: kurze Sätze', () => {
    const long =
      'Der kleine braune Hund läuft heute sehr schnell über die große grüne Wiese zum Haus.';
    expect(checkText(base({ variants: { kurz: `${long} ${long}` } })).join()).toMatch(/Satzlänge/u);
  });

  it('Gedicht mindestens vier Zeilen, Rätsel mit Lösung', () => {
    expect(checkText(base({ type: 'gedicht' })).join()).toMatch(/Zeilen/u);
    expect(checkText(base({ type: 'raetsel' })).join()).toMatch(/Lösung/u);
  });

  it('Zeitformen grob erkennbar', () => {
    const praesens = 'Der Hund läuft. Er bellt. Er spielt. Er frisst. Er schläft gut. Er träumt.';
    const praet = 'Der Hund lief. Er bellte laut. Er spielte. Er fraß. Er schlief gut. Er träumte.';
    const perf = 'Der Hund ist gelaufen. Er hat gebellt. Er hat gespielt. Er hat geschlafen. Gut.';
    const fut = 'Morgen wird es schön. Wir werden spielen. Du wirst lachen. Ich werde rennen. Ja.';
    const g3 = (text: string, focus: LibraryText['focus']) =>
      checkText(base({ grade: 3, focus, variants: { kurz: `${text} ${text} ${text} ${text}` } }));
    expect(g3(praet, ['praeteritum'])).toEqual([]);
    expect(g3(praesens, ['praeteritum']).join()).toMatch(/Präteritum/u);
    expect(g3(perf, ['perfekt'])).toEqual([]);
    expect(g3(praesens, ['perfekt']).join()).toMatch(/Perfekt/u);
    expect(g3(fut, ['futur'])).toEqual([]);
    expect(g3(praesens, ['futur']).join()).toMatch(/Futur/u);
    expect(g3(praet, ['praesens']).join()).toMatch(/Präsens/u);
  });
});

describe('checkCoverage', () => {
  it('meldet fehlende Abdeckung', () => {
    const problems = checkCoverage(SAMPLE);
    expect(problems.some((p) => p.includes('Familie') && p.includes('Klasse 1'))).toBe(true);
    expect(problems.some((p) => p.includes('Brief'))).toBe(true);
  });
});

describe('mitgelieferte Bibliothek', () => {
  it('erfüllt die Mindestabdeckung der Spec', () => {
    expect(checkCoverage(libraryTexts())).toEqual([]);
  });

  it('hat 180 Texte, je Thema und Klasse drei', () => {
    const texts = libraryTexts();
    expect(texts).toHaveLength(180);
    for (const topic of TOPICS) {
      for (const grade of [1, 2, 3, 4]) {
        expect(
          texts.filter((t) => t.topic === topic.id && t.grade === grade),
          `${topic.id} Klasse ${grade}`,
        ).toHaveLength(3);
      }
    }
  });
});
