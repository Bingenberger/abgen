/**
 * Seedbarer PRNG (Rahmenbedingung 7: Determinismus).
 * sfc32 mit xmur3-Initialisierung – klein, schnell und über Plattformen
 * hinweg identisch, da nur 32-Bit-Operationen verwendet werden.
 */
export interface Rng {
  /** Gleitkommazahl in [0, 1). */
  next(): number;
  /** Ganzzahl in [min, max] (einschließlich). */
  int(min: number, max: number): number;
  /** Zufälliges Element. */
  pick<T>(values: readonly T[]): T;
  /** Neue, gemischte Kopie (Fisher-Yates). */
  shuffle<T>(values: readonly T[]): T[];
  /** Wahr mit der Wahrscheinlichkeit `p`. */
  chance(p: number): boolean;
}

function xmur3(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i += 1) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return h >>> 0;
  };
}

/** Erzeugt einen PRNG aus beliebigen Seed-Bestandteilen. */
export function createRng(...parts: (string | number)[]): Rng {
  const seedFn = xmur3(parts.join('|'));
  let a = seedFn();
  let b = seedFn();
  let c = seedFn();
  let d = seedFn();

  const next = (): number => {
    a >>>= 0;
    b >>>= 0;
    c >>>= 0;
    d >>>= 0;
    let t = (a + b) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0;
    t = (t + d) | 0;
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };

  const rng: Rng = {
    next,
    int(min, max) {
      if (max < min) throw new RangeError('int(min, max): max muss größer oder gleich min sein');
      return min + Math.floor(next() * (max - min + 1));
    },
    pick(values) {
      if (values.length === 0) throw new RangeError('pick(): leere Liste');
      return values[rng.int(0, values.length - 1)]!;
    },
    shuffle(values) {
      const out = [...values];
      for (let i = out.length - 1; i > 0; i -= 1) {
        const j = rng.int(0, i);
        [out[i], out[j]] = [out[j]!, out[i]!];
      }
      return out;
    },
    chance(p) {
      return next() < p;
    },
  };
  return rng;
}

export interface SeedParts {
  /** `document.seed` */
  documentSeed: number;
  /** `item.id` */
  itemId: string;
  /** `generator.reseed` bzw. `effect.reseed` */
  reseed: number;
  /** 0 = gespeichertes Blatt, n = Tafelbild-/Druckvariante n (A.6). */
  variantIndex?: number;
}

/** Seed nach Anhang A.6: `hash(document.seed, item.id, reseed, variantIndex)`. */
export function seedFor({ documentSeed, itemId, reseed, variantIndex = 0 }: SeedParts): Rng {
  return createRng(documentSeed, itemId, reseed, variantIndex);
}
