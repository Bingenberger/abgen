import { useEditorStore } from '../state/editorStore.js';
import { setTeacherNote } from '../state/documentActions.js';
import { richTextToPlain } from '@abgen/model';
import { useSelectionStore } from '../state/selectionStore.js';
import { addGuide, removeGuide, toggleAnchor } from '../state/actions.js';
import { useViewStore } from '../state/viewStore.js';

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
