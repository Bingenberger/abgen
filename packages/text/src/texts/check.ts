import {
  countWords,
  FOCI,
  FOCUS_FROM_GRADE,
  LENGTH_RANGES,
  LENGTHS,
  TEXT_TYPES,
  TOPICS,
  type LibraryText,
} from './index.js';

/**
 * Maschinelle Prüfung der Textbibliothek: was sich zählen lässt (Wortzahlen, Satzlänge,
 * Anführungszeichen), dazu grobe Heuristiken für die Zeitformen. Ersetzt kein Lesen.
 */

const PRAETERITUM_IRREGULAR = new Set(
  `war waren warst wart hatte hatten hattest ging gingen kam kamen sah sahen lief liefen rief riefen
  fand fanden gab gaben nahm nahmen saß saßen stand standen lag lagen schlief schliefen sprang
  sprangen sang sangen trank tranken aß aßen fiel fielen flog flogen fuhr fuhren half halfen hielt
  hielten hieß hießen las lasen schrieb schrieben schwamm schwammen sprach sprachen stieg stiegen
  trug trugen traf trafen warf warfen wusste wussten konnte konnten musste mussten wollte wollten
  durfte durften sollte sollten mochte mochten dachte dachten brachte brachten kannte kannten rannte
  rannten wurde wurden zog zogen blieb blieben bekam bekamen schien schienen fror froren wuchs wuchsen
  biss fraß fraßen schlich kroch krochen roch schwieg stieß verlor verloren vergaß gewann gewannen
  begann begannen sank lud luden fing fingen ließ ließen bat baten bot boten log schob schoben
  schnitt stahl starb stritt tat taten verschwand verschwanden wog zwang erschrak sprangen glitt
  glitten flossen floss lagen hing hingen schoss schossen`.split(/\s+/u),
);

/** Wörter auf -te/-ten, die keine Verbformen sind. */
const NOT_PRAETERITUM = new Set(
  `heute bitte mitte erste ersten zweite zweiten dritte dritten vierte fünfte sechste siebte achte
  letzte letzten nächste nächsten beste besten liebste meiste meisten gute guten rote roten weite
  weiten breite breiten kalte kalten alte alten bunte bunten harte harten leichte leichten rechte
  rechten schlechte sanfte laute lauten leise satte satten nette netten feste festen rechte zarte
  zarten weiße weißen späte späten halbe halben weite fette fetten glatte glatten echte echten
  bekannte bekannten verwandte verwandten konkrete flotte flotten stille stillen vierten
  unten hinten mitten selten sechsten weiten halten haltet warten wartet arbeiten arbeitet bitten
  bittet raten retten rettet gelten leiten leitet streiten streitet reiten reitet achten achtet
  betrachten betrachtet beobachten beobachtet fürchten fürchtet richten richtet leuchten leuchtet
  kosten kostet testen testet rasten husten hustet pusten pustet rösten röstet antworten antwortet
  starten startet schalten schaltet gestalten gestaltet falten faltet heiraten zelten zeltet
  bieten bietet mieten mietet beten betet braten treten melden meldet tasten tastet trösten
  tröstet hüten hütet`.split(/\s+/u),
);

const PERFEKT_AUX = /^(habe|hast|hat|haben|habt|bin|bist|ist|sind|seid)$/u;
const NOT_PARTICIPLE = new Set(
  'gehen geben gegen gelten genießen gewinnen gestern geschehen gefallen gehören gehört gewesen'.split(
    ' ',
  ),
);
const FUTUR_AUX = /^(werde|wirst|wird|werden|werdet)$/u;

function tokens(text: string): string[] {
  return text.match(/\p{L}+/gu) ?? [];
}

function praeteritumCount(text: string): number {
  return tokens(text).filter((word) => {
    if (word !== word.toLocaleLowerCase('de-DE'))
      return PRAETERITUM_IRREGULAR.has(word.toLocaleLowerCase('de-DE'));
    if (PRAETERITUM_IRREGULAR.has(word)) return true;
    if (NOT_PRAETERITUM.has(word)) return false;
    return /(te|ten)$/u.test(word) && word.length > 4;
  }).length;
}

function participleCount(text: string): number {
  return tokens(text).filter(
    (word) =>
      word === word.toLocaleLowerCase('de-DE') &&
      !NOT_PARTICIPLE.has(word) &&
      /^(\p{Ll}{0,6})?ge\p{Ll}{2,}(t|en)$/u.test(word),
  ).length;
}

function count(text: string, pattern: RegExp): number {
  return tokens(text).filter((word) => pattern.test(word.toLocaleLowerCase('de-DE'))).length;
}

function sentences(text: string): number {
  return Math.max(1, (text.match(/[.!?]+/gu) ?? []).length);
}

const TOPIC_IDS = new Set<string>(TOPICS.map((t) => t.id));
const TYPE_IDS = new Set<string>(TEXT_TYPES.map((t) => t.id));
const FOCUS_IDS = new Set<string>(FOCI.map((f) => f.id));

/** Probleme eines Textes; leer heißt: besteht. */
export function checkText(text: LibraryText): string[] {
  const problems: string[] = [];
  if (!text.id || !/^[a-z0-9-]+$/u.test(text.id)) problems.push(`ungültige ID „${text.id}“`);
  if (!text.title?.trim()) problems.push('Titel fehlt');
  if (!TOPIC_IDS.has(text.topic)) problems.push(`unbekanntes Thema ${text.topic}`);
  if (!TYPE_IDS.has(text.type)) problems.push(`unbekannte Textsorte ${text.type}`);
  if (![1, 2, 3, 4].includes(text.grade)) problems.push(`ungültige Klasse ${text.grade}`);
  if (text.focus.length > 2) problems.push('höchstens zwei Schwerpunkte');
  for (const focus of text.focus) {
    if (!FOCUS_IDS.has(focus)) problems.push(`unbekannter Schwerpunkt ${focus}`);
    const from = FOCUS_FROM_GRADE[focus];
    if (from && text.grade < from) problems.push(`Schwerpunkt ${focus} erst ab Klasse ${from}`);
  }
  if (text.focus.includes('praesens') && text.focus.includes('praeteritum')) {
    problems.push('Präsens und Präteritum schließen sich aus');
  }
  if (text.type === 'raetsel' && !text.solution?.trim()) problems.push('Rätsel ohne Lösung');

  const present = LENGTHS.filter((length) => text.variants[length]?.trim());
  if (!present.length) problems.push('keine Fassung');
  const ranges = LENGTH_RANGES[text.grade] ?? LENGTH_RANGES[4];
  let previous = 0;
  for (const length of present) {
    const body = text.variants[length]!;
    const n = countWords(body);
    const [min, max] = ranges[length];
    if (n < min || n > max) problems.push(`${length}: ${n} Wörter (erlaubt ${min}–${max})`);
    if (n <= previous) problems.push(`${length} ist nicht länger als die kürzere Fassung`);
    previous = n;

    const where = present.length > 1 ? `${length}: ` : '';
    if (text.type === 'gedicht') {
      const lines = body.split('\n').filter((line) => line.trim()).length;
      if (lines < 4) problems.push(`${where}Gedicht mit weniger als 4 Zeilen`);
    } else if (text.grade === 1 && n / sentences(body) > 8) {
      problems.push(`${where}mittlere Satzlänge über 8 Wörter (Klasse 1)`);
    }
    if (body.includes('"')) problems.push(`${where}gerade Anführungszeichen statt „…“`);
    if ((body.match(/„/gu) ?? []).length !== (body.match(/“/gu) ?? []).length) {
      problems.push(`${where}Anführungszeichen nicht paarig`);
    }
    for (const focus of text.focus) {
      const issue = focusIssue(focus, body);
      if (issue) problems.push(`${where}${issue}`);
    }
  }
  return problems;
}

function focusIssue(focus: string, body: string): string | null {
  const s = sentences(body);
  switch (focus) {
    case 'woertliche-rede':
      return (body.match(/„/gu) ?? []).length >= 2 ? null : 'wörtliche Rede: zu wenig „…“';
    case 'satzarten':
      return body.includes('?') && body.includes('!') ? null : 'Satzarten: braucht ? und !';
    case 'futur':
      return count(body, FUTUR_AUX) >= Math.min(3, s) ? null : 'Futur: zu wenig werden-Formen';
    case 'perfekt':
      return count(body, PERFEKT_AUX) >= Math.min(3, s) && participleCount(body) >= Math.min(3, s)
        ? null
        : 'Perfekt: zu wenig Hilfsverb + Partizip';
    case 'praeteritum': {
      const p = praeteritumCount(body);
      return p >= Math.min(3, s) && p > participleCount(body)
        ? null
        : 'Präteritum: zu wenig Präteritumformen';
    }
    case 'praesens':
      return praeteritumCount(body) <= Math.max(2, s / 4)
        ? null
        : 'Präsens: viele Präteritumformen';
    default:
      return null;
  }
}

/** Mindestabdeckung der Bibliothek (Spec). */
export function checkCoverage(texts: readonly LibraryText[]): string[] {
  const problems: string[] = [];
  for (const topic of TOPICS) {
    for (const grade of [1, 2, 3, 4] as const) {
      const n = texts.filter((t) => t.topic === topic.id && t.grade === grade).length;
      if (n < 2) problems.push(`${topic.label}, Klasse ${grade}: ${n} Texte (mindestens 2)`);
    }
  }
  for (const type of TEXT_TYPES) {
    const n = texts.filter((t) => t.type === type.id).length;
    if (n < 10) problems.push(`${type.label}: ${n} Texte (mindestens 10)`);
  }
  for (const focus of FOCI) {
    const n = texts.filter((t) => t.focus.includes(focus.id)).length;
    if (n < 8) problems.push(`${focus.label}: ${n} Texte (mindestens 8)`);
  }
  const prose = texts.filter((t) => t.type !== 'gedicht' && t.type !== 'raetsel');
  const full = prose.filter((t) => LENGTHS.every((length) => t.variants[length])).length;
  if (prose.length && full / prose.length < 0.6) {
    problems.push(
      `nur ${full} von ${prose.length} Texten mit allen drei Fassungen (mindestens 60 %)`,
    );
  }
  return problems;
}
