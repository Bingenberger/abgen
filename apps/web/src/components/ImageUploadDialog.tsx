import { useEffect, useRef, useState } from 'react';
import type { Asset, License } from '@abgen/model';
import { uploadImage } from '../api/assets.js';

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
  onUploaded(asset: Asset): void;
}

/**
 * Bild hochladen. Jedes Asset braucht Lizenzangaben (Rahmenbedingung 4), daher
 * fragt der Dialog Name, Lizenz und Urheber ab.
 */
export function ImageUploadDialog({ open, onClose, onUploaded }: ImageUploadDialogProps) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [tags, setTags] = useState('');
  const [spdx, setSpdx] = useState('own');
  const [author, setAuthor] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    if (!name) setName(file.name.replace(/\.[^.]+$/, ''));
    return () => URL.revokeObjectURL(url);
  }, [file, name]);

  const option = LICENSE_OPTIONS.find((entry) => entry.spdx === spdx) ?? LICENSE_OPTIONS[0]!;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!file) {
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
      ...(option.attributionRequired && author
        ? { attributionText: `${name} von ${author} (${spdx})` }
        : {}),
    };
    try {
      const asset = await uploadImage(file, { name, license, ...(tags ? { tags } : {}) });
      onUploaded(asset);
      setFile(null);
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
      onClose={onClose}
      aria-label="Bild einfügen"
    >
      <header>
        <h2>Bild einfügen</h2>
        <button type="button" onClick={onClose} aria-label="Schließen">
          ×
        </button>
      </header>
      <form onSubmit={submit} className="upload-body">
        <label className="field">
          <span>Bilddatei (PNG, JPG, SVG, WebP)</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/svg+xml,image/webp"
            required
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
        </label>

        {preview ? <img className="upload-preview" src={preview} alt="Vorschau" /> : null}

        <label className="field">
          <span>Name</span>
          <input
            type="text"
            value={name}
            required
            onChange={(event) => setName(event.target.value)}
          />
        </label>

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
          <span>Urheber{option.attributionRequired || spdx === 'own' ? '' : ' (freiwillig)'}</span>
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
    </dialog>
  );
}
