import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from './client.js';

const pdf = () =>
  new Response(new Blob(['%PDF-']), {
    status: 200,
    headers: { 'Content-Disposition': 'attachment; filename="blatt.pdf"' },
  });
const busy = () =>
  new Response(JSON.stringify({ error: 'PDF-Dienst belegt; später erneut versuchen' }), {
    status: 429,
  });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('PDF abrufen, wenn der PDF-Dienst belegt ist', () => {
  const options = { mode: 'worksheet', variants: 1, reroll: false, bleed: false } as const;

  it('versucht es nach einer kurzen Pause erneut', async () => {
    vi.useFakeTimers();
    const fetch = vi.fn().mockResolvedValueOnce(busy()).mockResolvedValueOnce(pdf());
    vi.stubGlobal('fetch', fetch);
    const result = api.printPdf('doc-1', options);
    await vi.runAllTimersAsync();
    await expect(result).resolves.toMatchObject({ fileName: 'blatt.pdf' });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('gibt nach mehreren belegten Versuchen mit verständlicher Meldung auf', async () => {
    vi.useFakeTimers();
    const fetch = vi.fn().mockImplementation(async () => busy());
    vi.stubGlobal('fetch', fetch);
    const result = api.printPdf('doc-1', options).catch((error: unknown) => error);
    await vi.runAllTimersAsync();
    const error = (await result) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(429);
    expect(fetch.mock.calls.length).toBeGreaterThan(2);
  });
});

describe('Arbeitsblatt einlesen', () => {
  it('gibt die genauen Probleme einer abgelehnten Datei weiter', async () => {
    const problems = [{ path: 'pages[0].items[2].kind', message: 'Unbekannte Aufgabenart' }];
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: 'Arbeitsblatt ist ungültig', problems }), {
          status: 422,
        }),
      ),
    );
    const error = await api.importDocument(new File(['x'], 'blatt.ablatt')).catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 422, message: 'Arbeitsblatt ist ungültig', problems });
  });
});
