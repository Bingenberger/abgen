/**
 * Handgezeichneter Stil: Rahmen und Striche im fertigen Feld finden, die
 * Originale ausblenden und krumme Pfade zeichnen. Alle Maße intern in mm.
 */
import { mergeEdges, presetFor, seedFor, type Edge, type Outline } from './geometry.js';
import { absolutize, normalize, parsePath, serialize } from 'path-data-parser';
import { roughPaths, type RoughPath } from './rough.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const PX_TO_MM = 25.4 / 96;

/** Attribut an Originalen, deren Rahmen oder Strich ausgeblendet ist. */
export const ROUGH_SOURCE = 'data-ab-rough';
/** Attribut an allem, was der Stil selbst erzeugt hat. */
export const ROUGH_GENERATED = 'data-ab-rough-gen';
/** Teilbaum bleibt ganz glatt (Lineatur, Bilder, QR, Formel). */
export const STRAIGHT = 'data-ab-straight';
/** SVG-Element bleibt exakt (Abgelesenes: Zeiger, Striche, Daten, Pfeile). */
export const EXACT = 'data-ab-exact';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Lage eines Elements in mm relativ zur Innenkante von `root`. */
export type Measure = (el: HTMLElement, root: HTMLElement) => Box;

/**
 * Lage über die `offset*`-Kette: unabhängig von Zoom (`transform: scale`)
 * und Drehung des Feldes, weil Transformationen dort nicht eingehen.
 */
export const offsetMeasure: Measure = (el, root) => {
  const inChain = (() => {
    for (let node = el.offsetParent; node; node = (node as HTMLElement).offsetParent)
      if (node === root) return true;
    return false;
  })();
  /** Summe der Abstände bis `stop` (ausschließlich) bzw. bis zum Dokument. */
  const offsets = (node: HTMLElement, stop: Element | null) => {
    let x = 0;
    let y = 0;
    for (let current: HTMLElement | null = node; current && current !== stop;) {
      x += current.offsetLeft;
      y += current.offsetTop;
      const parent = current.offsetParent as HTMLElement | null;
      if (parent && parent !== stop) {
        x += parent.clientLeft;
        y += parent.clientTop;
      }
      current = parent;
    }
    return { x, y };
  };
  let { x, y } = offsets(el, inChain ? root : null);
  if (!inChain) {
    // `root` ist nicht positioniert: seine eigene Lage abziehen.
    const base = offsets(root, null);
    x -= base.x + root.clientLeft;
    y -= base.y + root.clientTop;
  }
  return {
    x: x * PX_TO_MM,
    y: y * PX_TO_MM,
    width: el.offsetWidth * PX_TO_MM,
    height: el.offsetHeight * PX_TO_MM,
  };
};

const px = (value: string): number => {
  const number = parseFloat(value);
  return Number.isFinite(number) ? number : 0;
};

const visibleColor = (color: string): boolean =>
  color !== '' &&
  color !== 'transparent' &&
  !/rgba\([^)]*,\s*0\)$/.test(color.replace(/\s+/g, ' '));

function dashOf(style: string): string | undefined {
  if (style === 'dashed') return '1 0.8';
  if (style === 'dotted') return '0.2 0.6';
  return undefined;
}

type Side = 'Top' | 'Right' | 'Bottom' | 'Left';
const SIDES: Side[] = ['Top', 'Right', 'Bottom', 'Left'];

/** Teilbaum, der glatt bleibt oder gar nicht zum Stil gehört. */
function skipped(el: Element): boolean {
  return (
    el.hasAttribute(STRAIGHT) ||
    el.hasAttribute(ROUGH_GENERATED) ||
    el.classList.contains('ab-level-mark')
  );
}

/**
 * Sichtbare CSS-Rahmen unter `root` als Umrisse. `sources` sind die Elemente,
 * deren Rahmen danach ausgeblendet werden.
 */
export function collectHtmlOutlines(
  root: HTMLElement,
  measure: Measure,
): { outlines: Outline[]; sources: Element[] } {
  const outlines: Outline[] = [];
  const sources: Element[] = [];
  const walk = (parent: Element) => {
    for (const el of Array.from(parent.children)) {
      if (skipped(el)) continue;
      const tag = el.tagName.toLowerCase();
      if (tag === 'svg' || tag === 'img' || tag === 'math') continue;
      if (!(el instanceof HTMLElement)) continue;
      const style = getComputedStyle(el);
      if (style.display === 'none') continue;
      if (style.visibility !== 'hidden') {
        const found = bordersOf(el, style, root, measure);
        if (found.length > 0) {
          outlines.push(...found);
          sources.push(el);
        }
      }
      walk(el);
    }
  };
  walk(root);
  return { outlines, sources };
}

function bordersOf(
  el: HTMLElement,
  style: CSSStyleDeclaration,
  root: HTMLElement,
  measure: Measure,
): Outline[] {
  const sides = SIDES.map((side) => {
    const kind = style.getPropertyValue(`border-${side.toLowerCase()}-style`);
    const width = px(style.getPropertyValue(`border-${side.toLowerCase()}-width`));
    const color = style.getPropertyValue(`border-${side.toLowerCase()}-color`);
    const shown =
      kind !== '' && kind !== 'none' && kind !== 'hidden' && width > 0 && visibleColor(color);
    return { side, shown, width: width * PX_TO_MM, color, dash: dashOf(kind) };
  });
  if (!sides.some((side) => side.shown)) return [];
  const box = measure(el, root);

  const longhand = style.getPropertyValue('border-top-left-radius').trim();
  const radius =
    longhand === '' || longhand === '0' || longhand === '0px'
      ? (style.getPropertyValue('border-radius').trim().split(/\s+/)[0] ?? '')
      : longhand;
  if (radius !== '' && radius !== '0px' && radius !== '0') {
    const round = radius.endsWith('%')
      ? px(radius) >= 50
      : px(radius) * PX_TO_MM >= Math.min(box.width, box.height) / 2 - 0.05;
    const top = sides[0]!;
    // Rundung mit nicht umlaufendem Rahmen: bleibt glatt.
    if (!sides.every((side) => side.shown)) return [];
    if (!round) {
      const r = radius.endsWith('%')
        ? (px(radius) / 100) * Math.min(box.width, box.height)
        : px(radius) * PX_TO_MM;
      return [
        {
          kind: 'path',
          d: roundedRect(box, top.width / 2, r),
          width: top.width,
          color: top.color,
          ...(top.dash ? { dash: top.dash } : {}),
        },
      ];
    }
    return [
      {
        kind: 'ellipse',
        cx: box.x + box.width / 2,
        cy: box.y + box.height / 2,
        rx: Math.max((box.width - top.width) / 2, 0),
        ry: Math.max((box.height - top.width) / 2, 0),
        width: top.width,
        color: top.color,
        ...(top.dash ? { dash: top.dash } : {}),
      },
    ];
  }

  const { x, y, width: w, height: h } = box;
  const result: Outline[] = [];
  for (const { side, shown, width, color, dash } of sides) {
    if (!shown) continue;
    const half = width / 2;
    const coords =
      side === 'Top'
        ? [x, y + half, x + w, y + half]
        : side === 'Bottom'
          ? [x, y + h - half, x + w, y + h - half]
          : side === 'Left'
            ? [x + half, y, x + half, y + h]
            : [x + w - half, y, x + w - half, y + h];
    const [x1, y1, x2, y2] = coords as [number, number, number, number];
    result.push({
      kind: 'edge',
      edge: { x1, y1, x2, y2, width, color, ...(dash ? { dash } : {}) },
    });
  }
  return result;
}

/** Rechteck mit runden Ecken als Pfad, Strichmitte um `inset` eingerückt. */
function roundedRect(box: Box, inset: number, radius: number): string {
  const x = box.x + inset;
  const y = box.y + inset;
  const w = Math.max(box.width - inset * 2, 0);
  const h = Math.max(box.height - inset * 2, 0);
  const r = Math.min(Math.max(radius - inset, 0), w / 2, h / 2);
  return [
    `M ${x + r} ${y}`,
    `L ${x + w - r} ${y}`,
    `Q ${x + w} ${y} ${x + w} ${y + r}`,
    `L ${x + w} ${y + h - r}`,
    `Q ${x + w} ${y + h} ${x + w - r} ${y + h}`,
    `L ${x + r} ${y + h}`,
    `Q ${x} ${y + h} ${x} ${y + h - r}`,
    `L ${x} ${y + r}`,
    `Q ${x} ${y} ${x + r} ${y}`,
    'Z',
  ].join(' ');
}

/** Krumme Pfade als SVG-Elemente. */
function pathElements(paths: RoughPath[]): SVGPathElement[] {
  return paths.map((path) => {
    const el = document.createElementNS(SVG_NS, 'path');
    el.setAttribute('d', path.d);
    el.setAttribute('fill', 'none');
    el.setAttribute('stroke', path.color);
    el.setAttribute('stroke-width', String(path.width));
    el.setAttribute('stroke-linecap', 'round');
    el.setAttribute('stroke-linejoin', 'round');
    if (path.dash) el.setAttribute('stroke-dasharray', path.dash);
    el.setAttribute(ROUGH_GENERATED, '');
    return el;
  });
}

/** Zeichnet Umrisse krumm; Startwerte ab `startIndex`. */
export function drawOutlines(
  target: Element,
  outlines: Outline[],
  key: string,
  startIndex: number,
  count: number,
): void {
  const preset = presetFor(count);
  outlines.forEach((outline, index) => {
    for (const el of pathElements(roughPaths(outline, seedFor(key, startIndex + index), preset)))
      target.appendChild(el);
  });
}

/** HTML-Rahmen: Kanten zusammenfassen. */
export function mergeOutlines(outlines: Outline[]): Outline[] {
  const edges: Edge[] = [];
  const rest: Outline[] = [];
  for (const outline of outlines) {
    if (outline.kind === 'edge') edges.push(outline.edge);
    else rest.push(outline);
  }
  return [...mergeEdges(edges).map((edge): Outline => ({ kind: 'edge', edge })), ...rest];
}

const SHAPES = new Set(['line', 'rect', 'circle', 'ellipse', 'polyline', 'polygon', 'path']);

function svgStroke(el: SVGElement): { color: string; width: number } | null {
  const style = getComputedStyle(el);
  const attribute = el.getAttribute('stroke');
  const computed = (style.stroke || '').trim();
  // Ohne Layout-Engine (Tests) meldet `stroke` „transparent“: dann gilt das Attribut.
  const color = (
    computed === '' || (attribute && computed.replace(/\s+/g, '') === 'rgba(0,0,0,0)')
      ? (attribute ?? '')
      : computed
  ).trim();
  if (color === '' || color === 'none' || !visibleColor(color)) return null;
  // Weiße Striche „radieren“ (z. B. Öffnung der Sprechblase): bleiben exakt.
  if (/^(#fff(fff)?|white|rgb\(255,\s*255,\s*255\))$/i.test(color)) return null;
  const raw = style.strokeWidth || el.getAttribute('stroke-width') || '1';
  const width = px(raw);
  if (width <= 0) return null;
  return { color, width };
}

const num = (el: Element, name: string): number => px(el.getAttribute(name) ?? '0');

function parsePoints(value: string): [number, number][] {
  const numbers = (value.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).map(Number);
  const points: [number, number][] = [];
  for (let i = 0; i + 1 < numbers.length; i += 2) points.push([numbers[i]!, numbers[i + 1]!]);
  return points;
}

/** Pfad in mm umrechnen (absolut, nur M/L/C/Z). */
function scalePath(d: string, scale: number): string {
  return serialize(
    normalize(absolutize(parsePath(d))).map((segment) => ({
      key: segment.key,
      data: segment.data.map((value) => value * scale),
    })),
  );
}

/** mm je SVG-Einheit. */
function mmPerUnit(svg: SVGSVGElement): number {
  const viewBox = svg.getAttribute('viewBox');
  if (!viewBox) return PX_TO_MM;
  const [, , vw, vh] = viewBox.split(/[\s,]+/).map(Number) as [number, number, number, number];
  const width = svg.clientWidth * PX_TO_MM;
  const height = svg.clientHeight * PX_TO_MM;
  if (!(vw > 0) || !(vh > 0) || !(width > 0) || !(height > 0)) return PX_TO_MM;
  const scaleX = width / vw;
  const scaleY = height / vh;
  return Math.min(scaleX, scaleY);
}

/** Umriss eines SVG-Elements in mm (Einheiten × `scale`). */
function svgOutlines(el: SVGElement, stroke: { color: string; width: number }, scale: number) {
  const s = (value: number) => value * scale;
  const base = { width: stroke.width * scale, color: stroke.color };
  const dash = el.getAttribute('stroke-dasharray');
  const extra =
    dash && dash !== 'none'
      ? {
          dash: dash
            .split(/[\s,]+/)
            .map((part) => String(px(part) * scale))
            .join(' '),
        }
      : {};
  const tag = el.tagName.toLowerCase();
  const edge = (x1: number, y1: number, x2: number, y2: number): Outline => ({
    kind: 'edge',
    edge: { x1: s(x1), y1: s(y1), x2: s(x2), y2: s(y2), ...base, ...extra },
  });
  switch (tag) {
    case 'line':
      return [edge(num(el, 'x1'), num(el, 'y1'), num(el, 'x2'), num(el, 'y2'))];
    case 'rect': {
      const x = num(el, 'x');
      const y = num(el, 'y');
      const w = num(el, 'width');
      const h = num(el, 'height');
      if (w <= 0 || h <= 0) return [];
      const rx = num(el, 'rx') || num(el, 'ry');
      if (rx > 0)
        return [
          {
            kind: 'path' as const,
            d: roundedRect({ x: s(x), y: s(y), width: s(w), height: s(h) }, 0, s(rx)),
            ...base,
            ...extra,
          },
        ];
      return [
        edge(x, y, x + w, y),
        edge(x + w, y, x + w, y + h),
        edge(x, y + h, x + w, y + h),
        edge(x, y, x, y + h),
      ];
    }
    case 'circle':
    case 'ellipse': {
      const rx = tag === 'circle' ? num(el, 'r') : num(el, 'rx');
      const ry = tag === 'circle' ? num(el, 'r') : num(el, 'ry');
      if (rx <= 0 || ry <= 0) return [];
      return [
        {
          kind: 'ellipse' as const,
          cx: s(num(el, 'cx')),
          cy: s(num(el, 'cy')),
          rx: s(rx),
          ry: s(ry),
          ...base,
          ...extra,
        },
      ];
    }
    case 'polyline':
    case 'polygon': {
      const points = parsePoints(el.getAttribute('points') ?? '').map(
        ([x, y]): [number, number] => [s(x), s(y)],
      );
      if (points.length < 2) return [];
      return [{ kind: 'poly' as const, points, closed: tag === 'polygon', ...base, ...extra }];
    }
    case 'path': {
      const d = el.getAttribute('d');
      if (!d) return [];
      return [{ kind: 'path' as const, d: scalePath(d, scale), ...base, ...extra }];
    }
  }
  return [];
}

/**
 * SVG-Striche im Feld krumm zeichnen. Elemente desselben Elternteils ohne
 * eigene Transformation werden zusammengefasst (Raster ohne Doppelstriche).
 * Gibt die Zahl der Umrisse zurück.
 */
export function roughenSvg(svg: SVGSVGElement, key: string, startIndex: number): number {
  const scale = mmPerUnit(svg);
  /** Ursprungselemente in Malreihenfolge; krumme Striche kommen direkt dahinter. */
  const sources: Element[] = [];
  /** Je Elternteil (ohne eigene Transformation): Umrisse mit Herkunft. */
  const shared = new Map<Element, { outline: Outline; order: number }[]>();
  const own: { order: number; outlines: Outline[] }[] = [];
  const visit = (parent: Element) => {
    for (const el of Array.from(parent.children)) {
      if (
        el.hasAttribute(EXACT) ||
        el.hasAttribute(STRAIGHT) ||
        el.hasAttribute(ROUGH_GENERATED) ||
        el.classList.contains('ab-solution-stroke')
      )
        continue;
      const tag = el.tagName.toLowerCase();
      if (tag === 'g') {
        visit(el);
        continue;
      }
      if (!SHAPES.has(tag)) continue;
      const stroke = svgStroke(el as SVGElement);
      if (!stroke) continue;
      const found = svgOutlines(el as SVGElement, stroke, scale);
      if (found.length === 0) continue;
      el.setAttribute(ROUGH_SOURCE, '');
      const order = sources.push(el) - 1;
      if (el.getAttribute('transform')) own.push({ order, outlines: found });
      else
        shared.set(parent, [
          ...(shared.get(parent) ?? []),
          ...found.map((outline) => ({ outline, order })),
        ]);
    }
  };
  visit(svg);

  /** Je Ursprungselement die Umrisse, die direkt dahinter gezeichnet werden. */
  const after = new Map<number, Outline[]>();
  const place = (order: number, outline: Outline) =>
    after.set(order, [...(after.get(order) ?? []), outline]);
  for (const entries of shared.values()) {
    const edges: Edge[] = [];
    for (const { outline, order } of entries) {
      if (outline.kind === 'edge') edges.push({ ...outline.edge, order });
      else place(order, outline);
    }
    for (const edge of mergeEdges(edges)) place(edge.order ?? 0, { kind: 'edge', edge });
  }
  for (const { order, outlines } of own)
    for (const outline of mergeOutlines(outlines)) place(order, outline);

  const total = [...after.values()].reduce((sum, list) => sum + list.length, 0);
  let index = startIndex;
  for (const order of [...after.keys()].sort((a, b) => a - b)) {
    const source = sources[order]!;
    const outlines = after.get(order)!;
    const transform = source.getAttribute('transform');
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute(ROUGH_GENERATED, '');
    g.setAttribute('transform', `${transform ? `${transform} ` : ''}scale(${1 / scale})`);
    drawOutlines(g, outlines, key, index, total);
    index += outlines.length;
    source.parentElement?.insertBefore(g, source.nextSibling);
  }
  return index - startIndex;
}

/** Entfernt alles Erzeugte und zeigt die Originale wieder. */
export function clearRough(root: Element): void {
  for (const el of Array.from(root.querySelectorAll(`[${ROUGH_GENERATED}]`))) {
    if (el.tagName.toLowerCase() === 'svg' && el.classList.contains('ab-rough-overlay')) {
      el.replaceChildren();
      continue;
    }
    if (el.closest('.ab-rough-overlay')) continue;
    el.remove();
  }
  for (const el of Array.from(root.querySelectorAll(`[${ROUGH_SOURCE}]`)))
    el.removeAttribute(ROUGH_SOURCE);
}
