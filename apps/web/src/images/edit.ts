import { EFFECT_IDS, type EditStep, type EffectId, type ImageItem } from '@abgen/model';

/**
 * Bildbearbeitung auf RGBA-Pixeln: drehen, spiegeln, zuschneiden, verpixeln,
 * Balken und kombinierbare Effekte (übernommen aus dem Grundschulbuch). Lagen
 * sind relativ (0–1) zum Bild an der jeweiligen Stelle – Vorschau und
 * Ergebnis stimmen so bei jeder Auflösung überein.
 */

export interface Pixels {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Effects = Partial<Record<EffectId, number>>;
export interface Edit {
  steps: EditStep[];
  effects: Effects;
}

export const EFFECTS = EFFECT_IDS;
export const EFFECT_DEFAULTS: Record<EffectId, number> = {
  scan: 50,
  gray: 100,
  sepia: 100,
  bright: 50,
  contrast: 50,
  vivid: 50,
  pale: 50,
  warm: 50,
  cold: 50,
  invert: 100,
};
/** Effekte, die sich gegenseitig ausschließen. */
export const EXCLUSIVE: EffectId[][] = [
  ['scan', 'gray', 'sepia'],
  ['vivid', 'pale'],
  ['warm', 'cold'],
];
/** Längste Seite des fertigen Bildes. */
export const MAX_SIDE = 2000;

const clamp = (n: number) => (n < 0 ? 0 : n > 255 ? 255 : n);
const blank = (width: number, height: number): Pixels => ({
  width,
  height,
  data: new Uint8ClampedArray(width * height * 4),
});

/** Schaltet einen Effekt (mit Vorgabestärke) ein oder aus. */
export function toggleEffect(effects: Effects, id: EffectId): Effects {
  const next = { ...effects };
  if (next[id] !== undefined) {
    delete next[id];
    return next;
  }
  for (const group of EXCLUSIVE) {
    if (group.includes(id)) for (const other of group) delete next[other];
  }
  next[id] = EFFECT_DEFAULTS[id];
  return next;
}

export function applyEffects(img: Pixels, effects: Effects): Pixels {
  const list = EFFECTS.filter((id) => effects[id] !== undefined).map(
    (id) => [id, effects[id]!] as const,
  );
  if (!list.length) return img;
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i]!;
    let g = d[i + 1]!;
    let b = d[i + 2]!;
    for (const [id, amount] of list) {
      const k = amount / 100;
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      switch (id) {
        case 'scan':
          // „Arbeitsblatt“: helles Papier wird weiß, Schrift tiefschwarz.
          r = g = b = clamp(((y - (10 + amount * 1.2)) / 120) * 255);
          break;
        case 'gray':
          r += (y - r) * k;
          g += (y - g) * k;
          b += (y - b) * k;
          break;
        case 'sepia': {
          const sr = clamp(0.393 * r + 0.769 * g + 0.189 * b);
          const sg = clamp(0.349 * r + 0.686 * g + 0.168 * b);
          const sb = clamp(0.272 * r + 0.534 * g + 0.131 * b);
          r += (sr - r) * k;
          g += (sg - g) * k;
          b += (sb - b) * k;
          break;
        }
        case 'bright': {
          const add = amount * 0.7;
          r = clamp(r + add);
          g = clamp(g + add);
          b = clamp(b + add);
          break;
        }
        case 'contrast': {
          const f = 1 + amount * 0.008;
          r = clamp((r - 128) * f + 128);
          g = clamp((g - 128) * f + 128);
          b = clamp((b - 128) * f + 128);
          break;
        }
        case 'vivid': {
          const f = 1 + amount * 0.012;
          r = clamp(y + (r - y) * f);
          g = clamp(y + (g - y) * f);
          b = clamp(y + (b - y) * f);
          break;
        }
        case 'pale': {
          const f = 1 - amount * 0.011;
          const add = amount * 0.5;
          r = clamp(y + (r - y) * f + add);
          g = clamp(y + (g - y) * f + add);
          b = clamp(y + (b - y) * f + add);
          break;
        }
        case 'warm':
          r = clamp(r + amount * 0.44);
          b = clamp(b - amount * 0.44);
          break;
        case 'cold':
          r = clamp(r - amount * 0.36);
          b = clamp(b + amount * 0.52);
          break;
        case 'invert':
          r += (255 - 2 * r) * k;
          g += (255 - 2 * g) * k;
          b += (255 - 2 * b) * k;
          break;
      }
    }
    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
  }
  return img;
}

/** Vierteldrehung: 1 im Uhrzeigersinn, -1 dagegen. */
export function rotate(img: Pixels, dir: 1 | -1): Pixels {
  const { width: w, height: h, data } = img;
  const out = blank(h, w);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = dir > 0 ? h - 1 - y : y;
      const ny = dir > 0 ? x : w - 1 - x;
      const from = (y * w + x) * 4;
      out.data.set(data.subarray(from, from + 4), (ny * h + nx) * 4);
    }
  }
  return out;
}

/** Waagerecht spiegeln (in place). */
export function flip(img: Pixels): Pixels {
  const { width: w, height: h, data } = img;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w >> 1; x++) {
      const a = (y * w + x) * 4;
      const b = (y * w + (w - 1 - x)) * 4;
      for (let c = 0; c < 4; c++) {
        const t = data[a + c]!;
        data[a + c] = data[b + c]!;
        data[b + c] = t;
      }
    }
  }
  return img;
}

/** Pixel-Rechteck eines relativen, mindestens ein Pixel groß. */
function pixels(img: Pixels, rect: Rect) {
  const x = Math.max(0, Math.min(img.width - 1, Math.round(rect.x * img.width)));
  const y = Math.max(0, Math.min(img.height - 1, Math.round(rect.y * img.height)));
  const w = Math.max(1, Math.min(img.width - x, Math.round(rect.w * img.width)));
  const h = Math.max(1, Math.min(img.height - y, Math.round(rect.h * img.height)));
  return { x, y, w, h };
}

export function crop(img: Pixels, rect: Rect): Pixels {
  const { x, y, w, h } = pixels(img, rect);
  const out = blank(w, h);
  for (let row = 0; row < h; row++) {
    const from = ((y + row) * img.width + x) * 4;
    out.data.set(img.data.subarray(from, from + w * 4), row * w * 4);
  }
  return out;
}

/** Deckender dunkler Balken (in place). */
export function bar(img: Pixels, rect: Rect): Pixels {
  const { x, y, w, h } = pixels(img, rect);
  for (let row = y; row < y + h; row++) {
    for (let col = x; col < x + w; col++) {
      img.data.set([17, 17, 17, 255], (row * img.width + col) * 4);
    }
  }
  return img;
}

/**
 * Verpixelt entlang eines gemalten Strichs. Blöcke liegen auf einem Raster und
 * nehmen ihre Farbe aus dem Bild vor diesem Strich – doppelt überstrichene
 * Stellen sehen gleich aus.
 */
export function pixelate(img: Pixels, stroke: { r: number; pts: [number, number][] }): Pixels {
  const { width: w, height: h } = img;
  const radius = Math.max(2, stroke.r * w);
  const size = Math.max(4, Math.round(radius / 3));
  const source = img.data.slice();
  const done = new Set<number>();
  const block = (bx: number, by: number) => {
    const key = by * 100000 + bx;
    if (done.has(key)) return;
    done.add(key);
    const x0 = bx * size;
    const y0 = by * size;
    const x1 = Math.min(w, x0 + size);
    const y1 = Math.min(h, y0 + size);
    const sum = [0, 0, 0, 0];
    let n = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = (y * w + x) * 4;
        for (let c = 0; c < 4; c++) sum[c]! += source[i + c]!;
        n++;
      }
    }
    if (!n) return;
    const color = sum.map((value) => value / n);
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) img.data.set(color, (y * w + x) * 4);
    }
  };
  const dab = (cx: number, cy: number) => {
    for (let by = Math.floor((cy - radius) / size); by <= Math.floor((cy + radius) / size); by++) {
      for (
        let bx = Math.floor((cx - radius) / size);
        bx <= Math.floor((cx + radius) / size);
        bx++
      ) {
        if (bx < 0 || by < 0 || bx * size >= w || by * size >= h) continue;
        const mx = bx * size + size / 2;
        const my = by * size + size / 2;
        if ((mx - cx) ** 2 + (my - cy) ** 2 <= (radius + size / 2) ** 2) block(bx, by);
      }
    }
  };
  const pts = stroke.pts.map(([x, y]) => [x * w, y * h] as const);
  pts.forEach(([x, y], i) => {
    if (i > 0) {
      const [px, py] = pts[i - 1]!;
      const steps = Math.floor(Math.hypot(x - px, y - py) / (radius / 2));
      for (let s = 1; s < steps; s++) dab(px + ((x - px) * s) / steps, py + ((y - py) * s) / steps);
    }
    dab(x, y);
  });
  return img;
}

export function applyStep(img: Pixels, step: EditStep): Pixels {
  switch (step.type) {
    case 'rotate':
      return rotate(img, step.dir);
    case 'flip':
      return flip(img);
    case 'crop':
      return crop(img, step);
    case 'bar':
      return bar(img, step);
    case 'pixel':
      return pixelate(img, step);
  }
}

/** Alle Schritte der Reihe nach, die Effekte am Schluss; die Eingabe bleibt unverändert. */
export function render(img: Pixels, steps: readonly EditStep[], effects: Effects): Pixels {
  let out: Pixels = { width: img.width, height: img.height, data: img.data.slice() };
  for (const step of steps) out = applyStep(out, step);
  return applyEffects(out, effects);
}

/** Größe des Bildes nach den Schritten (für das Seitenverhältnis des Feldes). */
export function resultSize(width: number, height: number, steps: readonly EditStep[]) {
  let w = width;
  let h = height;
  for (const step of steps) {
    if (step.type === 'rotate') [w, h] = [h, w];
    if (step.type === 'crop') {
      w = Math.max(1, Math.round(step.w * w));
      h = Math.max(1, Math.round(step.h * h));
    }
  }
  return { width: w, height: h };
}

/**
 * Ausgangspunkt des Editors für ein Bildfeld: die gemerkte Bearbeitung oder –
 * bei älteren Feldern – Zuschnitt und Spiegeln als erste Schritte.
 */
export function editFromItem(item: Pick<ImageItem, 'crop' | 'flip' | 'edit'>): Edit {
  if (item.edit) return { steps: item.edit.steps, effects: item.edit.effects };
  const steps: EditStep[] = [];
  const { top, right, bottom, left } = item.crop;
  if (top || right || bottom || left) {
    steps.push({
      type: 'crop',
      x: left,
      y: top,
      w: Math.max(0.01, 1 - left - right),
      h: Math.max(0.01, 1 - top - bottom),
    });
  }
  // Senkrecht spiegeln = halbe Drehung und waagerecht spiegeln.
  const horizontal = item.flip.horizontal !== item.flip.vertical;
  if (item.flip.vertical) steps.push({ type: 'rotate', dir: 1 }, { type: 'rotate', dir: 1 });
  if (horizontal) steps.push({ type: 'flip' });
  return { steps, effects: {} };
}

/** Höchstzahl der Schritte und Punkte je Strich (wie im Dokumentschema). */
export const MAX_EDIT_STEPS = 200;
export const MAX_STROKE_POINTS = 4000;

/** Kann noch ein Schritt dazukommen, ohne dass das Dokument ungültig wird? */
export function canAddStep(edit: Edit): boolean {
  return edit.steps.length < MAX_EDIT_STEPS;
}

/**
 * Pinselstrich ausdünnen: Punkte näher als ein Viertel des Pinselradius fallen
 * weg (der Strich sieht gleich aus), höchstens 4000 Punkte; Anfang und Ende bleiben.
 */
export function thinStroke(pts: readonly [number, number][], r: number): [number, number][] {
  if (pts.length === 0) return [];
  const gap = r / 4;
  const kept: [number, number][] = [pts[0]!];
  for (const point of pts.slice(1, -1)) {
    const last = kept[kept.length - 1]!;
    if (Math.hypot(point[0] - last[0], point[1] - last[1]) >= gap) kept.push(point);
  }
  if (pts.length > 1) kept.push(pts[pts.length - 1]!);
  if (kept.length <= MAX_STROKE_POINTS) return kept;
  // Gleichmäßig auswählen, Anfang und Ende inklusive.
  const step = (kept.length - 1) / (MAX_STROKE_POINTS - 1);
  return Array.from({ length: MAX_STROKE_POINTS }, (_, i) => kept[Math.round(i * step)]!);
}
