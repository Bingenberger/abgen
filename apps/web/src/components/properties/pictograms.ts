import type { PictogramItem } from '@abgen/model';

type PictogramSymbol = PictogramItem['symbol'];

/** Gruppen und Beschriftungen der Piktogramme in der Reihenfolge der Auswahl. */
export const PICTOGRAM_GROUPS: {
  title: string;
  symbols: { value: PictogramSymbol; label: string }[];
}[] = [
  {
    title: 'Arbeitsformen',
    symbols: [
      { value: 'single', label: 'Einzelarbeit' },
      { value: 'partner', label: 'Partnerarbeit' },
      { value: 'group', label: 'Gruppenarbeit' },
      { value: 'circleTime', label: 'Sitzkreis' },
      { value: 'present', label: 'Vortragen' },
      { value: 'quiet', label: 'Leise arbeiten' },
    ],
  },
  {
    title: 'Tätigkeiten',
    symbols: [
      { value: 'read', label: 'Lesen' },
      { value: 'write', label: 'Schreiben' },
      { value: 'paint', label: 'Anmalen' },
      { value: 'cut', label: 'Ausschneiden' },
      { value: 'glue', label: 'Aufkleben' },
      { value: 'listen', label: 'Zuhören' },
      { value: 'speak', label: 'Sprechen' },
      { value: 'think', label: 'Nachdenken' },
      { value: 'check', label: 'Kontrollieren' },
      { value: 'tick', label: 'Ankreuzen' },
      { value: 'underline', label: 'Unterstreichen' },
      { value: 'encircle', label: 'Einkreisen' },
      { value: 'connect', label: 'Verbinden' },
      { value: 'calculate', label: 'Rechnen' },
      { value: 'lay', label: 'Legen' },
      { value: 'point', label: 'Zeigen' },
      { value: 'lookup', label: 'Nachschlagen' },
      { value: 'computer', label: 'Am Gerät' },
    ],
  },
  {
    title: 'Material',
    symbols: [
      { value: 'ruler', label: 'Lineal' },
      { value: 'eraser', label: 'Radiergummi' },
      { value: 'pencils', label: 'Buntstifte' },
      { value: 'notebook', label: 'Heft' },
      { value: 'book', label: 'Buch' },
      { value: 'dictionary', label: 'Wörterbuch' },
      { value: 'abacus', label: 'Rechenrahmen' },
      { value: 'dice', label: 'Würfel' },
      { value: 'counters', label: 'Plättchen' },
      { value: 'tablet', label: 'Tablet' },
      { value: 'headphones', label: 'Kopfhörer' },
    ],
  },
  {
    title: 'Organisation',
    symbols: [
      { value: 'time', label: 'Zeit' },
      { value: 'tip', label: 'Tipp' },
      { value: 'extra', label: 'Zusatzaufgabe' },
      { value: 'homework', label: 'Hausaufgabe' },
    ],
  },
];

const LABELS = new Map(
  PICTOGRAM_GROUPS.flatMap((group) => group.symbols.map((entry) => [entry.value, entry.label])),
);

/** Vorgabe-Beschriftung eines Symbols. */
export function pictogramLabel(symbol: PictogramSymbol): string {
  return LABELS.get(symbol) ?? symbol;
}

/**
 * Ist die Beschriftung eine der Vorgaben (und darf beim Symbolwechsel mitziehen)?
 * Eine geleerte oder eigene Beschriftung bleibt, wie sie ist.
 */
export function isDefaultLabel(label: string | undefined): boolean {
  return label !== undefined && [...LABELS.values()].includes(label);
}
