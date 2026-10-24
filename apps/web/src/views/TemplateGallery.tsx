import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, type TemplateSummary } from '../api/client.js';

export interface TemplateGalleryProps {
  /** Ein Blatt aus der Vorlage anlegen und öffnen. */
  onCreated(id: string): void;
}

const SCOPE_LABEL: Record<TemplateSummary['scope'], string> = {
  builtin: 'mitgeliefert',
  private: 'nur ich',
  school: 'ganze Schule',
};

/** Vorlagen: mitgelieferte, eigene und schulweite (Phase 4.3). */
export function TemplateGallery({ onCreated }: TemplateGalleryProps) {
  const [templates, setTemplates] = useState<TemplateSummary[] | null>(null);
  const [category, setCategory] = useState('alle');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await api.templates();
      setTemplates(result.templates);
      setError(null);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Vorlagen nicht ladbar.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (template: TemplateSummary) => {
    try {
      const created = await api.createFromTemplate(template.id);
      onCreated(created.id);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Anlegen fehlgeschlagen.');
    }
  };

  const toggleFavorite = async (template: TemplateSummary) => {
    await api.setTemplateFavorite(template.id, !template.favorite).catch(() => undefined);
    await load();
  };

  const setDefault = async (template: TemplateSummary) => {
    await api.setDefaultTemplate(template.isDefault ? null : template.id).catch(() => undefined);
    await load();
  };

  const remove = async (template: TemplateSummary) => {
    if (!window.confirm(`Vorlage „${template.title}“ wirklich löschen?`)) return;
    await api.deleteTemplate(template.id).catch(() => undefined);
    await load();
  };

  const categories = [...new Set((templates ?? []).map((template) => template.category))].sort(
    (a, b) => a.localeCompare(b, 'de-DE'),
  );

  // Favoriten zuerst, danach nach Kategorie und Name.
  const sorted = [...(templates ?? [])]
    .filter((template) => category === 'alle' || template.category === category)
    .sort((a, b) => {
      if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
      if (a.category !== b.category) return a.category.localeCompare(b.category, 'de-DE');
      return a.title.localeCompare(b.title, 'de-DE');
    });

  return (
    <section className="templates" aria-label="Vorlagen">
      <div className="templates-head">
        <h3>Vorlagen</h3>
        <label className="field">
          <span className="visually-hidden">Kategorie</span>
          <select
            aria-label="Kategorie"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="alle">Alle Kategorien</option>
            {categories.map((entry) => (
              <option key={entry} value={entry}>
                {entry}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      {templates === null ? <p className="hint">Wird geladen …</p> : null}

      <ul className="document-grid">
        {sorted.map((template) => (
          <li key={template.id} data-template={template.id}>
            <button
              type="button"
              className="document-card"
              onClick={() => void create(template)}
              aria-label={`Neues Arbeitsblatt aus ${template.title}`}
            >
              <span
                className="document-preview"
                /* Das Vorschaubild erzeugt der Server aus dem Dokumentmodell. */
                dangerouslySetInnerHTML={{ __html: template.preview }}
              />
              <strong>
                {template.favorite ? '★ ' : ''}
                {template.title}
              </strong>
              <span className="document-meta">
                {template.category} · {SCOPE_LABEL[template.scope]}
                {template.isDefault ? ' · Standard' : ''}
              </span>
              {template.description ? (
                <span className="document-tags">{template.description}</span>
              ) : null}
            </button>
            <span className="template-actions">
              <button
                type="button"
                onClick={() => void toggleFavorite(template)}
                aria-label={`${template.title} ${template.favorite ? 'aus den Favoriten nehmen' : 'zu den Favoriten'}`}
              >
                {template.favorite ? 'Favorit aus' : 'Favorit'}
              </button>
              <button
                type="button"
                onClick={() => void setDefault(template)}
                aria-label={`${template.title} als Standardvorlage`}
              >
                {template.isDefault ? 'Standard aus' : 'Standard'}
              </button>
              {template.builtIn ? null : (
                <button
                  type="button"
                  onClick={() => void remove(template)}
                  aria-label={`Vorlage ${template.title} löschen`}
                >
                  Löschen
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
