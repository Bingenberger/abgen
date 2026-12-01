import { ImageIcon, ShuffleIcon } from '@phosphor-icons/react';
import type { Item } from '@abgen/model';
import { setItemProperty } from '../../state/actions.js';
import { useImageEditStore } from '../../state/imageEditStore.js';
import { regenerateTask } from '../../state/taskActions.js';

/**
 * Schnellbereich der Karte: das Wichtigste je Feldtyp. Alles Weitere steckt in
 * „Alle Einstellungen …“.
 */
export function CardQuick({ item }: { item: Item }) {
  switch (item.type) {
    case 'task':
      return (
        <button type="button" onClick={() => regenerateTask(item.id, { reroll: true })}>
          <ShuffleIcon size={17} aria-hidden="true" /> Neu würfeln
        </button>
      );
    case 'wordSearch':
    case 'letterCloud':
      return (
        <button
          type="button"
          onClick={() => setItemProperty([item.id], 'reseed' as never, (item.reseed + 1) as never)}
        >
          <ShuffleIcon size={17} aria-hidden="true" /> Neu würfeln
        </button>
      );
    case 'image':
      return (
        <button type="button" onClick={() => useImageEditStore.getState().open(item.id)}>
          <ImageIcon size={17} aria-hidden="true" /> Bild bearbeiten …
        </button>
      );
    default:
      return null;
  }
}
