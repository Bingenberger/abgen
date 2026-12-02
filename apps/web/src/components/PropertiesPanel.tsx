import { useState } from 'react';
import { isRotatable, type Item } from '@abgen/model';
import { contentScaleOf, ITEM_TYPE_LABEL, SCALES_CONTENT } from '@abgen/render';
import { setContentScale } from '../state/contentScale.js';
import { useEditorStore, itemsOnPage } from '../state/editorStore.js';
import { useSelectionStore } from '../state/selectionStore.js';
import { applyRects, toggleLockSelection } from '../state/actions.js';
import { NumberField } from './NumberField.js';

import { hasText, SpellcheckPanel } from './SpellcheckPanel.js';
import { TaskProperties } from './properties/task.js';
import { EffectsSection } from './properties/effects.js';
import { ReadingAids } from './properties/readingAids.js';
import { LetterCloudProperties, WordSearchProperties } from './properties/sprache.js';
import {
  SelfCheckProperties,
  SolutionImageProperties,
  SolutionTextProperties,
} from './properties/solutions.js';
import {
  BoardSection,
  LevelSection,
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

type Tab = 'text' | 'effekte' | 'feld' | 'lage';

const TAB_LABEL: Record<Tab, string> = {
  text: 'Text',
  effekte: 'Effekte',
  feld: 'Feld',
  lage: 'Lage',
};

/**
 * „Alle Einstellungen“ in Reitern: Text · Effekte · Lage für Text und
 * Sprechblase, sonst Feld · Lage. Beim Wählen eines anderen Feldes beginnt die
 * Leiste wieder beim ersten Reiter.
 */
export function PropertiesPanel() {
  const document_ = useEditorStore((state) => state.document);
  const pageIndex = useSelectionStore((state) => state.pageIndex);
  const ids = useSelectionStore((state) => state.ids);
  const items = itemsOnPage(document_, pageIndex).filter((item) => ids.includes(item.id));
  const [chosen, setChosen] = useState<{ key: string; tab: Tab } | null>(null);

  // Ohne Auswahl gibt es nichts einzustellen; Blattangaben stehen im Thema „Seiten“.
  if (items.length === 0) return null;

  const single = items.length === 1 ? items[0]! : null;
  const locked = items.every((item) => item.locked);
  const sameType = items.every((item) => item.type === items[0]!.type);
  const textLike = sameType && (items[0]!.type === 'text' || items[0]!.type === 'bubble');
  const tabs: Tab[] = locked ? ['lage'] : textLike ? ['text', 'effekte', 'lage'] : ['feld', 'lage'];
  const selectionKey = ids.join(',');
  const tab =
    chosen && chosen.key === selectionKey && tabs.includes(chosen.tab) ? chosen.tab : tabs[0]!;
  const texts = items.filter(
    (item): item is Extract<Item, { type: 'text' | 'bubble' }> =>
      item.type === 'text' || item.type === 'bubble',
  );

  return (
    <section className="properties">
      <p className="field-type">
        {single
          ? ITEM_TYPE_LABEL[single.type]
          : `${items.length} Felder${sameType ? ` · ${ITEM_TYPE_LABEL[items[0]!.type]}` : ''}`}
        {locked ? <span className="field-locked"> · gesperrt</span> : null}
      </p>
      <div className="tabs" role="tablist" aria-label="Einstellungen">
        {tabs.map((entry) => (
          <button
            key={entry}
            type="button"
            role="tab"
            id={`settings-tab-${entry}`}
            aria-selected={tab === entry}
            aria-controls={`settings-panel-${entry}`}
            onClick={() => setChosen({ key: selectionKey, tab: entry })}
          >
            {TAB_LABEL[entry]}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`settings-panel-${tab}`}
        aria-labelledby={`settings-tab-${tab}`}
        className="settings-tabpanel"
      >
        {tab === 'text' ? (
          <>
            <TextProperties items={texts} />
            <h3 className="tab-heading">Lesehilfen</h3>
            <ReadingAids items={texts} />
            {single && hasText(single) ? <SpellcheckPanel item={single} /> : null}
          </>
        ) : null}
        {tab === 'effekte' ? <EffectsSection items={texts} /> : null}
        {tab === 'feld' ? (
          <>
            {sameType ? (
              <TypeProperties items={items} />
            ) : (
              <p className="hint">Verschiedene Feldtypen: Einstellungen je Feld einzeln.</p>
            )}
            {single && hasText(single) ? <SpellcheckPanel item={single} /> : null}
          </>
        ) : null}
        {tab === 'lage' ? <PlacementTab items={items} locked={locked} single={single} /> : null}
      </div>
    </section>
  );
}

/** Reiter „Lage“: Position, Größe, Drehung, Sperren, Lerngruppe, Tafelbild. */
function PlacementTab({
  items,
  locked,
  single,
}: {
  items: Item[];
  locked: boolean;
  single: Item | null;
}) {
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
    <>
      <h3 className="tab-heading">Position und Größe</h3>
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
        {items.every((item) => SCALES_CONTENT.has(item.type)) ? (
          <NumberField
            label="Größe"
            unit="%"
            commitOnBlur
            step={5}
            min={25}
            max={400}
            value={common(items.map((item) => Math.round(contentScaleOf(item) * 100)))}
            disabled={locked}
            onChange={(value) => setContentScale(items, value)}
          />
        ) : null}
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={items.every((item) => item.locked)}
          onChange={() => toggleLockSelection()}
        />
        <span>Gesperrt</span>
      </label>
      {!locked && single ? (
        <>
          <h3 className="tab-heading">Lerngruppe</h3>
          <LevelSection items={[single]} />
          <BoardSection items={[single]} />
        </>
      ) : null}
    </>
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
      return <TextProperties items={texts} />;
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
    case 'solutionText': {
      const solutions = items.filter((item) => item.type === 'solutionText');
      return solutions.length === 1 ? (
        <SolutionTextProperties item={solutions[0]!} />
      ) : (
        <p className="hint">Lösungen werden einzeln eingestellt.</p>
      );
    }
    case 'solutionImage': {
      const solutions = items.filter((item) => item.type === 'solutionImage');
      return solutions.length === 1 ? (
        <SolutionImageProperties item={solutions[0]!} />
      ) : (
        <p className="hint">Bilder als Lösung werden einzeln eingestellt.</p>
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
