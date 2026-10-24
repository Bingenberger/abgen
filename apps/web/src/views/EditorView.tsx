import { useDocumentStore } from '../state/documentStore.js';
import { PageSheet } from '../components/PageSheet.js';
import { cssFontStack } from '../fonts/fontFaces.js';

/** Leerer Editor: Seitenliste, Blatt und Eigenschaften-Bereich als Gerüst. */
export function EditorView() {
  const doc = useDocumentStore((state) => state.document);
  const currentPage = useDocumentStore((state) => state.currentPage);
  const selectPage = useDocumentStore((state) => state.selectPage);
  const setTitle = useDocumentStore((state) => state.setTitle);

  return (
    <div className="editor">
      <aside className="panel panel-left">
        <h2>Seiten</h2>
        <ol className="page-list">
          {doc.pages.map((page, index) => (
            <li key={page.id}>
              <button
                type="button"
                aria-current={index === currentPage}
                onClick={() => selectPage(index)}
              >
                Seite {index + 1}
              </button>
            </li>
          ))}
        </ol>
        <p className="hint">Seiten hinzufügen und sortieren kommt in Phase 1.</p>
      </aside>

      <main className="canvas" aria-label="Zeichenfläche">
        {doc.pages.map((page, index) => (
          <PageSheet
            key={page.id}
            setup={doc.setup}
            pageIndex={index}
            label={`Seite ${index + 1} von ${doc.pages.length}`}
          >
            {page.items.length === 0 ? (
              <p
                className="empty-hint"
                style={{ fontFamily: cssFontStack(doc.styles.defaultFont.family) }}
              >
                Dieses Blatt ist leer.
              </p>
            ) : null}
          </PageSheet>
        ))}
      </main>

      <aside className="panel panel-right">
        <h2>Dokument</h2>
        <label className="field">
          <span>Titel</span>
          <input
            type="text"
            value={doc.meta.title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <dl className="props">
          <dt>Blatt</dt>
          <dd>
            {doc.setup.size.width} × {doc.setup.size.height} mm (
            {doc.setup.orientation === 'portrait' ? 'Hochformat' : 'Querformat'})
          </dd>
          <dt>Ränder</dt>
          <dd>
            oben {doc.setup.margins.top} · rechts {doc.setup.margins.right} · unten{' '}
            {doc.setup.margins.bottom} · links {doc.setup.margins.left} mm
          </dd>
          <dt>Schrift</dt>
          <dd>
            {doc.styles.defaultFont.family}, {doc.styles.defaultFontSize} pt
          </dd>
          <dt>Seed</dt>
          <dd>{doc.seed}</dd>
        </dl>
        <p className="hint">Felder und Werkzeuge folgen ab Phase 1.</p>
      </aside>
    </div>
  );
}
