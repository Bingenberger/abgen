import { api, saveBlob } from './client.js';

/**
 * Blatt als `.ablatt` herunterladen: alle Seiten, Bilder und Einstellungen. Vorher wird
 * gespeichert, damit auch die letzten Änderungen in der Datei stehen.
 */
export async function downloadDocument(
  documentId: string,
  beforeExport?: () => Promise<void>,
): Promise<void> {
  if (beforeExport) await beforeExport();
  saveBlob(await api.exportDocument(documentId));
}
