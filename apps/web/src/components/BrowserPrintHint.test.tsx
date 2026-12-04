import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { BrowserPrintHint, needsPrintHint, PRINT_HINT_KEY } from './BrowserPrintHint.js';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

it('nur beim Drucken im Browser und nur bis zur Bestätigung', () => {
  const storage = new Map<string, string>();
  const store = { getItem: (key: string) => storage.get(key) ?? null };
  expect(needsPrintHint(true, store)).toBe(false);
  expect(needsPrintHint(false, store)).toBe(true);
  storage.set(PRINT_HINT_KEY, 'ja');
  expect(needsPrintHint(false, store)).toBe(false);
});

it('erklärt die Einstellungen des Druckdialogs und merkt sich die Bestätigung', async () => {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const accepted = vi.fn();
  await act(async () => root.render(<BrowserPrintHint onAccept={accepted} />));
  expect(container.textContent).toContain(
    'Damit das Blatt maßstabsgetreu wird: Ränder „Keine“, Skalierung „100 %“, Hintergrundgrafiken an. Ein PDF bekommst du über „Als PDF speichern“.',
  );
  const button = container.querySelector('button')!;
  expect(button.textContent).toBe('Verstanden');
  await act(async () => button.click());
  expect(accepted).toHaveBeenCalled();
  expect(localStorage.getItem(PRINT_HINT_KEY)).toBe('ja');
  await act(async () => root.unmount());
  container.remove();
});
