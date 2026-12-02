import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PICTOGRAM_SYMBOLS, type PictogramItem } from '@abgen/model';
import { PICTOGRAM_GROUPS } from './pictograms.js';
import { PictogramPicker } from './PictogramPicker.js';
import { PictogramProperties } from './media.js';
import { setItemProperty } from '../../state/actions.js';

vi.mock('../../state/actions.js', () => ({ setItemProperty: vi.fn() }));

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  vi.mocked(setItemProperty).mockClear();
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

const render = (node: React.ReactNode) => act(async () => root.render(node));
const option = (value: string) =>
  container.querySelector<HTMLButtonElement>(`[data-choice-value="${value}"]`)!;

describe('Piktogramm-Gruppen', () => {
  it('Gruppen decken alle 39 Symbole genau einmal ab', () => {
    const values = PICTOGRAM_GROUPS.flatMap((group) => group.symbols.map((entry) => entry.value));
    expect([...values].sort()).toEqual([...PICTOGRAM_SYMBOLS].sort());
    expect(values).toHaveLength(39);
    expect(PICTOGRAM_GROUPS.map((group) => group.title)).toEqual([
      'Arbeitsformen',
      'Tätigkeiten',
      'Material',
      'Organisation',
    ]);
  });
});

describe('PictogramPicker', () => {
  it('zeigt Überschriften und markiert das gewählte Symbol', async () => {
    await render(<PictogramPicker value="ruler" onChange={vi.fn()} />);
    const group = container.querySelector('[role="radiogroup"]')!;
    expect(group.getAttribute('aria-label')).toBe('Symbol');
    expect(group.textContent).toContain('Material');
    expect(group.querySelectorAll('[role="radio"]')).toHaveLength(39);
    expect(option('ruler').getAttribute('aria-checked')).toBe('true');
    expect(option('ruler').textContent).toContain('Lineal');
    expect(option('ruler').querySelector('svg path')).not.toBeNull();
    expect(option('cut').getAttribute('aria-checked')).toBe('false');
  });

  it('Klick meldet den Schlüssel', async () => {
    const change = vi.fn();
    await render(<PictogramPicker value="cut" onChange={change} />);
    await act(async () => option('abacus').click());
    expect(change).toHaveBeenCalledWith('abacus');
  });

  it('Pfeil rechts springt über die Gruppengrenze', async () => {
    const change = vi.fn();
    await render(<PictogramPicker value="quiet" onChange={change} />);
    option('quiet').focus();
    await act(async () =>
      option('quiet').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
      ),
    );
    expect(change).toHaveBeenLastCalledWith('read');
    expect(document.activeElement).toBe(option('read'));
  });
});

describe('PictogramProperties', () => {
  const item = (extra: Partial<PictogramItem> = {}) =>
    ({
      id: 'p-1',
      x: 0,
      y: 0,
      width: 16,
      height: 20,
      rotation: 0,
      locked: false,
      type: 'pictogram',
      symbol: 'cut',
      label: 'Ausschneiden',
      ...extra,
    }) as PictogramItem;

  it('Beschriftung zieht nur mit, solange sie eine Vorgabe ist', async () => {
    await render(<PictogramProperties item={item()} />);
    await act(async () => option('ruler').click());
    expect(setItemProperty).toHaveBeenCalledWith(['p-1'], 'symbol', 'ruler');
    expect(setItemProperty).toHaveBeenCalledWith(['p-1'], 'label', 'Lineal');

    vi.mocked(setItemProperty).mockClear();
    await render(<PictogramProperties item={item({ label: 'Mein Text' })} />);
    await act(async () => option('ruler').click());
    expect(setItemProperty).toHaveBeenCalledWith(['p-1'], 'symbol', 'ruler');
    expect(setItemProperty).not.toHaveBeenCalledWith(['p-1'], 'label', expect.anything());
  });

  it('zeigt Symbolfarbe und Hintergrund, Hintergrund startet mit „ohne“', async () => {
    await render(<PictogramProperties item={item()} />);
    const background = container.querySelector('[role="radiogroup"][aria-label="Hintergrund"]')!;
    expect(background).not.toBeNull();
    expect(container.querySelector('[role="radiogroup"][aria-label="Symbolfarbe"]')).not.toBeNull();
    expect(background.querySelector('[data-choice-value=""]')!.getAttribute('aria-checked')).toBe(
      'true',
    );
  });

  it('Hintergrund wählen und wieder auf „ohne“ setzen', async () => {
    await render(<PictogramProperties item={item({ background: '#1f5fbf' })} />);
    const background = container.querySelector('[role="radiogroup"][aria-label="Hintergrund"]')!;
    await act(async () =>
      background.querySelector<HTMLButtonElement>('[data-choice-value=""]')!.click(),
    );
    expect(setItemProperty).toHaveBeenCalledWith(['p-1'], 'background', undefined);
  });
});
