// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { freshApi } from './testing.js';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function png(): Uint8Array<ArrayBuffer> {
  const data = new Uint8Array(24);
  data.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13], 0);
  data.set(new TextEncoder().encode('IHDR'), 12);
  new DataView(data.buffer).setUint32(16, 500);
  new DataView(data.buffer).setUint32(20, 500);
  return data;
}

function services(routes: Record<string, () => Response>) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetchImpl = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, ...(init ? { init } : {}) });
    const match = Object.keys(routes).find((prefix) => url.startsWith(prefix));
    if (!match) throw new TypeError('Failed to fetch');
    return routes[match]!();
  }) as unknown as typeof fetch;
  return { calls, fetchImpl };
}

beforeEach(() => {
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:test/1' }));
});
afterEach(() => vi.unstubAllGlobals());

describe('Bildersuche direkt aus dem Browser', () => {
  it('sucht bei ARASAAC ohne User-Agent und zeigt die Vorschau direkt', async () => {
    const { calls, fetchImpl } = services({
      'https://api.arasaac.org/v1/pictograms/de/search/Hund': () =>
        json([{ _id: 7202, keywords: [{ keyword: 'Hund' }] }]),
    });
    const { images } = freshApi(undefined, fetchImpl);
    const result = await images.search('arasaac', 'Hund');
    expect(result.items[0]).toMatchObject({ id: '7202', title: 'Hund' });
    expect(new Headers(calls[0]!.init?.headers).get('User-Agent')).toBeNull();
    const thumb = result.items[0]!.thumb;
    expect(images.previewUrl('arasaac', thumb)).toBe(thumb);
  });

  it('liefert ohne Treffer (ARASAAC 404) eine leere Liste', async () => {
    const { fetchImpl } = services({ 'https://api.arasaac.org/': () => json({}, 404) });
    const { images } = freshApi(undefined, fetchImpl);
    expect((await images.search('arasaac', 'Xyz')).items).toEqual([]);
  });

  it('meldet einen nicht erreichbaren Dienst verständlich', async () => {
    const { fetchImpl } = services({});
    const { images } = freshApi(undefined, fetchImpl);
    await expect(images.search('bildwort', 'Hund')).rejects.toThrow(
      'Die Bildsammlung ist gerade nicht erreichbar.',
    );
  });

  it('sucht in der Schulgalerie und übernimmt ein Bild als CC0', async () => {
    const { calls, fetchImpl } = services({
      'https://bilder.gsndk.de/api/v1/images?page=1&per_page=': () =>
        json({
          items: [
            {
              id: 21417,
              description: 'Zylinderhut',
              thumbnail_url: '/media/thumbnails/Zylinder_194db65e.webp',
              display_url: '/media/display/Zylinder_194db65e.webp',
            },
          ],
          total_pages: 1,
        }),
      'https://bilder.gsndk.de/media/display/Zylinder_194db65e.webp': () =>
        new Response(png(), { headers: { 'Content-Type': 'image/png' } }),
    });
    const { images } = freshApi(undefined, fetchImpl);
    const result = await images.search('galerie', 'Hut');
    expect(calls[0]!.url).toContain('q=Hut');
    expect(calls[0]!.init).toMatchObject({ mode: 'cors', credentials: 'omit' });
    const item = result.items[0]!;
    expect(item).toMatchObject({
      id: '21417',
      title: 'Zylinderhut',
      thumb: 'https://bilder.gsndk.de/media/thumbnails/Zylinder_194db65e.webp',
    });
    expect(images.previewUrl('galerie', item.thumb)).toBe(item.thumb);
    const asset = await images.importFound('galerie', item);
    expect(asset.license).toMatchObject({
      spdx: 'CC0-1.0',
      attributionRequired: false,
      sourceUrl: 'https://bilder.gsndk.de/',
    });
  });

  it('übernimmt aus der Schulgalerie nur deren Bildadressen', async () => {
    const { images } = freshApi(undefined, services({}).fetchImpl);
    await expect(
      images.importFound('galerie', {
        id: '1',
        title: 'x',
        thumb: '',
        full: 'https://bilder.gsndk.de.evil.example/media/display/a.webp',
      }),
    ).rejects.toThrow('Diese Bildadresse gehört nicht zur Sammlung.');
  });

  it('übernimmt ein ARASAAC-Bild mit Lizenz ins Bildlager', async () => {
    const { calls, fetchImpl } = services({
      'https://static.arasaac.org/pictograms/7202/7202_500.png': () =>
        new Response(png(), { headers: { 'Content-Type': 'image/png' } }),
    });
    const { images } = freshApi(undefined, fetchImpl);
    const asset = await images.importFound('arasaac', {
      id: '7202',
      title: 'Hund',
      thumb: 'https://static.arasaac.org/pictograms/7202/7202_300.png',
      full: 'https://static.arasaac.org/pictograms/7202/7202_500.png',
    });
    expect(asset).toMatchObject({
      mime: 'image/png',
      meta: { name: 'Hund', tags: ['arasaac', 'arasaac:7202'], widthPx: 500, heightPx: 500 },
      license: { spdx: 'CC-BY-NC-SA-4.0', attributionRequired: true },
    });
    expect(calls[0]!.init).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer' });
    expect(images.assetUrl(asset)).toMatch(/^blob:/);
  });

  it('übernimmt keine fremden Adressen', async () => {
    const { images } = freshApi(undefined, services({}).fetchImpl);
    await expect(
      images.importFound('arasaac', {
        id: '1',
        title: 'x',
        thumb: '',
        full: 'https://evil.example/a.png',
      }),
    ).rejects.toThrow('Diese Bildadresse gehört nicht zur Sammlung.');
  });

  it('findet das erste Bild je Wort, BildWort zuerst', async () => {
    const { fetchImpl } = services({
      'https://symbole.urff.app/api/v1/search?q=Hund': () =>
        json({
          items: [
            {
              id: 'hund',
              label: 'Hund',
              svgUrl: 'https://bilder.bildwort.app/images/0123456789abcdef0123.svg',
            },
          ],
        }),
      'https://symbole.urff.app/api/v1/search?q=Xyz': () => json({ items: [] }),
      'https://api.arasaac.org/': () => json({}, 404),
    });
    const { images } = freshApi(undefined, fetchImpl);
    const found = await images.firstImages(['Hund', 'Xyz']);
    expect(found[0]).toMatchObject({ word: 'Hund', source: 'bildwort', image: { id: 'hund' } });
    expect(found[1]).toEqual({ word: 'Xyz', source: null, image: null });
  });
});
