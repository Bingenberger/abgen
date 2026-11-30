import { useEffect, useState } from 'react';
import {
  BookOpenIcon,
  ArrowRightIcon,
  PencilLineIcon,
  PrinterIcon,
  PresentationChartIcon,
} from '@phosphor-icons/react';
import { api, ApiError, type ApiUser } from '../api/client.js';

export interface LoginViewProps {
  onSignedIn(user: ApiUser): void;
}

/** Lokale Anmeldung; die erste Betreuung richtet ihren Zugang am Server ein. */
export function LoginView({ onSignedIn }: LoginViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [registrationOpen, setRegistrationOpen] = useState(false);
  const [localSetup, setLocalSetup] = useState(false);
  // Den ausdrücklich freigegebenen Registrierungszustand zuerst laden.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void api
      .authState()
      .then((state) => {
        setRegistrationOpen(state.registrationOpen && !state.localSetupRequired);
        setLocalSetup(state.localSetupRequired === true);
      })
      .catch(() => setError('Der Server ist nicht erreichbar.'))
      .finally(() => setReady(true));
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result =
        mode === 'register'
          ? await api.register(email, password, displayName)
          : await api.login(email, password);
      onSignedIn(result.user);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Anmeldung fehlgeschlagen.');
    } finally {
      setBusy(false);
    }
  };

  if (!ready) {
    return (
      <main className="login">
        <p className="hint">Wird geladen …</p>
      </main>
    );
  }

  return (
    <main className="login">
      <section className="login-story">
        <span className="eyebrow">FÜR KLEINE KÖPFE. FÜR GROSSE IDEEN.</span>
        <h2>
          Mehr Freude
          <br />
          am Lernen.
          <br />
          <span>Schon beim Gestalten.</span>
        </h2>
        <p>
          Dein Platz für Arbeitsblätter, die neugierig machen. Vom ersten Einfall bis zur fertigen
          Unterrichtsstunde.
        </p>
        <div className="login-features">
          <span>
            <PencilLineIcon size={21} aria-hidden="true" /> Frei gestalten
          </span>
          <span>
            <PrinterIcon size={21} aria-hidden="true" /> Schön drucken
          </span>
          <span>
            <PresentationChartIcon size={21} aria-hidden="true" /> An der Tafel besprechen
          </span>
        </div>
      </section>
      <form onSubmit={submit} aria-label={mode === 'register' ? 'Konto anlegen' : 'Anmelden'}>
        <span className="login-symbol">
          <BookOpenIcon size={29} weight="duotone" aria-hidden="true" />
        </span>
        <span className="eyebrow">DEIN ARBEITSBEREICH WARTET</span>
        <h2>{mode === 'register' ? 'Konto anlegen' : 'Anmelden'}</h2>
        <p className="login-subtitle">
          {mode === 'register'
            ? 'Ein eigener Zugang für deine Unterrichtsideen.'
            : 'Schön, dass du da bist. Lass uns etwas gestalten.'}
        </p>
        {localSetup ? (
          <p className="hint" role="status">
            Die Schulverwaltung richtet den ersten Zugang lokal ein.
          </p>
        ) : null}

        {mode === 'register' ? (
          <label className="field">
            <span>Name</span>
            <input
              type="text"
              value={displayName}
              autoComplete="name"
              required
              onChange={(event) => setDisplayName(event.target.value)}
            />
          </label>
        ) : null}

        <label className="field">
          <span>E-Mail</span>
          <input
            type="email"
            value={email}
            autoComplete="username"
            required
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>

        <label className="field">
          <span>Passwort</span>
          <input
            type="password"
            value={password}
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            required
            minLength={mode === 'register' ? 10 : 1}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>

        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : null}

        <button className="primary" type="submit" disabled={busy}>
          {busy ? 'Bitte warten …' : mode === 'register' ? 'Konto anlegen' : 'Anmelden'}
          <ArrowRightIcon size={19} aria-hidden="true" />
        </button>

        {registrationOpen ? (
          <button
            type="button"
            className="link"
            onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
          >
            {mode === 'login' ? 'Neues Konto anlegen' : 'Ich habe schon ein Konto'}
          </button>
        ) : null}
      </form>
    </main>
  );
}
