import type { ReactNode } from 'react';
import type {
  Item,
  SelfCheckItem,
  SolutionImageItem,
  SolutionTextItem,
  WorksheetDocument,
} from '@abgen/model';
import { seedFor } from '@abgen/generators';
import { cssMm } from '../units.js';
import { fontStyle, resolveColor, type RenderContext } from '../context.js';
import { contentScaleOf } from './scale.js';

/**
 * Lösungsfelder und Selbstkontrolle (Phase 6.2 und 6.3). Die Lösung steht im
 * Dokument, erscheint aber nur auf dem Lösungsblatt und im Editor; auf dem
 * Arbeitsblatt bleibt ein Feld zum Hineinschreiben.
 */

function showsSolution(context: RenderContext): boolean {
  return context.mode === 'solution' || context.mode === 'edit';
}

/**
 * „Gleiche Breite pro Seite“ (Anhang C): Alle Textlösungen einer Seite werden
 * so breit wie die breiteste – sonst verrät die Feldbreite die Antwort.
 */
export function equalSolutionWidth(document_: WorksheetDocument, pageIndex: number): number | null {
  const items = (document_.pages[pageIndex]?.items ?? []).filter(
    (item): item is SolutionTextItem => item.type === 'solutionText' && item.equalWidthOnPage,
  );
  if (items.length === 0) return null;
  return Math.max(...items.map((item) => item.width));
}

export function SolutionTextContent({
  item,
  context,
}: {
  item: SolutionTextItem;
  context: RenderContext;
}) {
  const { styles, setup } = context.document;
  // Sichtbare Breite (Rahmen) ÷ eigene Größe: So sind die Lücken einer Seite auch bei
  // unterschiedlicher „Größe“ gleich lang.
  const visible = item.equalWidthOnPage
    ? (equalSolutionWidth(context.document, context.pageIndex) ?? item.width)
    : item.width;
  const width = Math.round((visible / contentScaleOf(item)) * 100) / 100;

  return (
    <div
      className={`ab-field ab-solution-text ab-solution-${item.frame}`}
      style={{
        ...fontStyle(item.font, styles.defaultFont),
        fontSize: `${item.fontSize ?? styles.defaultFontSize}pt`,
        color: resolveColor(styles.textColor, setup),
        width: cssMm(width),
      }}
      data-answer={context.mode === 'edit' ? item.answer : undefined}
    >
      {context.mode === 'edit' && !item.answer.trim() ? (
        // Nur im Editor: was hier noch fehlt.
        <span className="ab-editor-hint">Lösungswort eintragen</span>
      ) : showsSolution(context) ? (
        <span style={{ color: resolveColor('solution', setup) }}>{item.answer}</span>
      ) : (
        <span className="ab-solution-blank" />
      )}
    </div>
  );
}

export function SolutionImageContent({
  item,
  context,
}: {
  item: SolutionImageItem;
  context: RenderContext;
}) {
  const asset = context.document.assets[item.correctAssetId];
  const url = asset ? context.assetUrl?.(item.correctAssetId) : undefined;

  if (item.distractorAssetIds.length === 0) {
    // Ohne falsche Bilder: leerer Rahmen zum Zeichnen, Bild auf dem Lösungsblatt.
    return (
      <div className="ab-field ab-solution-image">
        {showsSolution(context) && url ? (
          <img src={url} alt={asset?.meta.name ?? ''} />
        ) : (
          <span className="ab-solution-blank" />
        )}
        {context.mode === 'edit' && !asset ? (
          <span className="ab-editor-hint">Bild wählen: Alle Einstellungen</span>
        ) : null}
      </div>
    );
  }

  // Mit falschen Bildern: alle gemischt, darunter je ein Ankreuzkästchen.
  const rng = seedFor({
    documentSeed: context.document.seed,
    itemId: item.id,
    reseed: item.reseed ?? 0,
    ...(context.variantIndex === undefined ? {} : { variantIndex: context.variantIndex }),
  });
  const choices = rng
    .shuffle([item.correctAssetId, ...item.distractorAssetIds])
    .filter((id) => context.document.assets[id]);
  const solutionColor = resolveColor('solution', context.document.setup);

  return (
    <div className="ab-field ab-solution-image ab-solution-choices">
      {choices.map((id, index) => {
        const correct = id === item.correctAssetId && showsSolution(context);
        return (
          <figure
            key={`${id}-${index}`}
            className={`ab-solution-image-choice${correct ? ' is-correct' : ''}`}
            style={correct ? { outlineColor: solutionColor } : undefined}
          >
            <img src={context.assetUrl?.(id)} alt={context.document.assets[id]?.meta.name ?? ''} />
            <span
              className="ab-solution-image-box"
              style={correct ? { color: solutionColor } : undefined}
            >
              {correct ? '✗' : ''}
            </span>
          </figure>
        );
      })}
    </div>
  );
}

/** Motive der Selbstkontrolle (Anhang C). */
export const SELF_CHECK_MOTIFS: Record<SelfCheckItem['motif'], string> = {
  snake: 'Schlange',
  car: 'Auto',
  hedgehog: 'Igel',
  rect: 'Streifen',
};

/** Lösungen der verknüpften Felder einsammeln. */
export function linkedAnswers(item: SelfCheckItem, document_: WorksheetDocument): string[] {
  const byId = new Map<string, Item>();
  for (const page of document_.pages) {
    for (const entry of page.items) byId.set(entry.id, entry);
  }
  const answers: string[] = [];
  for (const id of item.linkedItemIds) {
    const linked = byId.get(id);
    if (!linked) continue;
    if (linked.type === 'solutionText') answers.push(linked.answer);
    if (linked.type === 'task' && linked.kind === 'wordProblem') {
      // Textaufgabe: nur das Endergebnis, so wie es gedruckt ist („8 €“).
      const result = linked.resolved.find((cell) => cell.slot === 'result');
      if (result && result.value !== null) answers.push(String(result.value));
    } else if (
      linked.type === 'task' &&
      ['gridPattern', 'readColor', 'sentencePuzzle', 'pictureWrite', 'wordPictureMatch'].includes(
        linked.kind,
      )
    ) {
      // Ausmalen und Kästchen: keine Antwort, die man abhaken könnte.
    } else if (
      linked.type === 'task' &&
      (linked.kind === 'calcLine' || linked.kind === 'discoveryPacket')
    ) {
      // Rechenstrich: nur Ergebnisse – Zwischenschritte gäben einen Weg als den richtigen vor.
      // Entdeckerpäckchen: nur Ergebnisse, nicht Regelsatz und Musterbruch.
      for (const cell of linked.resolved) {
        if (/\.result$/u.test(cell.slot) && cell.value !== null) answers.push(String(cell.value));
      }
    } else if (linked.type === 'task') {
      for (const cell of linked.resolved) {
        if (cell.role === 'solution' && cell.value !== null) answers.push(String(cell.value));
      }
    }
  }
  return answers;
}

/**
 * Selbstkontrolle: zeigt die Lösungen der verknüpften Felder gemischt mit
 * Ablenkern. Die Reihenfolge hängt am Seed des Dokuments, bleibt also nach
 * „Alles neu würfeln“ zu den neuen Lösungen passend.
 */
export function SelfCheckContent({
  item,
  context,
}: {
  item: SelfCheckItem;
  context: RenderContext;
}) {
  const answers = linkedAnswers(item, context.document);
  if (answers.length === 0) {
    // Ohne verknüpfte Lösungen gibt es nichts abzuhaken (auch keine Ablenker).
    return (
      <div className="ab-field ab-selfcheck" data-motif={item.motif}>
        {context.mode === 'edit' ? (
          <span className="ab-editor-hint">
            Mit Aufgaben verknüpfen: Alle Einstellungen → Verknüpfte Felder
          </span>
        ) : null}
      </div>
    );
  }
  const rng = seedFor({
    documentSeed: context.document.seed,
    itemId: item.id,
    reseed: item.reseed,
    ...(context.variantIndex === undefined ? {} : { variantIndex: context.variantIndex }),
  });

  // Ablenker entstehen aus den Lösungen: benachbarte Zahlen oder vertauschte
  // Ziffern – so sehen sie plausibel aus und ändern sich mit den Varianten.
  const distractors: string[] = [];
  for (let index = 0; index < item.distractorCount; index += 1) {
    const source = answers.length > 0 ? answers[rng.int(0, answers.length - 1)]! : '';
    distractors.push(distractorFor(source, rng.int(1, 9)));
  }

  const entries = rng.shuffle([...answers, ...distractors]);
  const solutionColor = resolveColor('solution', context.document.setup);

  return (
    <div className="ab-field ab-selfcheck" data-motif={item.motif}>
      {entries.map((entry, index) => {
        const correct = answers.includes(entry);
        return (
          <span
            key={index}
            className={`ab-selfcheck-entry ab-motif-${item.motif}`}
            style={correct && showsSolution(context) ? { color: solutionColor } : undefined}
          >
            {entry}
          </span>
        );
      })}
    </div>
  );
}

/** Ein plausibler Ablenker zu einer Lösung. */
export function distractorFor(answer: string, offset: number): string {
  const asNumber = Number(answer);
  if (Number.isFinite(asNumber) && answer.trim() !== '') {
    const changed = asNumber + (offset % 2 === 0 ? offset : -offset);
    return String(changed < 0 ? asNumber + offset : changed);
  }
  const shifted = distractorWithUnit(answer, offset);
  if (shifted !== null) return shifted;
  if (answer.length < 2) return `${answer}?`;
  const chars = [...answer];
  const position = offset % (chars.length - 1);
  [chars[position], chars[position + 1]] = [chars[position + 1]!, chars[position]!];
  return chars.join('');
}

/** Uhrzeit, Dauer und Zahlen mit Komma oder Einheit („2,50 €“) plausibel verschieben. */
function distractorWithUnit(answer: string, offset: number): string | null {
  const sign = offset % 2 === 0 ? 1 : -1;
  const time = /^(\d{1,2}):(\d{2}) Uhr$/u.exec(answer);
  if (time) {
    const minutes = Number(time[1]) * 60 + Number(time[2]);
    let changed = minutes + sign * 5 * offset;
    if (changed < 0) changed = minutes + 5 * offset;
    changed %= 1440;
    return `${Math.floor(changed / 60)}:${String(changed % 60).padStart(2, '0')} Uhr`;
  }
  const duration = /^(?:(\d+) h)?\s*(?:(\d+) min)?$/u.exec(answer.trim());
  if (duration && (duration[1] || duration[2])) {
    const minutes = Number(duration[1] ?? 0) * 60 + Number(duration[2] ?? 0);
    let changed = minutes + sign * 5 * offset;
    if (changed <= 0) changed = minutes + 5 * offset;
    if (changed < 60) return `${changed} min`;
    const rest = changed % 60;
    return rest === 0
      ? `${Math.floor(changed / 60)} h`
      : `${Math.floor(changed / 60)} h ${rest} min`;
  }
  const number = /^(\d+)(?:,(\d+))?(\s.*)?$/u.exec(answer);
  if (number) {
    const places = number[2]?.length ?? 0;
    const current = Number(`${number[1]}.${number[2] ?? 0}`);
    const step = places === 0 ? offset : offset / 10;
    let changed = current + sign * step;
    if (changed < 0) changed = current + step;
    const digits = changed.toFixed(places).replace('.', ',');
    return `${digits}${number[3] ?? ''}`;
  }
  return null;
}

export function solutionFieldContent(item: Item, context: RenderContext): ReactNode | null {
  if (item.type === 'solutionText') return <SolutionTextContent item={item} context={context} />;
  if (item.type === 'solutionImage') return <SolutionImageContent item={item} context={context} />;
  if (item.type === 'selfCheck') return <SelfCheckContent item={item} context={context} />;
  return null;
}
