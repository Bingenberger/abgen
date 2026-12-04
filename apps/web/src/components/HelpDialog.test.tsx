import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import { HelpDialog } from './HelpDialog.js';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

it('heißt „Hilfe“ und zeigt Erklärungen als Begriff mit Text, Tastenkürzel getrennt', async () => {
  // jsdom kennt showModal nicht.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '');
  };
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(<HelpDialog open onClose={() => undefined} />));
  const dialog = container.querySelector('dialog')!;
  expect(dialog.getAttribute('aria-label')).toBe('Hilfe');
  expect(dialog.querySelector('h2')!.textContent).toBe('Hilfe');

  const info = [...dialog.querySelectorAll('section.help-info')];
  expect(info.map((section) => section.querySelector('h3')!.textContent)).toContain(
    'Wo finde ich was?',
  );
  for (const section of info) expect(section.querySelector('dl.help-terms')).not.toBeNull();

  const keys = [...dialog.querySelectorAll('section.help-keys')];
  expect(keys.length).toBeGreaterThan(0);
  for (const section of keys) expect(section.querySelector('kbd')).not.toBeNull();
});
