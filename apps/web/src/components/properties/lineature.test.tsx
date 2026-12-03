import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LinedTextItem } from '@abgen/model';
import { LineatureProperties } from './fields.js';
import { setItemProperty } from '../../state/actions.js';
import type * as Actions from '../../state/actions.js';
import { createItemOfType } from '../../state/factories.js';

vi.mock('../../state/actions.js', async (original) => ({
  ...(await original<typeof Actions>()),
  setItemProperty: vi.fn(),
}));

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

const lined = (extra: Partial<LinedTextItem> = {}): LinedTextItem => ({
  id: 'l-1',
  type: 'linedText',
  x: 0,
  y: 0,
  width: 170,
  height: 48,
  rotation: 0,
  locked: false,
  grade: 1,
  lineHeightPercent: 100,
  ratio: '1:2:1',
  highlightMainRow: false,
  ...extra,
});

const render = (items: LinedTextItem[]) =>
  act(async () => root.render(<LineatureProperties items={items} />));
const group = (name: string) =>
  container.querySelector(`[role="radiogroup"][aria-label="${name}"]`);
const input = (name: string) =>
  container.querySelector<HTMLInputElement>(`input[aria-label="${name}"]`);
const checkbox = (name: string) =>
  Array.from(container.querySelectorAll('label')).find((label) =>
    label.textContent?.includes(name),
  );

describe('Lineatur-Einstellungen', () => {
  it('zeigt den Zeilenabstand in mm, auch wenn er fehlt (Vorgabe der Stufe)', async () => {
    await render([lined({ grade: 3 })]);
    expect(input('Zeilenabstand in mm')!.value).toBe('12');
    await render([lined({ grade: 1, rowGap: 6 })]);
    expect(input('Zeilenabstand in mm')!.value).toBe('6');
  });

  it('Klassenwechsel setzt den Abstand der neuen Stufe', async () => {
    await render([lined({ grade: 1, rowGap: 6 })]);
    await act(async () =>
      group('Klassenstufe')!.querySelector<HTMLButtonElement>('[data-choice-value="3"]')!.click(),
    );
    expect(setItemProperty).toHaveBeenCalledWith(['l-1'], 'grade', 3);
    expect(setItemProperty).toHaveBeenCalledWith(['l-1'], 'rowGap', 12);
  });

  it('Hintergrund an- und ausschalten, Farbe nur wenn an', async () => {
    await render([lined()]);
    expect(group('Hintergrundfarbe')).toBeNull();
    await act(async () => checkbox('Hintergrund')!.click());
    expect(setItemProperty).toHaveBeenCalledWith(['l-1'], 'backdrop', '#e8ecf4');

    vi.mocked(setItemProperty).mockClear();
    await render([lined({ backdrop: '#e8ecf4' })]);
    expect(group('Hintergrundfarbe')).not.toBeNull();
    await act(async () => checkbox('Hintergrund')!.click());
    expect(setItemProperty).toHaveBeenCalledWith(['l-1'], 'backdrop', undefined);
  });

  it('Schreiblernhaus und Linienverhältnis nur bei Klasse 1/2', async () => {
    await render([lined({ grade: 2 })]);
    expect(group('Schreiblernhaus')).not.toBeNull();
    expect(group('Linienverhältnis')).not.toBeNull();
    await render([lined({ grade: 3 })]);
    expect(group('Schreiblernhaus')).toBeNull();
    expect(group('Linienverhältnis')).toBeNull();
    await render([lined({ grade: 1 }), lined({ id: 'l-2', grade: 4 })]);
    expect(group('Schreiblernhaus')).toBeNull();
  });
});

describe('Neue Lineatur', () => {
  it('bekommt den Abstand ihrer Stufe', () => {
    const item = createItemOfType('linedText', {
      x: 0,
      y: 0,
      width: 170,
      height: 48,
    }) as LinedTextItem;
    expect(item.rowGap).toBe(6);
    const third = createItemOfType(
      'linedText',
      { x: 0, y: 0, width: 170, height: 48 },
      { grade: 3 },
    ) as LinedTextItem;
    expect(third.rowGap).toBe(12);
  });
});

describe('Färbung je Klassenstufe', () => {
  it('Klasse 3: Hauptzeile ja, Oberband nein; Klasse 4: keine Bandfarben', async () => {
    await render([lined({ grade: 3 })]);
    expect(group('Hauptzeile')).not.toBeNull();
    expect(checkbox('Hauptzeile hervorheben')).toBeDefined();
    expect(group('Oberband')).toBeNull();
    await render([lined({ grade: 4 })]);
    expect(group('Hauptzeile')).toBeNull();
    expect(group('Oberband')).toBeNull();
    expect(checkbox('Hauptzeile hervorheben')).toBeUndefined();
  });

  it('Schwungübung wählen; „Vorgabe“ erst mit Muster', async () => {
    await render([lined()]);
    expect(group('Vorgabe')).toBeNull();
    await act(async () =>
      group('Schwungübung')!
        .querySelector<HTMLButtonElement>('[data-choice-value="wave"]')!
        .click(),
    );
    expect(setItemProperty).toHaveBeenCalledWith(['l-1'], 'swing', 'wave');
    await render([lined({ swing: 'wave' })]);
    await act(async () =>
      group('Vorgabe')!.querySelector<HTMLButtonElement>('[data-choice-value="continue"]')!.click(),
    );
    expect(setItemProperty).toHaveBeenCalledWith(['l-1'], 'swingMode', 'continue');
  });
});
