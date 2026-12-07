import { useState, type DragEvent, type ReactNode } from 'react';
import { FolderIcon, FolderPlusIcon } from '@phosphor-icons/react';
import { childFolders, folderPath, MAX_FOLDER_DEPTH } from '@abgen/model';
import { ApiError, type FolderSummary } from '../../api/client.js';
import { FolderPicker } from './FolderPicker.js';

/** Datentyp beim Ziehen einer Blattkachel auf einen Ordner. */
export const DOCUMENT_DRAG_TYPE = 'application/x-abgen-document';

export interface FolderBarProps {
  /** Name der Pfad-Navigation, z. B. „Ordnerpfad“. */
  label: string;
  /** Erstes Glied der Pfadleiste, z. B. „Meine Arbeitsblätter“. */
  rootName: string;
  folders: FolderSummary[];
  current: string | null;
  onOpen(id: string | null): void;
  /** Ordner anlegen, umbenennen, verschieben, löschen. */
  canEdit: boolean;
  /** Zusätzliche Kacheln vor den Ordnern (z. B. „Noch nicht einsortiert“). */
  extraTiles?: ReactNode;
  /**
   * Ein Ort ohne echten Ordner (z. B. „Noch nicht einsortiert“): erscheint als letztes Glied
   * der Pfadleiste, ohne Werkzeuge und Ordnerkacheln.
   */
  virtualPlace?: string;
  onCreate(name: string, parentId: string | null): Promise<unknown>;
  onRename(id: string, name: string): Promise<unknown>;
  onMove(id: string, parentId: string | null): Promise<unknown>;
  onDelete(id: string): Promise<unknown>;
  onError(message: string): void;
  /** Blatt per Ziehen in einen Ordner legen (`null` = oberste Ebene). */
  onDropDocument?(documentId: string, folderId: string | null): void;
}

const message = (cause: unknown) =>
  cause instanceof ApiError ? cause.message : 'Das hat nicht geklappt.';

/** Pfadleiste, Ordnerwerkzeuge und Ordnerkacheln über einer Blattliste. */
export function FolderBar({
  label,
  rootName,
  folders,
  current,
  onOpen,
  canEdit,
  extraTiles,
  virtualPlace,
  onCreate,
  onRename,
  onMove,
  onDelete,
  onError,
  onDropDocument,
}: FolderBarProps) {
  const [moving, setMoving] = useState(false);
  const path = folderPath(folders, current);
  const here = path.at(-1) ?? null;
  const children = virtualPlace ? [] : childFolders(folders, current);
  const tiles = virtualPlace ? null : extraTiles;

  const run = async (work: () => Promise<unknown>) => {
    try {
      await work();
    } catch (cause) {
      onError(message(cause));
    }
  };

  /** Ziel für gezogene Blattkacheln. */
  const dropTarget = (folderId: string | null) =>
    onDropDocument
      ? {
          onDragOver: (event: DragEvent) => {
            if (event.dataTransfer.types.includes(DOCUMENT_DRAG_TYPE)) event.preventDefault();
          },
          onDrop: (event: DragEvent) => {
            const id = event.dataTransfer.getData(DOCUMENT_DRAG_TYPE);
            if (!id) return;
            event.preventDefault();
            onDropDocument(id, folderId);
          },
        }
      : {};

  /** Eigener Teilbaum: dorthin lässt sich ein Ordner nicht verschieben. */
  const subtree = (id: string): string[] => [
    id,
    ...folders.filter((folder) => folder.parentId === id).flatMap((child) => subtree(child.id)),
  ];

  return (
    <div className="folder-bar">
      <nav aria-label={label} className="folder-path">
        <ol>
          <li>
            <button
              type="button"
              aria-current={current === null && !virtualPlace ? 'location' : undefined}
              onClick={() => onOpen(null)}
              {...dropTarget(null)}
            >
              {rootName}
            </button>
          </li>
          {path.map((folder) => (
            <li key={folder.id}>
              <button
                type="button"
                aria-current={folder.id === current ? 'location' : undefined}
                onClick={() => onOpen(folder.id)}
                {...dropTarget(folder.id)}
              >
                {folder.name}
              </button>
            </li>
          ))}
          {virtualPlace ? (
            <li>
              <button type="button" aria-current="location">
                {virtualPlace}
              </button>
            </li>
          ) : null}
        </ol>
        {canEdit && !virtualPlace ? (
          <span className="folder-tools">
            <button
              type="button"
              disabled={path.length >= MAX_FOLDER_DEPTH}
              title={
                path.length >= MAX_FOLDER_DEPTH ? 'Hier geht es nicht tiefer (drei Ebenen).' : ''
              }
              onClick={() => {
                const name = window.prompt('Name des Ordners');
                if (name !== null) void run(() => onCreate(name, current));
              }}
            >
              <FolderPlusIcon size={16} aria-hidden="true" /> Neuer Ordner
            </button>
            {here ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const name = window.prompt('Name des Ordners', here.name);
                    if (name !== null && name !== here.name) {
                      void run(() => onRename(here.id, name));
                    }
                  }}
                >
                  Ordner umbenennen
                </button>
                <button type="button" onClick={() => setMoving(true)}>
                  Ordner verschieben …
                </button>
                <button
                  type="button"
                  className="document-delete"
                  onClick={() => {
                    if (!window.confirm(`Ordner „${here.name}“ löschen?`)) return;
                    void run(async () => {
                      await onDelete(here.id);
                      onOpen(here.parentId);
                    });
                  }}
                >
                  Ordner löschen
                </button>
              </>
            ) : null}
          </span>
        ) : null}
      </nav>

      {tiles || children.length > 0 ? (
        <ul className="folder-grid">
          {tiles}
          {children.map((folder) => (
            <li key={folder.id}>
              <button
                type="button"
                className="folder-tile"
                aria-label={`Ordner ${folder.name} öffnen`}
                onClick={() => onOpen(folder.id)}
                {...dropTarget(folder.id)}
              >
                <FolderIcon size={22} weight="duotone" aria-hidden="true" />
                <span className="folder-name">{folder.name}</span>
                <span className="count-badge">{folder.documentCount}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {moving && here ? (
        <FolderPicker
          title={`„${here.name}“ verschieben`}
          folders={folders}
          allowRoot
          rootLabel={`${rootName} (oberste Ebene)`}
          disabledIds={subtree(here.id)}
          initial={here.parentId}
          onCancel={() => setMoving(false)}
          onChoose={(parentId) => {
            setMoving(false);
            void run(() => onMove(here.id, parentId));
          }}
        />
      ) : null}
    </div>
  );
}

/** Kachel-Eigenschaften, damit sich ein Blatt auf einen Ordner ziehen lässt. */
export function draggableDocument(id: string) {
  return {
    draggable: true,
    onDragStart: (event: DragEvent) => {
      event.dataTransfer.setData(DOCUMENT_DRAG_TYPE, id);
      event.dataTransfer.effectAllowed = 'move';
    },
  };
}
