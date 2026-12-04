import { backend } from '../backend/index.js';
import { useEffect, useRef, useState } from 'react';
import type { Asset, License } from '@abgen/model';
import { uploadImage, type ImageSource } from '../api/assets.js';
import { IMAGE_SOURCE_INFO, ImageSearchPanel } from './ImageSearchPanel.js';
import { PhoneUpload } from './PhoneUpload.js';

/** Reiter des Dialogs; die Schulgalerie nur mit Server. */
const IMAGE_TABS = [
  'upload',
  'arasaac',
  'bildwort',
  ...(backend.capabilities.schoolGallery ? (['galerie'] as const) : []),
] as const;

/** Lizenzen, die für mitgelieferte und eigene Bilder in Frage kommen. */
export const LICENSE_OPTIONS: { spdx: string; label: string; attributionRequired: boolean }[] = [
  { spdx: 'own', label: 'Eigenes Werk', attributionRequired: false },
  { spdx: 'CC0-1.0', label: 'CC0 1.0 (gemeinfrei)', attributionRequired: false },
  { spdx: 'CC-BY-4.0', label: 'CC BY 4.0 (Namensnennung)', attributionRequired: true },
  {
    spdx: 'CC-BY-SA-4.0',
    label: 'CC BY-SA 4.0 (Namensnennung, Weitergabe)',
    attributionRequired: true,
  },
  { spdx: 'CC-BY-3.0', label: 'CC BY 3.0 (Namensnennung)', attributionRequired: true },
  { spdx: 'Pixabay', label: 'Pixabay-Lizenz', attributionRequired: false },
];

export interface ImageUploadDialogProps {
  open: boolean;
  onClose(): void;
  /** Alle hochgeladenen Bilder, in der Reihenfolge der Dateien. */
  onUploaded(assets: Asset[]): void;
  /** Schon gewählte Dateien (hineingezogen oder eingefügt). */
  initialFiles?: File[];
  /** Reiter beim Öffnen (Hochladen oder eine Bildsammlung). */
  initialTab?: 'upload' | ImageSource;
}

/** Zuletzt angegebener Urheber – beim nächsten Bild vorausgefüllt. */
const AUTHOR_KEY = 'abgen.imageAuthor';

function rememberedAuthor(): string {
  try {
    return localStorage.getItem(AUTHOR_KEY) ?? '';
  } catch {
    return '';
  }
}

function rememberAuthor(author: string): void {
  try {
    if (author) localStorage.setItem(AUTHOR_KEY, author);
  } catch {
    // Privater Modus o. ä.: dann eben nicht merken.
  }
}

const baseName = (file: File) => file.name.replace(/\.[^.]+$/, '');

/**
 * Bild hochladen. Jedes Asset braucht Lizenzangaben (Rahmenbedingung 4), daher
 * fragt der Dialog Name, Lizenz und Urheber ab.
 */
export function ImageUploadDialog({
  open,
  onClose,
  onUploaded,
  initialFiles,
  initialTab,
}: ImageUploadDialogProps) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const file = files[0] ?? null;
  const [preview, setPreview] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [tags, setTags] = useState('');
  const [spdx, setSpdx] = useState('own');
  const [author, setAuthor] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Hochladen oder eine Bildsammlung. */
  const [tab, setTab] = useState<'upload' | ImageSource>('upload');

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  // Hineingezogene oder eingefügte Bilder übernehmen; den letzten Urheber vorschlagen.
  useEffect(() => {
    if (!open) return;
    if (initialTab && !initialFiles?.length) setTab(initialTab);
    if (initialFiles?.length) {
      // Hineingezogene Dateien: immer der Reiter „Hochladen“.
      setTab('upload');
      setFiles(initialFiles);
      setName(initialFiles.length === 1 ? baseName(initialFiles[0]!) : '');
    }
    setAuthor((current) => current || rememberedAuthor());
  }, [open, initialFiles, initialTab]);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    if (!name && files.length === 1) setName(baseName(file));
    return () => URL.revokeObjectURL(url);
  }, [file, files.length, name]);

  const option = LICENSE_OPTIONS.find((entry) => entry.spdx === spdx) ?? LICENSE_OPTIONS[0]!;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (files.length === 0) {
      setError('Bitte eine Bilddatei auswählen.');
      return;
    }
    setBusy(true);
    setError(null);
    const license: License = {
      spdx,
      attributionRequired: option.attributionRequired,
      ...(author ? { author } : {}),
      ...(sourceUrl ? { sourceUrl } : {}),
    };
    try {
      const assets: Asset[] = [];
      for (const entry of files) {
        // Mehrere Bilder heißen wie ihre Datei; ein einzelnes wie im Feld „Name“.
        const title = files.length === 1 ? name : baseName(entry);
        assets.push(
          await uploadImage(entry, {
            name: title,
            license: {
              ...license,
              ...(option.attributionRequired && author
                ? { attributionText: `${title} von ${author} (${spdx})` }
                : {}),
            },
            ...(tags ? { tags } : {}),
          }),
        );
      }
      rememberAuthor(author);
      onUploaded(assets);
      setFiles([]);
      setName('');
      setTags('');
      setAuthor('');
      setSourceUrl('');
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Upload fehlgeschlagen.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      className="help-dialog upload-dialog"
      ref={dialog}
      // Ein verspätetes „close“ des vorigen Schließens darf den gerade wieder
      // geöffneten Dialog nicht schließen (schnelles zweites Einfügen).
      onClose={() => {
        if (!dialog.current?.open) onClose();
      }}
      aria-label="Bild einfügen"
    >
      <header>
        <h2>Bild einfügen</h2>
        <button type="button" onClick={onClose} aria-label="Schließen">
          ×
        </button>
      </header>
      {initialFiles?.length ? null : (
        <div className="image-tabs" role="tablist" aria-label="Bildquelle">
          {IMAGE_TABS.map((entry) => (
            <button
              key={entry}
              type="button"
              role="tab"
              aria-selected={tab === entry}
              onClick={() => setTab(entry)}
            >
              {entry === 'upload' ? 'Hochladen' : IMAGE_SOURCE_INFO[entry].label}
            </button>
          ))}
        </div>
      )}
      {/* Nur im offenen Dialog, aber über Reiterwechsel hinweg: Der Link gilt 15 Minuten,
          ein Smartphone kann ihn schon geöffnet haben. */}
      {open && !initialFiles?.length && backend.capabilities.phoneUpload ? (
        <div className="upload-phone" hidden={tab !== 'upload'}>
          <PhoneUpload
            onFiles={(received) =>
              setFiles((current) => {
                const next = [...current, ...received];
                if (next.length === 1) setName(baseName(next[0]!));
                return next;
              })
            }
          />
        </div>
      ) : null}
      {tab !== 'upload' ? (
        <div className="upload-body">
          <ImageSearchPanel
            key={tab}
            source={tab}
            onPicked={(asset) => {
              onUploaded([asset]);
              onClose();
            }}
          />
        </div>
      ) : (
        <form onSubmit={submit} className="upload-body">
          <label className="field">
            <span>Bilddatei (PNG, JPG, SVG, WebP)</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/svg+xml,image/webp"
              multiple
              required={files.length === 0}
              onChange={(event) => setFiles([...(event.target.files ?? [])])}
            />
          </label>

          {preview ? <img className="upload-preview" src={preview} alt="Vorschau" /> : null}
          {files.length > 1 ? (
            <p className="hint" role="status">
              {files.length} Bilder – sie heißen wie ihre Dateien und bekommen dieselbe Lizenz.
            </p>
          ) : null}

          {files.length > 1 ? null : (
            <label className="field">
              <span>Name</span>
              <input
                type="text"
                value={name}
                required
                onChange={(event) => setName(event.target.value)}
              />
            </label>
          )}

          <label className="field">
            <span>Schlagwörter (mit Komma getrennt)</span>
            <input type="text" value={tags} onChange={(event) => setTags(event.target.value)} />
          </label>

          <label className="field">
            <span>Lizenz</span>
            <select value={spdx} onChange={(event) => setSpdx(event.target.value)}>
              {LICENSE_OPTIONS.map((entry) => (
                <option key={entry.spdx} value={entry.spdx}>
                  {entry.label}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>
              Urheber{option.attributionRequired || spdx === 'own' ? '' : ' (freiwillig)'}
            </span>
            <input
              type="text"
              value={author}
              required={option.attributionRequired || spdx === 'own'}
              onChange={(event) => setAuthor(event.target.value)}
            />
          </label>

          <label className="field">
            <span>Quelle (Adresse, freiwillig)</span>
            <input
              type="url"
              value={sourceUrl}
              onChange={(event) => setSourceUrl(event.target.value)}
            />
          </label>

          {option.attributionRequired ? (
            <p className="hint">
              Diese Lizenz verlangt eine Namensnennung. Sie erscheint im Impressum des PDF.
            </p>
          ) : null}

          {error ? (
            <p className="error" role="alert">
              {error}
            </p>
          ) : null}

          <div className="button-row">
            <button type="submit" disabled={busy}>
              {busy ? 'Wird hochgeladen …' : 'Einfügen'}
            </button>
            <button type="button" onClick={onClose}>
              Abbrechen
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
