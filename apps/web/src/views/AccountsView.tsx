import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, type ApiUser } from '../api/client.js';

export interface AccountsViewProps {
  me: ApiUser;
}

/**
 * Kontoverwaltung für die Person, die die Instanz betreut (Vorgabe V5):
 * Konten anlegen, Rollen ändern, sperren und Passwörter zurücksetzen.
 */
export function AccountsView({ me }: AccountsViewProps) {
  const [users, setUsers] = useState<ApiUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<'admin' | 'teacher'>('teacher');
  const [handover, setHandover] = useState<{ name: string; password: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await api.listUsers();
      setUsers(result.users);
      setError(null);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Konten nicht abrufbar.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      const result = await api.createUser(newEmail, newName, newRole);
      setHandover({ name: result.user.displayName, password: result.password });
      setNewName('');
      setNewEmail('');
      setNewRole('teacher');
      await load();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Konto konnte nicht angelegt werden.');
    }
  };

  const reset = async (user: ApiUser) => {
    if (!window.confirm(`Passwort von ${user.displayName} zurücksetzen?`)) return;
    try {
      const result = await api.resetPassword(user.id);
      setHandover({ name: user.displayName, password: result.password });
      await load();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Zurücksetzen fehlgeschlagen.');
    }
  };

  const update = async (user: ApiUser, patch: Partial<ApiUser>) => {
    try {
      await api.updateUser(user.id, patch);
      await load();
      setError(null);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Änderung fehlgeschlagen.');
    }
  };

  return (
    <main className="accounts">
      <h2>Konten</h2>
      <p className="hint">
        Diese Instanz gehört einer Schule. Konten legt die betreuende Person an; beim ersten
        Anmelden wird das Einmal-Passwort geändert.
      </p>

      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}

      {handover ? (
        <div className="handover" role="status">
          <strong>Einmal-Passwort für {handover.name}</strong>
          <code>{handover.password}</code>
          <p className="hint">
            Jetzt notieren und persönlich weitergeben – es wird nicht noch einmal angezeigt.
          </p>
          <button type="button" onClick={() => setHandover(null)}>
            Verstanden
          </button>
        </div>
      ) : null}

      <form className="account-form" onSubmit={create} aria-label="Konto anlegen">
        <label className="field">
          <span>Name</span>
          <input
            type="text"
            value={newName}
            required
            onChange={(event) => setNewName(event.target.value)}
          />
        </label>
        <label className="field">
          <span>E-Mail</span>
          <input
            type="email"
            value={newEmail}
            required
            onChange={(event) => setNewEmail(event.target.value)}
          />
        </label>
        <label className="field">
          <span>Rolle</span>
          <select
            aria-label="Rolle"
            value={newRole}
            onChange={(event) => setNewRole(event.target.value as 'admin' | 'teacher')}
          >
            <option value="teacher">Lehrkraft</option>
            <option value="admin">Betreuung</option>
          </select>
        </label>
        <button type="submit">Konto anlegen</button>
      </form>

      <table className="account-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>E-Mail</th>
            <th>Rolle</th>
            <th>Zustand</th>
            <th>Aktionen</th>
          </tr>
        </thead>
        <tbody>
          {(users ?? []).map((user) => (
            <tr key={user.id}>
              <td>{user.displayName}</td>
              <td>{user.email}</td>
              <td>
                <select
                  aria-label={`Rolle von ${user.displayName}`}
                  value={user.role}
                  disabled={user.id === me.id}
                  onChange={(event) =>
                    void update(user, { role: event.target.value as 'admin' | 'teacher' })
                  }
                >
                  <option value="teacher">Lehrkraft</option>
                  <option value="admin">Betreuung</option>
                </select>
              </td>
              <td>
                {user.active ? 'aktiv' : 'gesperrt'}
                {user.mustChangePassword ? ' · Passwort zu ändern' : ''}
              </td>
              <td className="account-actions">
                <button type="button" onClick={() => void reset(user)}>
                  Passwort zurücksetzen
                </button>
                <button
                  type="button"
                  disabled={user.id === me.id}
                  onClick={() => void update(user, { active: !user.active })}
                >
                  {user.active ? 'Sperren' : 'Entsperren'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {users === null ? <p className="hint">Wird geladen …</p> : null}
    </main>
  );
}
