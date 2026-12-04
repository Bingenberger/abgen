// @vitest-environment node
import { createDocument, type Asset } from '@abgen/model';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { freshApi } from './testing.js';

function png(width = 4, height = 3): Uint8Array<ArrayBuffer> {
  const data = new Uint8Array(24);
  data.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13], 0);
  data.set(new TextEncoder().encode('IHDR'), 12);
  new DataView(data.buffer).setUint32(16, width);
  new DataView(data.buffer).setUint32(20, height);
  return data;
}

const fields = {
  name: 'Hund',
  license: { spdx: 'CC0-1.0', author: 'Ich', attributionRequired: false },
};

let made = 0;
beforeEach(() => {
  made = 0;
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => `blob:test/${++made}` }));
});
afterEach(() => vi.unstubAllGlobals());

describe('Bilder im Browser', () => {
  it('legt ein hochgeladenes Bild einmal ab, auch zweimal hochgeladen', async () => {
    const { images } = freshApi();
    const file = () => new File([png(640, 480)], 'hund.png', { type: 'image/png' });
    const first = await images.upload(file(), fields);
    const second = await images.upload(file(), fields);
    expect(second.hash).toBe(first.hash);
    expect(first.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(first).toMatchObject({
      kind: 'image',
      mime: 'image/png',
      meta: { name: 'Hund', widthPx: 640, heightPx: 480, tags: [] },
      license: { spdx: 'CC0-1.0', author: 'Ich', attributionRequired: false },
    });
    expect(images.assetUrl(first)).toMatch(/^blob:/);
  });

  it('lehnt SVG mit Skript und fremde Formate ab', async () => {
    const { images } = freshApi();
    const svg = new File(['<svg><script>x</script></svg>'], 'a.svg', { type: 'image/svg+xml' });
    await expect(images.upload(svg, fields)).rejects.toThrow(
      'Bitte ein SVG ohne Skripte und eingebettete Inhalte verwenden.',
    );
    const gif = new File(['GIF89a'], 'a.gif', { type: 'image/gif' });
    await expect(images.upload(gif, fields)).rejects.toThrow(
      'Erlaubt sind PNG, JPG, SVG und WebP.',
    );
  });

  it('zeigt nach dem Neuladen die Bilder eines geöffneten Blattes', async () => {
    const before = freshApi();
    const asset = await before.images.upload(
      new File([png()], 'h.png', { type: 'image/png' }),
      fields,
    );
    const { id } = await before.api.createDocument({
      ...createDocument({ title: 'Mit Bild' }),
      assets: { [asset.id]: asset },
    });
    const after = freshApi(before.name);
    expect(after.images.assetUrl(asset)).toBeUndefined();
    const loaded = await after.api.getDocument(id);
    expect(after.images.assetUrl(loaded.document.assets[asset.id])).toMatch(/^blob:/);
  });

  it('öffnet ein Blatt, dessen Bilddatei fehlt, ohne Fehler', async () => {
    const { api, images } = freshApi();
    const missing: Asset = {
      id: 'bild1',
      kind: 'image',
      mime: 'image/png',
      hash: 'a'.repeat(64),
      meta: { name: 'Fehlt', tags: [] },
      license: { spdx: 'CC0-1.0', author: 'Ich', attributionRequired: false },
    };
    const { id } = await api.createDocument({
      ...createDocument({ title: 'Ohne Datei' }),
      assets: { bild1: missing },
    });
    const loaded = await api.getDocument(id);
    expect(loaded.document.meta.title).toBe('Ohne Datei');
    expect(images.assetUrl(loaded.document.assets.bild1)).toBeUndefined();
  });
});
