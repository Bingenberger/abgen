import { useEffect, useRef, useState } from 'react';
import { UsersThreeIcon } from '@phosphor-icons/react';
import { startCollaboration, type CollabHandle, type Presence } from '../../state/collab.js';
import { useSelectionStore } from '../../state/selectionStore.js';

/**
 * Gemeinsames Bearbeiten (Phase 8.4) in der Kopfzeile: Der Knopf zeigt, wer am
 * Blatt arbeitet; das Fenster darunter schaltet ein und nimmt den Namen auf.
 * Erst mit dem Einschalten wird eine Verbindung aufgebaut. Das Fenster bleibt
 * eingehängt, damit die Verbindung beim Schließen bestehen bleibt.
 */
export function CollabMenu({ documentId }: { documentId: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState(false);
  const [status, setStatus] = useState<'verbunden' | 'getrennt'>('getrennt');
  const [peers, setPeers] = useState<Presence[]>([]);
  const [name, setName] = useState('');
  const handle = useRef<CollabHandle | null>(null);
  // Der Name darf sich ändern, ohne die Verbindung neu aufzubauen.
  const nameRef = useRef('');
  nameRef.current = name;
  const selected = useSelectionStore((state) => state.ids[0] ?? null);

  useEffect(() => {
    if (!active) {
      handle.current?.stop();
      handle.current = null;
      setPeers([]);
      setStatus('getrennt');
      return;
    }
    handle.current = startCollaboration({
      documentId,
      name: nameRef.current.trim() || 'Lehrkraft',
      onPeers: setPeers,
      onStatus: setStatus,
    });
    return () => {
      handle.current?.stop();
      handle.current = null;
    };
    // Der Name steckt in `nameRef`; er soll die Verbindung nicht neu starten.
  }, [active, documentId]);

  // Auswahl melden, damit die anderen sehen, woran gerade gearbeitet wird.
  useEffect(() => {
    if (!active) return;
    handle.current?.announce(selected ? { itemId: selected } : {});
  }, [active, selected]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setOpen(false);
    };
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  const initials = (text: string) => text.trim().charAt(0).toUpperCase() || '?';

  return (
    <div className="collab-menu" ref={root}>
      <button
        type="button"
        className="collab-button"
        aria-label="Gemeinsam bearbeiten"
        title="Gemeinsam bearbeiten"
        aria-expanded={open}
        data-active={active}
        onClick={() => setOpen((value) => !value)}
      >
        {active && peers.length ? (
          <span className="collab-faces" aria-hidden="true">
            {peers.slice(0, 3).map((peer) => (
              <span key={peer.id} style={{ background: peer.color }}>
                {initials(peer.name)}
              </span>
            ))}
          </span>
        ) : (
          <UsersThreeIcon size={20} aria-hidden="true" />
        )}
      </button>
      <div className="collab-bar" data-status={status} hidden={!open}>
        <label className="check">
          <input
            type="checkbox"
            checked={active}
            onChange={(event) => setActive(event.target.checked)}
          />
          <span>Gemeinsam bearbeiten</span>
        </label>

        {active ? (
          <>
            <label className="field">
              <span className="visually-hidden">Mein Name</span>
              <input
                aria-label="Mein Name"
                placeholder="Mein Name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                onBlur={() => handle.current?.announce({ name: name.trim() || 'Lehrkraft' })}
              />
            </label>
            <span className="collab-status">{status}</span>
            <ul className="collab-peers">
              {peers.map((peer) => (
                <li key={peer.id} style={{ borderColor: peer.color }}>
                  {peer.name}
                </li>
              ))}
              {peers.length === 0 ? <li className="hint">niemand sonst</li> : null}
            </ul>
          </>
        ) : null}
      </div>
    </div>
  );
}
