import { useEffect, useState } from 'react';
import type { ImageSource } from '../../api/assets.js';
import { insertUploadedImages } from '../../state/imageImport.js';
import { backend } from '../../backend/index.js';
import { ImageSearchNotice, needsSearchNotice } from '../ImageSearchNotice.js';
import { ImageSearchPanel } from '../ImageSearchPanel.js';
import {
  fetchMissingPictures,
  insertPictureGrid,
  pictureAsset,
  pictureAssets,
  pictureUrl,
} from './pictures.js';
import { useWordListStore } from './wordListState.js';

/**
 * Bilder zur Auswahl (Wortlisten-Werkstatt): je Wort der erste Treffer aus BildWort oder
 * ARASAAC, austauschbar über die vorhandene Bildsuche, einzeln oder alle aufs Blatt.
 */
export function PicturePanel({ words, onBack }: { words: string[]; onBack(): void }) {
  const pictures = useWordListStore((state) => state.pictures);
  const setPicture = useWordListStore((state) => state.setPicture);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [replacing, setReplacing] = useState<string | null>(null);
  const [source, setSource] = useState<ImageSource>('bildwort');
  const [inserted, setInserted] = useState('');
  const [notice, setNotice] = useState(() =>
    needsSearchNotice(backend.capabilities.directImageSearch),
  );

  useEffect(() => {
    if (notice) return;
    setBusy(true);
    setProblem('');
    void fetchMissingPictures(words)
      .catch((error: Error) => setProblem(error.message))
      .finally(() => setBusy(false));
  }, [words, notice]);

  const run = async (task: () => Promise<number>) => {
    setBusy(true);
    setProblem('');
    try {
      const count = await task();
      setInserted(
        count === 1 ? 'Ein Bild ist auf dem Blatt.' : `${count} Bilder sind auf dem Blatt.`,
      );
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Das Bild ließ sich nicht übernehmen.');
    } finally {
      setBusy(false);
    }
  };

  const insertOne = (word: string) =>
    run(async () => {
      const asset = await pictureAsset(word);
      if (!asset) return 0;
      insertUploadedImages([asset]);
      return 1;
    });

  const insertAll = () =>
    run(async () => {
      const assets = await pictureAssets(words);
      const ordered = words.map((word) => assets[word]).filter((asset) => !!asset);
      insertPictureGrid(ordered);
      return ordered.length;
    });

  const withPicture = words.filter((word) => pictures[word]).length;

  if (notice) {
    return (
      <div className="wordlist-pictures" aria-label="Bilder zur Auswahl" role="region">
        <div className="wordlist-count">
          <button type="button" onClick={onBack}>
            ← Zurück zu den Wörtern
          </button>
        </div>
        <ImageSearchNotice onAccept={() => setNotice(false)} />
      </div>
    );
  }

  return (
    <div className="wordlist-pictures" aria-label="Bilder zur Auswahl" role="region">
      <div className="wordlist-count">
        <button type="button" onClick={onBack}>
          ← Zurück zu den Wörtern
        </button>
        <strong aria-live="polite">
          {busy ? 'Bilder werden geholt …' : `${withPicture} von ${words.length} Wörtern mit Bild`}
        </strong>
        <button type="button" disabled={busy || !withPicture} onClick={() => void insertAll()}>
          Alle aufs Blatt
        </button>
      </div>
      {problem ? (
        <p className="error" role="alert">
          {problem}
        </p>
      ) : null}
      {inserted ? (
        <p className="hint" role="status">
          {inserted}
        </p>
      ) : null}

      {replacing ? (
        <div className="wordlist-replace">
          <div className="wordlist-count">
            <strong>Anderes Bild für „{replacing}“</strong>
            <select
              aria-label="Sammlung"
              value={source}
              onChange={(event) => setSource(event.target.value as ImageSource)}
            >
              <option value="bildwort">BildWort</option>
              <option value="arasaac">ARASAAC</option>
            </select>
            <button type="button" onClick={() => setReplacing(null)}>
              Abbrechen
            </button>
          </div>
          <ImageSearchPanel
            key={`${replacing}-${source}`}
            source={source}
            initialQuery={replacing}
            onPicked={(asset) => {
              setPicture(replacing, { source, asset });
              setReplacing(null);
            }}
          />
        </div>
      ) : null}

      <ul className="wordlist-picture-grid">
        {words.map((word) => {
          const choice = pictures[word];
          const url = choice ? pictureUrl(choice) : undefined;
          return (
            <li key={word}>
              <figure>
                {url ? (
                  <img src={url} alt={word} loading="lazy" />
                ) : (
                  <span className="wordlist-no-picture">
                    {word in pictures ? 'kein Bild' : '…'}
                  </span>
                )}
                <figcaption>{word}</figcaption>
              </figure>
              <div className="wordlist-picture-actions">
                <button
                  type="button"
                  aria-label={`Anderes Bild für ${word}`}
                  onClick={() => setReplacing(word)}
                >
                  Anderes Bild
                </button>
                <button
                  type="button"
                  aria-label={`${word} aufs Blatt`}
                  disabled={busy || !url}
                  onClick={() => void insertOne(word)}
                >
                  Aufs Blatt
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
