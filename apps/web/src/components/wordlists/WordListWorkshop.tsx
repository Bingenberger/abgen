import { useState } from 'react';
import type { WordEntry } from '@abgen/text';
import { addAssets, insertItem } from '../../state/actions.js';
import { exerciseInsert, exerciseOptions, exerciseWords, type ExerciseId } from './exercises.js';
import { PicturePanel } from './PicturePanel.js';
import { pictureAssets } from './pictures.js';
import { WordListDialog } from './WordListDialog.js';
import { useWordListStore } from './wordListState.js';

/** Werkstatt mit ihren Aktionen (Bilder holen, Übungen erstellen). */
export function WordListWorkshop({ open, onClose }: { open: boolean; onClose(): void }) {
  const [pictureWords, setPictureWords] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const close = () => {
    setPictureWords(null);
    setNotice('');
    onClose();
  };

  const create = async (id: ExerciseId, selected: WordEntry[]) => {
    const option = exerciseOptions().find((entry) => entry.id === id)!;
    setBusy(true);
    setNotice('');
    try {
      let entries = exerciseWords(id, selected);
      const pictures: Record<string, string> = {};
      if (option.needsPictures) {
        const assets = await pictureAssets(entries.map((entry) => entry.word));
        for (const [word, asset] of Object.entries(assets)) pictures[word] = asset.id;
        addAssets(Object.values(assets));
        entries = entries.filter((entry) => pictures[entry.word]);
        if (!entries.length) {
          setNotice('Zu keinem ausgewählten Wort gibt es ein Bild.');
          return;
        }
      }
      const context = {
        pictures,
        ...(useWordListStore.getState().filter.containsAll
          ? { containsAll: useWordListStore.getState().filter.containsAll! }
          : {}),
      };
      for (const { type, options } of exerciseInsert(id, entries, context)) {
        insertItem(type, options);
      }
      close();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Die Übung ließ sich nicht anlegen.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <WordListDialog
      open={open}
      onClose={close}
      panel={
        pictureWords ? (
          <PicturePanel words={pictureWords} onBack={() => setPictureWords(null)} />
        ) : undefined
      }
      actions={(selected) => (
        <>
          <button
            type="button"
            className="primary"
            disabled={!selected.length}
            onClick={() => setPictureWords(selected.map((entry) => entry.word))}
          >
            Bilder holen
          </button>
          <label className="wordlist-exercise">
            <span className="visually-hidden">Übung erstellen</span>
            <select
              aria-label="Übung erstellen"
              value=""
              disabled={!selected.length || busy}
              onChange={(event) => {
                if (event.target.value) void create(event.target.value as ExerciseId, selected);
              }}
            >
              <option value="">{busy ? 'Übung wird angelegt …' : 'Übung erstellen …'}</option>
              {exerciseOptions().map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          {notice ? (
            <span className="hint" role="status">
              {notice}
            </span>
          ) : null}
        </>
      )}
    />
  );
}
