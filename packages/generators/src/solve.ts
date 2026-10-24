import type { Cell, TaskItem } from '@abgen/model';

/**
 * Lösungen im manuellen Modus ergänzen (Phase 3.2): Wo sich eine Zahl
 * eindeutig aus den anderen ergibt, wird sie berechnet. Zellen, die die
 * Lehrkraft selbst gefüllt hat, bleiben unangetastet.
 */

const numeric = (cell: Cell | undefined): number | null =>
  typeof cell?.value === 'number' ? cell.value : null;

function put(cells: Map<string, Cell>, slot: string, value: number): boolean {
  const existing = cells.get(slot);
  if (existing && existing.value !== null && existing.value !== '') return false;
  cells.set(slot, {
    slot,
    value,
    role: existing?.role ?? 'solution',
    ...(existing?.style ? { style: existing.style } : {}),
  });
  return true;
}

function solveOperations(cells: Map<string, Cell>): boolean {
  let changed = false;
  const rows = new Set(
    [...cells.keys()].filter((slot) => slot.includes('.')).map((slot) => slot.split('.')[0]!),
  );

  for (const row of rows) {
    const a = numeric(cells.get(`${row}.first`));
    const b = numeric(cells.get(`${row}.second`));
    const result = numeric(cells.get(`${row}.result`));
    const operator = cells.get(`${row}.operator`)?.value;
    const remainder = numeric(cells.get(`${row}.remainder`)) ?? 0;

    const compute = (left: number, right: number): number | null => {
      switch (operator) {
        case '+':
          return left + right;
        case '−':
        case '-':
          return left - right;
        case '·':
        case '*':
          return left * right;
        case ':':
        case '÷':
          return right === 0 ? null : Math.floor(left / right);
        default:
          return null;
      }
    };

    if (a !== null && b !== null && result === null) {
      const value = compute(a, b);
      if (value !== null && put(cells, `${row}.result`, value)) changed = true;
      continue;
    }
    if (a !== null && b === null && result !== null) {
      // Zweiter Operand aus Ergebnis und erstem Operanden.
      const value =
        operator === '+'
          ? result - a
          : operator === '−' || operator === '-'
            ? a - result
            : operator === '·' || operator === '*'
              ? result === 0
                ? null
                : a === 0
                  ? null
                  : result / a
              : result === 0
                ? null
                : (a - remainder) / result;
      if (value !== null && Number.isInteger(value) && put(cells, `${row}.second`, value)) {
        changed = true;
      }
      continue;
    }
    if (a === null && b !== null && result !== null) {
      const value =
        operator === '+'
          ? result - b
          : operator === '−' || operator === '-'
            ? result + b
            : operator === '·' || operator === '*'
              ? b === 0
                ? null
                : result / b
              : result * b + remainder;
      if (value !== null && Number.isInteger(value) && put(cells, `${row}.first`, value)) {
        changed = true;
      }
    }
  }
  return changed;
}

function solveNumberWall(cells: Map<string, Cell>, operation: 'add' | 'mul'): boolean {
  let changed = false;
  const slots = [...cells.keys()].filter((slot) => /^r\d+c\d+$/.test(slot));
  const rowCount = new Set(slots.map((slot) => slot.split('c')[0])).size;

  const value = (row: number, col: number) => numeric(cells.get(`r${row}c${col}`));
  const combine = (left: number, right: number) =>
    operation === 'mul' ? left * right : left + right;
  const split = (parent: number, known: number) =>
    operation === 'mul' ? (known === 0 ? null : parent / known) : parent - known;

  for (let row = 0; row < rowCount - 1; row += 1) {
    const columns = rowCount - row;
    for (let col = 0; col < columns - 1; col += 1) {
      const left = value(row, col);
      const right = value(row, col + 1);
      const parent = value(row + 1, col);

      if (left !== null && right !== null && parent === null) {
        if (put(cells, `r${row + 1}c${col}`, combine(left, right))) changed = true;
      } else if (parent !== null && left !== null && right === null) {
        const next = split(parent, left);
        if (next !== null && Number.isInteger(next) && put(cells, `r${row}c${col + 1}`, next)) {
          changed = true;
        }
      } else if (parent !== null && right !== null && left === null) {
        const next = split(parent, right);
        if (next !== null && Number.isInteger(next) && put(cells, `r${row}c${col}`, next)) {
          changed = true;
        }
      }
    }
  }
  return changed;
}

function solveNumberHouse(cells: Map<string, Cell>): boolean {
  let changed = false;
  const roof = numeric(cells.get('roof'));
  const floors = new Set(
    [...cells.keys()].filter((slot) => slot.startsWith('f')).map((slot) => slot.split('.')[0]!),
  );

  for (const floor of floors) {
    const left = numeric(cells.get(`${floor}.left`));
    const right = numeric(cells.get(`${floor}.right`));

    if (roof !== null && left !== null && right === null) {
      if (put(cells, `${floor}.right`, roof - left)) changed = true;
    } else if (roof !== null && right !== null && left === null) {
      if (put(cells, `${floor}.left`, roof - right)) changed = true;
    } else if (roof === null && left !== null && right !== null) {
      if (put(cells, 'roof', left + right)) changed = true;
    }
  }
  return changed;
}

/**
 * Fehlende Zahlen eines Aufgabenfeldes ergänzen, soweit sie eindeutig sind.
 * Wird wiederholt, bis sich nichts mehr ändert (z. B. Mauer von unten nach oben).
 */
export function solveTask(item: TaskItem, cells: readonly Cell[] = item.resolved): Cell[] {
  const map = new Map(cells.map((cell) => [cell.slot, { ...cell }]));
  const operation = 'operation' in item.config && item.config.operation === 'mul' ? 'mul' : 'add';

  for (let pass = 0; pass < 10; pass += 1) {
    let changed = false;
    if (item.kind === 'operations') changed = solveOperations(map) || changed;
    if (item.kind === 'numberWall') changed = solveNumberWall(map, operation) || changed;
    if (item.kind === 'numberHouse') changed = solveNumberHouse(map) || changed;
    if (!changed) break;
  }

  // Reihenfolge der Zellen beibehalten, neue hinten anfügen.
  const order = new Map(cells.map((cell, index) => [cell.slot, index]));
  return [...map.values()].sort(
    (a, b) =>
      (order.get(a.slot) ?? Number.MAX_SAFE_INTEGER) -
      (order.get(b.slot) ?? Number.MAX_SAFE_INTEGER),
  );
}
