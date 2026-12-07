/**
 * Ordner für Arbeitsblätter (eigene und Schulbibliothek): gemeinsame Regeln für Server und
 * HTML-Fassung. Der Ordner gehört zum Konto, nie zum Dokument.
 */

export const MAX_FOLDER_DEPTH = 3;
export const MAX_FOLDER_NAME = 60;

export interface FolderNode {
  id: string;
  parentId: string | null;
  name: string;
}

export const FOLDER_MESSAGES = {
  empty: 'Der Ordnername darf nicht leer sein.',
  tooLong: 'Der Ordnername darf höchstens 60 Zeichen haben.',
  slash: 'Der Ordnername darf keinen Schrägstrich enthalten.',
  duplicate: 'Es gibt hier schon einen Ordner mit diesem Namen.',
  tooDeep: 'Ordner dürfen höchstens drei Ebenen tief sein.',
  cycle: 'Ein Ordner kann nicht in sich selbst liegen.',
  notFound: 'Ordner nicht gefunden.',
  notEmpty: 'Der Ordner ist nicht leer.',
  chooseSchoolFolder: 'Bitte einen Ordner der Schulbibliothek wählen.',
} as const;

export function cleanFolderName(name: string): { name: string } | { problem: string } {
  const trimmed = name.trim();
  if (!trimmed) return { problem: FOLDER_MESSAGES.empty };
  if (trimmed.length > MAX_FOLDER_NAME) return { problem: FOLDER_MESSAGES.tooLong };
  if (trimmed.includes('/')) return { problem: FOLDER_MESSAGES.slash };
  return { name: trimmed };
}

/** Ordner von oben bis `id` (für Pfadleiste und Trefferanzeige); leer bei unbekannter Id. */
export function folderPath<T extends FolderNode>(folders: readonly T[], id: string | null): T[] {
  const byId = new Map(folders.map((folder) => [folder.id, folder]));
  const path: T[] = [];
  let current = id ? byId.get(id) : undefined;
  while (current && path.length <= folders.length) {
    path.unshift(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return path;
}

/** Tiefe eines Ordners: oberste Ebene = 1. */
export function folderDepth(folders: readonly FolderNode[], id: string): number {
  return folderPath(folders, id).length;
}

/** Kinder eines Ordners (null = oberste Ebene), sortiert nach Name (de). */
export function childFolders<T extends FolderNode>(
  folders: readonly T[],
  parentId: string | null,
): T[] {
  return folders
    .filter((folder) => folder.parentId === parentId)
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

/** Höhe des Teilbaums unter `id` (ein Ordner ohne Unterordner = 1). */
function subtreeHeight(
  folders: readonly FolderNode[],
  id: string,
  seen = new Set<string>(),
): number {
  if (seen.has(id)) return 1;
  seen.add(id);
  const children = folders.filter((folder) => folder.parentId === id);
  return 1 + Math.max(0, ...children.map((child) => subtreeHeight(folders, child.id, seen)));
}

/** Prüft Anlegen (`id` fehlt) oder Ändern/Verschieben; `null` = in Ordnung. */
export function placementProblem(
  folders: readonly FolderNode[],
  change: { id?: string; parentId: string | null; name: string },
): string | null {
  const cleaned = cleanFolderName(change.name);
  if ('problem' in cleaned) return cleaned.problem;
  const { id, parentId } = change;
  if (parentId !== null && !folders.some((folder) => folder.id === parentId)) {
    return FOLDER_MESSAGES.notFound;
  }
  if (id && parentId !== null && folderPath(folders, parentId).some((f) => f.id === id)) {
    return FOLDER_MESSAGES.cycle;
  }
  const parentDepth = parentId === null ? 0 : folderDepth(folders, parentId);
  const height = id ? subtreeHeight(folders, id) : 1;
  if (parentDepth + height > MAX_FOLDER_DEPTH) return FOLDER_MESSAGES.tooDeep;
  const lower = cleaned.name.toLocaleLowerCase('de');
  const duplicate = folders.some(
    (folder) =>
      folder.id !== id &&
      folder.parentId === parentId &&
      folder.name.toLocaleLowerCase('de') === lower,
  );
  return duplicate ? FOLDER_MESSAGES.duplicate : null;
}
