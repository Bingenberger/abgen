import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { FilesIcon, TextAaIcon, UsersIcon, KeyIcon, SignOutIcon } from '@phosphor-icons/react';
import { LEVELS, type Level } from '@abgen/model';
import type { TwoUp } from '@abgen/render';
import { api, ApiError, type ApiUser } from './api/client.js';
import { backend } from './backend/index.js';
import { lastDocumentId, rememberDocument, useAutosave } from './hooks/useAutosave.js';
import { useEditorStore } from './state/editorStore.js';
import { settlePendingTexts } from './state/settle.js';
import { useSelectionStore } from './state/selectionStore.js';
import { ChangePasswordDialog } from './components/ChangePasswordDialog.js';

import { Logo } from './components/Logo.js';
import {
  clearLinkOpenRequest,
  fetchLinkedFile,
  LinkOpenError,
  linkOpenRequest,
} from './linkOpen.js';
import type { PrintMode } from './views/PrintView.js';

const DocumentListView = lazy(() =>
  import('./views/DocumentListView.js').then((module) => ({ default: module.DocumentListView })),
);
const PrintView = lazy(() =>
  import('./views/PrintView.js').then((module) => ({ default: module.PrintView })),
);
const ShareView = lazy(() =>
  import('./views/ShareView.js').then((module) => ({ default: module.ShareView })),
);
const PhoneUploadView = lazy(() =>
  import('./views/PhoneUploadView.js').then((module) => ({ default: module.PhoneUploadView })),
);
const BoardView = lazy(() =>
  import('./views/BoardView.js').then((module) => ({ default: module.BoardView })),
);
const AccountsView = lazy(() =>
  import('./views/AccountsView.js').then((module) => ({ default: module.AccountsView })),
);
const EditorView = lazy(() =>
  import('./views/EditorView.js').then((module) => ({ default: module.EditorView })),
);
const FontsView = lazy(() =>
  import('./views/FontsView.js').then((module) => ({ default: module.FontsView })),
);
const LoginView = lazy(() =>
  import('./views/LoginView.js').then((module) => ({ default: module.LoginView })),
);

type Screen = 'laden' | 'anmelden' | 'liste' | 'editor' | 'schriften' | 'konten';

export interface PrintRequest {
  documentId: string;
  mode: PrintMode;
  variants: number;
  variantIndex?: number;
  jobSeed: number;
  bleed: boolean;
  token?: string;
  /** Niveau-Variante (Phase 8.2). */
  level?: Level | 'all';
  stars?: boolean;
  /** Zwei A5-Seiten auf ein A4-Blatt (`zweiAufA4=doppelt|fortlaufend`). */
  twoUp?: TwoUp;
}

/**
 * Druckansicht über die Adresse. Der PDF-Dienst ruft
 * `/print/<id>?mode=worksheet|solution|both&variant=<n>` auf (Phase 4.1); im
 * Editor genügt `?druck=<id>&variante=loesung`.
 */
export function printRequest(location = window.location): PrintRequest | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(location.search);
  const path = /^\/print\/([\w-]+)$/.exec(location.pathname);
  const documentId = path?.[1] ?? params.get('druck');
  if (!documentId) return null;

  const mode = params.get('mode') ?? params.get('variante');
  const variantIndex = Number(params.get('variant') ?? '');
  const token = params.get('token');
  return {
    documentId,
    mode:
      mode === 'solution' || mode === 'loesung'
        ? 'solution'
        : mode === 'both' || mode === 'beides'
          ? 'both'
          : 'worksheet',
    variants: Math.min(26, Math.max(1, Number(params.get('variants') ?? '1') || 1)),
    ...(Number.isInteger(variantIndex) && variantIndex >= 0 && params.get('variant')
      ? { variantIndex }
      : {}),
    jobSeed: Number(params.get('reroll') ?? '0') || 0,
    bleed: params.get('bleed') === '1',
    ...(params.get('niveau') === 'alle'
      ? { level: 'all' as const }
      : (LEVELS as readonly string[]).includes(params.get('niveau') ?? '')
        ? { level: params.get('niveau') as Level }
        : {}),
    ...(params.get('sterne') === '0' ? { stars: false } : {}),
    ...(token ? { token } : {}),
    ...(params.get('zweiAufA4') === 'doppelt'
      ? { twoUp: 'duplicate' as const }
      : params.get('zweiAufA4') === 'fortlaufend'
        ? { twoUp: 'sequential' as const }
        : {}),
  };
}

/** Geteiltes Blatt über die Adresse: `?freigabe=<token>&blatt=<id>` (Phase 4.4). */
export function shareRequest(
  location = window.location,
): { documentId: string; token: string } | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(location.search);
  const token = params.get('freigabe');
  const documentId = params.get('blatt');
  return token && documentId ? { documentId, token } : null;
}

/**
 * Adressen des früheren digitalen Arbeitsblatts (`/play/<Code>`, `?spielen=<Code>`).
 * abgen erstellt nur noch Material zum Drucken; solche Links zeigen einen Hinweis.
 */
export function isRetiredPlayAddress(
  location: Pick<Location, 'pathname' | 'search'> = window.location,
): boolean {
  if (/^\/play\/[A-Za-z0-9-]{4,12}\/?$/.test(location.pathname)) return true;
  return new URLSearchParams(location.search).has('spielen');
}

/** Upload-Seite fürs Smartphone: `/handy/<Token>`. */
export function phoneUploadRequest(
  location: Pick<Location, 'pathname'> = window.location,
): { token: string } | null {
  const path = /^\/handy\/([\w-]{1,64})\/?$/.exec(location.pathname);
  return path ? { token: path[1]! } : null;
}

/** Tafelbild über die Adresse: `/board/<id>` oder `?tafel=<id>`. */
export function boardRequest(
  location = window.location,
): { documentId: string; token?: string } | null {
  if (typeof window === 'undefined') return null;
  const path = /^\/board\/([\w-]+)$/.exec(location.pathname);
  const params = new URLSearchParams(location.search);
  const documentId = path?.[1] ?? params.get('tafel');
  if (!documentId) return null;
  const token = params.get('token');
  return { documentId, ...(token ? { token } : {}) };
}

export function App() {
  return (
    <Suspense
      fallback={
        <p className="hint" role="status">
          Ansicht wird geladen …
        </p>
      }
    >
      <AppContent />
    </Suspense>
  );
}

function AppContent() {
  const play = typeof window !== 'undefined' && isRetiredPlayAddress();
  const phone = typeof window !== 'undefined' ? phoneUploadRequest() : null;
  const board = boardRequest();
  const share = shareRequest();
  const print = printRequest();
  const [screen, setScreen] = useState<Screen>('laden');
  const [user, setUser] = useState<ApiUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const autosave = useAutosave(
    screen === 'editor' && !print && !share && !play && !board && !phone,
  );

  const openDocument = useCallback(async (id: string) => {
    try {
      const result = await api.getDocument(id);
      // Aus Lineaturen umgewandelte Texte genau einmessen (ohne Undo-Eintrag). Die
      // gemessene Lage wird einmal gespeichert, damit auch der Druck sie hat.
      const settled = await settlePendingTexts(result.document);
      useEditorStore.getState().load(settled, result.id);
      if (settled !== result.document) useEditorStore.setState({ dirty: true });
      // Rechtschreibprüfung für den Sprachraum des Dokuments vorbereiten.
      void import('./state/spellStore.js')
        .then(({ useSpellStore, loadPersonalDictionary }) => {
          void useSpellStore.getState().load(result.document.setup.locale);
          void loadPersonalDictionary();
        })
        .catch(() => undefined);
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
    if (print || share || play || board || phone) return;
    let cancelled = false;
    void api
      .me()
      .then(async (result) => {
        if (cancelled) return;
        setUser(result.user);
        if (result.user.mustChangePassword) setPasswordOpen(true);
        const link = linkOpenRequest();
        if (link) {
          clearLinkOpenRequest();
          if (window.confirm(`Arbeitsblatt von ${link.host} öffnen?\n\n${link.href}`)) {
            try {
              const file = await fetchLinkedFile(link);
              const imported = await api.importDocument(file);
              if (!cancelled) await openDocument(imported.id);
              return;
            } catch (cause) {
              if (cancelled) return;
              setError(
                cause instanceof LinkOpenError || cause instanceof ApiError
                  ? cause.message
                  : 'Die Datei ließ sich nicht einlesen.',
              );
              setScreen('liste');
              return;
            }
          }
        }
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
  }, [openDocument, print, share, play, board, phone]);

  const navigate = async (target: Screen) => {
    try {
      await autosave.saveNow();
      if (target === 'liste') rememberDocument(null);
      setError(null);
      setScreen(target);
    } catch {
      setError('Deine Änderungen konnten nicht gespeichert werden. Bitte versuche es erneut.');
    }
  };

  const signOut = async () => {
    try {
      await autosave.saveNow();
      await api.logout();
      rememberDocument(null);
      setUser(null);
      setError(null);
      setScreen('anmelden');
    } catch {
      setError('Abmelden fehlgeschlagen. Deine Sitzung bleibt geöffnet. Bitte versuche es erneut.');
    }
  };

  const toList = () => void navigate('liste');

  if (play) {
    return (
      <main className="retired-play">
        <h1>Digitale Arbeitsblätter gibt es hier nicht mehr</h1>
        <p>
          Dieses Werkzeug erstellt Arbeitsblätter zum Drucken. Interaktive Arbeitsblätter und Hefte
          gibt es im Grundschulbuch der Schule.
        </p>
      </main>
    );
  }

  if (phone) return <PhoneUploadView token={phone.token} />;

  if (board) {
    return (
      <BoardView documentId={board.documentId} {...(board.token ? { token: board.token } : {})} />
    );
  }

  if (share) {
    return <ShareView documentId={share.documentId} token={share.token} />;
  }

  if (print) {
    const { documentId, ...options } = print;
    return <PrintView documentId={documentId} {...options} />;
  }

  return (
    <div className="app">
      {/* Im Editor trägt die Kopfzeile des Editors alles Nötige. */}
      {screen !== 'editor' ? (
        <header className="app-header">
          <div className="brand">
            <h1 className="visually-hidden">abgen – Arbeitsblätter gestalten</h1>
            <Logo />
          </div>
          {user ? (
            <nav aria-label="Ansicht">
              <button
                type="button"
                aria-current={screen === 'liste'}
                onClick={() => void navigate('liste')}
              >
                <FilesIcon size={19} aria-hidden="true" /> Arbeitsblätter
              </button>
              <button
                type="button"
                aria-current={screen === 'schriften'}
                onClick={() => void navigate('schriften')}
              >
                <TextAaIcon size={19} aria-hidden="true" /> Schriften
              </button>
              {user.role === 'admin' && backend.capabilities.accounts ? (
                <button
                  type="button"
                  aria-current={screen === 'konten'}
                  onClick={() => void navigate('konten')}
                >
                  <UsersIcon size={19} aria-hidden="true" /> Konten
                </button>
              ) : null}
            </nav>
          ) : null}
          {user && backend.capabilities.accounts ? (
            <p className="account">
              <span className="account-avatar" aria-hidden="true">
                {user.displayName.trim().charAt(0).toUpperCase()}
              </span>
              <span className="account-name">{user.displayName}</span>
              <button
                type="button"
                className="account-action"
                title="Passwort ändern"
                onClick={() => setPasswordOpen(true)}
              >
                <KeyIcon size={19} aria-hidden="true" />
                <span className="visually-hidden">Passwort</span>
              </button>
              <button
                type="button"
                className="account-action"
                title="Abmelden"
                onClick={() => void signOut()}
              >
                <SignOutIcon size={19} aria-hidden="true" />
                <span className="visually-hidden">Abmelden</span>
              </button>
            </p>
          ) : null}
        </header>
      ) : null}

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
          isAdmin={user.role === 'admin'}
          onOpen={(id) => void openDocument(id)}
          onCreated={(id) => void openDocument(id)}
        />
      ) : null}

      {screen === 'editor' ? (
        <EditorView
          onSave={autosave.saveNow}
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
