import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, type ApiUser } from './api/client.js';
import { lastDocumentId, rememberDocument, useAutosave } from './hooks/useAutosave.js';
import { useEditorStore } from './state/editorStore.js';
import { loadPersonalDictionary, useSpellStore } from './state/spellStore.js';
import { useSelectionStore } from './state/selectionStore.js';
import { DocumentListView } from './views/DocumentListView.js';
import { PrintView, type PrintVariant } from './views/PrintView.js';
import { AccountsView } from './views/AccountsView.js';
import { ChangePasswordDialog } from './components/ChangePasswordDialog.js';
import { EditorView } from './views/EditorView.js';
import { FontsView } from './views/FontsView.js';
import { LoginView } from './views/LoginView.js';

type Screen = 'laden' | 'anmelden' | 'liste' | 'editor' | 'schriften' | 'konten';

/** Druckansicht über die Adresse: `?druck=<id>&variante=loesung`. */
function printRequest(): { documentId: string; variant: PrintVariant } | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const documentId = params.get('druck');
  if (!documentId) return null;
  return {
    documentId,
    variant: params.get('variante') === 'loesung' ? 'solution' : 'worksheet',
  };
}

export function App() {
  const print = printRequest();
  const [screen, setScreen] = useState<Screen>('laden');
  const [user, setUser] = useState<ApiUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const autosave = useAutosave(screen === 'editor' && !print);

  const openDocument = useCallback(async (id: string) => {
    try {
      const result = await api.getDocument(id);
      useEditorStore.getState().load(result.document, result.id);
      // Rechtschreibprüfung für den Sprachraum des Dokuments vorbereiten.
      void useSpellStore.getState().load(result.document.setup.locale);
      void loadPersonalDictionary();
      useSelectionStore.getState().setPage(0);
      rememberDocument(id);
      setScreen('editor');
      setError(null);
    } catch (cause) {
      rememberDocument(null);
      setScreen('liste');
      setError(cause instanceof ApiError ? cause.message : 'Dokument nicht ladbar.');
    }
  }, []);

  // Sitzung prüfen und zuletzt geöffnetes Dokument wiederherstellen.
  useEffect(() => {
    if (print) return;
    let cancelled = false;
    void api
      .me()
      .then(async (result) => {
        if (cancelled) return;
        setUser(result.user);
        if (result.user.mustChangePassword) setPasswordOpen(true);
        const id = lastDocumentId();
        if (id) await openDocument(id);
        else setScreen('liste');
      })
      .catch(() => {
        if (!cancelled) setScreen('anmelden');
      });
    return () => {
      cancelled = true;
    };
  }, [openDocument, print]);

  const signOut = async () => {
    await autosave.saveNow().catch(() => undefined);
    await api.logout().catch(() => undefined);
    rememberDocument(null);
    setUser(null);
    setScreen('anmelden');
  };

  const toList = () => {
    void autosave.saveNow();
    rememberDocument(null);
    setScreen('liste');
  };

  if (print) {
    return <PrintView documentId={print.documentId} variant={print.variant} />;
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>Arbeitsblatt-Editor</h1>
        {user ? (
          <nav aria-label="Ansicht">
            <button
              type="button"
              aria-current={screen === 'liste' || screen === 'editor'}
              onClick={() => (screen === 'editor' ? undefined : setScreen('liste'))}
            >
              Arbeitsblätter
            </button>
            <button
              type="button"
              aria-current={screen === 'schriften'}
              onClick={() => setScreen('schriften')}
            >
              Schriften
            </button>
            {user.role === 'admin' ? (
              <button
                type="button"
                aria-current={screen === 'konten'}
                onClick={() => setScreen('konten')}
              >
                Konten
              </button>
            ) : null}
          </nav>
        ) : null}
        {user ? (
          <p className="account">
            <span>{user.displayName}</span>
            <button type="button" className="link" onClick={() => setPasswordOpen(true)}>
              Passwort
            </button>
            <button type="button" className="link" onClick={() => void signOut()}>
              Abmelden
            </button>
          </p>
        ) : null}
      </header>

      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}

      {screen === 'laden' ? <p className="hint">Wird geladen …</p> : null}

      {screen === 'anmelden' ? (
        <LoginView
          onSignedIn={(signedIn) => {
            setUser(signedIn);
            if (signedIn.mustChangePassword) setPasswordOpen(true);
            setScreen('liste');
          }}
        />
      ) : null}

      {screen === 'liste' && user ? (
        <DocumentListView
          authorId={user.id}
          onOpen={(id) => void openDocument(id)}
          onCreated={(id) => void openDocument(id)}
        />
      ) : null}

      {screen === 'editor' ? (
        <EditorView
          onSave={() => void autosave.saveNow()}
          onClose={toList}
          saveState={autosave.state}
          saveError={autosave.error}
        />
      ) : null}

      {screen === 'schriften' ? <FontsView /> : null}

      {screen === 'konten' && user?.role === 'admin' ? <AccountsView me={user} /> : null}

      <ChangePasswordDialog
        open={passwordOpen}
        {...(user?.mustChangePassword ? { required: true } : {})}
        onClose={() => {
          if (!user?.mustChangePassword) setPasswordOpen(false);
        }}
        onChanged={() => {
          setUser((current) => (current ? { ...current, mustChangePassword: false } : current));
          setPasswordOpen(false);
        }}
      />
    </div>
  );
}
