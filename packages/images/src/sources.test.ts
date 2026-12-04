import { describe, expect, it, vi } from 'vitest';
import {
  fetchImage,
  importLicense,
  searchImages,
  trustedImageUrl,
  type SourceConfig,
} from './sources.js';

const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });

function config(responses: Record<string, () => Response>): SourceConfig & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    galleryOrigin: 'https://bilder.gsndk.de',
    fetch: vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      calls.push(url);
      const match = Object.keys(responses).find((prefix) => url.startsWith(prefix));
      if (!match) throw new Error(`unerwartete Anfrage ${url}`);
      return responses[match]!();
    }) as unknown as typeof fetch,
  };
}

describe('ARASAAC', () => {
  it('liefert Piktogramme mit Lizenz und Bildnachweis', async () => {
    const setup = config({
      'https://api.arasaac.org/v1/pictograms/de/search/Hund': () =>
        json([{ _id: 7202, keywords: [{ keyword: 'Hund' }] }]),
    });
    const result = await searchImages('arasaac', 'Hund', 1, setup);
    expect(result.items[0]).toMatchObject({
      id: '7202',
      title: 'Hund',
      thumb: 'https://static.arasaac.org/pictograms/7202/7202_300.png',
      full: 'https://static.arasaac.org/pictograms/7202/7202_500.png',
      license: {
        spdx: 'CC-BY-NC-SA-4.0',
        attributionRequired: true,
        attributionText: 'Piktogramm: Sergio Palao · ARASAAC (arasaac.org) · CC BY-NC-SA 4.0',
      },
    });
  });

  it('liefert für eine Suche ohne Treffer eine leere Liste', async () => {
    const setup = config({
      'https://api.arasaac.org/': () => new Response('[]', { status: 404 }),
    });
    expect((await searchImages('arasaac', 'Xyzzy', 1, setup)).items).toEqual([]);
  });
});

describe('BildWort', () => {
  it('sucht mit Seitenversatz, ohne die Redaktionsliste zu füllen, und merkt sich die Fassung', async () => {
    const setup = config({
      'https://symbole.urff.app/api/v1/search': () =>
        json({
          items: [
            {
              id: 'hund',
              label: 'Hund',
              revision: 'hund-grund-01',
              license: 'CC-BY-4.0',
              licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
              attribution: 'symbole.urff.app',
              imageUrl: 'https://bilder.bildwort.app/images/abc.png',
              transparentPngUrl: 'https://bilder.bildwort.app/images/def.png',
            },
          ],
          total: 61,
          nextOffset: 30,
        }),
    });
    const result = await searchImages('bildwort', 'Hund', 2, setup);
    const url = new URL(setup.calls[0]!);
    expect(url.searchParams.get('q')).toBe('Hund');
    expect(url.searchParams.get('offset')).toBe('30');
    expect(url.searchParams.get('report')).toBe('0');
    expect(result.more).toBe(true);
    expect(result.items[0]).toMatchObject({
      id: 'hund',
      title: 'Hund',
      full: 'https://bilder.bildwort.app/images/def.png',
      revision: 'hund-grund-01',
      license: {
        spdx: 'CC-BY-4.0',
        attributionRequired: true,
        attributionText: 'symbole.urff.app · CC BY 4.0',
        sourceUrl: 'https://symbole.urff.app/api/v1/symbols/hund',
      },
    });
  });

  it('übernimmt die SVG (durchsichtig, scharf) und zeigt die durchsichtige PNG als Vorschau', async () => {
    const setup = config({
      'https://symbole.urff.app/api/v1/search': () =>
        json({
          items: [
            {
              id: 'hund',
              label: 'Hund',
              imageUrl: 'https://bilder.bildwort.app/images/abc.png',
              transparentPngUrl: 'https://bilder.bildwort.app/images/def.png',
              svgUrl: 'https://bilder.bildwort.app/images/0123456789abcdef.svg',
            },
            {
              id: 'katze',
              label: 'Katze',
              imageUrl: 'https://bilder.bildwort.app/images/111.png',
              transparentPngUrl: 'https://bilder.bildwort.app/images/222.png',
            },
          ],
          nextOffset: 0,
        }),
    });
    const result = await searchImages('bildwort', 'Hund', 1, setup);
    expect(result.items[0]).toMatchObject({
      full: 'https://bilder.bildwort.app/images/0123456789abcdef.svg',
      thumb: 'https://bilder.bildwort.app/images/def.png',
    });
    // Ohne SVG: die durchsichtige PNG.
    expect(result.items[1]).toMatchObject({
      full: 'https://bilder.bildwort.app/images/222.png',
      thumb: 'https://bilder.bildwort.app/images/222.png',
    });
  });
});

describe('Schulgalerie', () => {
  it('liefert Bilder der Galerie als gemeinfrei', async () => {
    const setup = config({
      'https://bilder.gsndk.de/api/v1/images': () =>
        json({
          items: [
            {
              id: 21263,
              description: 'Wolf',
              display_url: '/media/display/Wolf_1.webp',
              thumbnail_url: '/media/thumbnails/Wolf_1.webp',
              license: 'KI-generiert, CC0 1.0 (gemeinfrei), Namensnennung nicht erforderlich',
            },
          ],
          total_pages: 1,
        }),
    });
    const result = await searchImages('galerie', 'Wolf', 1, setup);
    expect(result.items[0]).toMatchObject({
      id: '21263',
      title: 'Wolf',
      full: 'https://bilder.gsndk.de/media/display/Wolf_1.webp',
      license: { spdx: 'CC0-1.0', attributionRequired: false },
    });
  });

  it('meldet eine abgeschaltete Galerie verständlich', async () => {
    await expect(searchImages('galerie', 'x', 1, { galleryOrigin: '' })).rejects.toThrow(
      /nicht eingerichtet/,
    );
  });
});

describe('Bilder laden', () => {
  const setup: SourceConfig = { galleryOrigin: 'https://bilder.gsndk.de' };

  it('lädt nur Adressen der jeweiligen Quelle', () => {
    expect(
      trustedImageUrl('arasaac', 'https://static.arasaac.org/pictograms/7202/7202_500.png', setup),
    ).toBe(true);
    expect(
      trustedImageUrl(
        'bildwort',
        'https://bilder.bildwort.app/images/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png',
        setup,
      ),
    ).toBe(true);
    expect(
      trustedImageUrl('galerie', 'https://bilder.gsndk.de/media/display/Wolf_1.webp', setup),
    ).toBe(true);
    expect(trustedImageUrl('arasaac', 'https://example.org/x.png', setup)).toBe(false);
    expect(
      trustedImageUrl('bildwort', 'https://bilder.bildwort.app.evil.org/images/a.png', setup),
    ).toBe(false);
    expect(trustedImageUrl('galerie', 'http://169.254.169.254/latest', setup)).toBe(false);
  });

  it('nimmt nur Rasterbilder bis zur Größengrenze an', async () => {
    const image = config({
      'https://static.arasaac.org/': () =>
        new Response(new Uint8Array([137, 80, 78, 71]), {
          headers: { 'Content-Type': 'image/png' },
        }),
    });
    await expect(
      fetchImage('https://static.arasaac.org/pictograms/1/1_500.png', image),
    ).resolves.toMatchObject({
      mime: 'image/png',
    });
    const html = config({
      'https://static.arasaac.org/': () =>
        new Response('<html>', { headers: { 'Content-Type': 'text/html' } }),
    });
    await expect(
      fetchImage('https://static.arasaac.org/pictograms/1/1_500.png', html),
    ).rejects.toThrow();
  });
});

describe('Kopfzeilen der Anfrage', () => {
  const seen = (setup: SourceConfig) =>
    new Headers(
      (vi.mocked(setup.fetch!).mock.calls[0]?.[1] as RequestInit | undefined)?.headers,
    ).get('User-Agent');

  it('sendet ohne userAgent keinen User-Agent (Browser: keine CORS-Vorabanfrage)', async () => {
    const setup = config({ 'https://api.arasaac.org/': () => json([]) });
    await searchImages('arasaac', 'Hund', 1, setup);
    expect(seen(setup)).toBeNull();
  });

  it('sendet den angegebenen userAgent (Server)', async () => {
    const setup = {
      ...config({ 'https://api.arasaac.org/': () => json([]) }),
      userAgent: 'abgen/1.0',
    };
    await searchImages('arasaac', 'Hund', 1, setup);
    expect(seen(setup)).toBe('abgen/1.0');
  });
});

describe('Lizenz beim Übernehmen', () => {
  it('bestimmt die Lizenz aus der Quelle', () => {
    expect(importLicense('arasaac', '7202', '')).toMatchObject({
      spdx: 'CC-BY-NC-SA-4.0',
      sourceUrl: 'https://arasaac.org/pictograms/de/7202',
    });
    expect(importLicense('bildwort', 'hund', '').spdx).toBe('CC-BY-4.0');
    expect(importLicense('galerie', '1', 'https://bilder.example')).toEqual({
      spdx: 'CC0-1.0',
      attributionRequired: false,
      sourceUrl: 'https://bilder.example/',
    });
  });
});
