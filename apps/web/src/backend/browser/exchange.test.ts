// @vitest-environment node
import { createDocument, EXCHANGE_VERSION } from '@abgen/model';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { freshApi } from './testing.js';

function png(): Uint8Array<ArrayBuffer> {
  const data = new Uint8Array(24);
  data.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13], 0);
  data.set(new TextEncoder().encode('IHDR'), 12);
  new DataView(data.buffer).setUint32(16, 8);
  new DataView(data.buffer).setUint32(20, 8);
  return data;
}
const fields = {
  name: 'Hund',
  license: { spdx: 'CC0-1.0', author: 'Ich', attributionRequired: false },
};
const file = (bytes: Uint8Array, name = 'blatt.ablatt') =>
  new File([bytes as Uint8Array<ArrayBuffer>], name);

beforeEach(() => {
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:test/1' }));
});
afterEach(() => vi.unstubAllGlobals());

describe('.ablatt im Browser', () => {
  it('schreibt das Format des Servers und liest es samt Bild wieder ein', async () => {
    const source = freshApi();
    const asset = await source.images.upload(
      new File([png()], 'h.png', { type: 'image/png' }),
      fields,
    );
    const { id } = await source.api.createDocument({
      ...createDocument({ title: 'Silben üben' }),
      assets: { [asset.id]: asset },
    });
    const exported = await source.api.exportDocument(id);
    expect(exported.fileName).toBe('Silben-üben.ablatt');

    const entries = unzipSync(new Uint8Array(await exported.blob.arrayBuffer()));
    expect(Object.keys(entries).sort()).toEqual([
      'assets/' + asset.hash,
      'document.json',
      'manifest.json',
    ]);
    const manifest = JSON.parse(new TextDecoder().decode(entries['manifest.json'])) as Record<
      string,
      unknown
    >;
    expect(manifest).toMatchObject({
      format: 'ablatt',
      version: EXCHANGE_VERSION,
      title: 'Silben üben',
    });

    const target = freshApi();
    const imported = await target.api.importDocument(
      file(new Uint8Array(await exported.blob.arrayBuffer())),
    );
    expect(imported.title).toBe('Silben üben');
    expect(imported.id).not.toBe(id);
    const loaded = await target.api.getDocument(imported.id);
    expect(target.images.assetUrl(loaded.document.assets[asset.id])).toMatch(/^blob:/);
  });

  it('liest eine Datei im Aufbau der Server-Fassung', async () => {
    const document = createDocument({ title: 'Vom Server' });
    const zip = zipSync({
      'manifest.json': strToU8(
        JSON.stringify({ format: 'ablatt', version: 1, title: 'Vom Server' }),
      ),
      'document.json': strToU8(JSON.stringify(document, null, 2)),
    });
    const { api } = freshApi();
    const imported = await api.importDocument(file(zip));
    expect((await api.getDocument(imported.id)).document.meta.title).toBe('Vom Server');
  });

  it('meldet fremde und unvollständige Dateien wie der Server', async () => {
    const { api } = freshApi();
    await expect(api.importDocument(file(strToU8('kein zip')))).rejects.toMatchObject({
      status: 415,
      message: 'Das ist keine gültige .ablatt-Datei.',
    });
    await expect(
      api.importDocument(file(zipSync({ 'manifest.json': strToU8('{}') }))),
    ).rejects.toMatchObject({
      status: 422,
      message: 'In der Datei fehlt das Arbeitsblatt (document.json).',
    });
    expect((await api.listDocuments()).documents).toEqual([]);
  });

  it('lehnt eine veränderte Bilddatei ab', async () => {
    const source = freshApi();
    const asset = await source.images.upload(
      new File([png()], 'h.png', { type: 'image/png' }),
      fields,
    );
    const document = { ...createDocument({ title: 'Bild' }), assets: { [asset.id]: asset } };
    const zip = zipSync({
      'document.json': strToU8(JSON.stringify(document)),
      [`assets/${asset.hash}`]: strToU8('etwas anderes'),
    });
    await expect(freshApi().api.importDocument(file(zip))).rejects.toMatchObject({ status: 422 });
  });
});
