import type { CharRule, ClozeMode, Color, TextEffect } from '@abgen/model';
import { letters, words, type WordSpan } from './normalize.js';
import { syllables, type SyllableOptions } from './syllables.js';

/**
 * Text-Effekte (Phase 5.2, Anhang A.5). Alle Effekte sind nicht-destruktiv:
 * Sie bekommen den Quelltext und liefern Abschnitte zum Zeichnen; der Text im
 * Dokument bleibt unverändert. Effekte lassen sich kombinieren – erst wird der
 * Wortlaut umgestellt (Schütteln, Lückentext …), dann wird gefärbt und
 * markiert (Silbenfarben, Vokalpunkte …).
 */

export interface Segment {
  text: string;
  /** Farbe aus einem Effekt. */
  color?: Color;
  /**
   * Nummer der Silbe für den Silbenbogen. Abschnitte mit derselben Nummer
   * gehören zu einer Silbe und bekommen gemeinsam einen Bogen – auch wenn
   * weitere Effekte sie in einzelne Zeichen zerlegen.
   */
  arcGroup?: number;
  /** Punkt über dem Vokal. */
  dot?: boolean;
  /** Lücke statt Text. */
  gap?: 'line' | 'box' | 'dots';
  /** Länge der Lücke in Zeichen. */
  gapLength?: number;
  /** Nur Umrisse zeichnen (Nur-Striche). */
  outline?: boolean;
  /** Deckkraft zwischen 0 und 1 (Radierer). */
  opacity?: number;
  /** Abschnitt gespiegelt zeichnen. */
  mirrored?: boolean;
}

export interface EffectResult {
  /** Abschnitte in Lesereihenfolge. */
  segments: Segment[];
  /** Angehängte Lösungswörter (Lückentext). */
  solutions: string[];
  /** Zusätzliche Schreiblinie unter dem Text (Schütteln, Rückwärts). */
  writeLine: boolean;
}

export interface EffectOptions extends SyllableOptions {
  /** Zufall: dieselben Teile wie bei den Aufgaben (Anhang A.6). */
  random?: () => number;
  /** Farbe für Lösungen und Hervorhebungen ohne eigene Angabe. */
  solutionColor?: Color;
}

/** Zufall ohne Seed – nur als Rückfall, wenn kein PRNG übergeben wird. */
function fallbackRandom(): number {
  return 0.5;
}

function pick<T>(values: readonly T[], random: () => number): T {
  return values[Math.min(values.length - 1, Math.floor(random() * values.length))]!;
}

function shuffleArray<T>(values: readonly T[], random: () => number): T[] {
  const out = [...values];
  for (let index = out.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [out[index], out[other]] = [out[other]!, out[index]!];
  }
  return out;
}

// ---------------------------------------------------------------------------
// Wortlaut umstellen
// ---------------------------------------------------------------------------

/** Buchstaben eines Wortes mischen; das Wort bleibt gleich lang. */
export function shuffleLetters(word: string, random: () => number): string {
  return shuffleArray(letters(word), random).join('');
}

/** Nur das Wortinnere mischen – erster und letzter Buchstabe bleiben stehen. */
export function shuffleInner(word: string, random: () => number): string {
  const chars = letters(word);
  if (chars.length <= 3) return word;
  const inner = shuffleArray(chars.slice(1, -1), random);
  return [chars[0], ...inner, chars[chars.length - 1]].join('');
}

/** Text Wort für Wort umbauen, Satzzeichen und Abstände bleiben stehen. */
function mapWords(text: string, change: (word: string, span: WordSpan) => string): string {
  const spans = words(text);
  let out = '';
  let position = 0;
  for (const span of spans) {
    out += text.slice(position, span.from) + change(span.word, span);
    position = span.to;
  }
  return out + text.slice(position);
}

/** Sätze eines Textes samt Satzzeichen. */
export function sentences(text: string): string[] {
  const parts = text.match(/[^.!?]+[.!?]*\s*/gu);
  return (parts ?? [text]).filter((part) => part.trim().length > 0);
}

function transform(text: string, effect: TextEffect, options: EffectOptions): string {
  const random = options.random ?? fallbackRandom;
  switch (effect.type) {
    case 'case':
      return effect.to === 'upper'
        ? text.toLocaleUpperCase('de-DE')
        : text.toLocaleLowerCase('de-DE');

    case 'shuffle':
      if (effect.mode === 'words') {
        const found = words(text).map((span) => span.word);
        const mixed = shuffleArray(found, random);
        let index = 0;
        return mapWords(text, () => mixed[index++] ?? '');
      }
      return mapWords(text, (word) =>
        effect.mode === 'letters' ? shuffleLetters(word, random) : shuffleInner(word, random),
      );

    case 'reverse':
      if (effect.mode === 'all') return [...text].reverse().join('');
      if (effect.mode === 'letters') {
        return mapWords(text, (word) => letters(word).reverse().join(''));
      }
      {
        const found = words(text).map((span) => span.word);
        const reversed = [...found].reverse();
        let index = 0;
        return mapWords(text, () => reversed[index++] ?? '');
      }

    case 'wordSnake': {
      const found = words(text).map((span) =>
        effect.case === 'upper'
          ? span.word.toLocaleUpperCase('de-DE')
          : effect.case === 'lower'
            ? span.word.toLocaleLowerCase('de-DE')
            : span.word,
      );
      const joined = found.join('');
      return effect.stripPunctuation ? joined : joined + punctuation(text);
    }

    case 'shuffleSentences':
      return shuffleArray(sentences(text), random)
        .map((sentence) => sentence.trim())
        .join(' ');

    default:
      return text;
  }
}

function punctuation(text: string): string {
  const match = /[.!?]+$/u.exec(text.trim());
  return match ? match[0] : '';
}

// ---------------------------------------------------------------------------
// Lückentext
// ---------------------------------------------------------------------------

/** Welche Teile eines Wortes der Lückentext entfernt (Anhang A.5). */
export function clozeParts(word: string, mode: ClozeMode): { from: number; to: number }[] {
  const chars = letters(word);
  switch (mode) {
    case 'word':
      return [{ from: 0, to: chars.length }];
    case 'wordStart':
      return [{ from: 0, to: 1 }];
    case 'wordEnd':
      return [{ from: chars.length - 1, to: chars.length }];
    case 'wordInner':
      return chars.length > 2 ? [{ from: 1, to: chars.length - 1 }] : [];
    case 'letter':
      return chars.length > 1 ? [{ from: 1, to: 2 }] : [];
    case 'letterGroup':
      return chars.length > 3 ? [{ from: 1, to: 3 }] : [];
    default:
      return [];
  }
}

type ClozeEffect = Extract<TextEffect, { type: 'cloze' }>;

function applyCloze(
  segments: Segment[],
  effect: ClozeEffect,
  options: EffectOptions,
): { segments: Segment[]; solutions: string[] } {
  const random = options.random ?? fallbackRandom;
  const text = segments.map((segment) => segment.text).join('');
  const spans = words(text).filter((span) => span.word.length >= effect.minWordLength);
  if (spans.length === 0) return { segments, solutions: [] };

  const chosen =
    effect.placement === 'random' && effect.count !== undefined
      ? new Set(
          shuffleArray(spans, random)
            .slice(0, effect.count)
            .map((span) => span.from),
        )
      : new Set(spans.map((span) => span.from));

  const out: Segment[] = [];
  const solutions: string[] = [];
  let position = 0;
  for (const span of spans) {
    if (!chosen.has(span.from)) continue;
    const parts = clozeParts(span.word, effect.mode);
    if (parts.length === 0) continue;
    for (const part of parts) {
      const from = span.from + part.from;
      const to = span.from + part.to;
      if (from < position) continue;
      if (from > position) out.push({ text: text.slice(position, from) });
      const hidden = text.slice(from, to);
      solutions.push(effect.mode === 'word' ? span.word : hidden);
      out.push({ text: '', gap: effect.gapStyle, gapLength: [...hidden].length });
      position = to;
    }
  }
  if (position < text.length) out.push({ text: text.slice(position) });

  if (effect.appendSolutions) {
    const order = effect.appendSolutions.order;
    const list =
      order === 'alpha'
        ? [...solutions].sort((a, b) => a.localeCompare(b, 'de-DE'))
        : order === 'random'
          ? shuffleArray(solutions, random)
          : solutions;
    return { segments: out, solutions: list };
  }
  return { segments: out, solutions: [] };
}

// ---------------------------------------------------------------------------
// Färben und markieren
// ---------------------------------------------------------------------------

function splitSyllables(segments: Segment[], options: EffectOptions): Segment[] {
  const out: Segment[] = [];
  for (const segment of segments) {
    if (segment.gap || segment.text.length === 0) {
      out.push(segment);
      continue;
    }
    const spans = words(segment.text);
    let position = 0;
    for (const span of spans) {
      if (span.from > position)
        out.push({ ...segment, text: segment.text.slice(position, span.from) });
      for (const syllable of syllables(span.word, options)) {
        out.push({ ...segment, text: syllable });
      }
      position = span.to;
    }
    if (position < segment.text.length) {
      out.push({ ...segment, text: segment.text.slice(position) });
    }
  }
  return out;
}

/** Silbenfarben und -bögen wechseln je Silbe eines Wortes. */
function colorSyllables(
  segments: Segment[],
  palette: Color[],
  options: EffectOptions,
  arcs: boolean,
): Segment[] {
  const parts = splitSyllables(segments, options);
  let index = 0;
  return parts.map((segment) => {
    const isWord = /[\p{L}]/u.test(segment.text);
    if (!isWord || segment.gap) return segment;
    const color = palette.length > 0 ? palette[index % palette.length]! : undefined;
    const next: Segment = {
      ...segment,
      ...(arcs ? { arcGroup: index } : {}),
      ...(color ? { color } : {}),
    };
    index += 1;
    return next;
  });
}

function matchesRule(char: string, rule: CharRule, index: number, length: number): boolean {
  if (rule.position === 'start' && index !== 0) return false;
  if (rule.position === 'end' && index !== length - 1) return false;
  const lower = char.toLocaleLowerCase('de-DE');
  if (typeof rule.match === 'string') {
    switch (rule.match) {
      case 'vowels':
        return 'aeiouäöü'.includes(lower);
      case 'umlauts':
        return 'äöü'.includes(lower);
      case 'consonants':
        return /\p{L}/u.test(char) && !'aeiouäöü'.includes(lower);
      case 'first':
        return index === 0;
      case 'last':
        return index === length - 1;
    }
  }
  const chars = rule.match.caseSensitive
    ? rule.match.chars
    : rule.match.chars.toLocaleLowerCase('de-DE');
  return rule.match.caseSensitive ? chars.includes(char) : chars.includes(lower);
}

/** Zeichen je Regel einfärben; jedes Zeichen wird ein eigener Abschnitt. */
function highlightChars(segments: Segment[], rules: CharRule[]): Segment[] {
  const out: Segment[] = [];
  for (const segment of segments) {
    if (segment.gap || segment.text.length === 0) {
      out.push(segment);
      continue;
    }
    const spans = words(segment.text);
    let position = 0;
    for (const span of spans) {
      if (span.from > position) {
        out.push({ ...segment, text: segment.text.slice(position, span.from) });
      }
      const chars = letters(span.word);
      chars.forEach((char, index) => {
        const rule = rules.find((entry) => matchesRule(char, entry, index, chars.length));
        out.push(rule ? { ...segment, text: char, color: rule.color } : { ...segment, text: char });
      });
      position = span.to;
    }
    if (position < segment.text.length) {
      out.push({ ...segment, text: segment.text.slice(position) });
    }
  }
  return mergeNeighbours(out);
}

/** Punkte über die Vokale setzen. */
function vowelDots(segments: Segment[]): Segment[] {
  const out: Segment[] = [];
  for (const segment of segments) {
    if (segment.gap) {
      out.push(segment);
      continue;
    }
    for (const char of letters(segment.text)) {
      const isVowel = 'aeiouäöü'.includes(char.toLocaleLowerCase('de-DE'));
      out.push(isVowel ? { ...segment, text: char, dot: true } : { ...segment, text: char });
    }
  }
  return mergeNeighbours(out);
}

/** Benachbarte Abschnitte mit gleicher Darstellung zusammenfassen. */
function mergeNeighbours(segments: Segment[]): Segment[] {
  const out: Segment[] = [];
  for (const segment of segments) {
    const previous = out[out.length - 1];
    if (
      previous &&
      !segment.gap &&
      !previous.gap &&
      previous.color === segment.color &&
      previous.arcGroup === segment.arcGroup &&
      previous.dot === segment.dot &&
      !segment.dot &&
      previous.outline === segment.outline &&
      previous.opacity === segment.opacity &&
      previous.mirrored === segment.mirrored
    ) {
      previous.text += segment.text;
      continue;
    }
    out.push({ ...segment });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Pipeline
// ---------------------------------------------------------------------------

const TRANSFORMS = new Set(['case', 'shuffle', 'reverse', 'wordSnake', 'shuffleSentences']);

/**
 * Effekte auf einen Textabschnitt anwenden. Die Reihenfolge ist fest, damit
 * Kombinationen vorhersehbar bleiben: erst der Wortlaut, dann die Lücken,
 * dann Farben und Markierungen, zuletzt die Darstellung.
 */
export function applyTextEffects(
  text: string,
  effects: readonly TextEffect[],
  options: EffectOptions = {},
): EffectResult {
  let current = text;
  for (const effect of effects) {
    if (TRANSFORMS.has(effect.type)) current = transform(current, effect, options);
  }

  let segments: Segment[] = [{ text: current }];
  let solutions: string[] = [];
  let writeLine = false;

  for (const effect of effects) {
    switch (effect.type) {
      case 'cloze': {
        const result = applyCloze(segments, effect, options);
        segments = result.segments;
        solutions = result.solutions;
        break;
      }
      case 'syllableColors':
        segments = colorSyllables(segments, effect.palette, options, false);
        break;
      case 'syllableArcs':
        segments = colorSyllables(segments, [], options, true);
        break;
      case 'vowelDots':
        segments = vowelDots(segments);
        break;
      case 'highlightChars':
        segments = highlightChars(segments, effect.rules);
        break;
      case 'eraser':
        segments = segments.map((segment) => ({ ...segment, opacity: 1 - effect.strength }));
        break;
      case 'strokesOnly':
        segments = segments.map((segment) => ({ ...segment, outline: true }));
        break;
      case 'mirror':
        segments = segments.map((segment) => ({ ...segment, mirrored: true }));
        break;
      case 'shuffle':
      case 'reverse':
        writeLine = writeLine || effect.writeLine;
        break;
      default:
        break;
    }
  }

  return { segments: mergeNeighbours(segments), solutions, writeLine };
}

/** Hat ein Effekt Einfluss auf die Zeichen (für die Rechtschreibprüfung)? */
export function changesWording(effects: readonly TextEffect[]): boolean {
  return effects.some((effect) => TRANSFORMS.has(effect.type) || effect.type === 'cloze');
}

export { pick };
