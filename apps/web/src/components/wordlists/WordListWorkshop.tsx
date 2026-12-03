import { WordListDialog } from './WordListDialog.js';

/** Werkstatt mit ihren Aktionen (Bilder holen, Übungen erstellen). */
export function WordListWorkshop({ open, onClose }: { open: boolean; onClose(): void }) {
  return <WordListDialog open={open} onClose={onClose} />;
}
