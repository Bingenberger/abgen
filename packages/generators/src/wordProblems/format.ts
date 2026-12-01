import type { ValueFormat } from '@abgen/model';

/** Zahl mit deutschem Komma, höchstens `decimals` Stellen, ohne überflüssige Nullen. */
function plainNumber(value: number, decimals: number): string {
  const rounded = Number(value.toFixed(Math.max(0, decimals)));
  return String(rounded).replace('.', ',');
}

/** Wert so, wie er gedruckt wird („6 €“, „2,50 €“, „15:30 Uhr“, „1 h 15 min“). */
export function formatValue(value: number, format: ValueFormat, decimals: 0 | 1 | 2): string {
  switch (format) {
    case 'euro': {
      const cents = Math.round(value);
      if (cents % 100 === 0) return `${cents / 100} €`;
      return `${(cents / 100).toFixed(2).replace('.', ',')} €`;
    }
    case 'time': {
      const minutes = ((Math.round(value) % 1440) + 1440) % 1440;
      return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')} Uhr`;
    }
    case 'duration': {
      const minutes = Math.round(value);
      if (minutes < 60) return `${minutes} min`;
      const hours = Math.floor(minutes / 60);
      const rest = minutes % 60;
      return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
    }
    default:
      return plainNumber(value, decimals);
  }
}

/** Wert in der Einheit, in der der Zahlenraum gilt (Euro in ganzen Euro). */
export function toPrintedUnit(value: number, format: ValueFormat): number {
  return format === 'euro' ? value / 100 : value;
}
