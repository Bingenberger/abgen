import hyphenDe from 'hyphen/de/index.js';
import { lookupSyllables, SYLLABLE_SEPARATOR } from './normalize.js';

/**
 * Sprechsilben (Phase 5.1) in drei Stufen (Anhang A.5):
 *
 * 1. Korrekturen im Dokument (`document.language.syllableOverrides`),
 * 2. persönliches Wörterbuch der Lehrkraft,
 * 3. Regelschicht über den Trennmustern (TeX-Muster `de-1996`, dieselben, die
 *    Hyphenopoly verwendet – hier als reines JavaScript ohne Nachladen).
 *
 * Die Muster trennen nach Schreibsilben und lassen einzelne Vokale am Wortrand
 * stehen („Amei-se“). Die Regelschicht ergänzt genau diese Sprechsilben:
 * „A-mei-se“, „O-ma“, „Ei-er“.
 */

const VOWEL_LETTERS = 'aeiouäöüyAEIOUÄÖÜY';
/** Zwielaute: zählen als ein Silbenkern. */
const DIPHTHONGS = ['eu', 'äu', 'au', 'ei', 'ai', 'ey', 'ay', 'ie', 'oi'];
/** Buchstabenpaare, die beim Sprechen zusammenbleiben. */
const CLUSTERS = ['sch', 'ch', 'ck', 'ph', 'th', 'sh', 'rh', 'qu', 'ß'];
/**
 * Anlaute, die eine Silbe gemeinsam beginnen („A-pril“, „Fe-bru-ar“).
 * „st“ und „sp“ gehören nicht dazu: dort trennt man „Fens-ter“, „Wes-pe“.
 */
const ONSETS = [
  'schl',
  'schr',
  'schw',
  'schm',
  'schn',
  'spr',
  'str',
  'pfl',
  'pr',
  'br',
  'tr',
  'dr',
  'kr',
  'gr',
  'fr',
  'pl',
  'bl',
  'kl',
  'gl',
  'fl',
];
/** Endungen ohne eigenen Silbenkern. */
const SILENT_H = 'h';

function isVowel(char: string): boolean {
  return VOWEL_LETTERS.includes(char);
}

export interface Nucleus {
  from: number;
  to: number;
}

/**
 * Silbenkerne eines Wortes: zusammenhängende Vokale, Zwielaute zählen einfach.
 * „Eier“ ergibt die Kerne „Ei“ und „e“.
 */
export function nuclei(word: string): Nucleus[] {
  const lower = word.toLocaleLowerCase('de-DE');
  const out: Nucleus[] = [];
  let index = 0;
  while (index < lower.length) {
    if (!isVowel(lower[index]!)) {
      index += 1;
      continue;
    }
    // Das „u“ in „qu“ ist kein Silbenkern: „Qual-le“, „Quel-le“.
    if (lower[index] === 'u' && lower[index - 1] === 'q') {
      index += 1;
      continue;
    }
    const pair = lower.slice(index, index + 2);
    let length = DIPHTHONGS.includes(pair) ? 2 : 1;
    // Dehnungs-h und doppelte Vokale gehören zum selben Kern: „Boot“, „Kuh“.
    while (
      index + length < lower.length &&
      (lower[index + length] === lower[index + length - 1] ||
        (lower[index + length] === SILENT_H &&
          length === 1 &&
          !isVowel(lower[index + length + 1] ?? '')))
    ) {
      if (lower[index + length] === SILENT_H) {
        length += 1;
        break;
      }
      length += 1;
    }
    out.push({ from: index, to: index + length });
    index += length;
  }
  return out;
}

/** Beginnt an dieser Stelle ein Buchstabenpaar, das zusammenbleibt? */
function clusterAt(lower: string, index: number): number {
  for (const cluster of CLUSTERS) {
    if (lower.startsWith(cluster, index)) return cluster.length;
  }
  return 0;
}

/**
 * Teilt ein Stück weiter auf, das noch mehrere Silbenkerne enthält. Zwischen
 * zwei Kernen wird vor dem letzten Konsonanten getrennt; Buchstabenpaare wie
 * „sch“ oder „ch“ bleiben zusammen, bei zwei Vokalen nebeneinander („Ei-er“)
 * liegt die Grenze direkt dazwischen.
 */
export function splitChunk(chunk: string): string[] {
  const cores = nuclei(chunk);
  if (cores.length < 2) return [chunk];
  const lower = chunk.toLocaleLowerCase('de-DE');
  const cuts: number[] = [];

  for (let index = 0; index < cores.length - 1; index += 1) {
    const end = cores[index]!.to;
    const start = cores[index + 1]!.from;
    const consonants = start - end;

    if (consonants === 0) {
      cuts.push(end);
      continue;
    }
    if (consonants === 1) {
      cuts.push(end);
      continue;
    }
    // Mehrere Konsonanten: vor dem letzten trennen, Buchstabengruppen beachten.
    let cut = start - 1;
    for (let position = end; position < start; position += 1) {
      const length = clusterAt(lower, position);
      if (length > 0 && position + length >= start) {
        cut = position;
        break;
      }
      if (length > 0) position += length - 1;
    }
    /*
     * Anlautgruppen wie „pr“ oder „schl“ bleiben beim nächsten Silbenkern –
     * aber nur, wenn zwischen den Kernen nichts weiter steht. „A-pril“ ja,
     * „Heft-rand“ nein: dort gehört das „ft“ zur ersten Silbe.
     */
    for (const onset of ONSETS) {
      const begin = start - onset.length;
      if (begin === end && lower.startsWith(onset, begin) && begin < cut) {
        cut = begin;
        break;
      }
    }
    if (cut < end) cut = end;
    cuts.push(cut);
  }

  const parts: string[] = [];
  let previous = 0;
  for (const cut of cuts) {
    if (cut <= previous || cut >= chunk.length) continue;
    parts.push(chunk.slice(previous, cut));
    previous = cut;
  }
  parts.push(chunk.slice(previous));
  return parts.filter((part) => part.length > 0);
}

/** Trennstellen aus den Mustern (Schreibsilben). */
export function patternSyllables(word: string): string[] {
  const marked = hyphenDe.hyphenateSync(word, { hyphenChar: '\u0001' });
  return marked.split('\u0001').filter((part) => part.length > 0);
}

/**
 * Wörter, die den Regeln widersprechen. Vor allem das unbetonte „-ie“ am
 * Wortende: „Fa-mi-li-e“ spricht man anders als „Bat-te-rie“. Die Liste bleibt
 * klein und steht hier, damit sie in jeder Instanz gleich ist; eigene Fälle
 * kommen ins persönliche Wörterbuch.
 */
export const EXCEPTIONS: Record<string, string> = {
  familie: 'Fa=mi=li=e',
  familien: 'Fa=mi=li=en',
  linie: 'Li=ni=e',
  linien: 'Li=ni=en',
  folie: 'Fo=li=e',
  lilie: 'Li=li=e',
  serie: 'Se=ri=e',
  aktie: 'Ak=ti=e',
  komödie: 'Ko=mö=di=e',
  prämie: 'Prä=mi=e',
  ferien: 'Fe=ri=en',
  kastanie: 'Kas=ta=ni=e',
  kastanien: 'Kas=ta=ni=en',
  union: 'U=ni=on',
};

export interface SyllableOptions {
  /** Korrekturen im Dokument (`document.language.syllableOverrides`). */
  overrides?: Record<string, string>;
  /** Persönliches Wörterbuch der Lehrkraft. */
  personal?: Record<string, string>;
}

/** Sprechsilben eines einzelnen Wortes. */
export function syllables(word: string, options: SyllableOptions = {}): string[] {
  if (word.length === 0) return [];
  const fromDictionary = lookupSyllables(word, options.overrides ?? {}, options.personal ?? {});
  if (fromDictionary) return fromDictionary;
  const fromExceptions = lookupSyllables(word, EXCEPTIONS);
  if (fromExceptions) return fromExceptions;

  // Zusammengesetzte Schreibweisen („Fahrrad-Weg“) stückweise trennen.
  if (word.includes('-')) {
    return word
      .split(/(-)/)
      .flatMap((part) => (part === '-' ? [part] : syllables(part, options)))
      .filter((part) => part.length > 0);
  }

  const parts = patternSyllables(word).flatMap((chunk) => splitChunk(chunk));
  const merged = mergeVowelless(repairBoundaries(parts));
  return merged.length > 0 ? merged : [word];
}

/**
 * Lautgruppen, die im Wortinneren getrennt werden: „Mag-net“, „Sig-nal“.
 * Am Wortanfang bleiben sie zusammen („Gnom“), deshalb nur ab der zweiten Silbe.
 */
const MEDIAL_SPLIT = ['gn', 'kn', 'pn', 'ps'];

/** Grenzen aus den Mustern nachbessern, wo sie nicht zur Aussprache passen. */
function repairBoundaries(parts: string[]): string[] {
  const out = [...parts];
  // „ck“ gehört zur folgenden Silbe: „Zu-cker“, nicht „Zuck-er“.
  for (let index = 0; index < out.length - 1; index += 1) {
    const current = out[index]!;
    const next = out[index + 1]!;
    if (!current.toLocaleLowerCase('de-DE').endsWith('ck')) continue;
    if (!isVowel(next[0] ?? '')) continue;
    if (nuclei(current.slice(0, -2)).length === 0) continue;
    out[index] = current.slice(0, -2);
    out[index + 1] = current.slice(-2) + next;
  }
  for (let index = 1; index < out.length; index += 1) {
    const lower = out[index]!.toLocaleLowerCase('de-DE');
    if (!MEDIAL_SPLIT.some((group) => lower.startsWith(group))) continue;
    const previous = out[index - 1]!;
    if (nuclei(previous).length === 0) continue;
    out[index - 1] = previous + out[index]!.slice(0, 1);
    out[index] = out[index]!.slice(1);
  }
  return out.filter((part) => part.length > 0);
}

/** Stücke ohne Vokal gehören zum Nachbarn („Strumpf“ bleibt eine Silbe). */
function mergeVowelless(parts: string[]): string[] {
  const out: string[] = [];
  for (const part of parts) {
    const hasVowel = nuclei(part).length > 0;
    if (!hasVowel && out.length > 0) {
      out[out.length - 1] += part;
      continue;
    }
    if (!hasVowel && out.length === 0) {
      out.push(part);
      continue;
    }
    if (out.length > 0 && nuclei(out[out.length - 1]!).length === 0) {
      out[out.length - 1] += part;
      continue;
    }
    out.push(part);
  }
  return out;
}

/** Schreibweise fürs Wörterbuch: „A=mei=se“. */
export function toOverride(parts: string[]): string {
  return parts.join(SYLLABLE_SEPARATOR);
}
