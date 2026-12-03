import type { BaseTaskConfig, Cell } from '@abgen/model';
import type { Capacity, TaskGenerator } from '../contract.js';
import { warn } from '../blocks.js';

/**
 * Übungen mit Bildern aus der Wortlisten-Werkstatt (Dezember 2026): „Schreib das Wort
 * zum Bild“ und „Wort und Bild verbinden“. Die Bilder liegen als Assets im Dokument;
 * `pictures` ordnet jedem Wort seine Asset-ID zu.
 */

export type PictureWordsConfig = BaseTaskConfig & {
  words?: string[];
  /** Wort → Asset-ID. Wörter ohne Bild werden nicht aufgenommen. */
  pictures?: Record<string, string>;
  /** Schreiblinie (Vorgabe) oder Kästchen je Buchstabe. */
  lines?: boolean;
  [key: string]: unknown;
};

/** Kachel „Schreib das Wort“ – muss zur Darstellung passen. */
export const PICTURE_TILE_MM = 40;
/** Zeile „Verbinden“ – muss zur Darstellung passen. */
export const MATCH_ROW_MM = 24;

function withPictures(config: PictureWordsConfig): { word: string; assetId: string }[] {
  const pictures = config.pictures ?? {};
  const seen = new Set<string>();
  const out: { word: string; assetId: string }[] = [];
  for (const raw of config.words ?? []) {
    const word = raw.trim();
    const assetId = pictures[word];
    if (!word || !assetId || seen.has(word)) continue;
    seen.add(word);
    out.push({ word, assetId });
  }
  return out;
}

function validatePictures(config: PictureWordsConfig) {
  const words = (config.words ?? []).map((word) => word.trim()).filter(Boolean);
  if (!words.length || !withPictures(config).length) {
    return [warn('pictures', 'Noch keine Wörter mit Bild – am einfachsten über die Wortlisten.')];
  }
  const without = words.filter((word) => !config.pictures?.[word]);
  return without.length
    ? [warn('pictures', `Ohne Bild und daher weggelassen: ${without.join(', ')}.`)]
    : [];
}

/** Slots je Wort: `w{i}.img` (Asset-ID), `w{i}.word` (Lösung). */
export const pictureWriteGenerator: TaskGenerator<PictureWordsConfig> = {
  kind: 'pictureWrite',
  version: '1.0.0',

  generate(config, _rng, capacity: Capacity): Cell[] {
    const columns = Math.max(1, Math.floor(capacity.width / PICTURE_TILE_MM));
    const rows = Math.max(1, Math.floor(capacity.height / PICTURE_TILE_MM));
    return withPictures(config)
      .slice(0, capacity.maxTasks ?? columns * rows)
      .flatMap(({ word, assetId }, i): Cell[] => [
        { slot: `w${i}.img`, value: assetId, role: 'given' },
        { slot: `w${i}.word`, value: word, role: 'solution' },
      ]);
  },

  validate: validatePictures,
};

/** Slots: `l{i}` Bild links, `r{j}` Wort rechts (gemischt), `m{i}` Lösung = j. */
export const wordPictureMatchGenerator: TaskGenerator<PictureWordsConfig> = {
  kind: 'wordPictureMatch',
  version: '1.0.0',

  generate(config, rng, capacity: Capacity): Cell[] {
    const rows = Math.max(1, Math.floor(capacity.height / MATCH_ROW_MM));
    const pairs = withPictures(config).slice(0, Math.min(8, capacity.maxTasks ?? rows));
    const indices = pairs.map((_, i) => i);
    let order = rng.shuffle(indices);
    for (let tries = 0; tries < 10 && pairs.length > 1; tries += 1) {
      if (order.some((value, k) => value !== k)) break;
      order = rng.shuffle(indices);
    }
    // order[j] = Index des Wortes an Position j rechts.
    return [
      ...pairs.map(({ assetId }, i): Cell => ({ slot: `l${i}`, value: assetId, role: 'given' })),
      ...order.map((i, j): Cell => ({ slot: `r${j}`, value: pairs[i]!.word, role: 'given' })),
      ...pairs.map((_, i): Cell => ({ slot: `m${i}`, value: order.indexOf(i), role: 'solution' })),
    ];
  },

  validate: validatePictures,
};
