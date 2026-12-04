/**
 * Zugang zur abgen-API. Welche Umsetzung dahinter steht (Server oder Browser), entscheidet
 * der Build über `#backend`.
 */
import { backend } from '../backend/index.js';

export * from './types.js';

/** Datei im Browser speichern. */
export function saveBlob({ blob, fileName }: { blob: Blob; fileName: string }): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  // Objekt-URLs geben ihren Speicher erst beim Widerrufen frei.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const api = backend.api;
