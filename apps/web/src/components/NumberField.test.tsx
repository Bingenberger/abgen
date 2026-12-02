import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { NumberField } from './NumberField.js';

it('„erst übernehmen“: Tippen meldet nichts, erst Verlassen oder Enter', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const change = vi.fn();
  await act(async () =>
    root.render(<NumberField label="Größe" unit="%" value={100} commitOnBlur onChange={change} />),
  );
  const input = container.querySelector('input')!;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  for (const text of ['1', '15', '150']) {
    await act(async () => {
      setter.call(input, text);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }
  expect(change).not.toHaveBeenCalled();
  await act(async () => {
    input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
  });
  expect(change).toHaveBeenCalledTimes(1);
  expect(change).toHaveBeenCalledWith(150);
  await act(async () => {
    setter.call(input, '200');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  });
  expect(change).toHaveBeenLastCalledWith(200);
  await act(async () => root.unmount());
  container.remove();
});
