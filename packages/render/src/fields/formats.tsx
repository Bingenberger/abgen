import type { CSSProperties } from 'react';
import type { Cell, PictogramItem, TaskItem } from '@abgen/model';
import { formatCents, PLACE_NAMES } from '@abgen/generators';
import { fontStyle, resolveColor, type RenderContext } from '../context.js';
import { cellLook, cellMap, TaskCell } from './task.js';
import { PhonicsPicture } from './phonicsPictures.js';
import { OWN_PATHS } from './pictograms.own.js';
import { TABLER_PATHS } from './pictograms.generated.js';

/**
 * Neue Formate (Phase 8.2): Stellenwerttafel, Rechengeld, Mehrsystemblöcke,
 * Richtig/Falsch, Multiple Choice, Zuordnen, Kreuzworträtsel, Silbenrätsel,
 * Anlauttabelle – dazu die Piktogramme für Arbeitsaufträge.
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

function ink(cell: Cell | undefined, context: RenderContext): string | undefined {
  return cell?.role === 'solution' ? resolveColor('solution', context.document.setup) : undefined;
}

/** Zeilen eines Formats, z. B. `r0`, `r1` … */
function rowsOf(item: TaskItem, prefix = 'r'): string[] {
  return [
    ...new Set(
      item.resolved
        .filter((cell) => cell.slot.startsWith(prefix) && cell.slot.includes('.'))
        .map((cell) => cell.slot.split('.')[0] ?? ''),
    ),
  ].filter(Boolean);
}

// ---------------------------------------------------------------------------
// Stellenwerttafel
// ---------------------------------------------------------------------------

export function PlaceValueTableField({ item, context }: FieldProps) {
  const look = { ...cellLook(item), placeholder: 'none' as const, frameAll: false };
  const cells = cellMap(item.resolved);
  const places = Number(cells.get('places')?.value ?? 3);
  const rows = rowsOf(item);

  return (
    <table className="ab-math ab-table ab-places">
      <tbody>
        <tr>
          <th>Zahl</th>
          {Array.from({ length: places }, (_, index) => (
            <th key={index}>{PLACE_NAMES[places - 1 - index] ?? ''}</th>
          ))}
        </tr>
        {rows.map((row) => (
          <tr key={row}>
            <th>
              <TaskCell cell={cells.get(`${row}.number`)} look={look} context={context} />
            </th>
            {Array.from({ length: places }, (_, index) => (
              <td key={index}>
                <TaskCell
                  cell={cells.get(`${row}.p${places - 1 - index}`)}
                  look={look}
                  context={context}
                />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ---------------------------------------------------------------------------
// Rechengeld
// ---------------------------------------------------------------------------

export function MoneyField({ item, context }: FieldProps) {
  const cells = cellMap(item.resolved);
  const rows = rowsOf(item);

  return (
    <div className="ab-math ab-money">
      {rows.map((row) => {
        const pieces = item.resolved
          .filter((cell) => new RegExp(`^${row}\\.c\\d+$`, 'u').test(cell.slot))
          .sort((a, b) => a.slot.localeCompare(b.slot));
        const amount = cells.get(`${row}.amount`);
        const pay = amount?.role === 'given';
        return (
          <p className="ab-money-row" key={row}>
            <span
              data-slot={!pay ? amount?.slot : undefined}
              className="ab-money-amount"
              style={{ color: ink(amount, context) }}
            >
              {text(amount, context) || '____'}
            </span>
            <span className="ab-money-pieces">
              {pieces.map((piece) =>
                piece.role === 'solution' && !showsSolution(context) ? null : (
                  <span
                    key={piece.slot}
                    className={Number(piece.value) >= 500 ? 'ab-note' : 'ab-coin'}
                    style={{ color: ink(piece, context) }}
                  >
                    {formatCents(Number(piece.value))}
                  </span>
                ),
              )}
            </span>
            {pay && context.mode === 'print' ? <span>Bezahle: ____________________</span> : null}
          </p>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Mehrsystemblöcke
// ---------------------------------------------------------------------------

export function BaseTenField({ item, context }: FieldProps) {
  const cells = cellMap(item.resolved);
  const rows = rowsOf(item);
  const stroke = resolveColor(context.document.styles.textColor, context.document.setup);

  const blocks = (count: number, kind: 'thousands' | 'hundreds' | 'tens' | 'ones') =>
    Array.from({ length: count }, (_, index) => (
      <span key={`${kind}-${index}`} className={`ab-block ab-block-${kind}`} />
    ));

  return (
    <div className="ab-math ab-baseten" style={{ color: stroke }}>
      {rows.map((row) => {
        const number = cells.get(`${row}.number`);
        const visible = (slot: string) => {
          const cell = cells.get(`${row}.${slot}`);
          if (!cell) return 0;
          if (cell.role === 'solution' && !showsSolution(context)) return 0;
          return Number(cell.value);
        };
        return (
          <p className="ab-baseten-row" key={row}>
            <span className="ab-baseten-blocks">
              {blocks(visible('thousands'), 'thousands')}
              {blocks(visible('hundreds'), 'hundreds')}
              {blocks(visible('tens'), 'tens')}
              {blocks(visible('ones'), 'ones')}
            </span>
            <span data-slot={number?.slot} style={{ color: ink(number, context) }}>
              {text(number, context) || '____'}
            </span>
          </p>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Richtig/Falsch und Multiple Choice
// ---------------------------------------------------------------------------

export function TrueFalseField({ item, context }: FieldProps) {
  const cells = cellMap(item.resolved);
  const rows = rowsOf(item);

  return (
    <div className="ab-math ab-truefalse">
      {rows.map((row) => {
        const answer = cells.get(`${row}.answer`);
        const shown = text(answer, context);
        return (
          <p className="ab-truefalse-row" key={row}>
            <span>{text(cells.get(`${row}.text`), context)}</span>
            <span data-slot={answer?.slot} className="ab-choice-boxes">
              <span className={shown === 'richtig' ? 'ab-box is-marked' : 'ab-box'}>
                {shown === 'richtig' ? '✓' : ''}
              </span>
              <span className="ab-choice-label">richtig</span>
              <span className={shown === 'falsch' ? 'ab-box is-marked' : 'ab-box'}>
                {shown === 'falsch' ? '✓' : ''}
              </span>
              <span className="ab-choice-label">falsch</span>
            </span>
          </p>
        );
      })}
    </div>
  );
}

export function MultipleChoiceField({ item, context }: FieldProps) {
  const cells = cellMap(item.resolved);
  const rows = rowsOf(item);

  return (
    <div className="ab-math ab-choice">
      {rows.map((row) => {
        const answer = text(cells.get(`${row}.answer`), context);
        const options = item.resolved
          .filter((cell) => new RegExp(`^${row}\\.o\\d+$`, 'u').test(cell.slot))
          .sort((a, b) => a.slot.localeCompare(b.slot));
        return (
          <p className="ab-choice-row" key={row}>
            <span className="ab-choice-question">{text(cells.get(`${row}.text`), context)}</span>
            {options.map((option) => {
              const marked = answer !== '' && String(option.value) === answer;
              return (
                <span className="ab-choice-option" key={option.slot}>
                  <span className={marked ? 'ab-box is-marked' : 'ab-box'}>
                    {marked ? '✓' : ''}
                  </span>
                  {String(option.value)}
                </span>
              );
            })}
          </p>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Zuordnen per Linie
// ---------------------------------------------------------------------------

export function MatchingField({ item, context }: FieldProps) {
  const left = item.resolved
    .filter((cell) => /^l\d+$/u.test(cell.slot))
    .sort((a, b) => Number(a.slot.slice(1)) - Number(b.slot.slice(1)));
  const right = item.resolved
    .filter((cell) => /^r\d+$/u.test(cell.slot))
    .sort((a, b) => Number(a.slot.slice(1)) - Number(b.slot.slice(1)));
  const matches = item.resolved.filter((cell) => cell.slot.startsWith('match'));
  const solutionColor = resolveColor('solution', context.document.setup);
  const rowHeight = 100 / Math.max(1, Math.max(left.length, right.length));

  return (
    <div className="ab-math ab-matching">
      <ul className="ab-matching-side">
        {left.map((cell) => (
          <li key={cell.slot}>{String(cell.value)}</li>
        ))}
      </ul>
      <svg className="ab-matching-lines" viewBox="0 0 100 100" preserveAspectRatio="none">
        {showsSolution(context)
          ? matches.map((match) => {
              const from = Number(match.slot.replace('match', ''));
              const to = Number(match.value);
              return (
                <line
                  key={match.slot}
                  x1={2}
                  y1={rowHeight * (from + 0.5)}
                  x2={98}
                  y2={rowHeight * (to + 0.5)}
                  className="ab-solution-stroke"
                  stroke={solutionColor}
                  strokeWidth={0.8}
                  vectorEffect="non-scaling-stroke"
                />
              );
            })
          : null}
      </svg>
      <ul className="ab-matching-side">
        {right.map((cell) => (
          <li key={cell.slot}>{String(cell.value)}</li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Kreuzworträtsel
// ---------------------------------------------------------------------------

export function CrosswordField({ item, context }: FieldProps) {
  const cells = cellMap(item.resolved);
  // Nur der benutzte Teil des Gitters: so bleibt Platz für die Hinweise.
  const used = item.resolved
    .map((cell) => /^c(\d+)_(\d+)$/u.exec(cell.slot))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => ({ row: Number(match[1]), col: Number(match[2]) }));
  const rows = used.map((cell) => cell.row);
  const cols = used.map((cell) => cell.col);
  const top = used.length ? Math.min(...rows) : 0;
  const left = used.length ? Math.min(...cols) : 0;
  const height = used.length ? Math.max(...rows) - top + 1 : 1;
  const width = used.length ? Math.max(...cols) - left + 1 : 1;

  // Hinweise: „waagerecht: …“ / „senkrecht: …“ (so speichert sie der Generator).
  const clues = item.resolved
    .filter((cell) => /^q\d+$/u.test(cell.slot))
    .sort((a, b) => Number(a.slot.slice(1)) - Number(b.slot.slice(1)))
    .map((cell) => {
      const raw = String(cell.value ?? '');
      const match = /^(waagerecht|senkrecht):\s*(.*)$/su.exec(raw);
      // Ohne Richtungsangabe (z. B. von Hand geändert) bleibt der Text erhalten.
      return {
        number: cell.slot.slice(1),
        across: match?.[1] !== 'senkrecht',
        clue: (match ? (match[2] ?? '') : raw).trim(),
      };
    });
  const group = (across: boolean, title: string) => {
    const list = clues.filter((clue) => clue.across === across);
    if (!list.length) return null;
    return (
      <div className="ab-crossword-group">
        <p className="ab-crossword-heading">{title}</p>
        <ul className="ab-crossword-clues">
          {list.map((clue) => (
            <li key={clue.number}>
              <span className="ab-crossword-clue-number">{clue.number}</span>
              {clue.clue ? (
                <span>{clue.clue}</span>
              ) : (
                <span
                  className="ab-write-line"
                  data-ab-straight=""
                  aria-label="Hinweis selbst schreiben"
                />
              )}
            </li>
          ))}
        </ul>
      </div>
    );
  };

  return (
    <div className="ab-math ab-crossword">
      <div
        className="ab-crossword-grid"
        style={
          {
            gridTemplateColumns: `repeat(${width}, 1fr)`,
            '--ab-cols': width,
            '--ab-rows': height,
          } as CSSProperties
        }
      >
        {Array.from({ length: width * height }, (_, index) => {
          const row = top + Math.floor(index / width);
          const col = left + (index % width);
          const letter = cells.get(`c${row}_${col}`);
          const number = cells.get(`n${row}_${col}`);
          if (!letter) return <span key={index} className="ab-crossword-cell is-empty" />;
          return (
            <span key={index} data-slot={letter.slot} className="ab-crossword-cell">
              {number ? <span className="ab-crossword-number">{String(number.value)}</span> : null}
              <span style={{ color: ink(letter, context) }}>{text(letter, context)}</span>
            </span>
          );
        })}
      </div>
      <div className="ab-crossword-list">
        {group(true, 'Waagerecht')}
        {group(false, 'Senkrecht')}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Silbenrätsel
// ---------------------------------------------------------------------------

export function SyllablePuzzleField({ item, context }: FieldProps) {
  const syllables = item.resolved
    .filter((cell) => /^s\d+$/u.test(cell.slot))
    .sort((a, b) => Number(a.slot.slice(1)) - Number(b.slot.slice(1)));
  const words = item.resolved
    .filter((cell) => /^w\d+$/u.test(cell.slot))
    .sort((a, b) => Number(a.slot.slice(1)) - Number(b.slot.slice(1)));

  return (
    <div className="ab-math ab-syllables">
      <p className="ab-syllable-cards">
        {syllables.map((cell) => (
          <span className="ab-syllable-card" key={cell.slot}>
            {String(cell.value)}
          </span>
        ))}
      </p>
      <ol className="ab-syllable-words">
        {words.map((cell) => (
          <li data-slot={cell.slot} key={cell.slot} style={{ color: ink(cell, context) }}>
            {text(cell, context) || ' '}
          </li>
        ))}
      </ol>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Anlauttabelle
// ---------------------------------------------------------------------------

export function PhonicsTableField({ item, context }: FieldProps) {
  const cells = cellMap(item.resolved);
  const cols = Number(cells.get('cols')?.value ?? 6);
  const entries = item.resolved.filter((cell) => cell.slot.endsWith('.letter'));

  return (
    <div className="ab-math ab-phonics" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
      {entries.map((entry) => {
        const index = entry.slot.split('.')[0]!;
        return (
          <span className="ab-phonics-cell" key={entry.slot}>
            <strong>
              {String(entry.value)} {String(entry.value).toLocaleLowerCase('de-DE')}
            </strong>
            <PhonicsPicture word={String(cells.get(`${index}.word`)?.value ?? '')} />
            <span>{text(cells.get(`${index}.word`), context)}</span>
            {entry.value === 'Ch' ? <small>ch am Wortende</small> : null}
          </span>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Piktogramme für Arbeitsaufträge
// ---------------------------------------------------------------------------

/** Alle Piktogramme: Tabler-Symbole und eigene Zeichnungen (Raster 24 × 24). */
export const PICTOGRAM_PATHS: Record<PictogramItem['symbol'], string> = {
  ...TABLER_PATHS,
  ...OWN_PATHS,
};

/** Kachel: Eckenradius 22 %, Symbol rundum 15 % Abstand (Raster 24). */
const TILE_RADIUS = 5.28;
const TILE_INSET = 3.6;
const TILE_SCALE = 0.7;

export function PictogramContent({
  item,
  context,
}: {
  item: PictogramItem;
  context: RenderContext;
}) {
  const { styles, setup } = context.document;
  const color = resolveColor(item.color ?? styles.textColor, setup);
  // Das Symbol bleibt im handgezeichneten Stil exakt: krumm würden Würfel oder
  // Rechenrahmen unleserlich.
  const path = (
    <path
      d={PICTOGRAM_PATHS[item.symbol]}
      fill="none"
      stroke={color}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      data-ab-exact=""
    />
  );

  return (
    <div
      className="ab-field ab-pictogram"
      style={{ ...fontStyle(undefined, styles.defaultFont), color }}
      data-symbol={item.symbol}
    >
      <svg viewBox="0 0 24 24" role="img" aria-label={item.label ?? item.symbol}>
        {item.background ? (
          <>
            {/* Kachel im Symbolraster: bleibt quadratisch und druckt immer mit. */}
            <rect
              className="ab-pictogram-tile"
              width="24"
              height="24"
              rx={TILE_RADIUS}
              fill={resolveColor(item.background, setup)}
              data-ab-exact=""
            />
            <g transform={`translate(${TILE_INSET} ${TILE_INSET}) scale(${TILE_SCALE})`}>{path}</g>
          </>
        ) : (
          path
        )}
      </svg>
      {item.label ? <span className="ab-pictogram-label">{item.label}</span> : null}
    </div>
  );
}

export const FORMAT_FIELDS = {
  placeValueTable: PlaceValueTableField,
  money: MoneyField,
  baseTenBlocks: BaseTenField,
  trueFalse: TrueFalseField,
  multipleChoice: MultipleChoiceField,
  matching: MatchingField,
  crossword: CrosswordField,
  syllablePuzzle: SyllablePuzzleField,
  phonicsTable: PhonicsTableField,
};
