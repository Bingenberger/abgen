import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { IconChoices } from './IconChoices.js';

it('setzt gemischte Werte nicht versehentlich auf die erste Option', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const container = document.createElement('div');
  const root = createRoot(container);
  const change = vi.fn();
  await act(async () =>
    root.render(
      <IconChoices
        label="Form"
        value={null}
        options={[
          { value: 'rect', label: 'Rechteck' },
          { value: 'ellipse', label: 'Kreis' },
        ]}
        onChange={change}
      />,
    ),
  );
  expect(container.querySelector('[aria-checked="true"]')).toBeNull();
  expect(change).not.toHaveBeenCalled();
  expect(container.textContent).toContain('Mehrere Werte');
  await act(async () => root.unmount());
});

describe('Tastatur in sichtbaren Eigenschaften', () => {
  it('wechselt mit Pfeiltasten und End und führt den Fokus mit', async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    const change = vi.fn();
    const options = [
      { value: 'left', label: 'links' },
      { value: 'center', label: 'zentriert' },
      { value: 'right', label: 'rechts' },
    ];
    await act(async () =>
      root.render(
        <IconChoices label="Ausrichtung" value="left" options={options} onChange={change} />,
      ),
    );
    const buttons = container.querySelectorAll('button');
    buttons[0]!.focus();
    await act(async () =>
      buttons[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })),
    );
    expect(change).toHaveBeenLastCalledWith('center');
    expect(document.activeElement).toBe(buttons[1]);
    await act(async () =>
      buttons[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true })),
    );
    expect(change).toHaveBeenLastCalledWith('right');
    expect(document.activeElement).toBe(buttons[2]);
    await act(async () => root.unmount());
    container.remove();
  });
});
