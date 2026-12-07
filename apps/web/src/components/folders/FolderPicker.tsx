import { useEffect, useRef, useState } from 'react';
import { childFolders } from '@abgen/model';
import type { FolderSummary } from '../../api/client.js';

export interface FolderPickerProps {
  title: string;
  folders: FolderSummary[];
  /** Darf „oben (ohne Ordner)“ gewählt werden? */
  allowRoot: boolean;
  rootLabel: string;
  /** Nicht wählbar, z. B. der eigene Teilbaum beim Verschieben eines Ordners. */
  disabledIds?: readonly string[];
  /** Vorauswahl. */
  initial?: string | null;
  onChoose(id: string | null): void;
  onCancel(): void;
}

const ROOT = '';

/** Ordnerauswahl als Baum: zum Verschieben, Einsortieren und Freigeben. */
export function FolderPicker({
  title,
  folders,
  allowRoot,
  rootLabel,
  disabledIds = [],
  initial,
  onChoose,
  onCancel,
}: FolderPickerProps) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const blocked = new Set(disabledIds);
  // Ohne Vorgabe nichts vorauswählen, wenn „oben“ nicht erlaubt ist: erst wählen, dann „Hierhin“.
  const [selected, setSelected] = useState<string | null>(
    initial !== undefined && (initial === null ? allowRoot : !blocked.has(initial))
      ? (initial ?? ROOT)
      : allowRoot
        ? ROOT
        : null,
  );

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  const rows: { folder: FolderSummary; depth: number }[] = [];
  const walk = (parentId: string | null, depth: number) => {
    for (const folder of childFolders(folders, parentId)) {
      rows.push({ folder, depth });
      walk(folder.id, depth + 1);
    }
  };
  walk(null, 0);

  const valid = selected !== null && (selected === ROOT ? allowRoot : !blocked.has(selected));

  return (
    <dialog
      className="help-dialog setup-dialog folder-picker"
      ref={dialog}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <header>
        <h2>{title}</h2>
        <button type="button" onClick={onCancel} aria-label="Schließen">
          ×
        </button>
      </header>
      <div className="setup-body">
        <fieldset className="folder-tree">
          <legend className="visually-hidden">{title}</legend>
          {allowRoot ? (
            <label>
              <input
                type="radio"
                name="folder-picker"
                checked={selected === ROOT}
                onChange={() => setSelected(ROOT)}
              />
              {rootLabel}
            </label>
          ) : null}
          {rows.map(({ folder, depth }) => (
            <label
              key={folder.id}
              style={{ paddingLeft: `${(depth + (allowRoot ? 1 : 0)) * 18}px` }}
            >
              <input
                type="radio"
                name="folder-picker"
                checked={selected === folder.id}
                disabled={blocked.has(folder.id)}
                onChange={() => setSelected(folder.id)}
              />
              {folder.name}
            </label>
          ))}
          {rows.length === 0 && !allowRoot ? <p className="hint">Noch keine Ordner.</p> : null}
        </fieldset>
        <div className="button-row">
          <button type="button" onClick={onCancel}>
            Abbrechen
          </button>
          <button
            type="button"
            className="primary"
            disabled={!valid}
            onClick={() => {
              if (selected !== null) onChoose(selected === ROOT ? null : selected);
            }}
          >
            Hierhin
          </button>
        </div>
      </div>
    </dialog>
  );
}
