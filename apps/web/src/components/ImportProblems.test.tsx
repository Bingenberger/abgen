import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import { ImportProblems } from './ImportProblems.js';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const show = async (count: number) => {
  const container = document.createElement('div');
  const root = createRoot(container);
  const problems = Array.from({ length: count }, (_, index) => ({
    path: `pages[0].items[${index}].kind`,
    message: 'Unbekannte Aufgabenart',
  }));
  await act(async () => root.render(<ImportProblems problems={problems} />));
  return container;
};

it('zeigt die ersten zehn Probleme mit Pfad und kürzt den Rest', async () => {
  const view = await show(12);
  const entries = view.querySelectorAll('li');
  expect(entries).toHaveLength(10);
  expect(entries[0]!.textContent).toBe('pages[0].items[0].kind: Unbekannte Aufgabenart');
  expect(entries[0]!.querySelector('code')!.textContent).toBe('pages[0].items[0].kind');
  expect(view.textContent).toContain('… und 2 weitere');
});

it('ohne Probleme zeigt es nichts', async () => {
  expect((await show(0)).innerHTML).toBe('');
});
