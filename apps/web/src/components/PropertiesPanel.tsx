import { lazy, Suspense } from 'react';
import type { Editor } from '@tiptap/core';
import { isRotatable, type Item } from '@abgen/model';
import { ITEM_TYPE_LABEL } from '@abgen/render';
import { useEditorStore, itemsOnPage } from '../state/editorStore.js';
import { useSelectionStore } from '../state/selectionStore.js';
import { applyRects, toggleLockSelection } from '../state/actions.js';
import { NumberField } from './NumberField.js';

import { hasText, SpellcheckPanel } from './SpellcheckPanel.js';
import { TaskProperties } from './properties/task.js';
import { EffectsSection } from './properties/effects.js';
import { LetterCloudProperties, WordSearchProperties } from './properties/sprache.js';
import { SelfCheckProperties, SolutionTextProperties } from './properties/solutions.js';
import {
  AudioProperties,
  BoardSection,
  DifferentiationSection,
  LinkProperties,
  PictogramProperties,
  QrProperties,
} from './properties/media.js';
import { ChartProperties, FormulaProperties } from './properties/chart.js';
import {
  GridProperties,
  ImageProperties,
  NumberingProperties,
  ShapeProperties,
  TableProperties,
  LineatureProperties,
  TextProperties,
} from './properties/fields.js';
import { common } from './properties/shared.js';

const TextTools = lazy(() =>
  import('./TextTools.js').then((module) => ({ default: module.TextTools })),
);

export interface PropertiesPanelProps {
  /** Laufender Texteditor (Phase 2.1); seine Werkzeuge erscheinen im Panel. */
  textEditor?: unknown;
}

/**
 * Eigenschaften-Panel mit den Bereichen „Feld“ (typabhängig) und „Form“
 * (Lage und Größe in mm, 0,1 mm genau) – Phase 1.6, erweitert in Phase 2.
 */
export function PropertiesPanel({ textEditor }: PropertiesPanelProps) {
  const document_ = useEditorStore((state) => state.document);
  const pageIndex = useSelectionStore((state) => state.pageIndex);
  const ids = useSelectionStore((state) => state.ids);
  const editingId = useSelectionStore((state) => state.editingId);
  const items = itemsOnPage(document_, pageIndex).filter((item) => ids.includes(item.id));

  if (items.length === 0) {
    return (
      <section className="properties">
        <h2>Eigenschaften</h2>
        <p className="hint">Kein Feld ausgewählt.</p>
        <DocumentProperties />
      </section>
    );
  }

  const single = items.length === 1 ? items[0]! : null;
  const locked = items.every((item) => item.locked);
  const sameType = items.every((item) => item.type === items[0]!.type);
  const set = (patch: Partial<Record<'x' | 'y' | 'width' | 'height', number>>) => {
    applyRects(
      items.map((item) => ({
        id: item.id,
        rect: {
          x: patch.x ?? item.x,
          y: patch.y ?? item.y,
          width: patch.width ?? item.width,
          height: patch.height ?? item.height,
        },
      })),
      'Form ändern',
    );
  };

  return (
    <section className="properties">
      <h2>Eigenschaften</h2>

      {editingId && single && textEditor ? (
        <fieldset>
          <legend>Text</legend>
          <Suspense fallback={<p className="hint">Textwerkzeuge werden geladen …</p>}>
            <TextTools editor={textEditor as Editor} />
          </Suspense>
        </fieldset>
      ) : null}

      <fieldset>
        <legend>Feld</legend>
        <p className="field-type">
          {single
            ? ITEM_TYPE_LABEL[single.type]
            : `${items.length} Felder${sameType ? ` · ${ITEM_TYPE_LABEL[items[0]!.type]}` : ''}`}
        </p>
        <label className="check">
          <input type="checkbox" checked={locked} onChange={() => toggleLockSelection()} />
          <span>Gesperrt</span>
        </label>
        {!locked && sameType ? <TypeProperties items={items} /> : null}
        {!locked && single ? <DifferentiationSection items={[single]} /> : null}
      </fieldset>

      {!locked && single ? <BoardSection items={[single]} /> : null}

      {single && hasText(single) ? <SpellcheckPanel item={single} /> : null}

      <fieldset>
        <legend>Form</legend>
        <div className="grid-two">
          <NumberField
            label="X"
            unit="mm"
            value={common(items.map((item) => item.x))}
            disabled={locked}
            onChange={(value) => set({ x: value })}
          />
          <NumberField
            label="Y"
            unit="mm"
            value={common(items.map((item) => item.y))}
            disabled={locked}
            onChange={(value) => set({ y: value })}
          />
          <NumberField
            label="Breite"
            unit="mm"
            min={3}
            value={common(items.map((item) => item.width))}
            disabled={locked}
            onChange={(value) => set({ width: value })}
          />
          <NumberField
            label="Höhe"
            unit="mm"
            min={3}
            value={common(items.map((item) => item.height))}
            disabled={locked}
            onChange={(value) => set({ height: value })}
          />
          <NumberField
            label="Drehung"
            unit="°"
            step={1}
            value={common(items.map((item) => item.rotation))}
            disabled={locked || !items.every((item) => isRotatable(item))}
            onChange={(value) =>
              applyRects(
                items.map((item) => ({ id: item.id, rotation: value })),
                'Drehen',
              )
            }
          />
        </div>
      </fieldset>
    </section>
  );
}

/** Typabhängige Eigenschaften (Phase 2). */
function TypeProperties({ items }: { items: Item[] }) {
  const type = items[0]!.type;
  switch (type) {
    case 'linedText':
      return <LineatureProperties items={items.filter((item) => item.type === 'linedText')} />;
    case 'text':
    case 'bubble': {
      const texts = items.filter((item) => item.type === 'text' || item.type === 'bubble');
      return (
        <>
          <TextProperties items={texts} />
          <EffectsSection items={texts} />
        </>
      );
    }
    case 'wordSearch': {
      const puzzles = items.filter((item) => item.type === 'wordSearch');
      return puzzles.length === 1 ? (
        <WordSearchProperties item={puzzles[0]!} />
      ) : (
        <p className="hint">Rätsel werden einzeln eingestellt.</p>
      );
    }
    case 'pictogram': {
      const pictograms = items.filter((item) => item.type === 'pictogram');
      return pictograms.length === 1 ? (
        <PictogramProperties item={pictograms[0]!} />
      ) : (
        <p className="hint">Piktogramme werden einzeln eingestellt.</p>
      );
    }
    case 'chart': {
      const charts = items.filter((item) => item.type === 'chart');
      return charts.length === 1 ? (
        <ChartProperties item={charts[0]!} />
      ) : (
        <p className="hint">Diagramme werden einzeln eingestellt.</p>
      );
    }
    case 'formula': {
      const formulas = items.filter((item) => item.type === 'formula');
      return formulas.length === 1 ? (
        <FormulaProperties item={formulas[0]!} />
      ) : (
        <p className="hint">Formeln werden einzeln eingestellt.</p>
      );
    }
    case 'qr': {
      const codes = items.filter((item) => item.type === 'qr');
      return codes.length === 1 ? (
        <QrProperties item={codes[0]!} />
      ) : (
        <p className="hint">QR-Codes werden einzeln eingestellt.</p>
      );
    }
    case 'link': {
      const links = items.filter((item) => item.type === 'link');
      return links.length === 1 ? (
        <LinkProperties item={links[0]!} />
      ) : (
        <p className="hint">Links werden einzeln eingestellt.</p>
      );
    }
    case 'audio': {
      const sounds = items.filter((item) => item.type === 'audio');
      return sounds.length === 1 ? (
        <AudioProperties item={sounds[0]!} />
      ) : (
        <p className="hint">Vorlese-Felder werden einzeln eingestellt.</p>
      );
    }
    case 'solutionText': {
      const solutions = items.filter((item) => item.type === 'solutionText');
      return solutions.length === 1 ? (
        <SolutionTextProperties item={solutions[0]!} />
      ) : (
        <p className="hint">Lösungen werden einzeln eingestellt.</p>
      );
    }
    case 'selfCheck': {
      const checks = items.filter((item) => item.type === 'selfCheck');
      return checks.length === 1 ? (
        <SelfCheckProperties item={checks[0]!} />
      ) : (
        <p className="hint">Die Selbstkontrolle wird einzeln eingestellt.</p>
      );
    }
    case 'letterCloud': {
      const clouds = items.filter((item) => item.type === 'letterCloud');
      return clouds.length === 1 ? (
        <LetterCloudProperties item={clouds[0]!} />
      ) : (
        <p className="hint">Schüttelwörter werden einzeln eingestellt.</p>
      );
    }
    case 'shape':
      return <ShapeProperties items={items.filter((item) => item.type === 'shape')} />;
    case 'grid':
      return <GridProperties items={items.filter((item) => item.type === 'grid')} />;
    case 'table':
      return <TableProperties items={items.filter((item) => item.type === 'table')} />;
    case 'image':
      return <ImageProperties items={items.filter((item) => item.type === 'image')} />;
    case 'numbering':
      return <NumberingProperties items={items.filter((item) => item.type === 'numbering')} />;
    case 'task': {
      const tasks = items.filter((item) => item.type === 'task');
      return tasks.length === 1 ? (
        <TaskProperties item={tasks[0]!} />
      ) : (
        <p className="hint">Aufgaben werden einzeln eingestellt.</p>
      );
    }
    default:
      return (
        <p className="hint">Für diesen Feldtyp folgen die Einstellungen in einer späteren Phase.</p>
      );
  }
}

function DocumentProperties() {
  const document_ = useEditorStore((state) => state.document);
  return (
    <dl className="props">
      <dt>Blatt</dt>
      <dd>
        {document_.setup.size.width} × {document_.setup.size.height} mm (
        {document_.setup.orientation === 'portrait' ? 'Hochformat' : 'Querformat'})
      </dd>
      <dt>Ränder</dt>
      <dd>
        oben {document_.setup.margins.top} · rechts {document_.setup.margins.right} · unten{' '}
        {document_.setup.margins.bottom} · links {document_.setup.margins.left} mm
      </dd>
      <dt>Seiten</dt>
      <dd>{document_.pages.length}</dd>
      <dt>Seed</dt>
      <dd>{document_.seed}</dd>
    </dl>
  );
}
