import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import {
  ImageSearchNotice,
  needsSearchNotice,
  SEARCH_NOTICE_KEY,
  SEARCH_NOTICE_VALUE,
} from './ImageSearchNotice.js';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

it('nur in der HTML-Fassung und nur bis zur Bestätigung', () => {
  const storage = new Map<string, string>();
  const store = { getItem: (key: string) => storage.get(key) ?? null };
  expect(needsSearchNotice(false, store)).toBe(false);
  expect(needsSearchNotice(true, store)).toBe(true);
  // Bestätigt, bevor die Schulgalerie dazukam: Hinweis erscheint noch einmal
  storage.set(SEARCH_NOTICE_KEY, 'ja');
  expect(needsSearchNotice(true, store)).toBe(true);
  storage.set(SEARCH_NOTICE_KEY, SEARCH_NOTICE_VALUE);
  expect(needsSearchNotice(true, store)).toBe(false);
});

it('nennt die Dienste mit ihren Datenschutzseiten und merkt sich die Bestätigung', async () => {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const accepted = vi.fn();
  await act(async () => root.render(<ImageSearchNotice onAccept={accepted} />));
  expect(container.textContent).toContain('verbindet sich dein Browser direkt');
  const links = [...container.querySelectorAll('a')].map((link) => link.getAttribute('href'));
  expect(links).toEqual([
    'https://arasaac.org/privacy-policy',
    'https://symbole.urff.app/hilfe#datenschutz',
    'https://emrich.in/datenschutz/',
  ]);
  expect(container.textContent).toContain('Schulgalerie');
  const button = container.querySelector('button')!;
  expect(button.textContent).toBe('Verstanden');
  await act(async () => button.click());
  expect(accepted).toHaveBeenCalled();
  expect(localStorage.getItem(SEARCH_NOTICE_KEY)).toBe(SEARCH_NOTICE_VALUE);
  await act(async () => root.unmount());
  container.remove();
});
