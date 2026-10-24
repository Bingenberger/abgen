import type { Item } from '@abgen/model';
import type { RenderContext } from '../context.js';

/** Deutsche Bezeichnungen der Feldtypen. */
export const ITEM_TYPE_LABEL: Record<Item['type'], string> = {
  text: 'Text',
  bubble: 'Sprechblase',
  linedText: 'Lineatur',
  table: 'Tabelle',
  numbering: 'Nummerierung',
  image: 'Bild',
  shape: 'Form',
  qr: 'QR-Code',
  chart: 'Diagramm',
  formula: 'Formel',
  grid: 'Karofeld',
  task: 'Aufgabe',
  solutionText: 'Textlösung',
  solutionImage: 'Bildlösung',
  selfCheck: 'Selbstkontrolle',
  wordSearch: 'Wortsuchrätsel',
  letterCloud: 'Schüttelwort',
  audio: 'Vorlesen',
  link: 'Link',
};

/** Feldtypen, die erst in späteren Phasen gezeichnet werden. */
export const PENDING_PHASE: Partial<Record<Item['type'], string>> = {
  task: 'Phase 3',
  chart: 'Phase 8',
  formula: 'Phase 8',
  wordSearch: 'Phase 5',
  letterCloud: 'Phase 5',
  solutionText: 'Phase 6',
  solutionImage: 'Phase 6',
  selfCheck: 'Phase 6',
  qr: 'Phase 7',
  link: 'Phase 7',
  audio: 'Phase 7',
};

/**
 * Platzhalter für Feldtypen, deren Darstellung in einer späteren Phase
 * entsteht. Im Druck bleibt die Fläche leer, im Editor steht der Hinweis.
 */
export function PlaceholderContent({ item, context }: { item: Item; context: RenderContext }) {
  if (context.mode !== 'edit') {
    return <div className="ab-field ab-pending" />;
  }
  return (
    <div className="ab-field ab-pending ab-pending-edit">
      <span>
        {ITEM_TYPE_LABEL[item.type]}
        {PENDING_PHASE[item.type] ? ` · ${PENDING_PHASE[item.type]}` : ''}
      </span>
    </div>
  );
}
