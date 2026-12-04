import type { ReactElement } from 'react';
import {
  TextAlignCenterIcon,
  TextAlignJustifyIcon,
  TextAlignLeftIcon,
  TextAlignRightIcon,
} from '@phosphor-icons/react';
import { allTextHas, textColor } from '../../text/wholeText.js';
import { setWholeTextMark } from '../../state/actions.js';
import { useEffect, useState } from 'react';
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
import { availableFonts, LINEATURE_STYLE, rowGapOf, type Grade } from '@abgen/model';
import { useEditorStore, itemsOnPage } from '../../state/editorStore.js';
import { useSelectionStore } from '../../state/selectionStore.js';
import {
  gridLabelsToText,
  normalizeGridText,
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
import { useImageEditStore } from '../../state/imageEditStore.js';

/** Schrift und Größe eines Feldes. */
function FontFields({ items, always = false }: { items: Item[]; always?: boolean }) {
  const set = propertySetter(items);
  // Textfelder haben immer eine Schrift, auch wenn noch keine eigene gesetzt ist.
  const withFont = always ? items : items.filter((item) => 'font' in item || 'fontSize' in item);
  const family = common(
    withFont.map((item) => ('font' in item && item.font ? item.font.family : null)),
  );
  // Ohne eigene Größe gilt die Dokumentschriftgröße – die zeigen wir an.
  const fallback = useEditorStore((state) => state.document.styles.defaultFontSize);
  const size = common(
    withFont.map((item) =>
      'fontSize' in item ? (item.fontSize ?? fallback) : always ? fallback : null,
    ),
  );
  if (withFont.length === 0) return null;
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

/** Farben für den ganzen Text (wie in der Textleiste). */
const TEXT_COLORS = ['#1a1a1a', '#c0392b', '#1f5fbf', '#2b9e63', '#8e44ad', '#e0a500'];

const ALIGN_OPTIONS: { value: TextItem['align']; label: string; icon: ReactElement }[] = [
  { value: 'left', label: 'links', icon: <TextAlignLeftIcon size={18} /> },
  { value: 'center', label: 'zentriert', icon: <TextAlignCenterIcon size={18} /> },
  { value: 'right', label: 'rechts', icon: <TextAlignRightIcon size={18} /> },
  { value: 'justify', label: 'Blocksatz', icon: <TextAlignJustifyIcon size={18} /> },
];

/** Schrift kompakt: Schrift, Größe, Fett/Kursiv/Unterstrichen, Ausrichtung, Farbe. */
function TextFormatting({ items }: { items: (TextItem | BubbleItem)[] }) {
  const set = propertySetter(items);
  const ids = items.map((item) => item.id);
  const has = (type: 'bold' | 'italic' | 'underline') =>
    items.every((item) => allTextHas(item.content, type));
  const align = common(items.map((item) => item.align ?? 'left'));
  const colors = new Set(items.map((item) => textColor(item.content)));
  const color = colors.size === 1 ? [...colors][0]! : null;
  const toggle = (type: 'bold' | 'italic' | 'underline', label: string, glyph: ReactElement) => (
    <button
      type="button"
      className="format-toggle"
      aria-pressed={has(type)}
      aria-label={`${label} (ganzer Text)`}
      title={`${label} (ganzer Text)`}
      onClick={() => setWholeTextMark(ids, { type }, !has(type))}
    >
      {glyph}
    </button>
  );

  return (
    <div className="text-formatting">
      <div className="font-row">
        <FontFields items={items} always />
      </div>
      <div className="format-row">
        {toggle('bold', 'Fett', <strong>F</strong>)}
        {toggle('italic', 'Kursiv', <em>K</em>)}
        {toggle('underline', 'Unterstrichen', <u>U</u>)}
        <div className="format-group" role="radiogroup" aria-label="Ausrichtung">
          {ALIGN_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              className="format-toggle"
              data-choice-value={option.value}
              aria-checked={align === option.value}
              aria-label={option.label}
              title={option.label}
              onClick={() => set('align' as never, option.value as never)}
            >
              {option.icon}
            </button>
          ))}
        </div>
      </div>
      <div className="format-row" role="radiogroup" aria-label="Textfarbe">
        {TEXT_COLORS.map((entry) => (
          <button
            key={entry}
            type="button"
            role="radio"
            className="color-swatch"
            style={{ background: entry }}
            data-choice-value={entry}
            aria-checked={color === entry}
            aria-label={`Textfarbe ${entry}`}
            onClick={() => setWholeTextMark(ids, { type: 'color', attrs: { color: entry } }, true)}
          />
        ))}
        <button
          type="button"
          className="format-reset"
          onClick={() =>
            setWholeTextMark(ids, { type: 'color', attrs: { color: '#1a1a1a' } }, false)
          }
        >
          Farbe zurücksetzen
        </button>
      </div>
      <p className="hint">Einzelne Wörter formatierst du beim Schreiben mit der Textleiste.</p>
    </div>
  );
}

/** Text und Sprechblase (Phase 2.1, 2.2). */
export function TextProperties({ items }: { items: (TextItem | BubbleItem)[] }) {
  const set = propertySetter(items);
  const document_ = useEditorStore((state) => state.document);
  const pageIndex = useSelectionStore((state) => state.pageIndex);
  const first = items[0]!;
  const single = items.length === 1 ? first : null;

  const flowTargets = itemsOnPage(document_, pageIndex).filter(
    (item) => item.type === 'text' && item.id !== first.id,
  );
  const textLike = items;
  const setTextLike = propertySetter(textLike);

  return (
    <>
      <TextFormatting items={items} />

      <h3 className="tab-heading">Abstände</h3>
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
    </>
  );
}

/** Schreiblineatur (Phase 2.7) – nur Linien; Text darauf ist ein eigenes Textfeld. */
export function LineatureProperties({ items }: { items: LinedTextItem[] }) {
  const set = propertySetter(items);
  // Schreiblernhaus und Linienverhältnis gibt es nur mit Ober- und Unterband (Klasse 1/2).
  const fourLines = items.every((item) => item.grade <= 2);
  const hasBand = items.every((item) => item.grade <= 3);
  const backdrop = common(items.map((item) => item.backdrop ?? null));
  const hasBackdrop = items.every((item) => item.backdrop);
  return (
    <>
      <Select
        label="Klassenstufe"
        value={String(common(items.map((item) => item.grade)) ?? '')}
        options={[1, 2, 3, 4].map((grade) => ({ value: String(grade), label: `Klasse ${grade}` }))}
        onChange={(value) => {
          const grade = (Number(value) || 1) as Grade;
          set('grade', grade);
          set('rowGap', LINEATURE_STYLE[grade].gap);
        }}
      />
      <NumberField
        label="Lineaturhöhe"
        unit="%"
        step={10}
        min={50}
        max={300}
        value={common(items.map((item) => item.lineHeightPercent))}
        onChange={(value) => set('lineHeightPercent', value)}
      />
      <NumberField
        label="Zeilenabstand"
        unit="mm"
        step={0.5}
        min={0}
        max={30}
        value={common(items.map((item) => rowGapOf(item)))}
        onChange={(value) => set('rowGap', value)}
      />
      {fourLines ? (
        <Select
          label="Linienverhältnis"
          value={common(items.map((item) => item.ratio))}
          options={[
            { value: 'auto', label: 'automatisch' },
            { value: '1:1:1', label: '1 : 1 : 1' },
            { value: '1:2:1', label: '1 : 2 : 1' },
          ]}
          onChange={(value) => set('ratio', (value ?? 'auto') as LinedTextItem['ratio'])}
        />
      ) : null}
      {/* Klasse 3 färbt nur ihren Kasten (Hauptzeile), Klasse 4 hat keine Bänder. */}
      {hasBand ? (
        <Checkbox
          label="Hauptzeile hervorheben"
          checked={items.every((item) => item.highlightMainRow)}
          onChange={(value) => set('highlightMainRow', value)}
        />
      ) : null}
      {hasBand ? (
        <div className="grid-two">
          <ColorField
            label="Hauptzeile"
            value={common(items.map((item) => item.rowFill ?? null))}
            onChange={(value) => set('rowFill', value ?? undefined)}
          />
          {fourLines ? (
            <ColorField
              label="Oberband"
              value={common(items.map((item) => item.gapFill ?? null))}
              onChange={(value) => set('gapFill', value ?? undefined)}
            />
          ) : null}
        </div>
      ) : null}
      <Checkbox
        label="Hintergrund"
        checked={hasBackdrop}
        onChange={(value) => set('backdrop', value ? (backdrop ?? '#e8ecf4') : undefined)}
      />
      {hasBackdrop ? (
        <ColorField
          label="Hintergrundfarbe"
          value={backdrop}
          allowEmpty={false}
          onChange={(value) => set('backdrop', value ?? '#e8ecf4')}
        />
      ) : null}
      {fourLines ? (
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
      ) : null}
      <Select
        label="Schwungübung"
        value={common(items.map((item) => item.swing ?? null))}
        allowEmpty
        emptyLabel="ohne"
        options={[
          { value: 'garland', label: 'Girlande' },
          { value: 'arcade', label: 'Arkade' },
          { value: 'wave', label: 'Welle' },
          { value: 'zigzag', label: 'Zacken' },
          { value: 'loop', label: 'Schleife' },
          { value: 'castle', label: 'Burg' },
        ]}
        onChange={(value) => set('swing', (value ?? undefined) as LinedTextItem['swing'])}
      />
      {items.some((item) => item.swing) ? (
        <Select
          label="Vorgabe"
          value={common(items.map((item) => item.swingMode ?? 'trace'))}
          options={[
            { value: 'trace', label: 'nachspuren' },
            { value: 'continue', label: 'fortsetzen' },
          ]}
          onChange={(value) => set('swingMode', value === 'continue' ? 'continue' : undefined)}
        />
      ) : null}
      {fourLines && items.some((item) => item.writingHouse) ? (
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
  // Direkt ins Kästchen Getipptes hier nachziehen; eigene Eingaben (auch mit
  // Leerzeichen am Ende) bleiben, solange sie dasselbe Raster beschreiben.
  const fromCells = gridLabelsToText(first.cells);
  useEffect(() => {
    setLabels((current) => (normalizeGridText(current) === fromCells ? current : fromCells));
  }, [fromCells]);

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
      {asset && items.length === 1 ? (
        <button
          type="button"
          disabled={first.locked}
          onClick={() => useImageEditStore.getState().open(first.id)}
        >
          Bild bearbeiten …
        </button>
      ) : null}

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
      <ColorField
        label="Einfärben"
        value={common(items.map((item) => item.recolor ?? null))}
        onChange={(value) => set('recolor', value ?? undefined)}
      />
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
      <ColorField
        label="Schriftfarbe"
        value={common(items.map((item) => item.color ?? null))}
        onChange={(value) => set('color', value ?? undefined)}
      />
    </>
  );
}
