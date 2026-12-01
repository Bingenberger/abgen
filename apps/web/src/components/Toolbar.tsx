import { useState } from 'react';
import { MathOperationsIcon, MagnifyingGlassIcon, CaretRightIcon } from '@phosphor-icons/react';
import { insertItem } from '../state/actions.js';
import { TOOLS, TOOL_MIME } from '../palette/palette.js';
import { TASK_KINDS, type CreateItemOptions, type ToolType } from '../state/factories.js';
import { FieldCatalog, type CatalogType } from './choices/FieldCatalog.js';
import { SHAPE_KINDS, GRID_DISPLAYS } from './choices/catalog.js';
import { ImageUploadDialog } from './ImageUploadDialog.js';
import { insertUploadedImages } from '../state/imageImport.js';

/**
 * Werkzeugleiste: Felder per Klick in die Blattmitte oder per Drag & Drop an
 * eine Stelle einfügen (Phase 2).
 */
export function Toolbar({ onInsert }: { onInsert?: () => void }) {
  const [catalog, setCatalog] = useState<CatalogType | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [search, setSearch] = useState('');
  const visibleTools = TOOLS.filter((tool) =>
    `${tool.label} ${tool.hint}`.toLocaleLowerCase('de').includes(search.toLocaleLowerCase('de')),
  );

  const insert = (type: ToolType, options: CreateItemOptions = {}) => {
    if (type === 'image') {
      setUploadOpen(true);
      return;
    }
    insertItem(type, options);
    onInsert?.();
  };
  const openTool = (type: ToolType) => {
    if (type === 'shape' || type === 'task' || type === 'grid') setCatalog(type);
    else insert(type);
  };
  const directMatches = search.trim()
    ? [
        ...SHAPE_KINDS.map((entry) => ({
          key: `shape-${entry.kind}`,
          type: 'shape' as const,
          label: entry.label,
          icon: entry.icon,
          options: { shapeKind: entry.kind },
        })),
        ...GRID_DISPLAYS.map((entry) => ({
          key: `grid-${entry.display}`,
          type: 'grid' as const,
          label: entry.label,
          icon: entry.icon,
          options: { display: entry.display },
        })),
        ...TASK_KINDS.map((entry) => ({
          key: `task-${entry.kind}`,
          type: 'task' as const,
          label: entry.label,
          icon: <MathOperationsIcon />,
          options: { taskKind: entry.kind },
        })),
      ].filter((entry) =>
        entry.label.toLocaleLowerCase('de').includes(search.toLocaleLowerCase('de').trim()),
      )
    : [];

  return (
    <section className="toolbar">
      <h2>Felder</h2>
      <p className="panel-description">Dein Blatt, deine Bausteine.</p>
      <label className="tool-search">
        <MagnifyingGlassIcon size={17} aria-hidden="true" />
        <input
          aria-label="Felder suchen"
          placeholder="Felder suchen …"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>
      <ul className="tool-list">
        {visibleTools.map((tool) => (
          <li key={tool.type}>
            <button
              type="button"
              className="tool"
              title={tool.hint}
              draggable={!['shape', 'task', 'grid'].includes(tool.type)}
              aria-haspopup={['shape', 'task', 'grid'].includes(tool.type) ? 'dialog' : undefined}
              onDragStart={(event) => {
                event.dataTransfer.setData(
                  TOOL_MIME,
                  JSON.stringify({ type: tool.type, options: {} }),
                );
                event.dataTransfer.effectAllowed = 'copy';
              }}
              onClick={() => openTool(tool.type)}
            >
              <span className="tool-icon" aria-hidden="true">
                {tool.icon}
              </span>
              <span>{tool.label}</span>
              {['shape', 'task', 'grid'].includes(tool.type) ? (
                <CaretRightIcon className="tool-caret" size={12} aria-hidden="true" />
              ) : null}
            </button>
          </li>
        ))}
      </ul>

      {directMatches.length ? (
        <div className="direct-matches">
          <h3>Direkt einfügen</h3>
          {directMatches.map((entry) => (
            <button key={entry.key} type="button" onClick={() => insert(entry.type, entry.options)}>
              <span aria-hidden="true">{entry.icon}</span>
              {entry.label}
            </button>
          ))}
        </div>
      ) : null}
      {visibleTools.length === 0 && directMatches.length === 0 ? (
        <p className="hint" role="status">
          Keine passenden Felder gefunden.
        </p>
      ) : null}
      {catalog ? (
        <FieldCatalog
          type={catalog}
          onClose={() => setCatalog(null)}
          onChoose={(options) => insert(catalog, options)}
        />
      ) : null}
      <p className="hint tool-hint">
        Formen, Raster und Aufgaben wählst du direkt aus den Vorschauen.
      </p>

      <ImageUploadDialog
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={(assets) => {
          insertUploadedImages(assets);
          onInsert?.();
        }}
      />
    </section>
  );
}
