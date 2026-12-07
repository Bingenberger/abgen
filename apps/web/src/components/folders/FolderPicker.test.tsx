import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeAll, expect, it, vi } from 'vitest';
import { FolderPicker } from './FolderPicker.js';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

beforeAll(() => {
  // jsdom kennt showModal nicht.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '');
  };
});

const folders = [
  { id: 'b', parentId: null, name: 'Mathe', documentCount: 0 },
  { id: 'a', parentId: null, name: 'Deutsch', documentCount: 0 },
];

async function render(props: Partial<Parameters<typeof FolderPicker>[0]> = {}) {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const onChoose = vi.fn();
  await act(async () =>
    root.render(
      <FolderPicker
        title="Ordner der Schulbibliothek wählen"
        folders={folders}
        allowRoot={false}
        rootLabel="Schulbibliothek"
        onChoose={onChoose}
        onCancel={() => undefined}
        {...props}
      />,
    ),
  );
  const confirm = [...container.querySelectorAll('button')].find(
    (button) => button.textContent === 'Hierhin',
  )!;
  const radio = (name: string) =>
    [...container.querySelectorAll('label')]
      .find((label) => label.textContent === name)!
      .querySelector('input')!;
  return { root, container, onChoose, confirm, radio };
}

it('wählt ohne Vorgabe keinen Ordner vor, wenn „oben“ nicht erlaubt ist', async () => {
  const { root, container, onChoose, confirm, radio } = await render();
  expect(radio('Deutsch').checked).toBe(false);
  expect(radio('Mathe').checked).toBe(false);
  expect(confirm.disabled).toBe(true);
  await act(async () => radio('Mathe').click());
  expect(confirm.disabled).toBe(false);
  await act(async () => confirm.click());
  expect(onChoose).toHaveBeenCalledWith('b');
  await act(async () => root.unmount());
  container.remove();
});

it('übernimmt eine Vorgabe beim Umsortieren', async () => {
  const { root, container, confirm, radio } = await render({ initial: 'a' });
  expect(radio('Deutsch').checked).toBe(true);
  expect(confirm.disabled).toBe(false);
  await act(async () => root.unmount());
  container.remove();
});
