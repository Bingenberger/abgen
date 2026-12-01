import type { ChartItem, FormulaItem } from '@abgen/model';
import { fontStyle, resolveColor, type RenderContext } from '../context.js';

/**
 * Diagramm und Formel (Phase 8.1). Beide zeichnen als SVG bzw. MathML, damit
 * sie im PDF Vektoren bleiben.
 */

/** Standardfarben der Datenreihen – gut unterscheidbar, auch in Graustufen. */
const SERIES_COLORS = ['#1f5fbf', '#c0392b', '#2b9e63', '#8e44ad', '#e08b1e', '#117a8b'];

export function ChartContent({ item, context }: { item: ChartItem; context: RenderContext }) {
  const { styles, setup } = context.document;
  const ink = resolveColor(styles.textColor, setup);
  const points = item.points;
  const max = item.axes?.maxValue ?? Math.max(1, ...points.map((point) => Math.abs(point.value)));
  const color = (index: number) =>
    points[index]?.color
      ? resolveColor(points[index]!.color!, setup)
      : SERIES_COLORS[index % SERIES_COLORS.length]!;

  return (
    <div
      className="ab-field ab-chart"
      style={{
        ...fontStyle(item.font, styles.defaultFont),
        fontSize: `${item.fontSize ?? styles.defaultFontSize}pt`,
        color: ink,
      }}
      data-kind={item.kind}
    >
      <svg viewBox="0 0 100 70" role="img" aria-label="Diagramm">
        {item.kind === 'pie' ? (
          <PieChart points={points} color={color} ink={ink} />
        ) : (
          <BarChart
            points={points}
            max={max}
            color={color}
            ink={ink}
            horizontal={item.kind === 'bar'}
            axes={item.axes ?? { showX: true, showY: true }}
          />
        )}
      </svg>
      {item.legend ? (
        <ul className="ab-chart-legend">
          {points.map((point, index) => (
            <li key={index}>
              <span className="ab-chart-swatch" style={{ background: color(index) }} />
              {point.label}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function BarChart({
  points,
  max,
  color,
  ink,
  horizontal,
  axes,
}: {
  points: ChartItem['points'];
  max: number;
  color(index: number): string;
  ink: string;
  horizontal: boolean;
  axes: NonNullable<ChartItem['axes']>;
}) {
  const count = Math.max(1, points.length);
  const slot = 86 / count;
  const bar = slot * 0.62;

  return (
    <>
      {axes.showY ? <line x1={10} y1={4} x2={10} y2={60} stroke={ink} strokeWidth={0.5} /> : null}
      {axes.showX ? <line x1={10} y1={60} x2={98} y2={60} stroke={ink} strokeWidth={0.5} /> : null}
      {points.map((point, index) => {
        const length = (Math.abs(point.value) / max) * (horizontal ? 84 : 54);
        const offset = 12 + index * slot + (slot - bar) / 2;
        return horizontal ? (
          <g key={index}>
            <rect x={10} y={offset - 8} width={length} height={bar} fill={color(index)} />
            <text x={10 + length + 1.5} y={offset - 8 + bar / 2 + 2} fontSize={3.4} fill={ink}>
              {point.value}
            </text>
            <text x={2} y={offset - 8 + bar / 2 + 2} fontSize={3.2} fill={ink}>
              {point.label.slice(0, 6)}
            </text>
          </g>
        ) : (
          <g key={index}>
            <rect x={offset} y={60 - length} width={bar} height={length} fill={color(index)} />
            <text
              x={offset + bar / 2}
              y={58 - length}
              textAnchor="middle"
              fontSize={3.4}
              fill={ink}
            >
              {point.value}
            </text>
            <text x={offset + bar / 2} y={66} textAnchor="middle" fontSize={3.2} fill={ink}>
              {point.label.slice(0, 8)}
            </text>
          </g>
        );
      })}
    </>
  );
}

function PieChart({
  points,
  color,
  ink,
}: {
  points: ChartItem['points'];
  color(index: number): string;
  ink: string;
}) {
  const total = points.reduce((sum, point) => sum + Math.abs(point.value), 0) || 1;
  let angle = -Math.PI / 2;
  const radius = 28;
  const center = { x: 50, y: 34 };

  return (
    <>
      {points.map((point, index) => {
        const share = (Math.abs(point.value) / total) * Math.PI * 2;
        const start = angle;
        angle += share;
        const large = share > Math.PI ? 1 : 0;
        const from = {
          x: center.x + Math.cos(start) * radius,
          y: center.y + Math.sin(start) * radius,
        };
        const to = {
          x: center.x + Math.cos(angle) * radius,
          y: center.y + Math.sin(angle) * radius,
        };
        const middle = start + share / 2;
        return (
          <g key={index}>
            <path
              d={`M ${center.x} ${center.y} L ${from.x} ${from.y} A ${radius} ${radius} 0 ${large} 1 ${to.x} ${to.y} Z`}
              fill={color(index)}
              data-ab-exact=""
              stroke="#fff"
              strokeWidth={0.4}
            />
            <text
              x={center.x + Math.cos(middle) * radius * 0.65}
              y={center.y + Math.sin(middle) * radius * 0.65 + 1.5}
              textAnchor="middle"
              fontSize={3.6}
              fill="#fff"
            >
              {point.value}
            </text>
          </g>
        );
      })}
      <circle cx={center.x} cy={center.y} r={radius} fill="none" stroke={ink} strokeWidth={0.4} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Formeleditor (AsciiMath)
// ---------------------------------------------------------------------------

/**
 * Kleiner AsciiMath-Übersetzer für die Grundschule: Brüche (`1/2`),
 * Potenzen (`x^2`), Wurzeln (`sqrt 9`), Klammern und die üblichen Zeichen.
 * Das Ergebnis ist MathML, das Browser und Chromium im PDF selbst setzen.
 */
export function asciiMathToMathML(source: string): string {
  const tokens = tokenize(source);
  const nodes = parseTokens(tokens);
  return `<math xmlns="http://www.w3.org/1998/Math/MathML" display="block">${nodes}</math>`;
}

const SYMBOLS: Record<string, string> = {
  '*': '·',
  xx: '×',
  '-:': ':',
  '+-': '±',
  '<=': '≤',
  '>=': '≥',
  '!=': '≠',
  '...': '…',
};

function tokenize(source: string): string[] {
  const pattern = /(\s+)|(\d+(?:[.,]\d+)?)|([A-Za-zÄÖÜäöüß]+)|(\.\.\.|xx|-:|\+-|<=|>=|!=)|(.)/gu;
  const tokens: string[] = [];
  for (const match of source.matchAll(pattern)) {
    if (match[1]) continue;
    tokens.push(match[0]);
  }
  return tokens;
}

function wrap(token: string): string {
  // Wortzeichen wie „xx“ sind Rechenzeichen, keine Variablen.
  if (SYMBOLS[token]) return `<mo>${escapeXml(SYMBOLS[token])}</mo>`;
  if (/^\d/u.test(token)) return `<mn>${escapeXml(token)}</mn>`;
  if (/^[A-Za-zÄÖÜäöüß]+$/u.test(token)) return `<mi>${escapeXml(token)}</mi>`;
  return `<mo>${escapeXml(SYMBOLS[token] ?? token)}</mo>`;
}

function parseTokens(tokens: string[]): string {
  const out: string[] = [];
  let index = 0;

  const readGroup = (): string => {
    const token = tokens[index];
    if (token === undefined) return '<mi></mi>';
    if (token === '(') {
      index += 1;
      const inner: string[] = [];
      let depth = 1;
      while (index < tokens.length && depth > 0) {
        if (tokens[index] === '(') depth += 1;
        if (tokens[index] === ')') {
          depth -= 1;
          if (depth === 0) break;
        }
        inner.push(tokens[index]!);
        index += 1;
      }
      index += 1;
      return `<mrow>${parseTokens(inner)}</mrow>`;
    }
    index += 1;
    if (token === 'sqrt') return `<msqrt>${readGroup()}</msqrt>`;
    return wrap(token);
  };

  while (index < tokens.length) {
    const start = index;
    let piece = readGroup();
    const next = tokens[index];
    if (next === '/') {
      index += 1;
      piece = `<mfrac>${piece}${readGroup()}</mfrac>`;
    } else if (next === '^') {
      index += 1;
      piece = `<msup>${piece}${readGroup()}</msup>`;
    } else if (next === '_') {
      index += 1;
      piece = `<msub>${piece}${readGroup()}</msub>`;
    }
    out.push(piece);
    if (index === start) index += 1;
  }
  return out.join('');
}

function escapeXml(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export function FormulaContent({ item, context }: { item: FormulaItem; context: RenderContext }) {
  const { styles, setup } = context.document;
  return (
    <div
      className="ab-field ab-formula"
      data-ab-straight=""
      style={{
        fontSize: `${item.fontSize}pt`,
        color: resolveColor(styles.textColor, setup),
      }}
      /* MathML kommt aus dem eigenen Übersetzer, nicht aus Nutzereingaben im Netz. */
      dangerouslySetInnerHTML={{ __html: asciiMathToMathML(item.source) }}
    />
  );
}
