import { availableFonts, isRotatable, type FontId, type Item } from '@abgen/model';
import { useEditorStore, itemsOnPage } from '../state/editorStore.js';
import { useSelectionStore } from '../state/selectionStore.js';
import { applyRects, setItemProperty, toggleLockSelection } from '../state/actions.js';
import { ITEM_TYPE_LABEL } from '../state/items.js';
import { NumberField } from './NumberField.js';

/** Gemeinsamer Wert einer Eigenschaft oder `null` bei Unterschieden. */
function common<T>(values: T[]): T | null {
  if (values.length === 0) return null;
  const [first] = values;
  return values.every((value) => value === first) ? (first ?? null) : null;
}

/**
 * Eigenschaften-Panel mit den Bereichen „Feld“ (typabhängig) und „Form“
 * (Lage und Größe in mm, 0,1 mm genau) – Phase 1.6.
 */
export function PropertiesPanel() {
  const document_ = useEditorStore((state) => state.document);
  const pageIndex = useSelectionStore((state) => state.pageIndex);
  const ids = useSelectionStore((state) => state.ids);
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

      <fieldset>
        <legend>Feld</legend>
        <p className="field-type">
          {single
            ? ITEM_TYPE_LABEL[single.type]
            : `${items.length} Felder ausgewählt${
                common(items.map((item) => item.type))
                  ? ` (${ITEM_TYPE_LABEL[items[0]!.type]})`
                  : ''
              }`}
        </p>
        <label className="check">
          <input type="checkbox" checked={locked} onChange={() => toggleLockSelection()} />
          <span>Gesperrt</span>
        </label>
        <FontProperties items={items} />
      </fieldset>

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

function FontProperties({ items }: { items: Item[] }) {
  const withFont = items.filter((item) => 'font' in item || 'fontSize' in item);
  if (withFont.length === 0) return null;
  const ids = withFont.map((item) => item.id);
  const fonts = withFont.map((item) => ('font' in item ? item.font?.family : undefined));
  const sizes = withFont.map((item) => ('fontSize' in item ? item.fontSize : undefined));
  const font = common(fonts);
  const size = common(sizes);

  return (
    <>
      <label className="field">
        <span>Schrift</span>
        <select
          value={font ?? ''}
          onChange={(event) =>
            setItemProperty(
              ids,
              'font' as never,
              (event.target.value ? { family: event.target.value as FontId } : undefined) as never,
            )
          }
        >
          <option value="">Dokumentschrift</option>
          {availableFonts().map(({ id, entry }) => (
            <option key={id} value={id}>
              {entry.name}
            </option>
          ))}
        </select>
      </label>
      <NumberField
        label="Schriftgröße"
        unit="pt"
        step={1}
        min={6}
        max={200}
        value={size ?? null}
        onChange={(value) => setItemProperty(ids, 'fontSize' as never, value as never)}
      />
    </>
  );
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
