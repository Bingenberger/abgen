import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createDocument,
  emptyRichText,
  estimatedBaselineOffset,
  richTextToPlain,
  type Item,
} from '@abgen/model';
import {
  DEFAULT_SNAP_SETTINGS,
  lineHeightForRow,
  lineatureTargets,
  snapTextToLineature,
} from '@abgen/render';
import { useEditorStore, itemsOnPage } from './editorStore.js';
import { useSelectionStore } from './selectionStore.js';
import { useViewStore } from './viewStore.js';
import { baselineOf, ridersOf } from './items.js';
import { COMMANDS, readCommandContext } from '../commands/commands.js';
import {
  applyRects,
  insertItem,
  insertPlainText,
  moveSelectionBy,
  setItemContent,
  watchTextEditing,
} from './actions.js';

const doc = () => useEditorStore.getState().document;
const items = () => itemsOnPage(doc(), useSelectionStore.getState().pageIndex);
const selection = () => useSelectionStore.getState();

let unwatch: () => void = () => undefined;

beforeEach(() => {
  useEditorStore.getState().load(createDocument({ seed: 1, now: new Date(0) }));
  selection().setPage(0);
  useViewStore.setState({ snap: { ...DEFAULT_SNAP_SETTINGS }, visibleCenter: null });
  unwatch = watchTextEditing();
});

afterEach(() => unwatch());

describe('Textfeld einfügen', () => {
  it('beginnt sofort mit dem Schreiben und wächst mit dem Inhalt', () => {
    const id = insertItem('text');
    expect(selection().editingId).toBe(id);
    const item = items()[0]!;
    expect(item.type === 'text' && item.autoHeight).toBe(true);
  });

  it('landet in der Mitte des sichtbaren Bereichs', () => {
    useViewStore.setState({ visibleCenter: () => ({ x: 90, y: 150 }) });
    insertItem('text');
    const item = items()[0]!;
    expect(item.x + item.width / 2).toBeCloseTo(90, 0);
    expect(item.y + item.height / 2).toBeCloseTo(150, 0);
  });

  it('legt ein zweites Feld nicht deckungsgleich auf das erste', () => {
    useViewStore.setState({ visibleCenter: () => ({ x: 90, y: 150 }) });
    insertItem('shape');
    insertItem('shape');
    const [first, second] = items();
    expect(second!.x).toBeGreaterThan(first!.x);
    expect(second!.y).toBeGreaterThan(first!.y);
  });

  it('bleibt im Inhaltsbereich, auch wenn die Mitte am Rand liegt', () => {
    useViewStore.setState({ visibleCenter: () => ({ x: 500, y: -40 }) });
    insertItem('text');
    const item = items()[0]!;
    expect(item.y).toBe(0);
    expect(item.x).toBeGreaterThanOrEqual(0);
  });
});

describe('Ende der Texteingabe', () => {
  it('entfernt ein leer gebliebenes neues Feld spurlos', () => {
    const before = useEditorStore.getState().past.length;
    insertItem('text');
    selection().stopEditing();
    expect(items()).toHaveLength(0);
    expect(selection().ids).toEqual([]);
    expect(useEditorStore.getState().past.length).toBe(before);
  });

  it('behält ein Feld mit Text', () => {
    const id = insertItem('text');
    setItemContent(id, emptyRichText('Die Maus'));
    selection().clear();
    expect(items()).toHaveLength(1);
  });

  it('behält ein leeres Feld, an dem etwas eingestellt wurde (z. B. als Folgefeld)', () => {
    const id = insertItem('text');
    applyRects([{ id, rect: { x: 10, y: 40, width: 80, height: 30 } }], 'Größe ändern');
    selection().stopEditing();
    expect(items()).toHaveLength(1);
  });

  it('behält ein bestehendes Feld, das später geleert wird', () => {
    const id = insertItem('text');
    setItemContent(id, emptyRichText('Haus'));
    selection().stopEditing();
    selection().startEditing(id);
    setItemContent(id, emptyRichText(''));
    selection().stopEditing();
    expect(items()).toHaveLength(1);
  });

  it('lässt leere Lineaturen stehen – sie sind Schreibzeilen', () => {
    const id = insertItem('linedText');
    selection().startEditing(id);
    selection().stopEditing();
    expect(items()).toHaveLength(1);
  });
});

describe('Text aus anderen Apps', () => {
  it('wird zu einem Textfeld mit einem Absatz je Zeile', () => {
    insertPlainText('Erste Zeile\r\n\r\nDritte Zeile');
    const item = items()[0] as Extract<Item, { type: 'text' }>;
    expect(item.type).toBe('text');
    expect(item.content.content).toHaveLength(3);
    expect(richTextToPlain(item.content)).toBe('Erste Zeile\n\nDritte Zeile');
    expect(selection().editingId).toBeNull();
  });

  it('übergeht leeren Text', () => {
    expect(insertPlainText('  \n ')).toBeNull();
    expect(items()).toHaveLength(0);
  });
});

describe('An Lineatur einrasten', () => {
  function lineatureAt(y: number) {
    insertItem('linedText', { rect: { x: 10, y, width: 170, height: 48 } });
  }

  it('setzt ein neues Textfeld über einer Lineatur auf eine Schreibzeile', () => {
    lineatureAt(60);
    // Klasse 1: 12 mm Zeilen mit 6 mm Abstand, Grundlinien bei 69, 87, 105.
    useViewStore.setState({ visibleCenter: () => ({ x: 60, y: 80 }) });
    insertItem('text');
    const text = items()[1] as Extract<Item, { type: 'text' }>;
    expect(text.fontSize).toBeDefined();
    expect(text.lineHeightPercent).toBeDefined();
    const lineMm = ((text.fontSize! * 25.4) / 72) * (text.lineHeightPercent! / 100);
    // Eine Textzeile ist so hoch wie der Zeilenvorschub (Zeile plus Abstand).
    expect(lineMm).toBeCloseTo(18, 1);
  });

  it('lässt den Text frei, wenn das Einrasten an der Lineatur aus ist', () => {
    lineatureAt(60);
    useViewStore.setState({
      snap: { ...DEFAULT_SNAP_SETTINGS, lineature: false },
      visibleCenter: () => ({ x: 60, y: 80 }),
    });
    insertItem('text');
    const text = items()[1] as Extract<Item, { type: 'text' }>;
    expect(text.fontSize).toBeUndefined();
  });
});

describe('Lineatur ohne Text', () => {
  it('Eingabetaste öffnet keine Lineatur', () => {
    const id = insertItem('linedText');
    selection().select([id]);
    const command = COMMANDS.find((entry) => entry.id === 'edit.writeText')!;
    expect(command.enabled(readCommandContext())).toBe(false);
  });

  it('baselineOf liefert die erste Schreiblinie der Lineatur', () => {
    insertItem('linedText', { rect: { x: 10, y: 50, width: 170, height: 48 } });
    const lined = items()[0]!;
    // Klasse 1, 1 : 1 : 1 → Grundlinie nach 8 mm.
    expect(baselineOf(lined, 16)).toBe(58);
  });
});

describe('Text fährt mit der Lineatur mit', () => {
  function setup(options: { locked?: boolean; below?: boolean } = {}) {
    const lined = insertItem('linedText', { rect: { x: 10, y: 50, width: 170, height: 48 } });
    const text = insertPlainText('Mama')!;
    applyRects([{ id: text, rect: { x: 20, y: 52, width: 60, height: 12 } }], 'Lage');
    useEditorStore.getState().apply('Vorbereiten', (draft) => {
      const page = draft.pages[0]!;
      const item = page.items.find((entry) => entry.id === text)!;
      if (options.locked) item.locked = true;
      if (options.below) {
        page.items = [item, ...page.items.filter((entry) => entry.id !== text)];
      }
    });
    return { lined, text };
  }
  const yOf = (id: string) => items().find((item) => item.id === id)!.y;

  it('nimmt Text auf der Lineatur mit', () => {
    const { lined, text } = setup();
    selection().select([lined]);
    moveSelectionBy({ x: 0, y: 5 });
    expect(yOf(lined)).toBe(55);
    expect(yOf(text)).toBe(57);
  });

  it('lässt gesperrten Text liegen', () => {
    const { lined, text } = setup({ locked: true });
    selection().select([lined]);
    moveSelectionBy({ x: 0, y: 5 });
    expect(yOf(text)).toBe(52);
  });

  it('bewegt mitgewählten Text nur einmal', () => {
    const { lined, text } = setup();
    selection().select([lined, text]);
    moveSelectionBy({ x: 0, y: 5 });
    expect(yOf(text)).toBe(57);
  });

  it('lässt Text unter der Lineatur (Ebene darunter) liegen', () => {
    const { lined, text } = setup({ below: true });
    selection().select([lined]);
    moveSelectionBy({ x: 0, y: 5 });
    expect(yOf(text)).toBe(52);
  });

  /** Text so einrasten, wie „An Lineatur einrasten“ es beim Ziehen tut (Lage, Schrift, Zeilenabstand). */
  function fit(text: string, rect: { x: number; y: number; width: number; height: number }) {
    const fitted = snapTextToLineature({
      rect,
      targets: lineatureTargets(items()),
      baselineOffset: (size, lineHeight) => estimatedBaselineOffset(size, lineHeight, 1),
    });
    const y = fitted ? fitted.y : rect.y;
    applyRects([{ id: text, rect: { ...rect, y } }], 'Lage');
    if (!fitted) {
      // Neben der Lineatur: nur Schrift und Zeilenabstand übernehmen.
      const target = lineatureTargets(items())[0]!;
      useEditorStore.getState().apply('Schrift', (draft) => {
        const item = draft.pages[0]!.items.find((entry) => entry.id === text)!;
        if (item.type !== 'text') return;
        item.fontSize = target.fontSizePt;
        item.lineHeightPercent = lineHeightForRow(target.rowHeight, target.fontSizePt);
      });
      return;
    }
    useEditorStore.getState().apply('Einrasten', (draft) => {
      const item = draft.pages[0]!.items.find((entry) => entry.id === text)!;
      if (item.type !== 'text') return;
      item.fontSize = fitted.fontSizePt;
      item.lineHeightPercent = fitted.lineHeightPercent;
    });
  }
  const moved = (id: string, before: number) => Math.round((yOf(id) - before) * 10) / 10;

  it('nimmt angepassten Text mit, der unten über die Lineatur hinausragt', () => {
    const { lined, text } = setup();
    fit(text, { x: 20, y: 52, width: 60, height: 80 });
    const before = yOf(text);
    selection().select([lined]);
    moveSelectionBy({ x: 0, y: 5 });
    expect(moved(text, before)).toBe(5);
  });

  it('nimmt angepassten Text mit, der breiter ist als die Lineatur', () => {
    const { lined, text } = setup();
    fit(text, { x: 5, y: 52, width: 190, height: 12 });
    expect(ridersOf(items(), [lined])).toEqual([text]);
  });

  it('nimmt angepassten Text auch mit, wenn er in der Ebenenfolge darunter liegt', () => {
    const { lined, text } = setup({ below: true });
    fit(text, { x: 20, y: 52, width: 60, height: 12 });
    const before = yOf(text);
    selection().select([lined]);
    moveSelectionBy({ x: 0, y: 5 });
    expect(moved(text, before)).toBe(5);
  });

  it('lässt angepassten Text liegen, der neben oder unter der Lineatur steht', () => {
    const { lined, text } = setup();
    fit(text, { x: 20, y: 120, width: 60, height: 12 });
    expect(ridersOf(items(), [lined])).toEqual([]);
  });

  it('lässt angepassten, gesperrten Text liegen', () => {
    const { lined, text } = setup({ locked: true });
    fit(text, { x: 20, y: 52, width: 60, height: 80 });
    expect(ridersOf(items(), [lined])).toEqual([]);
  });

  it('ridersOf nennt nur Textfelder, die in der Lineatur liegen', () => {
    const { lined, text } = setup();
    expect(ridersOf(items(), [lined])).toEqual([text]);
    applyRects([{ id: text, rect: { x: 20, y: 120, width: 60, height: 12 } }], 'Weg');
    expect(ridersOf(items(), [lined])).toEqual([]);
  });
});
