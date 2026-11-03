import { newId } from '@abgen/model';

/** Abgaben bleiben bis zur bestätigten Übermittlung lokal, auch beim Kinderwechsel. */
export interface PendingSubmission {
  code: string;
  documentRevision: number;
  pseudonymId: string;
  answers: Record<string, string | number | null>;
  attempts: Record<string, number>;
  completed: boolean;
  nonce: string;
}
const KEY = 'abgen.pending-submissions.v1';
export function pendingSubmissions(): PendingSubmission[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as PendingSubmission[];
  } catch {
    return [];
  }
}
export function queueSubmission(submission: Omit<PendingSubmission, 'nonce'>): void {
  const queue = pendingSubmissions().filter(
    (entry) =>
      !(
        entry.code === submission.code &&
        entry.pseudonymId === submission.pseudonymId &&
        entry.documentRevision === submission.documentRevision
      ),
  );
  queue.push({ ...submission, nonce: newId() });
  // Nicht verschlucken: Ohne Speicher darf keine gesicherte Offline-Abgabe zugesagt werden.
  localStorage.setItem(KEY, JSON.stringify(queue));
}
let flushing: Promise<void> | null = null;
export function flushSubmissions(): Promise<void> {
  if (flushing) return flushing;
  flushing = (async () => {
    let failure: Error | null = null;
    for (const entry of pendingSubmissions()) {
      const response = await fetch(`/api/play/${encodeURIComponent(entry.code)}/submission`, {
        method: 'POST',
        headers: { 'X-Abgen-Request': '1', 'Content-Type': 'application/json' },
        body: JSON.stringify(entry),
      });
      if (!response.ok) {
        const problem = (await response.json().catch(() => ({}))) as {
          message?: string;
          error?: string;
        };
        failure = new Error(
          problem.message ?? problem.error ?? 'Abgabe konnte nicht übertragen werden.',
        );
        continue;
      }
      // Während der Anfrage kann eine neuere Abgabe desselben Kindes entstanden sein.
      localStorage.setItem(
        KEY,
        JSON.stringify(pendingSubmissions().filter((current) => current.nonce !== entry.nonce)),
      );
    }
    if (failure) throw failure;
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}
