import { useEffect, useState } from 'react';
import { fetchServerStatus, type ServerStatus } from './api.js';
import { EditorView } from './views/EditorView.js';
import { FontsView } from './views/FontsView.js';

type View = 'editor' | 'fonts';

export function App() {
  const [view, setView] = useState<View>('editor');
  const [status, setStatus] = useState<ServerStatus | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void fetchServerStatus(controller.signal).then((result) => {
      setStatus(result);
      setChecked(true);
    });
    return () => controller.abort();
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <h1>Arbeitsblatt-Editor</h1>
        <nav aria-label="Ansicht">
          <button type="button" aria-current={view === 'editor'} onClick={() => setView('editor')}>
            Editor
          </button>
          <button type="button" aria-current={view === 'fonts'} onClick={() => setView('fonts')}>
            Schriften
          </button>
        </nav>
        <p className="server-status" data-testid="server-status">
          {!checked ? 'Server wird geprüft …' : null}
          {checked && status ? `Server erreichbar · Datenbank: ${status.database}` : null}
          {checked && !status ? 'Server nicht erreichbar' : null}
        </p>
      </header>
      {view === 'editor' ? <EditorView /> : <FontsView />}
    </div>
  );
}
