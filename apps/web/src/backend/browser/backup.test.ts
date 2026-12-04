// @vitest-environment node
import { createDocument } from '@abgen/model';
import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { freshApi } from './testing.js';

const DAY = 24 * 60 * 60 * 1000;

async function filled() {
  const setup = freshApi();
  await setup.api.createDocument(createDocument({ title: 'Herbst' }));
  await setup.api.createDocument(createDocument({ title: 'Winter' }));
  const { id } = await setup.api.saveTemplate({
    title: 'Meine Vorlage',
    category: 'Deutsch',
    scope: 'private',
    document: createDocument({ title: 'Vorlagenblatt' }),
  });
  await setup.api.setTemplateFavorite(id, true);
  await setup.api.saveDictionary({ spelling: ['Zebra'], syllables: { Igel: 'I-gel' } });
  return setup;
}

describe('Sicherung aller Blätter', () => {
  it('sichert Blätter, Vorlagen und Wörterbuch und liest sie in einen leeren Browser ein', async () => {
    const source = await filled();
    const backup = await source.backup.write(new Date('2026-12-04T10:00:00Z'));
    expect(backup.fileName).toBe('abgen-sicherung-2026-12-04.zip');

    const target = freshApi();
    await target.api.saveDictionary({ spelling: ['Apfel'], syllables: { Igel: 'Ig-el' } });
    const result = await target.backup.read(new File([await backup.blob.arrayBuffer()], 'b.zip'));
    expect(result).toEqual({ documents: 2, templates: 1, skipped: 0 });
    const titles = (await target.api.listDocuments()).documents.map((entry) => entry.title).sort();
    expect(titles).toEqual(['Herbst', 'Winter']);
    const own = (await target.api.templates()).templates.filter((entry) => !entry.builtIn);
    expect(own).toHaveLength(1);
    expect(own[0]).toMatchObject({ title: 'Meine Vorlage', category: 'Deutsch', favorite: true });
    expect(await target.api.dictionary()).toMatchObject({
      spelling: ['Apfel', 'Zebra'],
      syllables: { Igel: 'Ig-el' },
    });
  });

  it('überschreibt beim zweiten Einlesen nichts, sondern fügt hinzu', async () => {
    const source = await filled();
    const backup = await source.backup.write();
    const bytes = await backup.blob.arrayBuffer();
    const target = freshApi();
    await target.backup.read(new File([bytes], 'b.zip'));
    await target.backup.read(new File([bytes], 'b.zip'));
    expect((await target.api.listDocuments()).documents).toHaveLength(4);
  });

  it('lehnt eine fremde Datei ab und lässt alles unberührt', async () => {
    const target = freshApi();
    await target.api.createDocument(createDocument({ title: 'Bleibt' }));
    await expect(target.backup.read(new File(['Hallo'], 'notiz.txt'))).rejects.toThrow(
      'Das ist keine abgen-Sicherung.',
    );
    await expect(
      target.backup.read(
        new File([zipSync({ 'x.txt': strToU8('x') }) as Uint8Array<ArrayBuffer>], 'fremd.zip'),
      ),
    ).rejects.toThrow('Das ist keine abgen-Sicherung.');
    expect((await target.api.listDocuments()).documents.map((entry) => entry.title)).toEqual([
      'Bleibt',
    ]);
  });

  it('liest aus einer teilweise kaputten Sicherung die guten Blätter', async () => {
    const source = await filled();
    const backup = await source.backup.write();
    const { unzipSync } = await import('fflate');
    const entries = unzipSync(new Uint8Array(await backup.blob.arrayBuffer()));
    const sheet = Object.keys(entries).find((name) => name.startsWith('blaetter/'))!;
    entries[sheet] = strToU8('kaputt');
    const target = freshApi();
    const result = await target.backup.read(
      new File([zipSync(entries) as Uint8Array<ArrayBuffer>], 'b.zip'),
    );
    expect(result).toEqual({ documents: 1, templates: 1, skipped: 1 });
  });

  it('erinnert nach 14 Tagen, aber nur wenn sich etwas geändert hat', async () => {
    const setup = freshApi();
    expect(await setup.backup.due(new Date())).toBe(false);
    await setup.api.createDocument(createDocument({ title: 'Neu' }));
    // Noch nie gesichert: gleich erinnern, aber nicht von „alter Sicherung“ sprechen.
    expect(await setup.backup.due(new Date())).toBe('never');
    const now = new Date('2026-12-04T10:00:00Z');
    await setup.backup.write(now);
    expect(await setup.backup.due(new Date(now.getTime() + 15 * DAY))).toBe(false);
    await setup.api.createDocument(createDocument({ title: 'Noch eins' }));
    expect(await setup.backup.due(new Date(now.getTime() + 13 * DAY))).toBe(false);
    expect(await setup.backup.due(new Date(now.getTime() + 15 * DAY))).toBe('stale');
  });
});
