import { useEffect, useRef, useState } from 'react';
import { startCollaboration, type CollabHandle, type Presence } from '../state/collab.js';
import { useSelectionStore } from '../state/selectionStore.js';

/**
 * Gemeinsames Bearbeiten (Phase 8.4): eine kleine Leiste, die zeigt, wer am
 * Blatt arbeitet. Erst mit dem Einschalten wird eine Verbindung aufgebaut.
 */
export function CollabBar({ documentId }: { documentId: string }) {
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

  return (
    <div className="collab-bar" data-status={status}>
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
  );
}
