import { afterEach, describe, expect, it, vi } from 'vitest';
import { openPrintPreview } from './printPreview.js';

afterEach(() => vi.restoreAllMocks());
describe('Gespeicherte Druckvorschau', () => {
  it('öffnet im Klick ein Fenster, navigiert aber erst nach erfolgreichem Speichern', async () => {
    const tab = { location: { href: 'about:blank' }, close: vi.fn(), opener: window };
    const open = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    let finish!: () => void;
    const saved = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const pending = openPrintPreview('/?druck=doc', () => saved);
    expect(open).toHaveBeenCalledOnce();
    expect(tab.location.href).toBe('about:blank');
    expect(tab.opener).toBeNull();
    finish();
    await pending;
    expect(tab.location.href).toBe('/?druck=doc');
  });

  it('schließt bei einem Speicherfehler das leere Fenster und öffnet keine veraltete Vorschau', async () => {
    const tab = { location: { href: 'about:blank' }, close: vi.fn(), opener: window };
    vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    await expect(
      openPrintPreview('/?druck=doc', () => Promise.reject(new Error('Offline'))),
    ).rejects.toThrow('Offline');
    expect(tab.close).toHaveBeenCalledOnce();
    expect(tab.location.href).toBe('about:blank');
  });

  it('meldet blockierte Pop-ups, bevor es eine Speicheranfrage auslöst', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    const save = vi.fn();
    await expect(openPrintPreview('/?druck=doc', save)).rejects.toThrow('Pop-ups');
    expect(save).not.toHaveBeenCalled();
  });
});
