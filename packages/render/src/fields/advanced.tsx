import type { Cell, TaskItem } from '@abgen/model';
import { resolveColor, type RenderContext } from '../context.js';
import { cellLook, cellMap, TaskCell } from './task.js';

/**
 * Die restlichen Mathematikfelder (Phase 8.1): magisches Quadrat,
 * Operatorfeld, Rechenrad, Mal-Tabelle mit Summen und Geobrett.
 */

interface FieldProps {
  item: TaskItem;
  context: RenderContext;
}

function showsSolution(context: RenderContext): boolean {
  return context.mode === 'solution' || context.mode === 'edit';
}

function text(cell: Cell | undefined, context: RenderContext): string {
  if (!cell) return '';
  if (cell.role === 'solution' && !showsSolution(context)) return '';
  return cell.value === null ? '' : String(cell.value);
}

function ink(cell: Cell | undefined, context: RenderContext): string {
  return cell?.role === 'solution'
    ? resolveColor('solution', context.document.setup)
    : resolveColor(context.document.styles.textColor, context.document.setup);
}

// ---------------------------------------------------------------------------
// Magisches Quadrat
// ---------------------------------------------------------------------------

export function MagicSquareField({ item, context }: FieldProps) {
  const look = { ...cellLook(item), placeholder: 'none' as const, frameAll: false };
  const cells = cellMap(item.resolved);
  const size = Math.round(
    Math.sqrt(item.resolved.filter((cell) => cell.slot.startsWith('c')).length),
  );

  return (
    <div className="ab-math ab-magic">
      <table className="ab-table">
        <tbody>
          {Array.from({ length: size }, (_, row) => (
            <tr key={row}>
              {Array.from({ length: size }, (_, col) => (
                <td key={col}>
                  <TaskCell cell={cells.get(`c${row}_${col}`)} look={look} context={context} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="ab-magic-sum">Zauberzahl: {text(cells.get('sum'), context) || '____'}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Operatorfeld
// ---------------------------------------------------------------------------

export function OperatorWheelField({ item, context }: FieldProps) {
  const cells = cellMap(item.resolved);
  const spokes = item.resolved.filter((cell) => /^in\d+$/u.test(cell.slot)).length;
  const stroke = resolveColor(context.document.styles.textColor, context.document.setup);

  return (
    <svg className="ab-math ab-operator" viewBox="0 0 100 100">
      <circle cx={50} cy={50} r={14} fill="#fff" stroke={stroke} strokeWidth={0.8} />
      <rect data-slot="center" x={39} y={44} width={22} height={12} fill="transparent" />
      <text x={50} y={53} textAnchor="middle" fontSize={8} fill={ink(cells.get('center'), context)}>
        {text(cells.get('center'), context)}
      </text>
      {Array.from({ length: spokes }, (_, index) => {
        const angle = (index / Math.max(1, spokes)) * Math.PI * 2 - Math.PI / 2;
        const inner = { x: 50 + Math.cos(angle) * 28, y: 50 + Math.sin(angle) * 28 };
        const outer = { x: 50 + Math.cos(angle) * 44, y: 50 + Math.sin(angle) * 44 };
        const input = cells.get(`in${index}`);
        const output = cells.get(`out${index}`);
        return (
          <g key={index}>
            <rect
              data-slot={input?.slot}
              x={inner.x - 7}
              y={inner.y - 7}
              width={14}
              height={14}
              fill="transparent"
            />
            <rect
              data-slot={output?.slot}
              x={outer.x - 7}
              y={outer.y - 5}
              width={14}
              height={10}
              fill="transparent"
            />
            <line
              x1={50 + Math.cos(angle) * 15}
              y1={50 + Math.sin(angle) * 15}
              x2={outer.x}
              y2={outer.y}
              stroke={stroke}
              strokeWidth={0.4}
            />
            <circle cx={inner.x} cy={inner.y} r={7} fill="#fff" stroke={stroke} strokeWidth={0.6} />
            <text
              x={inner.x}
              y={inner.y + 2.5}
              textAnchor="middle"
              fontSize={6}
              fill={ink(input, context)}
            >
              {text(input, context)}
            </text>
            <rect
              x={outer.x - 7}
              y={outer.y - 5}
              width={14}
              height={10}
              rx={1.5}
              fill="#fff"
              stroke={stroke}
              strokeWidth={0.6}
            />
            <text
              x={outer.x}
              y={outer.y + 2.5}
              textAnchor="middle"
              fontSize={6}
              fill={ink(output, context)}
            >
              {text(output, context)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Rechenrad
// ---------------------------------------------------------------------------

export function CalcWheelField({ item, context }: FieldProps) {
  const cells = cellMap(item.resolved);
  const rings = new Set(
    item.resolved.filter((cell) => /^r\d+s\d+$/u.test(cell.slot)).map((cell) => cell.slot[1]),
  ).size;
  const segments = item.resolved.filter((cell) => /^r0s\d+$/u.test(cell.slot)).length;
  const stroke = resolveColor(context.document.styles.textColor, context.document.setup);

  return (
    <svg className="ab-math ab-wheel" viewBox="0 0 100 100">
      {Array.from({ length: rings }, (_, ring) => (
        <circle
          key={ring}
          cx={50}
          cy={50}
          r={18 + ring * 15}
          fill="none"
          stroke={stroke}
          strokeWidth={0.5}
        />
      ))}
      {Array.from({ length: segments }, (_, segment) => {
        const angle = (segment / Math.max(1, segments)) * Math.PI * 2 - Math.PI / 2;
        return (
          <line
            key={`line-${segment}`}
            x1={50}
            y1={50}
            x2={50 + Math.cos(angle) * (18 + (rings - 1) * 15)}
            y2={50 + Math.sin(angle) * (18 + (rings - 1) * 15)}
            stroke={stroke}
            strokeWidth={0.3}
          />
        );
      })}
      {Array.from({ length: rings }, (_, ring) =>
        Array.from({ length: segments }, (_, segment) => {
          const angle = ((segment + 0.5) / Math.max(1, segments)) * Math.PI * 2 - Math.PI / 2;
          const radius = 11 + ring * 15;
          const cell = cells.get(`r${ring}s${segment}`);
          return (
            <g key={`${ring}-${segment}`}>
              <rect
                data-slot={cell?.slot}
                x={50 + Math.cos(angle) * radius - 5}
                y={50 + Math.sin(angle) * radius - 4}
                width={10}
                height={8}
                fill="transparent"
              />
              <text
                key={`${ring}-${segment}`}
                data-slot={cell?.slot}
                x={50 + Math.cos(angle) * radius}
                y={50 + Math.sin(angle) * radius + 2}
                textAnchor="middle"
                fontSize={5.5}
                fill={ink(cell, context)}
              >
                {text(cell, context)}
              </text>
            </g>
          );
        }),
      )}
      {Array.from({ length: Math.max(0, rings - 1) }, (_, index) => (
        <text
          key={`op-${index}`}
          x={50}
          y={96 - index * 6}
          textAnchor="middle"
          fontSize={6}
          fill={stroke}
        >
          {text(cells.get(`op${index}`), context)}
        </text>
      ))}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Mal-Tabelle mit Summen
// ---------------------------------------------------------------------------

export function MultiplicationGridField({ item, context }: FieldProps) {
  const look = { ...cellLook(item), placeholder: 'none' as const, frameAll: false };
  const cells = cellMap(item.resolved);
  const rows = item.resolved.filter((cell) => /^f\.r\d+$/u.test(cell.slot)).length;
  const cols = item.resolved.filter((cell) => /^f\.c\d+$/u.test(cell.slot)).length;

  return (
    <table className="ab-math ab-table ab-malgrid">
      <tbody>
        <tr>
          <th>·</th>
          {Array.from({ length: cols }, (_, col) => (
            <th key={col}>
              <TaskCell cell={cells.get(`f.c${col}`)} look={look} context={context} />
            </th>
          ))}
          <th className="ab-sum-head">Σ</th>
        </tr>
        {Array.from({ length: rows }, (_, row) => (
          <tr key={row}>
            <th>
              <TaskCell cell={cells.get(`f.r${row}`)} look={look} context={context} />
            </th>
            {Array.from({ length: cols }, (_, col) => (
              <td key={col}>
                <TaskCell cell={cells.get(`c${row}_${col}`)} look={look} context={context} />
              </td>
            ))}
            <td className="ab-sum">
              <TaskCell cell={cells.get(`s.r${row}`)} look={look} context={context} />
            </td>
          </tr>
        ))}
        <tr>
          <th className="ab-sum-head">Σ</th>
          {Array.from({ length: cols }, (_, col) => (
            <td key={col} className="ab-sum">
              <TaskCell cell={cells.get(`s.c${col}`)} look={look} context={context} />
            </td>
          ))}
          <td className="ab-check">
            <TaskCell cell={cells.get('check')} look={look} context={context} />
          </td>
        </tr>
      </tbody>
    </table>
  );
}

// ---------------------------------------------------------------------------
// Geobrett
// ---------------------------------------------------------------------------

export function GeoboardField({ item, context }: FieldProps) {
  const cells = cellMap(item.resolved);
  const pins = Number(cells.get('pins')?.value ?? 5);
  const stroke = resolveColor(context.document.styles.textColor, context.document.setup);
  const solutionColor = resolveColor('solution', context.document.setup);
  const step = 100 / (pins + 1);

  const read = (prefix: string) =>
    item.resolved
      .filter((cell) => new RegExp(`^${prefix}\\d+$`, 'u').test(cell.slot))
      .sort((a, b) => a.slot.localeCompare(b.slot))
      .map((cell) => {
        const [x, y] = String(cell.value).split(',').map(Number);
        return { x: x ?? 0, y: y ?? 0, role: cell.role };
      });

  const band = read('p');
  const mirrored = read('m');
  const point = (value: { x: number; y: number }) => ({
    x: (value.x + 1) * step,
    y: (value.y + 1) * step,
  });
  const path = (points: { x: number; y: number }[]) =>
    points.map((entry) => `${point(entry).x},${point(entry).y}`).join(' ');
  const answer = cells.get('answer');

  return (
    <div className="ab-math ab-geoboard">
      <svg viewBox="0 0 100 100">
        {Array.from({ length: pins }, (_, row) =>
          Array.from({ length: pins }, (_, col) => (
            <circle
              key={`${row}-${col}`}
              cx={(col + 1) * step}
              cy={(row + 1) * step}
              r={1.4}
              fill={stroke}
            />
          )),
        )}
        {band.length > 0 ? (
          <polygon
            points={path(band)}
            fill="rgb(31 95 191 / 18%)"
            stroke="#1f5fbf"
            strokeWidth={0.8}
          />
        ) : null}
        {mirrored.length > 0 && showsSolution(context) ? (
          <polygon
            points={path(mirrored)}
            fill="none"
            stroke={solutionColor}
            strokeWidth={0.8}
            strokeDasharray="2 1.5"
          />
        ) : null}
        {cells.get('axis') && (cells.get('axis')!.role !== 'solution' || showsSolution(context)) ? (
          String(cells.get('axis')!.value) === 'vertical' ? (
            <line
              x1={50}
              y1={2}
              x2={50}
              y2={98}
              stroke={solutionColor}
              strokeWidth={0.5}
              strokeDasharray="3 2"
            />
          ) : (
            <line
              x1={2}
              y1={50}
              x2={98}
              y2={50}
              stroke={solutionColor}
              strokeWidth={0.5}
              strokeDasharray="3 2"
            />
          )
        ) : null}
      </svg>
      {answer ? (
        <p
          data-slot="answer"
          className="ab-geoboard-answer"
          style={{ color: ink(answer, context) }}
        >
          {text(answer, context) || '____'}
        </p>
      ) : null}
      {context.mode === 'digital' ? (
        <div className="ab-clock-inputs">
          {item.resolved
            .filter(
              (cell) =>
                cell.role === 'solution' &&
                cell.slot !== 'answer' &&
                !(item.config.taskType === 'axis' && /^m\d+$/.test(cell.slot)),
            )
            .map((cell, index) => (
              <label key={cell.slot}>
                {cell.slot === 'axis' ? 'Spiegelachse' : `Punkt ${index + 1} (x,y)`}
                <span data-slot={cell.slot} />
              </label>
            ))}
        </div>
      ) : null}
    </div>
  );
}

export const ADVANCED_FIELDS = {
  magicSquare: MagicSquareField,
  operatorWheel: OperatorWheelField,
  calcWheel: CalcWheelField,
  multiplicationGrid: MultiplicationGridField,
  geoboard: GeoboardField,
};
