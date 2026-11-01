import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDocument } from '@abgen/model';
import { api } from '../api/client.js';
import { useEditorStore } from '../state/editorStore.js';
import { AUTOSAVE_DELAY_MS, useAutosave, type Autosave } from './useAutosave.js';

type SaveResponse = Awaited<ReturnType<typeof api.saveDocument>>;
function deferred() {
  let resolve!: (value: SaveResponse) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<SaveResponse>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
const saved = { id: 'document-a', revision: 2, updatedAt: new Date(0).toISOString() };
let root: Root;
let container: HTMLDivElement;
let autosave: Autosave;
const saveDocument = vi.spyOn(api, 'saveDocument');

function Harness() {
  autosave = useAutosave(true);
  return null;
}
async function changeTitle(title: string) {
  await act(async () => {
    useEditorStore.getState().apply('Titel', (draft) => {
      draft.meta.title = title;
    });
  });
}

beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.useFakeTimers();
  saveDocument.mockReset();
  useEditorStore.getState().load(createDocument(), 'document-a');
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(<Harness />));
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.useRealTimers();
});

describe('Autosave bei verzögerten Anfragen', () => {
  it('speichert Änderungen während einer Anfrage nach und meldet sie erst danach als gespeichert', async () => {
    const first = deferred();
    const second = deferred();
    saveDocument.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    await changeTitle('Erster Stand');
    await act(async () => vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS));
    const snapshot = saveDocument.mock.calls[0]![1];
    await changeTitle('Neuer Stand');
    await act(async () => first.resolve(saved));
    expect(snapshot.meta.title).toBe('Erster Stand');
    expect(saveDocument).toHaveBeenCalledTimes(2);
    expect(saveDocument.mock.calls[1]![1].meta.title).toBe('Neuer Stand');
    expect(useEditorStore.getState().dirty).toBe(true);
    expect(autosave.state).toBe('speichert');
    await act(async () => second.resolve(saved));
    expect(useEditorStore.getState().dirty).toBe(false);
    expect(autosave.state).toBe('gespeichert');
  });

  it('lässt mehrere explizite Aufrufer auf dasselbe vollständige Speichern warten', async () => {
    const first = deferred();
    const second = deferred();
    saveDocument.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    await changeTitle('Vorher');
    await act(async () => vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS));
    await changeTitle('Nachher');
    let completed = false;
    const pending = autosave.saveNow();
    expect(autosave.saveNow()).toBe(pending);
    void pending.then(() => {
      completed = true;
    });
    await act(async () => first.resolve(saved));
    expect(completed).toBe(false);
    await act(async () => {
      second.resolve(saved);
      await pending;
    });
    expect(completed).toBe(true);
    expect(saveDocument).toHaveBeenCalledTimes(2);
  });

  it('gibt Speicherfehler weiter, erhält den ungespeicherten Stand und erlaubt einen neuen Versuch', async () => {
    saveDocument.mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce(saved);
    await changeTitle('Nicht verlieren');
    await act(async () => {
      await expect(autosave.saveNow()).rejects.toThrow('Offline');
    });
    expect(useEditorStore.getState().dirty).toBe(true);
    expect(autosave.state).toBe('fehler');
    await act(async () => autosave.saveNow());
    expect(useEditorStore.getState().dirty).toBe(false);
    expect(autosave.error).toBeNull();
  });

  it('quittiert bei einem Dokumentwechsel niemals den Stand des neuen Blatts mit der alten Antwort', async () => {
    const first = deferred();
    const second = deferred();
    saveDocument.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    await changeTitle('Blatt A');
    await act(async () => vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS));
    await act(async () => useEditorStore.getState().load(createDocument(), 'document-b'));
    await changeTitle('Blatt B');
    await act(async () => first.resolve(saved));
    expect(useEditorStore.getState().dirty).toBe(true);
    expect(saveDocument.mock.calls[1]![0]).toBe('document-b');
    await act(async () => second.resolve({ ...saved, id: 'document-b' }));
    expect(useEditorStore.getState().dirty).toBe(false);
  });

  it('zeigt Fehler des Hintergrundspeicherns ohne unbehandelte Promise-Rejection an', async () => {
    saveDocument.mockRejectedValueOnce(new Error('Offline'));
    await changeTitle('Bleibt offen');
    await act(async () => vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS));
    expect(autosave.state).toBe('fehler');
    expect(useEditorStore.getState().dirty).toBe(true);
  });
});
