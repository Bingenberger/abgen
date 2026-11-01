import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { queueSubmission, flushSubmissions, pendingSubmissions } from './submissions.js';
const sample = {
  code: 'ABC234',
  documentRevision: 1,
  pseudonymId: 'Hase-7',
  answers: { a: '7' },
  attempts: { a: 1 },
  completed: true,
};
beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());
describe('Offline-Abgaben', () => {
  it('behält die Abgabe bei Netzausfall und entfernt sie erst nach Bestätigung', async () => {
    queueSubmission(sample);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    await expect(flushSubmissions()).rejects.toThrow('offline');
    expect(pendingSubmissions()).toHaveLength(1);
    const fetch = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetch);
    await flushSubmissions();
    expect(pendingSubmissions()).toHaveLength(0);
    expect(JSON.parse(fetch.mock.calls[0]![1].body)).toMatchObject(sample);
  });
  it('trennt Kinder und ersetzt ältere Stände nur für dasselbe Kind und dieselbe Fassung', () => {
    queueSubmission(sample);
    queueSubmission({ ...sample, pseudonymId: 'Igel-2' });
    queueSubmission({ ...sample, answers: { a: '9' } });
    expect(pendingSubmissions()).toHaveLength(2);
    expect(pendingSubmissions().find((s) => s.pseudonymId === 'Hase-7')?.answers).toEqual({
      a: '9',
    });
  });
  it('verliert einen während der Übertragung hinzugekommenen Stand nicht', async () => {
    queueSubmission(sample);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async () => {
        queueSubmission({ ...sample, answers: { a: '8' } });
        return { ok: true };
      }),
    );
    await flushSubmissions();
    expect(pendingSubmissions()[0]?.answers).toEqual({ a: '8' });
  });
});
