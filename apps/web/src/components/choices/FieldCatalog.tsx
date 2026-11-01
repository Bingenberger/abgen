import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  XIcon,
  CheckIcon,
} from '@phosphor-icons/react';
import { createDocument, type Item, type TaskItem } from '@abgen/model';
import { generateTask } from '@abgen/generators';
import { FieldContent } from '@abgen/render';
import {
  createItemOfType,
  defaultTaskSize,
  TASK_KINDS,
  TOOL_DEFAULTS,
  type CreateItemOptions,
} from '../../state/factories.js';
import { SHAPE_KINDS, GRID_DISPLAYS, TASK_CATEGORIES } from './catalog.js';

export type CatalogType = 'shape' | 'task' | 'grid';
interface Entry {
  value: string;
  label: string;
  options: CreateItemOptions;
  category?: string;
}
const ENTRIES: Record<CatalogType, Entry[]> = {
  shape: SHAPE_KINDS.map((entry) => ({
    value: entry.kind,
    label: entry.label,
    options: { shapeKind: entry.kind },
  })),
  grid: GRID_DISPLAYS.map((entry) => ({
    value: entry.display,
    label: entry.label,
    options: { display: entry.display },
  })),
  task: TASK_KINDS.map((entry) => ({
    value: entry.kind,
    label: entry.label,
    options: { taskKind: entry.kind },
    category: TASK_CATEGORIES.find((group) => group.kinds.includes(entry.kind))!.label,
  })),
};
const TITLES = { shape: 'Formen', task: 'Aufgaben', grid: 'Raster' };
const previewDocument = createDocument({ seed: 4711, now: new Date(0) });
previewDocument.styles.defaultFont = { family: 'andika' };
const previews = new Map<string, Item>();
function previewItem(type: CatalogType, entry: Entry) {
  const key = `${type}-${entry.value}`;
  const cached = previews.get(key);
  if (cached) return cached;
  const size = entry.options.taskKind
    ? defaultTaskSize(entry.options.taskKind)
    : TOOL_DEFAULTS[type].size;
  let item = createItemOfType(type, { x: 0, y: 0, ...size }, entry.options);
  item.id = `catalog-${key}`;
  if (item.type === 'task')
    item = { ...item, resolved: generateTask(previewDocument, item).cells } as TaskItem;
  previews.set(key, item);
  return item;
}
function Preview({ type, entry }: { type: CatalogType; entry: Entry }) {
  const item = useMemo(() => previewItem(type, entry), [type, entry]);
  const scale = Math.min(150 / ((item.width * 96) / 25.4), 82 / ((item.height * 96) / 25.4));
  return (
    <span className="catalog-preview" aria-hidden="true">
      <span style={{ width: `${item.width}mm`, height: `${item.height}mm`, zoom: scale }}>
        <FieldContent
          item={item}
          context={{ document: previewDocument, pageIndex: 0, mode: 'print' }}
        />
      </span>
    </span>
  );
}

/** Choosing a tile completes the operation; there is no second Insert button. */
export function FieldCatalog({
  type,
  onClose,
  onChoose,
  selected,
  purpose = 'insert',
}: {
  type: CatalogType;
  onClose(): void;
  onChoose(options: CreateItemOptions): void;
  selected?: string;
  purpose?: 'insert' | 'change';
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('Alle');
  const title = purpose === 'change' ? 'Aufgabenart ändern' : `${TITLES[type]} einfügen`;
  const entries = ENTRIES[type].filter(
    (entry) =>
      (category === 'Alle' || entry.category === category) &&
      `${entry.label} ${entry.category ?? ''}`
        .toLocaleLowerCase('de')
        .includes(query.toLocaleLowerCase('de').trim()),
  );
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!element.open) element.showModal();
    element.querySelector<HTMLInputElement>('input')?.focus();
    return () => {
      element.close();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="help-dialog catalog-dialog"
      aria-label={title}
      onClose={(event) => {
        if (!event.currentTarget.open) onClose();
      }}
      onCancel={onClose}
    >
      <header>
        <div>
          <span className="eyebrow">
            {purpose === 'change' ? 'PASSEND FÜR DEIN BLATT' : 'DEINE BAUSTEINE'}
          </span>
          <h2>{title}</h2>
        </div>
        <button type="button" onClick={onClose} aria-label="Schließen">
          <XIcon size={21} aria-hidden="true" />
        </button>
      </header>
      <div className="catalog-body">
        <p className="catalog-description">
          {purpose === 'change'
            ? 'Wähle eine neue Aufgabenart. Die Einstellungen passen sich daran an.'
            : 'Klicke auf eine Vorschau – schon ist sie auf deinem Blatt.'}
        </p>
        <label className="tool-search catalog-search">
          <MagnifyingGlassIcon size={19} aria-hidden="true" />
          <input
            aria-label={`${TITLES[type]} suchen`}
            placeholder={
              type === 'task' ? 'Zum Beispiel Zahlenmauer oder Uhr …' : 'Was möchtest du einfügen?'
            }
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        {type === 'task' ? (
          <div className="catalog-filters" role="group" aria-label="Aufgaben filtern">
            {['Alle', ...TASK_CATEGORIES.map((group) => group.label)].map((label) => (
              <button
                key={label}
                type="button"
                aria-pressed={category === label}
                onClick={() => setCategory(label)}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}
        <div className="catalog-results">
          <span>
            {entries.length} {entries.length === 1 ? 'Baustein' : 'Bausteine'}
          </span>
          {query || category !== 'Alle' ? (
            <button
              type="button"
              className="link"
              onClick={() => {
                setQuery('');
                setCategory('Alle');
              }}
            >
              <ArrowLeftIcon size={14} aria-hidden="true" /> Alle anzeigen
            </button>
          ) : null}
        </div>
        <ul className="catalog-grid">
          {entries.map((entry) => (
            <li key={entry.value}>
              <button
                type="button"
                className="catalog-tile"
                data-catalog-value={entry.value}
                aria-label={entry.label}
                aria-current={selected === entry.value ? 'true' : undefined}
                onClick={() => {
                  onChoose(entry.options);
                  onClose();
                }}
              >
                <Preview type={type} entry={entry} />
                <span className="catalog-tile-label">
                  <strong>{entry.label}</strong>
                  {selected === entry.value ? (
                    <CheckIcon size={17} aria-hidden="true" />
                  ) : (
                    <PlusIcon size={17} aria-hidden="true" />
                  )}
                </span>
                {entry.category ? <span className="catalog-category">{entry.category}</span> : null}
              </button>
            </li>
          ))}
        </ul>
        {entries.length === 0 ? (
          <p className="catalog-empty" role="status">
            Keine passenden Bausteine. Versuche einen anderen Suchbegriff oder Filter.
          </p>
        ) : null}
      </div>
    </dialog>
  );
}
