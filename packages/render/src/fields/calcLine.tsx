import type { Cell, TaskItem } from '@abgen/model';
import { cssMm } from '../units.js';
import { resolveColor, type RenderContext } from '../context.js';
import { contentScaleOf } from './scale.js';
import { cellLook, cellMap } from './task.js';

/**
 * Rechenstrich (Dezember 2026): je Zeile links die Gleichung, rechts ein Strich
 * ohne Skala mit Bögen „ungefähr nach Größe“. Ein Sprung gegen die Richtung des
 * ersten Sprungs (Ausgleich der Hilfsaufgabe) liegt unter dem Strich.
 */

/** Zeilenhöhe in mm – muss zu `CALC_LINE_ROW_MM` im Generator passen. */
const ROW = 22;
/** Breite der Gleichung links. */
const EQUATION = 40;
/** Abstand der Stationen mindestens, damit Zahlen nicht übereinanderliegen. */
const MIN_GAP = 9;
const LINE_Y = 13;
/** Grundlinie des Ausgleichsbogens: unter den Stationszahlen (Kästchen bis 19,8 mm). */
const BELOW_Y = 20.3;
const HINT = 'Auch andere Wege sind richtig.';

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Lage der Stationen auf einem Strich der Länge `length` (mm ab Strichanfang).
 * Sprungbreiten wachsen mit der Wurzel des Betrags; Abstände unter `minGap`
 * werden angehoben, die übrigen gleichmäßig gestaucht.
 */
export function calcLineLayout(
  stations: readonly number[],
  length: number,
  minGap: number,
): { x: number[]; below: boolean[] } {
  const deltas = stations.slice(1).map((station, k) => station - stations[k]!);
  const raw = [0];
  for (const delta of deltas) raw.push(raw.at(-1)! + Math.sign(delta) * Math.sqrt(Math.abs(delta)));
  const below = deltas.map((delta) => Math.sign(delta) !== Math.sign(deltas[0] ?? 0));

  // Verschiedene Lagen sortiert; gleiche Werte teilen sich eine Stelle.
  const distinct = [...new Set(raw)].sort((p, q) => p - q);
  if (distinct.length < 2) return { x: raw.map(() => length / 2), below };
  const gaps = distinct.slice(1).map((value, i) => value - distinct[i]!);
  let fitted: number[];
  if (gaps.length * minGap >= length) {
    fitted = gaps.map(() => length / gaps.length);
  } else {
    // Faktor f so wählen, dass Σ max(g·f, minGap) = length.
    const total = (f: number) => gaps.reduce((sum, gap) => sum + Math.max(gap * f, minGap), 0);
    let low = 0;
    let high = length / Math.min(...gaps.filter((gap) => gap > 0));
    for (let step = 0; step < 60; step += 1) {
      const middle = (low + high) / 2;
      if (total(middle) > length) high = middle;
      else low = middle;
    }
    fitted = gaps.map((gap) => Math.max(gap * low, minGap));
  }
  const positions = new Map<number, number>([[distinct[0]!, 0]]);
  distinct.slice(1).forEach((value, i) => {
    positions.set(value, positions.get(distinct[i]!)! + fitted[i]!);
  });
  return { x: raw.map((value) => round2(positions.get(value)!)), below };
}

function showsSolution(context: RenderContext): boolean {
  return context.mode === 'solution' || context.mode === 'edit';
}

function shown(cell: Cell | undefined, context: RenderContext): string {
  if (!cell || cell.value === null) return '';
  if (cell.role === 'solution' && !showsSolution(context)) return '';
  return String(cell.value);
}

interface Look {
  stroke: string;
  solution: string;
  placeholder: 'box' | 'line' | 'none';
}

/** Zahl oder – wenn sie fehlt – Platzhalter, mittig um `x`, Grundlinie `y`. */
function Slot({
  cell,
  x,
  y,
  width,
  look,
  context,
  size = 3.6,
}: {
  cell: Cell | undefined;
  x: number;
  y: number;
  width: number;
  look: Look;
  context: RenderContext;
  size?: number;
}) {
  const value = shown(cell, context);
  const color = cell?.role === 'solution' ? look.solution : look.stroke;
  return (
    <g data-slot={cell?.slot}>
      {value ? (
        <text x={x} y={y} textAnchor="middle" fontSize={size} fill={color}>
          {value}
        </text>
      ) : look.placeholder === 'box' ? (
        <rect
          x={x - width / 2}
          y={y - size - 0.6}
          width={width}
          height={size + 2}
          fill="none"
          stroke={look.stroke}
          strokeWidth={0.25}
        />
      ) : look.placeholder === 'line' ? (
        <line
          x1={x - width / 2}
          y1={y + 0.8}
          x2={x + width / 2}
          y2={y + 0.8}
          stroke={look.stroke}
          strokeWidth={0.25}
        />
      ) : null}
    </g>
  );
}

function Arc({
  from,
  to,
  below,
  label,
  color,
  slot,
}: {
  from: number;
  to: number;
  below: boolean;
  label: string;
  color: string;
  slot?: string;
}) {
  const width = Math.abs(to - from);
  // Über dem Strich: Bogen vom Strich aus. Darunter (Ausgleich): unter den
  // Stationszahlen, damit er Zahlen und Kästchen nicht durchstreicht.
  const y0 = below ? BELOW_Y : LINE_Y;
  const height = below ? 1.3 : Math.min(7, 2.2 + width * 0.12);
  const sign = below ? 1 : -1;
  const middle = (from + to) / 2;
  const controlY = y0 + sign * height * 2;
  // Pfeilspitze in Richtung der Tangente am Ziel (Kontrollpunkt → Ziel).
  const dx = to - middle;
  const dy = y0 - controlY;
  const norm = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [dx / norm, dy / norm];
  const head = 1.6;
  const half = 0.75;
  const baseX = to - ux * head;
  const baseY = y0 - uy * head;
  const points = [
    `${round2(to)},${y0}`,
    `${round2(baseX - uy * half)},${round2(baseY + ux * half)}`,
    `${round2(baseX + uy * half)},${round2(baseY - ux * half)}`,
  ].join(' ');
  // Beschriftung: über dem Scheitel, beim Ausgleich neben der Ausgangsstation
  // (nach außen – dort liegt beim Hilfsweg keine weitere Zahl).
  const labelX = below ? from + (from >= to ? 1 : -1) * 5.5 : middle;
  const labelY = below ? BELOW_Y + 1.2 : LINE_Y - height - 1;
  return (
    <g>
      <path
        className="ab-calcline-arc"
        d={`M${round2(from)} ${round2(y0)} Q${round2(middle)} ${round2(controlY)} ${round2(to)} ${round2(y0)}`}
        fill="none"
        stroke={color}
        strokeWidth={0.35}
      />
      <polygon className="ab-calcline-head" points={points} fill={color} />
      <text
        data-slot={slot}
        x={round2(labelX)}
        y={round2(labelY)}
        textAnchor="middle"
        fontSize={3.2}
        fill={color}
      >
        {label}
      </text>
    </g>
  );
}

export function CalcLineField({ item, context }: { item: TaskItem; context: RenderContext }) {
  const scale = contentScaleOf(item);
  const width = round2(item.width / scale);
  const height = round2(item.height / scale);
  const cells = cellMap(item.resolved);
  const look: Look = {
    stroke: resolveColor(context.document.styles.textColor, context.document.setup),
    solution: resolveColor('solution', context.document.setup),
    placeholder: cellLook(item).placeholder,
  };
  const rowIds = [
    ...new Set(
      item.resolved.map((cell) => cell.slot.split('.')[0]!).filter((id) => /^r\d+$/u.test(id)),
    ),
  ].sort((p, q) => Number(p.slice(1)) - Number(q.slice(1)));
  const lineStart = EQUATION + 2;
  const lineEnd = width - 2;
  // 7 mm Rand je Seite: Platz für die Beschriftung des Ausgleichsbogens neben der Station.
  const inner = Math.max(10, lineEnd - lineStart - 14);
  const arcsEmpty = (item.config as { arcs?: string }).arcs === 'empty';

  return (
    <svg
      className="ab-math ab-calcline"
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: cssMm(width), height: cssMm(height) }}
    >
      {rowIds.map((id, index) => {
        const cell = (name: string) => cells.get(`${id}.${name}`);
        const stations: Cell[] = [];
        for (let k = 0; cell(`s${k}`); k += 1) stations.push(cell(`s${k}`)!);
        const jumps: Cell[] = [];
        for (let k = 0; cell(`j${k}`); k += 1) jumps.push(cell(`j${k}`)!);
        const { x, below } = calcLineLayout(
          stations.map((station) => Number(station.value)),
          inner,
          MIN_GAP,
        );
        const at = (k: number) => lineStart + 7 + x[k]!;
        const equation = [cell('a'), cell('op'), cell('b')];
        return (
          <g
            key={id}
            className="ab-calcline-row"
            transform={index ? `translate(0 ${index * ROW})` : undefined}
          >
            <text x={1} y={LINE_Y + 1.3} fontSize={4.2} fill={look.stroke}>
              {equation.map((part) => [
                <tspan key={part?.slot} data-slot={part?.slot}>
                  {shown(part, context)}
                </tspan>,
                ' ',
              ])}
              =
            </text>
            <Slot
              cell={cell('result')}
              x={EQUATION - 5}
              y={LINE_Y + 1.3}
              width={9}
              look={look}
              context={context}
              size={4.2}
            />
            <line
              x1={lineStart}
              y1={LINE_Y}
              x2={lineEnd}
              y2={LINE_Y}
              stroke={look.stroke}
              strokeWidth={0.4}
            />
            {jumps.map((jump, k) => {
              const visible = jump.role !== 'solution' || showsSolution(context);
              if (!visible) return null;
              return (
                <Arc
                  key={jump.slot}
                  from={at(k)}
                  to={at(k + 1)}
                  below={below[k] ?? false}
                  label={String(jump.value)}
                  slot={jump.slot}
                  color={jump.role === 'solution' ? look.solution : look.stroke}
                />
              );
            })}
            {arcsEmpty && !showsSolution(context)
              ? null
              : stations.map((station, k) => (
                  <g key={station.slot}>
                    <line
                      x1={at(k)}
                      y1={LINE_Y - 1.4}
                      x2={at(k)}
                      y2={LINE_Y + 1.4}
                      stroke={look.stroke}
                      strokeWidth={0.3}
                    />
                    <Slot
                      cell={station}
                      x={at(k)}
                      y={LINE_Y + 5.4}
                      width={8}
                      look={look}
                      context={context}
                    />
                  </g>
                ))}
          </g>
        );
      })}
      {arcsEmpty && context.mode === 'solution' ? (
        <text
          className="ab-calcline-hint"
          // Unter der Gleichung der letzten Zeile ist Platz frei.
          x={1}
          y={round2(Math.max(0, rowIds.length - 1) * ROW + LINE_Y + 6.5)}
          fontSize={2.6}
          fill={look.solution}
        >
          {HINT}
        </text>
      ) : null}
    </svg>
  );
}
