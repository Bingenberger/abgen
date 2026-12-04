// @vitest-environment node
import { createDocument, STARTER_TEMPLATES } from '@abgen/model';
import { describe, expect, it } from 'vitest';
import { freshApi } from './testing.js';

describe('Vorlagen im Browser', () => {
  it('zeigt die eingebauten Vorlagen', async () => {
    const { api } = freshApi();
    const { templates, defaultTemplateId } = await api.templates();
    expect(defaultTemplateId).toBeNull();
    const builtIn = templates.filter((entry) => entry.builtIn);
    expect(builtIn).toHaveLength(STARTER_TEMPLATES.length);
    expect(builtIn[0]).toMatchObject({ scope: 'builtin', favorite: false, isDefault: false });
    expect(builtIn[0]!.preview.startsWith('<svg')).toBe(true);
  });

  it('legt eine eigene Vorlage an, merkt Favorit und Standard, löscht sie', async () => {
    const { api } = freshApi();
    const { id } = await api.saveTemplate({
      title: 'Meine Vorlage',
      category: 'Deutsch',
      scope: 'private',
      document: createDocument({ title: 'Blatt' }),
    });
    await api.setTemplateFavorite(id, true);
    await api.setDefaultTemplate(id);
    const { templates, defaultTemplateId } = await api.templates();
    expect(defaultTemplateId).toBe(id);
    expect(templates.find((entry) => entry.id === id)).toMatchObject({
      title: 'Meine Vorlage',
      category: 'Deutsch',
      scope: 'private',
      favorite: true,
      isDefault: true,
      builtIn: false,
    });
    await api.deleteTemplate(id);
    expect((await api.templates()).templates.some((entry) => entry.id === id)).toBe(false);
  });

  it('legt ein Blatt aus einer eingebauten und aus einer eigenen Vorlage an', async () => {
    const { api } = freshApi();
    const starter = STARTER_TEMPLATES[0]!;
    const fromStarter = await api.createFromTemplate(starter.id, 'Aus Starter');
    expect((await api.getDocument(fromStarter.id)).document.meta.title).toBe('Aus Starter');

    const { id } = await api.saveTemplate({
      title: 'Eigen',
      category: 'Allgemein',
      scope: 'private',
      document: createDocument({ title: 'Eigenes Blatt' }),
    });
    const fromOwn = await api.createFromTemplate(id);
    expect((await api.getDocument(fromOwn.id)).document.meta.title).toBe('Eigenes Blatt');
    expect((await api.templateDocument(id)).document.meta.title).toBe('Eigenes Blatt');
    await expect(api.createFromTemplate('gibt-es-nicht')).rejects.toMatchObject({ status: 404 });
  });
});
