import { useEffect, useState } from 'react';
import type { Asset } from '@abgen/model';
import {
  importImage,
  previewUrl,
  searchImages,
  type FoundImage,
  type ImageSource,
} from '../api/assets.js';
import { backend } from '../backend/index.js';
import { ImageSearchNotice, needsSearchNotice } from './ImageSearchNotice.js';

/** Bezeichnung und Bildnachweis-Hinweis je Sammlung. */
export const IMAGE_SOURCE_INFO: Record<ImageSource, { label: string; note: string }> = {
  arasaac: {
    label: 'ARASAAC',
    note: 'Piktogramme von Sergio Palao (ARASAAC), CC BY-NC-SA 4.0 – der Bildnachweis kommt automatisch ins PDF.',
  },
  bildwort: {
    label: 'BildWort',
    note: 'Symbole von symbole.urff.app, CC BY 4.0 – der Bildnachweis kommt automatisch ins PDF.',
  },
  galerie: {
    label: 'Schulgalerie',
    note: 'Bilder der Schulgalerie, gemeinfrei (CC0) – kein Bildnachweis nötig.',
  },
};

export interface ImageSearchPanelProps {
  source: ImageSource;
  /** Gewähltes Bild ist im Bildlager. */
  onPicked(asset: Asset): void;
  /** Suchwort, mit dem gleich gesucht wird (Wortlisten-Werkstatt: „Anderes Bild“). */
  initialQuery?: string;
}

/**
 * Suche in einer Bildsammlung. Vorschauen und Übernahme laufen über den eigenen
 * Server; das gewählte Bild landet mit seiner Lizenz im Bildlager.
 */
export function ImageSearchPanel({ source, onPicked, initialQuery }: ImageSearchPanelProps) {
  const [query, setQuery] = useState(initialQuery ?? '');
  const [items, setItems] = useState<FoundImage[]>([]);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [searched, setSearched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState(() =>
    needsSearchNotice(backend.capabilities.directImageSearch),
  );

  const search = async (next = 1) => {
    setBusy(true);
    setError(null);
    try {
      const result = await searchImages(source, query, next);
      setItems((current) => (next === 1 ? result.items : [...current, ...result.items]));
      setPage(result.page);
      setMore(result.more);
      setSearched(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Die Bildsuche ist gerade nicht möglich.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (initialQuery?.trim() && !notice) void search(1);
    // Nur beim Öffnen mit einem Suchwort; danach sucht die Lehrkraft selbst.
  }, [source]);

  const pick = async (item: FoundImage) => {
    setPicking(item.id);
    setError(null);
    try {
      onPicked(await importImage(source, item));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Das Bild ließ sich nicht übernehmen.');
    } finally {
      setPicking(null);
    }
  };

  if (notice) {
    return (
      <div className="image-search" data-source={source}>
        <ImageSearchNotice
          onAccept={() => {
            setNotice(false);
            if (initialQuery?.trim()) void search(1);
          }}
        />
      </div>
    );
  }

  return (
    <div className="image-search" data-source={source}>
      <form
        className="image-search-bar"
        onSubmit={(event) => {
          event.preventDefault();
          void search(1);
        }}
      >
        <input
          type="search"
          aria-label={`In ${IMAGE_SOURCE_INFO[source].label} suchen`}
          placeholder={
            source === 'galerie' ? 'Suchwort (leer: neueste Bilder)' : 'z. B. Hund, lesen, Apfel'
          }
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button type="submit" disabled={busy || (source !== 'galerie' && !query.trim())}>
          Suchen
        </button>
      </form>
      <p className="hint">{IMAGE_SOURCE_INFO[source].note}</p>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      {searched && items.length === 0 && !busy ? (
        <p className="hint" role="status">
          Keine Bilder gefunden.
        </p>
      ) : null}
      <ul className="image-search-results">
        {items.map((item) => (
          <li key={`${item.id}-${item.revision ?? ''}`}>
            <button
              type="button"
              title={item.title}
              disabled={picking !== null}
              aria-busy={picking === item.id}
              onClick={() => void pick(item)}
            >
              <img src={previewUrl(source, item.thumb)} alt={item.title} loading="lazy" />
              <span>{item.title}</span>
            </button>
          </li>
        ))}
      </ul>
      {more ? (
        <button type="button" disabled={busy} onClick={() => void search(page + 1)}>
          Weitere Bilder
        </button>
      ) : null}
    </div>
  );
}
