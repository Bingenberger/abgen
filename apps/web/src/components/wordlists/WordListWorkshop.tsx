import { useState } from 'react';
import { PicturePanel } from './PicturePanel.js';
import { WordListDialog } from './WordListDialog.js';

/** Werkstatt mit ihren Aktionen (Bilder holen, Übungen erstellen). */
export function WordListWorkshop({ open, onClose }: { open: boolean; onClose(): void }) {
  const [pictureWords, setPictureWords] = useState<string[] | null>(null);
  return (
    <WordListDialog
      open={open}
      onClose={() => {
        setPictureWords(null);
        onClose();
      }}
      panel={
        pictureWords ? (
          <PicturePanel words={pictureWords} onBack={() => setPictureWords(null)} />
        ) : undefined
      }
      actions={(selected) => (
        <button
          type="button"
          className="primary"
          disabled={!selected.length}
          onClick={() => setPictureWords(selected.map((entry) => entry.word))}
        >
          Bilder holen
        </button>
      )}
    />
  );
}
