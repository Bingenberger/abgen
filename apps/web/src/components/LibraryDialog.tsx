import { useCallback, useEffect, useRef, useState } from 'react';
import { emptyRichText, newId } from '@abgen/model';
import { useEditorStore } from '../state/editorStore.js';
import { useSelectionStore } from '../state/selectionStore.js';

/**
 * Bibliothek (Phase 8.3): Lesetexte mit Filtern und Bilder in zwei Stilvarianten.
 * Alles kommt aus der eigenen Instanz. Das Wörterbuch ist in der Wortlisten-Werkstatt
 * aufgegangen (Dezember 2026).
 */

interface LibraryText {
  id: string;
  title: string;
  topic: string;
  grade: number;
  text: string;
}

interface LibraryImage {
  id: string;
  title: string;
  styles: string[];
  urls: Record<string, string>;
}

type Tab = 'texts' | 'images';

export interface LibraryDialogProps {
  open: boolean;
  onClose(): void;
}

export function LibraryDialog({ open, onClose }: LibraryDialogProps) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const [tab, setTab] = useState<Tab>('texts');
  const [texts, setTexts] = useState<LibraryText[]>([]);
  const [topics, setTopics] = useState<string[]>([]);
  const [images, setImages] = useState<LibraryImage[]>([]);
  const [topic, setTopic] = useState('');
  const [maxWords, setMaxWords] = useState('');
  const [contains, setContains] = useState('');
  const apply = useEditorStore((state) => state.apply);
  const pageIndex = useSelectionStore((state) => state.pageIndex);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  const loadTexts = useCallback(async () => {
    const params = new URLSearchParams();
    if (topic) params.set('topic', topic);
    if (maxWords) params.set('maxWords', maxWords);
    if (contains) params.set('contains', contains);
    const response = await fetch(`/api/library/texts?${params.toString()}`, {
      credentials: 'same-origin',
    });
    if (!response.ok) return;
    const body = (await response.json()) as { texts: LibraryText[]; topics: string[] };
    setTexts(body.texts);
    setTopics(body.topics);
  }, [topic, maxWords, contains]);

  useEffect(() => {
    if (!open) return;
    if (tab === 'texts') void loadTexts();
    if (tab === 'images') {
      void fetch('/api/library/images', { credentials: 'same-origin' })
        .then((response) => (response.ok ? response.json() : { images: [] }))
        .then((body: { images: LibraryImage[] }) => setImages(body.images));
    }
  }, [open, tab, loadTexts]);

  /** Einen Text als Textfeld auf die Seite setzen. */
  const insertText = (entry: LibraryText) => {
    apply('Text aus der Bibliothek', (draft) => {
      draft.pages[pageIndex]?.items.push({
        id: newId(),
        type: 'text',
        x: 0,
        y: 0,
        width: 170,
        height: 40,
        rotation: 0,
        locked: false,
        padding: 1,
        content: emptyRichText(entry.text),
        effects: [],
      });
    });
    onClose();
  };

  /** Ein Bild der Bibliothek einsetzen (als Asset mit CC0-Lizenz). */
  const insertImage = async (entry: LibraryImage, style: string) => {
    const url = entry.urls[style];
    if (!url) return;
    const file = await fetch(url).then((response) => response.blob());
    const body = new FormData();
    body.set('file', new File([file], `${entry.id}-${style}.svg`, { type: 'image/svg+xml' }));
    body.set('name', `${entry.title} (${style})`);
    body.set('license.spdx', 'CC0-1.0');
    body.set('license.author', 'Bildbibliothek');
    body.set('license.attributionRequired', 'false');
    const response = await fetch('/api/assets', {
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      credentials: 'same-origin',
      body,
    });
    if (!response.ok) return;
    const result = (await response.json()) as {
      asset: { id: string; mime: string; hash: string; meta: unknown; license: unknown };
    };

    apply('Bild aus der Bibliothek', (draft) => {
      draft.assets[result.asset.id] = {
        id: result.asset.id,
        kind: 'image',
        mime: result.asset.mime,
        hash: result.asset.hash,
        meta: result.asset.meta as { name: string; tags: string[] },
        license: result.asset.license as {
          spdx: string;
          attributionRequired: boolean;
        },
      };
      draft.pages[pageIndex]?.items.push({
        id: newId(),
        type: 'image',
        x: 0,
        y: 0,
        width: 35,
        height: 35,
        rotation: 0,
        locked: false,
        assetId: result.asset.id,
        crop: { top: 0, right: 0, bottom: 0, left: 0 },
        flip: { horizontal: false, vertical: false },
        whiteToTransparent: false,
        opacity: 1,
        style: 'color',
      });
    });
    onClose();
  };

  return (
    <dialog className="help-dialog" ref={dialog} onClose={onClose} aria-label="Bibliothek">
      <header>
        <h2>Bibliothek</h2>
        <button type="button" onClick={onClose} aria-label="Schließen">
          ×
        </button>
      </header>

      <div className="print-body">
        <p className="hint">
          Wörter aus dem Grundwortschatz findest du jetzt unter Federmäppchen → Üben → Wortlisten.
        </p>
        <div className="library-tabs" role="tablist">
          {(
            [
              ['texts', 'Texte'],
              ['images', 'Bilder'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => setTab(value)}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'texts' ? (
          <>
            <div className="grid-two">
              <label className="field">
                <span>Thema</span>
                <select
                  aria-label="Thema"
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}
                >
                  <option value="">alle Themen</option>
                  {topics.map((entry) => (
                    <option key={entry} value={entry}>
                      {entry}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Höchstens Wörter</span>
                <input
                  type="number"
                  aria-label="Höchstens Wörter"
                  value={maxWords}
                  onChange={(event) => setMaxWords(event.target.value)}
                />
              </label>
            </div>
            <label className="field">
              <span>Enthält das Lesewort</span>
              <input
                aria-label="Enthält das Lesewort"
                value={contains}
                onChange={(event) => setContains(event.target.value)}
              />
            </label>
            <ul className="library-list">
              {texts.map((entry) => (
                <li key={entry.id}>
                  <button type="button" onClick={() => insertText(entry)}>
                    <strong>{entry.title}</strong>
                    <span className="hint">
                      {entry.topic} · Klasse {entry.grade}
                    </span>
                    <span>{entry.text.slice(0, 90)}…</span>
                  </button>
                </li>
              ))}
              {texts.length === 0 ? <li className="hint">Dazu gibt es keinen Text.</li> : null}
            </ul>
          </>
        ) : null}

        {tab === 'images' ? (
          <>
            <p className="hint">Alle Bilder stehen unter CC0 – ohne Namensnennung nutzbar.</p>
            <ul className="library-images">
              {images.map((entry) => (
                <li key={entry.id}>
                  <strong>{entry.title}</strong>
                  <span className="library-styles">
                    {entry.styles.map((style) => (
                      <button
                        key={style}
                        type="button"
                        aria-label={`${entry.title} ${
                          style === 'farbe' ? 'farbig' : 'als Umriss'
                        } einsetzen`}
                        onClick={() => void insertImage(entry, style)}
                      >
                        <img src={entry.urls[style]} alt="" />
                        <span>{style === 'farbe' ? 'farbig' : 'Umriss'}</span>
                      </button>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>

      <footer>
        <button type="button" onClick={onClose}>
          Fertig
        </button>
      </footer>
    </dialog>
  );
}
