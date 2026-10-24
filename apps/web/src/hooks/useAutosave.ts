import { useEffect, useRef, useState } from 'react';
import type { WorksheetDocument } from '@abgen/model';
import { api, ApiError } from '../api/client.js';
import { useEditorStore } from '../state/editorStore.js';

export type SaveState = 'gespeichert' | 'ungespeichert' | 'speichert' | 'fehler';

export interface Autosave {
  state: SaveState;
  error: string | null;
  /** Sofort speichern (Menü „Speichern“, Strg+S). */
  saveNow(): Promise<void>;
  lastSavedAt: Date | null;
}

export const AUTOSAVE_DELAY_MS = 1500;

const LAST_DOCUMENT_KEY = 'abgen.lastDocument';

export function rememberDocument(id: string | null): void {
  try {
    if (id) localStorage.setItem(LAST_DOCUMENT_KEY, id);
    else localStorage.removeItem(LAST_DOCUMENT_KEY);
  } catch {
    // Ohne Speicher wird beim nächsten Start die Dokumentliste gezeigt.
  }
}

export function lastDocumentId(): string | null {
  try {
    return localStorage.getItem(LAST_DOCUMENT_KEY);
  } catch {
    return null;
  }
}

/**
 * Autosave (Phase 1.7): speichert kurz nach der letzten Änderung und legt
 * dabei serverseitig eine Revision an.
 */
export function useAutosave(enabled: boolean): Autosave {
  const dirty = useEditorStore((state) => state.dirty);
  const document_ = useEditorStore((state) => state.document);
  const remoteId = useEditorStore((state) => state.remoteId);
  const [state, setState] = useState<SaveState>('gespeichert');
  const [error, setError] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const saving = useRef(false);
  const latest = useRef<WorksheetDocument>(document_);
  latest.current = document_;

  const save = useRef(async () => {
    if (saving.current) return;
    const store = useEditorStore.getState();
    if (!store.dirty || !store.remoteId) return;
    saving.current = true;
    setState('speichert');
    try {
      await api.saveDocument(store.remoteId, latest.current);
      // Nur als gespeichert melden, wenn seither nichts Neues passiert ist.
      if (useEditorStore.getState().document === latest.current) {
        useEditorStore.getState().markSaved();
        setState('gespeichert');
      } else {
        setState('ungespeichert');
      }
      setError(null);
      setLastSavedAt(new Date());
    } catch (cause) {
      setState('fehler');
      setError(cause instanceof ApiError ? cause.message : 'Speichern fehlgeschlagen.');
    } finally {
      saving.current = false;
    }
  });

  useEffect(() => {
    if (!enabled || !dirty || !remoteId) {
      if (!dirty) setState((current) => (current === 'fehler' ? current : 'gespeichert'));
      return;
    }
    setState('ungespeichert');
    const timer = setTimeout(() => void save.current(), AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [dirty, document_, enabled, remoteId]);

  return {
    state,
    error,
    saveNow: () => save.current(),
    lastSavedAt,
  };
}
