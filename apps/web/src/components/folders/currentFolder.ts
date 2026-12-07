/**
 * Der offene Ordner der Übersicht überdauert den Wechsel in den Editor (die Übersicht wird
 * dabei abgebaut): gemerkt für diesen Tab in `sessionStorage`.
 */
export const CURRENT_FOLDER_KEY = 'abgen-ordner';

type Read = Pick<Storage, 'getItem'>;
type Write = Pick<Storage, 'setItem' | 'removeItem'>;

const session = (): (Read & Write) | undefined => {
  try {
    return globalThis.sessionStorage;
  } catch {
    return undefined;
  }
};

export function readCurrentFolder(storage: Read | undefined = session()): string | null {
  try {
    return storage?.getItem(CURRENT_FOLDER_KEY) || null;
  } catch {
    return null;
  }
}

export function writeCurrentFolder(
  id: string | null,
  storage: Write | undefined = session(),
): void {
  try {
    if (id) storage?.setItem(CURRENT_FOLDER_KEY, id);
    else storage?.removeItem(CURRENT_FOLDER_KEY);
  } catch {
    // Ohne Speicher beginnt die Übersicht beim nächsten Mal oben.
  }
}
