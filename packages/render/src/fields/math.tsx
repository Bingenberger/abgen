import type { CSSProperties, ReactElement } from 'react';
import type { Cell, TaskItem } from '@abgen/model';
import { FRAME_SIZE, type FrameKind } from '@abgen/generators';
import { cssMm } from '../units.js';
import { resolveColor, type RenderContext } from '../context.js';
import { contentScaleOf } from './scale.js';
import { cellLook, cellMap, TaskCell, TaskNumber } from './task.js';
import { ADVANCED_FIELDS } from './advanced.js';
import { FORMAT_FIELDS } from './formats.js';

import { WordProblemField } from './wordProblem.js';
import { CalcLineField } from './calcLine.js';
import { AbacusField } from './abacus.js';
import { DiscoveryPacketField } from './discoveryPacket.js';
import { GridPatternField } from './gridPattern.js';
import { ReadColorField } from './readColor.js';
import { SentencePuzzleField, SyllableCarpetField } from './language.js';
import { AbcOrderField, GapWordsField } from './wordExercises.js';
import { PictureWriteField, WordPictureMatchField } from './pictureExercises.js';
/**
 * Mathematikfelder aus Phase 6.1: Punktefelder, Hundertertafel, Zahlenstrahl,
 * Uhr, Rechendreieck, Pfeilbild, Zahlenkette, Rechentabelle, schriftliche und
 * halbschriftliche Verfahren, Zerlegung und Vergleich.
 *
 * Alle lesen dieselben Zellen wie die Generatoren sie schreiben; sichtbar sind
 * Vorgaben immer, Lösungen nur auf dem Lösungsblatt und im Editor.
 */

interface FieldProps {
  item: TaskItem;
  context: RenderContext;
}

/** Sieht die Lehrkraft gerade die Lösungen? */
function showsSolution(context: RenderContext): boolean {
  return context.mode === 'solution' || context.mode === 'edit';
}

function text(cell: Cell | undefined, context: RenderContext): string {
  if (!cell) return '';
  if (cell.role === 'solution' && !showsSolution(context)) return '';
  return cell.value === null ? '' : String(cell.value);
}

/** Zahl einer Zelle – mit Stellenwertfarben, wenn die Seitenoption gilt (6.4). */
function Value({ cell, context }: { cell: Cell | undefined; context: RenderContext }) {
  const shown = text(cell, context);
  if (!shown) return null;
  return <TaskNumber value={shown} context={context} />;
}

function solutionStyle(cell: Cell | undefined, context: RenderContext): CSSProperties {
  return cell?.role === 'solution'
    ? { color: resolveColor('solution', context.document.setup) }
    : {};
}

// ---------------------------------------------------------------------------
// Punktefelder (Zehner, Zwanziger, Hunderter)
// ---------------------------------------------------------------------------

export function FrameField({ item, context }: FieldProps) {
  const size = FRAME_SIZE[item.kind as FrameKind] ?? FRAME_SIZE.tenFrame;
  const cells = cellMap(item.resolved);
  const colors = ['#1f5fbf', '#c0392b'];

  return (
    <div className="ab-math ab-frame">
      <div
        className="ab-frame-grid"
        style={
          {
            gridTemplateColumns: `repeat(${size.cols}, 1fr)`,
            '--ab-cols': size.cols,
            '--ab-rows': size.rows,
          } as CSSProperties
        }
        data-cols={size.cols}
      >
        {Array.from({ length: size.cols * size.rows }, (_, index) => {
          const cell = cells.get(`p${index}`);
          const hidden = cell?.role === 'solution' && !showsSolution(context);
          const value = hidden ? null : (cell?.value ?? null);
          return (
            <span
              key={index}
              data-slot={cell?.slot}
              className={`ab-frame-cell${index % 5 === 4 && index % size.cols !== size.cols - 1 ? ' ab-frame-gap' : ''}`}
            >
              {value === null ? null : (
                <span
                  className={value === 'x' ? 'ab-dot ab-dot-crossed' : 'ab-dot'}
                  style={{ background: value === 'b' ? colors[1] : colors[0] }}
                />
              )}
            </span>
          );
        })}
      </div>
      <p className="ab-frame-task">
        <span data-slot="task.first">
          <Value cell={cells.get('task.first')} context={context} />
        </span>
        <span>{text(cells.get('task.operator'), context)}</span>
        <span data-slot="task.second">
          <Value cell={cells.get('task.second')} context={context} />
        </span>
        <span>=</span>
        <span data-slot="task.result" style={solutionStyle(cells.get('task.result'), context)}>
          {text(cells.get('task.result'), context) ? (
            <Value cell={cells.get('task.result')} context={context} />
          ) : (
            '____'
          )}
        </span>
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Hundertertafel
// ---------------------------------------------------------------------------

export function HundredChartField({ item, context }: FieldProps) {
  const cells = item.resolved.filter((cell) => cell.slot.startsWith('c'));
  const cols = new Set(cells.map((cell) => cell.slot.split('_')[1])).size || 10;

  return (
    <div
      className="ab-math ab-chart"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
    >
      {cells.map((cell) => (
        <span key={cell.slot} className="ab-chart-cell" data-slot={cell.slot}>
          {/* Der Rahmen bleibt schwarz; nur die Zahl steht in der Lösungsfarbe. */}
          <span style={solutionStyle(cell, context)}>
            <Value cell={cell} context={context} />
          </span>
        </span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Zahlenstrahl
// ---------------------------------------------------------------------------

const round2 = (value: number) => Math.round(value * 100) / 100;

export function NumberLineField({ item, context }: FieldProps) {
  const ticks = item.resolved
    .filter((cell) => /^t\d+$/u.test(cell.slot))
    .sort((a, b) => Number(a.slot.slice(1)) - Number(b.slot.slice(1)));
  const jumps = item.resolved.filter((cell) => /^j\d+$/u.test(cell.slot));
  const count = Math.max(1, ticks.length - 1);
  // In Rahmen ÷ Größe zeichnen: „Größe“ vergrößert den ganzen Inhalt danach.
  const scale = contentScaleOf(item);
  const width = round2(item.width / scale);
  const height = round2(item.height / scale);
  const baseY = height * 0.65;
  const stroke = resolveColor(context.document.styles.textColor, context.document.setup);
  const solutionColor = resolveColor('solution', context.document.setup);

  const x = (index: number) => 4 + (index / count) * (width - 10);
  const values = ticks.map((cell) => (cell.value === null ? null : Number(cell.value)));
  const first = values.find((value) => value !== null) ?? 0;
  const last = [...values].reverse().find((value) => value !== null) ?? first + 1;
  const positionOf = (value: number) =>
    4 + ((value - first) / Math.max(1, last - first)) * (width - 10);

  return (
    <svg
      className="ab-math ab-numberline"
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: cssMm(width), height: cssMm(height) }}
    >
      <line x1={2} y1={baseY} x2={width - 2} y2={baseY} stroke={stroke} strokeWidth={0.4} />
      {/* Pfeilspitze am Ende */}
      <polygon
        points={`${width - 2},${baseY} ${width - 5},${baseY - 1.4} ${width - 5},${baseY + 1.4}`}
        fill={stroke}
      />
      {ticks.map((cell, index) => {
        const long = cell.role !== 'blank';
        const label = text(cell, context);
        return (
          <g key={cell.slot}>
            <rect
              data-slot={cell.slot}
              x={x(index) - 3}
              y={baseY + 4}
              width={6}
              height={6}
              fill="transparent"
            />
            <line
              data-ab-exact=""
              x1={x(index)}
              y1={baseY - (long ? 3 : 1.6)}
              x2={x(index)}
              y2={baseY + (long ? 3 : 1.6)}
              stroke={stroke}
              strokeWidth={long ? 0.4 : 0.25}
            />
            {long ? (
              <text
                x={x(index)}
                y={baseY + 8}
                textAnchor="middle"
                fontSize={4}
                fill={cell.role === 'solution' ? solutionColor : stroke}
              >
                {label}
              </text>
            ) : null}
            {cell.style?.border === 'box' && !label ? (
              <rect
                x={x(index) - 3}
                y={baseY + 4}
                width={6}
                height={5}
                fill="none"
                stroke={stroke}
                strokeWidth={0.3}
              />
            ) : null}
          </g>
        );
      })}
      {jumps.map((cell) => {
        const [from, to] = String(cell.value).split('→').map(Number);
        if (from === undefined || to === undefined) return null;
        const start = positionOf(from);
        const end = positionOf(to);
        const visible = cell.role !== 'solution' || showsSolution(context);
        if (!visible) return null;
        return (
          <g key={cell.slot}>
            <path
              data-ab-exact=""
              d={`M ${start} ${baseY - 3} Q ${(start + end) / 2} ${baseY - 12} ${end} ${baseY - 3}`}
              fill="none"
              className={cell.role === 'solution' ? 'ab-solution-stroke' : undefined}
              stroke={cell.role === 'solution' ? solutionColor : stroke}
              strokeWidth={0.4}
            />
            <text
              x={(start + end) / 2}
              y={baseY - 13}
              textAnchor="middle"
              fontSize={3.5}
              fill={cell.role === 'solution' ? solutionColor : stroke}
            >
              +{to - from}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Uhr
// ---------------------------------------------------------------------------

export function ClockField({ item, context }: FieldProps) {
  const cells = cellMap(item.resolved);
  const times = [...new Set(item.resolved.map((cell) => cell.slot.split('.')[0] ?? ''))].filter(
    (slot) => slot.startsWith('t'),
  );
  const stroke = resolveColor(context.document.styles.textColor, context.document.setup);
  const solutionColor = resolveColor('solution', context.document.setup);

  return (
    <div
      className="ab-math ab-clocks"
      style={{ '--ab-count': Math.max(1, times.length) } as CSSProperties}
    >
      {times.map((slot) => {
        const hourCell = cells.get(`${slot}.hour`);
        const minuteCell = cells.get(`${slot}.minute`);
        const textCell = cells.get(`${slot}.text`);
        const showHands = hourCell?.role !== 'solution' || showsSolution(context);
        const hour = Number(hourCell?.value ?? 12);
        const minute = Number(minuteCell?.value ?? 0);
        const hourAngle = ((hour % 12) + minute / 60) * 30;
        const minuteAngle = minute * 6;
        const handColor = hourCell?.role === 'solution' ? solutionColor : stroke;

        return (
          <div className="ab-clock" key={slot}>
            <svg viewBox="0 0 100 100" className="ab-clock-face">
              <circle cx={50} cy={50} r={46} fill="none" stroke={stroke} strokeWidth={1.5} />
              {Array.from({ length: 12 }, (_, index) => {
                const angle = ((index * 30 - 90) * Math.PI) / 180;
                return (
                  <text
                    key={index}
                    x={50 + Math.cos(angle) * 34}
                    y={50 + Math.sin(angle) * 34 + 3}
                    textAnchor="middle"
                    fontSize={8}
                    fill={stroke}
                  >
                    {index === 0 ? 12 : index}
                  </text>
                );
              })}
              {Array.from({ length: 60 }, (_, index) => {
                const angle = ((index * 6 - 90) * Math.PI) / 180;
                const inner = index % 5 === 0 ? 42 : 44;
                return (
                  <line
                    key={index}
                    data-ab-exact=""
                    x1={50 + Math.cos(angle) * inner}
                    y1={50 + Math.sin(angle) * inner}
                    x2={50 + Math.cos(angle) * 46}
                    y2={50 + Math.sin(angle) * 46}
                    stroke={stroke}
                    strokeWidth={index % 5 === 0 ? 1 : 0.4}
                  />
                );
              })}
              {showHands ? (
                <>
                  <line
                    data-ab-exact=""
                    x1={50}
                    y1={50}
                    x2={50 + Math.cos(((hourAngle - 90) * Math.PI) / 180) * 22}
                    y2={50 + Math.sin(((hourAngle - 90) * Math.PI) / 180) * 22}
                    className={handColor === stroke ? undefined : 'ab-solution-stroke'}
                    stroke={handColor}
                    strokeWidth={3}
                    strokeLinecap="round"
                  />
                  <line
                    data-ab-exact=""
                    x1={50}
                    y1={50}
                    x2={50 + Math.cos(((minuteAngle - 90) * Math.PI) / 180) * 34}
                    y2={50 + Math.sin(((minuteAngle - 90) * Math.PI) / 180) * 34}
                    className={handColor === stroke ? undefined : 'ab-solution-stroke'}
                    stroke={handColor}
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                  <circle cx={50} cy={50} r={2.5} fill={handColor} />
                </>
              ) : null}
            </svg>
            <p
              data-slot={textCell?.slot}
              className="ab-clock-text"
              style={solutionStyle(textCell, context)}
            >
              {text(textCell, context) || '____'}
            </p>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Rechendreieck
// ---------------------------------------------------------------------------

export function NumberTriangleField({ item, context }: FieldProps) {
  const cells = cellMap(item.resolved);
  const stroke = resolveColor(context.document.styles.textColor, context.document.setup);
  const solutionColor = resolveColor('solution', context.document.setup);
  const corners = [
    { x: 50, y: 12 },
    { x: 88, y: 80 },
    { x: 12, y: 80 },
  ];
  const edges = [
    { x: 72, y: 48 },
    { x: 50, y: 88 },
    { x: 28, y: 48 },
  ];

  const bubble = (slot: string, position: { x: number; y: number }, shape: 'circle' | 'rect') => {
    const cell = cells.get(slot);
    const visible = cell?.role !== 'solution' || showsSolution(context);
    const fill = cell?.role === 'solution' ? solutionColor : stroke;
    return (
      <g key={slot} data-slot={slot}>
        {shape === 'circle' ? (
          <circle
            cx={position.x}
            cy={position.y}
            r={10}
            fill="#fff"
            stroke={stroke}
            strokeWidth={0.8}
          />
        ) : (
          <rect
            x={position.x - 11}
            y={position.y - 7}
            width={22}
            height={14}
            rx={2}
            fill="#fff"
            stroke={stroke}
            strokeWidth={0.8}
          />
        )}
        <text x={position.x} y={position.y + 3.5} textAnchor="middle" fontSize={9} fill={fill}>
          {visible ? (cell?.value ?? '') : ''}
        </text>
      </g>
    );
  };

  return (
    <svg className="ab-math ab-triangle" viewBox="0 0 100 100">
      <polygon
        points={corners.map((corner) => `${corner.x},${corner.y}`).join(' ')}
        fill="none"
        stroke={stroke}
        strokeWidth={0.8}
      />
      {corners.map((corner, index) => bubble(`corner${index}`, corner, 'circle'))}
      {edges.map((edge, index) => bubble(`edge${index}`, edge, 'rect'))}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Pfeilbild und Zahlenkette
// ---------------------------------------------------------------------------

/** Umkehraufgabe eines Operators: +3 ↔ −3, ·4 ↔ :4 (Pfeilbild beidseitig). */
export function inverseOperator(op: string): string {
  const swap: Record<string, string> = { '+': '−', '−': '+', '-': '+', '·': ':', ':': '·' };
  const first = op.charAt(0);
  return swap[first] ? `${swap[first]}${op.slice(1)}` : op;
}

export function ChainField({ item, context }: FieldProps) {
  const look = cellLook(item);
  const cells = cellMap(item.resolved);
  const numbers = item.resolved
    .filter((cell) => /^n\d+$/u.test(cell.slot))
    .sort((a, b) => Number(a.slot.slice(1)) - Number(b.slot.slice(1)));
  const step = cells.get('step');
  const twoWay = cells.get('direction')?.value === 'both';

  return (
    <div className={`ab-math ab-chain${twoWay ? ' ab-chain-twoway' : ''}`}>
      <div className="ab-chain-row">
        {numbers.map((cell, index) => (
          <span className="ab-chain-part" key={cell.slot}>
            <TaskCell cell={cell} look={{ ...look, frameAll: true }} context={context} />
            {index < numbers.length - 1 ? (
              <span className="ab-chain-arrow">
                <span data-slot={cells.get(`op${index}`)?.slot} className="ab-chain-op">
                  {text(cells.get(`op${index}`), context) || (step ? `+${String(step.value)}` : '')}
                </span>
                <span aria-hidden="true">→</span>
                {twoWay ? (
                  <>
                    <span aria-hidden="true">←</span>
                    <span className="ab-chain-op ab-chain-back">
                      {(() => {
                        const forward = text(cells.get(`op${index}`), context);
                        return forward ? inverseOperator(forward) : '';
                      })()}
                    </span>
                  </>
                ) : null}
              </span>
            ) : null}
          </span>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Rechentabelle
// ---------------------------------------------------------------------------

export function ArithmeticTableField({ item, context }: FieldProps) {
  // Der Tabellenrahmen zeichnet die Kästchen; die Zellen bleiben ohne Rahmen.
  const look = { ...cellLook(item), placeholder: 'none' as const, frameAll: false };
  const cells = cellMap(item.resolved);
  const rows = item.resolved.filter((cell) => /^h\.r\d+$/u.test(cell.slot)).length;
  const cols = item.resolved.filter((cell) => /^h\.c\d+$/u.test(cell.slot)).length;

  return (
    <table className="ab-math ab-table">
      <tbody>
        <tr>
          <th>{text(cells.get('operator'), context)}</th>
          {Array.from({ length: cols }, (_, col) => (
            <th key={col}>
              <TaskCell cell={cells.get(`h.c${col}`)} look={look} context={context} />
            </th>
          ))}
        </tr>
        {Array.from({ length: rows }, (_, row) => (
          <tr key={row}>
            <th>
              <TaskCell cell={cells.get(`h.r${row}`)} look={look} context={context} />
            </th>
            {Array.from({ length: cols }, (_, col) => (
              <td key={col}>
                <TaskCell cell={cells.get(`c${row}_${col}`)} look={look} context={context} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ---------------------------------------------------------------------------
// Schriftliche Verfahren
// ---------------------------------------------------------------------------

export function WrittenMethodField({ item, context }: FieldProps) {
  const cells = item.resolved;
  const rows = [...new Set(cells.map((cell) => cell.slot.split('.')[0] ?? ''))].filter((slot) =>
    slot.startsWith('a'),
  );
  const places = Math.max(
    ...cells
      .filter((cell) => cell.slot.includes('.d'))
      .map((cell) => Number(cell.slot.split('.d')[1]) + 1),
    1,
  );
  const map = cellMap(cells);
  const operator = map.get('operator');
  const remainder = map.get('r.remainder');

  const digitRow = (prefix: string, label?: string) => (
    <tr key={prefix} className={prefix === 'c' ? 'ab-carry' : undefined}>
      <td className="ab-written-sign">{label ?? ''}</td>
      {Array.from({ length: places }, (_, place) => {
        const cell = map.get(`${prefix}.d${place}`);
        return (
          <td data-slot={cell?.slot} key={place} style={solutionStyle(cell, context)}>
            {text(cell, context)}
          </td>
        );
      })}
    </tr>
  );

  return (
    <table className="ab-math ab-written">
      <tbody>
        {rows.map((prefix, index) =>
          digitRow(prefix, index === rows.length - 1 ? String(operator?.value ?? '') : ''),
        )}
        {cells.some((cell) => cell.slot.startsWith('c.d')) ? digitRow('c') : null}
        <tr className="ab-written-result">
          <td className="ab-written-sign" />
          {Array.from({ length: places }, (_, place) => {
            const cell = map.get(`r.d${place}`);
            return (
              <td data-slot={cell?.slot} key={place} style={solutionStyle(cell, context)}>
                {text(cell, context)}
              </td>
            );
          })}
        </tr>
        {remainder ? (
          <tr>
            <td
              data-slot={remainder.slot}
              className="ab-written-sign"
              colSpan={places + 1}
              style={solutionStyle(remainder, context)}
            >
              Rest {text(remainder, context)}
            </td>
          </tr>
        ) : null}
      </tbody>
    </table>
  );
}

// ---------------------------------------------------------------------------
// Halbschriftliches Rechnen
// ---------------------------------------------------------------------------

export function PartialWrittenField({ item, context }: FieldProps) {
  const cells = cellMap(item.resolved);
  const steps = item.resolved
    .filter((cell) => /^s\d+\.text$/u.test(cell.slot))
    .sort((a, b) => a.slot.localeCompare(b.slot));

  return (
    <div className="ab-math ab-partial">
      <p className="ab-partial-task">
        {text(cells.get('task.first'), context)} {text(cells.get('task.operator'), context)}{' '}
        {text(cells.get('task.second'), context)} ={' '}
        <span data-slot="task.result" style={solutionStyle(cells.get('task.result'), context)}>
          {text(cells.get('task.result'), context) || '____'}
        </span>
      </p>
      <ol className="ab-partial-steps">
        {steps.map((cell) => (
          <li data-slot={cell.slot} key={cell.slot} style={solutionStyle(cell, context)}>
            {text(cell, context) || ' '}
          </li>
        ))}
      </ol>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Zerlegungsaufgabe
// ---------------------------------------------------------------------------

export function DecompositionField({ item, context }: FieldProps) {
  const map = cellMap(item.resolved);
  const rows = [...new Set(item.resolved.map((cell) => cell.slot.split('.')[0] ?? ''))].filter(
    (slot) => slot.startsWith('r'),
  );

  return (
    <div className="ab-math ab-decomposition">
      {rows.map((row) => (
        <p className="ab-decomposition-row" key={row}>
          <span>
            {text(map.get(`${row}.first`), context)} {text(map.get(`${row}.operator`), context)}{' '}
            {text(map.get(`${row}.second`), context)} ={' '}
          </span>
          <span
            data-slot={`${row}.result`}
            style={solutionStyle(map.get(`${row}.result`), context)}
          >
            {text(map.get(`${row}.result`), context) || '____'}
          </span>
          <span className="ab-decomposition-steps">
            Zerlegung: {text(map.get(`${row}.second`), context)} ={' '}
            <span
              data-slot={`${row}.partA`}
              style={solutionStyle(map.get(`${row}.partA`), context)}
            >
              {text(map.get(`${row}.partA`), context) || '__'}
            </span>{' '}
            +{' '}
            <span
              data-slot={`${row}.partB`}
              style={solutionStyle(map.get(`${row}.partB`), context)}
            >
              {text(map.get(`${row}.partB`), context) || '__'}
            </span>
          </span>
        </p>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Vergleichsaufgabe
// ---------------------------------------------------------------------------

export function ComparisonField({ item, context }: FieldProps) {
  const look = cellLook(item);
  const map = cellMap(item.resolved);
  const rows = [...new Set(item.resolved.map((cell) => cell.slot.split('.')[0] ?? ''))].filter(
    (slot) => slot.startsWith('r'),
  );

  return (
    <div className="ab-math ab-comparison">
      {rows.map((row) => (
        <div className="ab-comparison-row" key={row}>
          <span className="ab-comparison-side">
            <Value cell={map.get(`${row}.left`)} context={context} />
          </span>
          <TaskCell cell={map.get(`${row}.sign`)} look={look} context={context} />
          <span className="ab-comparison-side">
            <Value cell={map.get(`${row}.right`)} context={context} />
          </span>
        </div>
      ))}
    </div>
  );
}

/** Welche Aufgabenarten dieses Modul zeichnet. */
export const MATH_FIELDS: Partial<Record<TaskItem['kind'], (props: FieldProps) => ReactElement>> = {
  ...ADVANCED_FIELDS,
  ...FORMAT_FIELDS,
  tenFrame: FrameField,
  twentyFrame: FrameField,
  hundredFrame: FrameField,
  hundredChart: HundredChartField,
  numberLine: NumberLineField,
  calcLine: CalcLineField,
  abacus: AbacusField,
  discoveryPacket: DiscoveryPacketField,
  gridPattern: GridPatternField,
  readColor: ReadColorField,
  syllableCarpet: SyllableCarpetField,
  sentencePuzzle: SentencePuzzleField,
  gapWords: GapWordsField,
  abcOrder: AbcOrderField,
  pictureWrite: PictureWriteField,
  wordPictureMatch: WordPictureMatchField,
  clock: ClockField,
  numberTriangle: NumberTriangleField,
  arrowChain: ChainField,
  numberChain: ChainField,
  arithmeticTable: ArithmeticTableField,
  writtenMethod: WrittenMethodField,
  partialWrittenMethod: PartialWrittenField,
  decomposition: DecompositionField,
  comparison: ComparisonField,
  wordProblem: WordProblemField,
};
