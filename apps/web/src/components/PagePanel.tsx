import { useEditorStore } from '../state/editorStore.js';
import { setTeacherNote } from '../state/documentActions.js';
import { richTextToPlain, type Differentiation } from '@abgen/model';
import { useSelectionStore } from '../state/selectionStore.js';
import { addGuide, addPage, removeGuide, removePage, toggleAnchor } from '../state/actions.js';
import { useViewStore } from '../state/viewStore.js';

/** Niveau-Vorschau (Phase 8.2): zeigt nur Felder einer Stufe. */
export function LevelPreview() {
  const level = useViewStore((state) => state.level);
  const setLevel = useViewStore((state) => state.setLevel);
  return (
    <label className="field">
      <span>Niveau-Vorschau</span>
      <select
        aria-label="Niveau-Vorschau"
        value={level}
        onChange={(event) => setLevel(event.target.value as Differentiation)}
      >
        <option value="none">alle Felder</option>
        <option value="basic">Grundniveau ★</option>
        <option value="standard">mittleres Niveau ★★</option>
        <option value="advanced">erweitertes Niveau ★★★</option>
      </select>
    </label>
  );
}

/** Seitenliste mit Hinzufügen und Löschen. */
export function PageList() {
  const document_ = useEditorStore((state) => state.document);
  const pageIndex = useSelectionStore((state) => state.pageIndex);
  const setPage = useSelectionStore((state) => state.setPage);
  return (
    <section className="pages">
      <h2>Seiten</h2>
      <ol className="page-list">
        {document_.pages.map((entry, index) => (
          <li key={entry.id}>
            <button type="button" aria-current={index === pageIndex} onClick={() => setPage(index)}>
              Seite {index + 1}
              <em>{entry.items.length} Felder</em>
            </button>
          </li>
        ))}
      </ol>
      <div className="button-row">
        <button type="button" onClick={() => addPage()}>
          Seite hinzufügen
        </button>
        <button
          type="button"
          onClick={() => removePage(pageIndex)}
          disabled={document_.pages.length < 2}
        >
          Seite löschen
        </button>
      </div>
    </section>
  );
}

/** Hinweis für Lehrkräfte zur aktuellen Seite (wird nie gedruckt). */
export function TeacherNote() {
  const document_ = useEditorStore((state) => state.document);
  const pageIndex = useSelectionStore((state) => state.pageIndex);
  const page = document_.pages[pageIndex];
  return (
    <section className="pages">
      <h2>Hinweis zur Seite</h2>
      <label className="field">
        <span className="visually-hidden">Hinweis für Lehrkräfte</span>
        <textarea
          rows={3}
          aria-label="Hinweis für Lehrkräfte"
          placeholder="Nur für Lehrkräfte, wird nie gedruckt"
          value={page?.teacherNote ? richTextToPlain(page.teacherNote) : ''}
          onChange={(event) => setTeacherNote(pageIndex, event.target.value)}
        />
      </label>
    </section>
  );
}

/** Layoutlinien der aktuellen Seite. */
export function GuideList() {
  const document_ = useEditorStore((state) => state.document);
  const pageIndex = useSelectionStore((state) => state.pageIndex);
  const selectionCount = useSelectionStore((state) => state.ids.length);
  const showGuides = useViewStore((state) => state.showGuides);
  const page = document_.pages[pageIndex];
  return (
    <section className="pages">
      <h2>Layoutlinien</h2>
      {!showGuides ? <p className="hint">Layoutlinien sind ausgeblendet.</p> : null}
      <ul className="guide-list">
        {(page?.guides ?? []).map((guide) => (
          <li key={guide.id}>
            <span>
              {guide.axis === 'vertical' ? 'senkrecht' : 'waagerecht'} ·{' '}
              {String(guide.position).replace('.', ',')} mm
            </span>
            <button
              type="button"
              onClick={() => toggleAnchor(guide.id)}
              disabled={selectionCount === 0}
              title="Auswahl an dieser Linie verankern"
            >
              Verankern
            </button>
            <button type="button" onClick={() => removeGuide(guide.id)} aria-label="Linie löschen">
              ×
            </button>
          </li>
        ))}
      </ul>
      <div className="button-row">
        <button type="button" onClick={() => addGuide('vertical', 50)}>
          Senkrechte Linie
        </button>
        <button type="button" onClick={() => addGuide('horizontal', 50)}>
          Waagerechte Linie
        </button>
      </div>
    </section>
  );
}
