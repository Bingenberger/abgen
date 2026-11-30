import { useState } from 'react';
import type {
  BubbleItem,
  Fill,
  GridItem,
  ImageItem,
  Item,
  LinedTextItem,
  NumberingItem,
  ShapeItem,
  TableItem,
  TextItem,
} from '@abgen/model';
import { availableFonts, type Grade } from '@abgen/model';
import { useEditorStore, itemsOnPage } from '../../state/editorStore.js';
import { useSelectionStore } from '../../state/selectionStore.js';
import {
  gridLabelsToText,
  gridSetLabels,
  tableAddColumn,
  tableAddRow,
  tableDistribute,
  tableMergeCells,
  tableRemoveColumn,
  tableRemoveRow,
  tableSetCellBorders,
  tableSetCellFill,
  tableSplitCell,
} from '../../state/tableActions.js';
import { NumberField } from '../NumberField.js';
import {
  BorderFields,
  Checkbox,
  ColorField,
  common,
  propertySetter,
  Select,
  StrokeFields,
} from './shared.js';
import { SHAPE_KINDS, GRID_DISPLAYS } from '../choices/catalog.js';

/** Schrift und Größe eines Feldes. */
function FontFields({ items }: { items: Item[] }) {
  const set = propertySetter(items);
  const withFont = items.filter((item) => 'font' in item || 'fontSize' in item);
  if (withFont.length === 0) return null;
  const family = common(
    withFont.map((item) => ('font' in item && item.font ? item.font.family : null)),
  );
  const size = common(
    withFont.map((item) => ('fontSize' in item ? (item.fontSize ?? null) : null)),
  );
  return (
    <>
      <Select
        label="Schrift"
        value={family}
        allowEmpty
        emptyLabel="Dokumentschrift"
        options={availableFonts().map(({ id, entry }) => ({ value: id, label: entry.name }))}
        onChange={(value) => set('font' as never, (value ? { family: value } : undefined) as never)}
      />
      <NumberField
        label="Schriftgröße"
        unit="pt"
        step={1}
        min={6}
        max={200}
        value={size}
        onChange={(value) => set('fontSize' as never, value as never)}
      />
    </>
  );
}

/** Text, Sprechblase und Lineatur (Phase 2.1, 2.2, 2.7). */
export function TextProperties({ items }: { items: (TextItem | BubbleItem | LinedTextItem)[] }) {
  const set = propertySetter(items);
  const document_ = useEditorStore((state) => state.document);
  const pageIndex = useSelectionStore((state) => state.pageIndex);
  const first = items[0]!;
  const single = items.length === 1 ? first : null;

  const flowTargets = itemsOnPage(document_, pageIndex).filter(
    (item) => item.type === 'text' && item.id !== first.id,
  );
  // Lineaturen kennen weder Ausrichtung noch Rahmen.
  const textLike = items.filter((item): item is TextItem | BubbleItem => item.type !== 'linedText');
  const setTextLike = propertySetter(textLike);

  return (
    <>
      <FontFields items={items} />

      <div className="grid-two">
        <NumberField
          label="Zeilenabstand"
          unit="%"
          step={10}
          min={80}
          max={400}
          value={common(
            items.map((item) =>
              'lineHeightPercent' in item ? (item.lineHeightPercent ?? null) : null,
            ),
          )}
          onChange={(value) => set('lineHeightPercent' as never, value as never)}
        />
        <NumberField
          label="Innenabstand"
          unit="mm"
          step={0.5}
          min={0}
          max={20}
          value={common(items.map((item) => ('padding' in item ? (item.padding ?? 1) : 1)))}
          onChange={(value) => set('padding' as never, value as never)}
        />
      </div>

      <Checkbox
        label="Höhe folgt dem Inhalt"
        checked={items.every((item) => 'autoHeight' in item && item.autoHeight === true)}
        onChange={(value) => set('autoHeight' as never, value as never)}
      />

      {textLike.length === items.length ? (
        <>
          <Checkbox
            label="Zeilennummern"
            checked={items.every((item) => item.type === 'text' && item.lineNumbers === true)}
            onChange={(value) => setTextLike('lineNumbers' as never, value as never)}
          />
          <Select
            label="Ausrichtung"
            value={common(textLike.map((item) => item.align ?? 'left'))}
            options={[
              { value: 'left', label: 'links' },
              { value: 'center', label: 'zentriert' },
              { value: 'right', label: 'rechts' },
              { value: 'justify', label: 'Blocksatz' },
            ]}
            onChange={(value) => setTextLike('align', (value ?? 'left') as TextItem['align'])}
          />
          <Select
            label="Senkrecht"
            value={common(textLike.map((item) => item.valign ?? 'top'))}
            options={[
              { value: 'top', label: 'oben' },
              { value: 'middle', label: 'mittig' },
              { value: 'bottom', label: 'unten' },
            ]}
            onChange={(value) => setTextLike('valign', (value ?? 'top') as TextItem['valign'])}
          />
          <BorderFields
            border={textLike[0]?.border}
            onChange={(border) => setTextLike('border', border)}
          />
        </>
      ) : null}

      {single && single.type === 'text' ? (
        <Select
          label="Textfluss weiter in"
          value={single.flowTo ?? null}
          allowEmpty
          emptyLabel="kein Folgefeld"
          options={flowTargets.map((item, index) => ({
            value: item.id,
            label: `Textfeld ${index + 1} (${item.x} × ${item.y} mm)`,
          }))}
          onChange={(value) => set('flowTo' as never, value as never)}
        />
      ) : null}

      {single && single.type === 'bubble' ? (
        <>
          <Select
            label="Blase"
            value={single.shape}
            options={[
              { value: 'speech', label: 'Sprechblase' },
              { value: 'thought', label: 'Gedankenwolke' },
            ]}
            onChange={(value) => set('shape' as never, (value ?? 'speech') as never)}
          />
          <div className="grid-two">
            <NumberField
              label="Spitze X"
              unit="mm"
              value={single.tail.x}
              onChange={(value) => set('tail' as never, { ...single.tail, x: value } as never)}
            />
            <NumberField
              label="Spitze Y"
              unit="mm"
              value={single.tail.y}
              onChange={(value) => set('tail' as never, { ...single.tail, y: value } as never)}
            />
          </div>
          <Checkbox
            label="Hintergrund füllen"
            checked={single.fillBackground}
            onChange={(value) => set('fillBackground' as never, value as never)}
          />
        </>
      ) : null}

      {first.type === 'linedText' ? (
        <LineatureProperties items={items.filter((item) => item.type === 'linedText')} />
      ) : null}
    </>
  );
}

/** Schreiblineatur (Phase 2.7). */
function LineatureProperties({ items }: { items: LinedTextItem[] }) {
  const set = propertySetter(items);
  return (
    <>
      <Select
        label="Klassenstufe"
        value={String(common(items.map((item) => item.grade)) ?? '')}
        options={[1, 2, 3, 4].map((grade) => ({ value: String(grade), label: `Klasse ${grade}` }))}
        onChange={(value) => set('grade', (Number(value) || 1) as Grade)}
      />
      <NumberField
        label="Lineaturhöhe"
        unit="%"
        step={10}
        min={100}
        max={300}
        value={common(items.map((item) => item.lineHeightPercent))}
        onChange={(value) => set('lineHeightPercent', value)}
      />
      <Select
        label="Linienverhältnis"
        value={common(items.map((item) => item.ratio))}
        options={[
          { value: 'auto', label: 'automatisch' },
          { value: 'font', label: 'nach Schriftgröße' },
          { value: '1:1:1', label: '1 : 1 : 1' },
          { value: '1:2:1', label: '1 : 2 : 1' },
        ]}
        onChange={(value) => set('ratio', (value ?? 'auto') as LinedTextItem['ratio'])}
      />
      <Checkbox
        label="Hauptzeile hervorheben"
        checked={items.every((item) => item.highlightMainRow)}
        onChange={(value) => set('highlightMainRow', value)}
      />
      <div className="grid-two">
        <ColorField
          label="Hauptzeile"
          value={common(items.map((item) => item.rowFill ?? null))}
          onChange={(value) => set('rowFill', value ?? undefined)}
        />
        <ColorField
          label="Oberband"
          value={common(items.map((item) => item.gapFill ?? null))}
          onChange={(value) => set('gapFill', value ?? undefined)}
        />
      </div>
      <Select
        label="Schreiblernhaus"
        value={common(items.map((item) => item.writingHouse ?? null))}
        allowEmpty
        emptyLabel="ohne"
        options={[
          { value: 'left', label: 'links' },
          { value: 'right', label: 'rechts' },
          { value: 'both', label: 'links und rechts' },
        ]}
        onChange={(value) =>
          set('writingHouse', (value ?? undefined) as LinedTextItem['writingHouse'])
        }
      />
      {items.some((item) => item.writingHouse) ? (
        <Select
          label="Haus-Farbe"
          value={common(items.map((item) => item.writingHouseStyle ?? 'color'))}
          options={[
            { value: 'color', label: 'bunt' },
            { value: 'mono', label: 'schwarz-weiß' },
          ]}
          onChange={(value) => set('writingHouseStyle', value === 'mono' ? 'mono' : undefined)}
        />
      ) : null}
    </>
  );
}

/** Formen (Phase 2.3). */
export function ShapeProperties({ items }: { items: ShapeItem[] }) {
  const set = propertySetter(items);
  const first = items[0]!;
  const fill: Fill = first.fill;

  return (
    <>
      <Select
        label="Form"
        value={common(items.map((item) => item.kind))}
        options={SHAPE_KINDS.map((entry) => ({
          value: entry.kind,
          label: entry.label,
          icon: entry.icon,
        }))}
        presentation="choices"
        onChange={(value) => set('kind', (value ?? 'rect') as ShapeItem['kind'])}
      />

      <StrokeFields
        stroke={first.stroke}
        withCaps={first.kind === 'line' || first.kind === 'arrow' || first.kind === 'arc'}
        onChange={(stroke) => set('stroke', stroke)}
      />

      <Select
        label="Füllung"
        value={fill.kind}
        options={[
          { value: 'none', label: 'ohne' },
          { value: 'solid', label: 'einfarbig' },
          { value: 'pattern', label: 'Muster' },
          { value: 'grid', label: 'Raster' },
        ]}
        onChange={(kind) => {
          if (kind === 'solid') set('fill', { kind: 'solid', color: '#e8ecf4' });
          else if (kind === 'pattern')
            set('fill', { kind: 'pattern', pattern: 'hatch', color: '#1a1a1a' });
          else if (kind === 'grid') set('fill', { kind: 'grid', step: 5, color: '#9aa3b2' });
          else set('fill', { kind: 'none' });
        }}
      />

      {fill.kind === 'solid' ? (
        <ColorField
          label="Füllfarbe"
          value={fill.color}
          allowEmpty={false}
          onChange={(color) => set('fill', { kind: 'solid', color: color ?? '#e8ecf4' })}
        />
      ) : null}

      {fill.kind === 'pattern' ? (
        <>
          <Select
            label="Muster"
            value={fill.pattern}
            options={[
              { value: 'hatch', label: 'Schraffur' },
              { value: 'cross', label: 'Kreuzschraffur' },
              { value: 'dots', label: 'Punkte' },
            ]}
            onChange={(pattern) =>
              set('fill', {
                kind: 'pattern',
                pattern: (pattern ?? 'hatch') as 'hatch' | 'cross' | 'dots',
                color: fill.color,
              })
            }
          />
          <ColorField
            label="Musterfarbe"
            value={fill.color}
            allowEmpty={false}
            onChange={(color) =>
              set('fill', { kind: 'pattern', pattern: fill.pattern, color: color ?? '#1a1a1a' })
            }
          />
        </>
      ) : null}

      {fill.kind === 'grid' ? (
        <NumberField
          label="Rasterweite"
          unit="mm"
          step={0.5}
          min={1}
          max={30}
          value={fill.step}
          onChange={(step) => set('fill', { kind: 'grid', step, color: fill.color })}
        />
      ) : null}

      {first.kind === 'roundRect' ? (
        <NumberField
          label="Eckenradius"
          unit="mm"
          step={0.5}
          min={0}
          max={30}
          value={Number(first.params.radius ?? 3)}
          onChange={(radius) => set('params', { ...first.params, radius })}
        />
      ) : null}

      {first.kind === 'polygon' ? (
        <NumberField
          label="Ecken"
          step={1}
          min={3}
          max={20}
          value={Number(first.params.sides ?? 6)}
          onChange={(sides) => set('params', { ...first.params, sides })}
        />
      ) : null}

      {first.kind === 'star' ? (
        <NumberField
          label="Spitzen"
          step={1}
          min={3}
          max={20}
          value={Number(first.params.points ?? 5)}
          onChange={(points) => set('params', { ...first.params, points })}
        />
      ) : null}

      {first.kind === 'fractionCircle' ? (
        <div className="grid-two">
          <NumberField
            label="Segmente"
            step={1}
            min={2}
            max={50}
            value={Number(first.params.segments ?? 4)}
            onChange={(segments) => set('params', { ...first.params, segments })}
          />
          <NumberField
            label="gefüllt"
            step={1}
            min={0}
            max={50}
            value={Number(first.params.filled ?? 1)}
            onChange={(filled) => set('params', { ...first.params, filled })}
          />
        </div>
      ) : null}
    </>
  );
}

/** Karofeld (Phase 2.8). */
export function GridProperties({ items }: { items: GridItem[] }) {
  const set = propertySetter(items);
  const first = items[0]!;
  const [labels, setLabels] = useState(() => gridLabelsToText(first.cells));

  return (
    <>
      <Select
        label="Darstellung"
        value={common(items.map((item) => item.display))}
        options={GRID_DISPLAYS.map((entry) => ({
          value: entry.display,
          label: entry.label,
          icon: entry.icon,
        }))}
        onChange={(value) => set('display', (value ?? 'squares') as GridItem['display'])}
      />
      <div className="grid-two">
        <NumberField
          label="Kästchenbreite"
          unit="mm"
          step={0.5}
          min={2}
          max={50}
          value={common(items.map((item) => item.cellWidth))}
          onChange={(value) => set('cellWidth', value)}
        />
        <NumberField
          label="Kästchenhöhe"
          unit="mm"
          step={0.5}
          min={2}
          max={50}
          value={common(items.map((item) => item.cellHeight))}
          onChange={(value) => set('cellHeight', value)}
        />
      </div>
      <div className="grid-two">
        <NumberField
          label="Spalten"
          step={1}
          min={1}
          max={60}
          value={common(items.map((item) => item.cols ?? null))}
          onChange={(value) => set('cols', value)}
        />
        <NumberField
          label="Zeilen"
          step={1}
          min={1}
          max={60}
          value={common(items.map((item) => item.rows ?? null))}
          onChange={(value) => set('rows', value)}
        />
      </div>
      <Checkbox
        label="Dicker Außenrand"
        checked={items.every((item) => item.thickBorder === true)}
        onChange={(value) => set('thickBorder', value)}
      />
      <Select
        label="Lösungsstrich"
        value={common(items.map((item) => item.solutionRule ?? 'none'))}
        options={[
          { value: 'none', label: 'ohne' },
          { value: 'single', label: 'einfach' },
          { value: 'double', label: 'doppelt' },
        ]}
        onChange={(value) => set('solutionRule', (value ?? 'none') as GridItem['solutionRule'])}
      />
      <ColorField
        label="Kästchenfarbe"
        value={common(items.map((item) => item.cellColor ?? null))}
        onChange={(value) => set('cellColor', value ?? undefined)}
      />
      <label className="field">
        <span>Schmale Spalten (Komma, Klammer)</span>
        <input
          type="text"
          value={(first.narrowColumns ?? []).join(', ')}
          placeholder="z. B. 2, 5"
          onChange={(event) =>
            set(
              'narrowColumns',
              event.target.value
                .split(',')
                .map((part) => Number.parseInt(part.trim(), 10))
                .filter((value) => Number.isInteger(value) && value >= 0),
            )
          }
        />
      </label>
      <label className="field">
        <span>Zeichen (ein Zeichen je Kästchen, je Zeile)</span>
        <textarea
          rows={3}
          value={labels}
          onChange={(event) => {
            setLabels(event.target.value);
            gridSetLabels(first.id, event.target.value);
          }}
        />
      </label>
      <FontFields items={items} />
    </>
  );
}

/** Tabelle (Phase 2.5). */
export function TableProperties({ items }: { items: TableItem[] }) {
  const set = propertySetter(items);
  const first = items[0]!;
  return (
    <>
      <p className="hint">
        {first.rows.length} Zeilen × {first.cols.length} Spalten
      </p>
      <div className="button-row">
        <button type="button" onClick={() => tableAddRow(first.id)}>
          + Zeile
        </button>
        <button
          type="button"
          onClick={() => tableRemoveRow(first.id)}
          disabled={first.rows.length < 2}
        >
          − Zeile
        </button>
      </div>
      <div className="button-row">
        <button type="button" onClick={() => tableAddColumn(first.id)}>
          + Spalte
        </button>
        <button
          type="button"
          onClick={() => tableRemoveColumn(first.id)}
          disabled={first.cols.length < 2}
        >
          − Spalte
        </button>
      </div>
      <div className="button-row">
        <button type="button" onClick={() => tableDistribute(first.id, 'rows')}>
          Zeilen verteilen
        </button>
        <button type="button" onClick={() => tableDistribute(first.id, 'cols')}>
          Spalten verteilen
        </button>
      </div>
      <NumberField
        label="Innenabstand"
        unit="mm"
        step={0.5}
        min={0}
        max={10}
        value={common(items.map((item) => item.padding))}
        onChange={(value) => set('padding', value)}
      />
      <FontFields items={items} />
      <CellProperties item={first} />
      <p className="hint">
        Zelle anklicken, um sie zu markieren; Doppelklick schreibt Text in die Zelle. Mit Umschalt
        mehrere Zellen markieren.
      </p>
    </>
  );
}

/** Eigenschaften der markierten Zellen (Phase 2.5). */
function CellProperties({ item }: { item: TableItem }) {
  const marked = useSelectionStore((state) => state.cells).filter(
    (cell) => cell.itemId === item.id,
  );
  if (marked.length === 0) return null;
  const cells = marked.map(({ row, col }) => ({ row, col }));
  const first = item.cells[marked[0]!.row]?.[marked[0]!.col];

  return (
    <fieldset>
      <legend>
        {marked.length === 1 ? 'Markierte Zelle' : `${marked.length} markierte Zellen`}
      </legend>
      <ColorField
        label="Hintergrund"
        value={first?.fill ?? null}
        onChange={(fill) => tableSetCellFill(item.id, cells, fill ?? undefined)}
      />
      <div className="button-row">
        <button
          type="button"
          onClick={() =>
            tableSetCellBorders(item.id, cells, ['top', 'right', 'bottom', 'left'], {
              kind: 'line',
              weight: 0.3,
            })
          }
        >
          Rahmen ganz
        </button>
        <button
          type="button"
          onClick={() =>
            tableSetCellBorders(item.id, cells, ['top', 'right', 'bottom', 'left'], undefined)
          }
        >
          Rahmen weg
        </button>
      </div>
      <div className="button-row">
        {(
          [
            ['top', 'oben'],
            ['right', 'rechts'],
            ['bottom', 'unten'],
            ['left', 'links'],
          ] as const
        ).map(([side, label]) => (
          <button
            key={side}
            type="button"
            onClick={() =>
              tableSetCellBorders(item.id, cells, [side], { kind: 'line', weight: 0.5 })
            }
          >
            {label}
          </button>
        ))}
      </div>
      <div className="button-row">
        <button
          type="button"
          disabled={marked.length < 2}
          onClick={() => tableMergeCells(item.id, cells)}
        >
          Zellen verbinden
        </button>
        <button
          type="button"
          disabled={marked.length !== 1 || !first?.span}
          onClick={() => tableSplitCell(item.id, marked[0]!.row, marked[0]!.col)}
        >
          Verbund lösen
        </button>
      </div>
    </fieldset>
  );
}

/** Bild (Phase 2.4). */
export function ImageProperties({ items }: { items: ImageItem[] }) {
  const set = propertySetter(items);
  const document_ = useEditorStore((state) => state.document);
  const first = items[0]!;
  const asset = document_.assets[first.assetId];

  return (
    <>
      {asset ? (
        <dl className="props">
          <dt>Bild</dt>
          <dd>{asset.meta.name}</dd>
          <dt>Lizenz</dt>
          <dd>
            {asset.license.spdx}
            {asset.license.author ? ` · ${asset.license.author}` : ''}
          </dd>
          {asset.meta.widthPx ? (
            <>
              <dt>Größe</dt>
              <dd>
                {asset.meta.widthPx} × {asset.meta.heightPx} px
              </dd>
            </>
          ) : null}
        </dl>
      ) : (
        <p className="hint">Kein Bild hinterlegt.</p>
      )}

      <Select
        label="Darstellung"
        value={common(items.map((item) => item.style))}
        options={[
          { value: 'color', label: 'farbig' },
          { value: 'bw', label: 'Graustufen' },
          { value: 'outline', label: 'Umriss' },
        ]}
        onChange={(value) => set('style', (value ?? 'color') as ImageItem['style'])}
      />
      <NumberField
        label="Deckkraft"
        unit="%"
        step={5}
        min={10}
        max={100}
        value={Math.round((common(items.map((item) => item.opacity)) ?? 1) * 100)}
        onChange={(value) => set('opacity', Math.min(1, Math.max(0.1, value / 100)))}
      />
      <Checkbox
        label="Weiß transparent"
        checked={items.every((item) => item.whiteToTransparent)}
        onChange={(value) => set('whiteToTransparent', value)}
      />
      <div className="grid-two">
        <Checkbox
          label="Waagerecht spiegeln"
          checked={items.every((item) => item.flip.horizontal)}
          onChange={(value) => set('flip', { ...first.flip, horizontal: value })}
        />
        <Checkbox
          label="Senkrecht spiegeln"
          checked={items.every((item) => item.flip.vertical)}
          onChange={(value) => set('flip', { ...first.flip, vertical: value })}
        />
      </div>
      <ColorField
        label="Einfärben"
        value={common(items.map((item) => item.recolor ?? null))}
        onChange={(value) => set('recolor', value ?? undefined)}
      />
      <fieldset className="crop">
        <legend>Zuschnitt in %</legend>
        <div className="grid-two">
          {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
            <NumberField
              key={side}
              label={{ top: 'oben', right: 'rechts', bottom: 'unten', left: 'links' }[side]}
              unit="%"
              step={1}
              min={0}
              max={80}
              value={Math.round(first.crop[side] * 100)}
              onChange={(value) => set('crop', { ...first.crop, [side]: value / 100 })}
            />
          ))}
        </div>
      </fieldset>
      <BorderFields border={first.border} onChange={(border) => set('border', border)} />
    </>
  );
}

/** Nummerierung (Phase 2.6). */
export function NumberingProperties({ items }: { items: NumberingItem[] }) {
  const set = propertySetter(items);
  const first = items[0]!;
  return (
    <>
      <Checkbox
        label="Fortlaufend zählen"
        checked={items.every((item) => item.auto)}
        onChange={(value) => set('auto', value)}
      />
      {first.auto ? (
        <>
          <Select
            label="Darstellung"
            value={common(items.map((item) => item.format ?? 'n.'))}
            options={[
              { value: 'n.', label: '1.' },
              { value: 'n)', label: '1)' },
              { value: '(n)', label: '(1)' },
              { value: 'n', label: '1' },
            ]}
            onChange={(value) => set('format', (value ?? 'n.') as NumberingItem['format'])}
          />
          <NumberField
            label="Beginnt bei"
            step={1}
            min={1}
            max={999}
            value={common(items.map((item) => item.start ?? null))}
            onChange={(value) => set('start', value)}
          />
        </>
      ) : (
        <label className="field">
          <span>Text</span>
          <input
            type="text"
            value={first.value ?? ''}
            onChange={(event) => set('value', event.target.value)}
          />
        </label>
      )}
      <FontFields items={items} />
    </>
  );
}
