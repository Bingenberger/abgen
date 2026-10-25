import type { LetterCloudItem } from '@abgen/model';
import type { Rng } from '../rng.js';

/**
 * Schüttelwort (Phase 5.4): Die Buchstaben oder Buchstabengruppen eines Wortes
 * werden durcheinander in ein Motiv oder in eine Reihe gesetzt. Die Kinder
 * schreiben das Wort wieder zusammen.
 */

export interface CloudPiece {
  /** Buchstabe oder Buchstabengruppe. */
  text: string;
  /** Lage in Prozent der Feldbreite bzw. -höhe. */
  x: number;
  y: number;
  /** Drehung in Grad. */
  rotation: number;
  /** Erster Buchstabe des Wortes (kann hervorgehoben werden). */
  first: boolean;
  /** Platz in der richtigen Reihenfolge – für das Lösungsblatt. */
  index: number;
}

export interface LetterCloudResult {
  pieces: CloudPiece[];
  /** Das gesuchte Wort in richtiger Reihenfolge. */
  solution: string;
}

/** Umrisse der Motive als Punkte in Prozent (0–100). */
export const MOTIFS: Record<string, { x: number; y: number }[]> = {
  circle: Array.from({ length: 16 }, (_, index) => {
    const angle = (index / 16) * Math.PI * 2;
    return { x: 50 + Math.cos(angle) * 38, y: 50 + Math.sin(angle) * 38 };
  }),
  heart: Array.from({ length: 16 }, (_, index) => {
    const t = (index / 16) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    return { x: 50 + x * 2.4, y: 50 - y * 2.4 };
  }),
  star: Array.from({ length: 10 }, (_, index) => {
    const angle = (index / 10) * Math.PI * 2 - Math.PI / 2;
    const radius = index % 2 === 0 ? 40 : 18;
    return { x: 50 + Math.cos(angle) * radius, y: 50 + Math.sin(angle) * radius };
  }),
  cloud: [
    { x: 24, y: 58 },
    { x: 34, y: 42 },
    { x: 48, y: 34 },
    { x: 62, y: 40 },
    { x: 74, y: 52 },
    { x: 70, y: 66 },
    { x: 56, y: 70 },
    { x: 40, y: 68 },
  ],
};

export interface LetterCloudConfig extends Pick<LetterCloudItem, 'text' | 'highlightFirst'> {
  /** Name eines Motivs aus `MOTIFS`; ohne Angabe eine Reihe. */
  motif?: string | undefined;
  /** Buchstaben zu Gruppen zusammenfassen (1 = einzelne Buchstaben). */
  groupSize?: number;
}

/** Buchstabengruppen eines Wortes. */
export function pieces(text: string, groupSize = 1): string[] {
  const chars = [...text.replaceAll(/\s+/gu, '')];
  if (groupSize <= 1) return chars;
  const out: string[] = [];
  for (let index = 0; index < chars.length; index += groupSize) {
    out.push(chars.slice(index, index + groupSize).join(''));
  }
  return out;
}

/** Schüttelwort aufbauen; gleicher Seed ergibt dieselbe Anordnung. */
export function buildLetterCloud(config: LetterCloudConfig, rng: Rng): LetterCloudResult {
  const parts = pieces(config.text, config.groupSize ?? 1);
  const order = rng.shuffle(parts.map((_, index) => index));
  const motif = config.motif ? MOTIFS[config.motif] : undefined;

  const out: CloudPiece[] = order.map((sourceIndex, position) => {
    // Die Stücke verteilen sich gleichmäßig über das ganze Motiv.
    const spot = motif
      ? motif[Math.round((position * motif.length) / Math.max(1, order.length)) % motif.length]!
      : {
          x: 8 + (position / Math.max(1, order.length - 1)) * 84,
          y: 50,
        };
    const jitter = motif ? 6 : 10;
    return {
      text: parts[sourceIndex]!,
      x: Math.min(95, Math.max(5, spot.x + rng.int(-jitter, jitter))),
      y: Math.min(95, Math.max(5, spot.y + rng.int(-jitter, jitter))),
      rotation: motif ? rng.int(-25, 25) : rng.int(-12, 12),
      first: sourceIndex === 0 && config.highlightFirst,
      index: sourceIndex,
    };
  });

  return { pieces: out, solution: parts.join('') };
}
