import { useEffect, useMemo, useRef, useState } from 'react';
import type { Asset, EditStep, EffectId, ImageItem } from '@abgen/model';
import { assetUrl, uploadImage } from '../api/assets.js';
import { applyImageEdit } from '../state/actions.js';
import { findItem, useEditorStore } from '../state/editorStore.js';
import { useImageEditStore } from '../state/imageEditStore.js';
import {
  applyEffects,
  canAddStep,
  editFromItem,
  MAX_SIDE,
  pixelate,
  render,
  thinStroke,
  toggleEffect,
  type Edit,
  type Pixels,
  type Rect,
} from '../images/edit.js';

/** Längste Seite der Vorschau im Editor. */
const PREVIEW_SIDE = 1200;

type Tool = 'none' | 'crop' | 'pixel' | 'bar';

export const EFFECT_LABELS: Record<EffectId, string> = {
  scan: 'Arbeitsblatt',
  gray: 'Schwarzweiß',
  sepia: 'Alt',
  bright: 'Heller',
  contrast: 'Kontrast',
  vivid: 'Kräftig',
  pale: 'Blass',
  warm: 'Warm',
  cold: 'Kalt',
  invert: 'Umkehren',
};
const EFFECT_ORDER: EffectId[] = [
  'scan',
  'gray',
  'bright',
  'contrast',
  'vivid',
  'pale',
  'sepia',
  'warm',
  'cold',
  'invert',
];
const ASPECTS: [string, number | null][] = [
  ['Frei', null],
  ['Quadrat', 1],
  ['4:3', 4 / 3],
  ['3:4', 3 / 4],
  ['16:9', 16 / 9],
];

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const copy = (img: Pixels): Pixels => ({ ...img, data: img.data.slice() });
const pct = (n: number) => `${n * 100}%`;

/** Bild laden und auf die längste Seite `side` verkleinert als Pixel lesen. */
function loadPixels(src: string, side: number): Promise<Pixels> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      // SVG ohne eigene Größe: mit einer brauchbaren Größe zeichnen.
      const width = image.naturalWidth || side;
      const height = image.naturalHeight || side;
      const scale = Math.min(1, side / Math.max(width, height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const context = canvas.getContext('2d', { willReadFrequently: true })!;
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = context.getImageData(0, 0, canvas.width, canvas.height);
      resolve({ width: data.width, height: data.height, data: data.data });
    };
    image.onerror = () => reject(new Error('Das Bild konnte nicht geladen werden.'));
    image.src = src;
  });
}

/** Pixel als Datei: PNG, wenn etwas durchsichtig ist, sonst JPEG. */
function encode(img: Pixels): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  canvas
    .getContext('2d')!
    .putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
  let transparent = false;
  for (let i = 3; i < img.data.length; i += 4) {
    if (img.data[i]! < 255) {
      transparent = true;
      break;
    }
  }
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Das Bild ließ sich nicht speichern.'))),
      transparent ? 'image/png' : 'image/jpeg',
      0.9,
    ),
  );
}

/** Größtes mittiges Rechteck mit dem Seitenverhältnis (relativ). */
function fitAspect(img: Pixels, aspect: number | null): Rect {
  if (!aspect) return { x: 0.05, y: 0.05, w: 0.9, h: 0.9 };
  let w = 1;
  let h = img.width / (img.height * aspect);
  if (h > 1) {
    w = (img.height * aspect) / img.width;
    h = 1;
  }
  return { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
}

/** Bildeditor für das Bildfeld aus dem `useImageEditStore` (eingebunden im Editor). */
export function ImageEditorDialog() {
  const itemId = useImageEditStore((state) => state.itemId);
  const close = useImageEditStore((state) => state.close);
  const document_ = useEditorStore((state) => state.document);
  if (!itemId) return null;
  const found = findItem(document_, itemId);
  if (!found || found.item.type !== 'image') return null;
  const item = found.item;
  // Mit gemerktem Original weiterarbeiten; fehlt es, beim aktuellen Bild anfangen.
  const original = item.edit ? document_.assets[item.edit.sourceAssetId] : undefined;
  const source = original ?? document_.assets[item.assetId];
  if (!source) return null;
  const initial = original ? editFromItem(item) : editFromItem({ ...item, edit: undefined });
  return <ImageEditor key={itemId} item={item} source={source} initial={initial} onClose={close} />;
}

interface ImageEditorProps {
  item: ImageItem;
  source: Asset;
  initial: Edit;
  onClose(): void;
}

function ImageEditor({ item, source, initial, onClose }: ImageEditorProps) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const src = assetUrl(source)!;
  const [base, setBase] = useState<Pixels | null>(null);
  const [edit, setEdit] = useState<Edit>(initial);
  const [history, setHistory] = useState<Edit[]>([]);
  const [tool, setTool] = useState<Tool>('none');
  const [cropRect, setCropRect] = useState<Rect | null>(null);
  const [aspect, setAspect] = useState<number | null>(null);
  const [brush, setBrush] = useState(0.045);
  const [barRect, setBarRect] = useState<Rect | null>(null);
  const [cursor, setCursor] = useState<{ x: number; y: number; width: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<
    | { kind: 'crop'; handle: string; start: { x: number; y: number }; rect: Rect }
    | { kind: 'pixel'; pts: [number, number][] }
    | { kind: 'bar'; start: { x: number; y: number } }
    | null
  >(null);
  const live = useRef<[number, number][] | null>(null);
  const [liveTick, setLiveTick] = useState(0);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  useEffect(() => {
    let stopped = false;
    loadPixels(src, PREVIEW_SIDE).then(
      (pixels) => !stopped && setBase(pixels),
      (cause: Error) => !stopped && setError(cause.message),
    );
    return () => {
      stopped = true;
    };
  }, [src]);

  // Lage und Verpixeln; die Effekte kommen für die Anzeige obendrauf.
  const working = useMemo(() => (base ? render(base, edit.steps, {}) : null), [base, edit.steps]);

  useEffect(() => {
    if (!working || !canvas.current) return;
    let frame = requestAnimationFrame(() => {
      frame = 0;
      let shown = copy(working);
      if (live.current?.length) shown = pixelate(shown, { r: brush, pts: live.current });
      applyEffects(shown, edit.effects);
      const element = canvas.current;
      if (!element) return;
      element.width = shown.width;
      element.height = shown.height;
      element
        .getContext('2d')!
        .putImageData(
          new ImageData(new Uint8ClampedArray(shown.data), shown.width, shown.height),
          0,
          0,
        );
    });
    return () => {
      if (frame) cancelAnimationFrame(frame);
    };
  }, [working, edit.effects, liveTick, brush]);

  function commit(next: Edit) {
    setHistory((past) => [...past.slice(-29), edit]);
    setEdit(next);
  }
  // Mehr Schritte nähme der Server nicht an – das Blatt ließe sich nicht mehr speichern.
  const room = canAddStep(edit);
  const push = (step: EditStep) => {
    if (room) commit({ ...edit, steps: [...edit.steps, step] });
  };
  function undo() {
    const previous = history[history.length - 1];
    if (!previous) return;
    setHistory((past) => past.slice(0, -1));
    setEdit(previous);
    setTool('none');
    setCropRect(null);
  }
  function chooseTool(next: Tool) {
    if (next === tool) {
      setTool('none');
      setCropRect(null);
      return;
    }
    setTool(next);
    setCropRect(next === 'crop' && working ? fitAspect(working, aspect) : null);
  }

  const point = (event: React.PointerEvent) => {
    const rect = canvas.current!.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    };
  };

  function down(event: React.PointerEvent) {
    if (!working || busy) return;
    const p = point(event);
    const handle = (event.target as HTMLElement).dataset.handle;
    if (tool === 'crop' && cropRect && handle) {
      drag.current = { kind: 'crop', handle, start: p, rect: cropRect };
    } else if (tool === 'pixel') {
      drag.current = { kind: 'pixel', pts: [[p.x, p.y]] };
      live.current = drag.current.pts;
      setLiveTick((n) => n + 1);
    } else if (tool === 'bar') {
      drag.current = { kind: 'bar', start: p };
      setBarRect({ x: p.x, y: p.y, w: 0, h: 0 });
    } else return;
    event.preventDefault();
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  }

  function move(event: React.PointerEvent) {
    const p = point(event);
    if (tool === 'pixel') {
      setCursor({ ...p, width: canvas.current!.getBoundingClientRect().width });
    }
    const current = drag.current;
    if (!current || !working) return;
    if (current.kind === 'pixel') {
      current.pts.push([p.x, p.y]);
      setLiveTick((n) => n + 1);
    } else if (current.kind === 'bar') {
      setBarRect({
        x: clamp01(Math.min(current.start.x, p.x)),
        y: clamp01(Math.min(current.start.y, p.y)),
        w: Math.abs(clamp01(p.x) - clamp01(current.start.x)),
        h: Math.abs(clamp01(p.y) - clamp01(current.start.y)),
      });
    } else {
      const dx = p.x - current.start.x;
      const dy = p.y - current.start.y;
      let { x, y, w, h } = current.rect;
      const min = 0.05;
      const { handle } = current;
      if (handle === 'move') {
        x = Math.max(0, Math.min(1 - w, x + dx));
        y = Math.max(0, Math.min(1 - h, y + dy));
      } else {
        const right = x + w;
        const bottom = y + h;
        if (handle.includes('w')) x = Math.max(0, Math.min(right - min, x + dx));
        if (handle.includes('e')) w = Math.max(min, Math.min(1 - x, w + dx));
        if (handle.includes('w')) w = right - x;
        if (handle.includes('n')) y = Math.max(0, Math.min(bottom - min, y + dy));
        if (handle.includes('s')) h = Math.max(min, Math.min(1 - y, h + dy));
        if (handle.includes('n')) h = bottom - y;
        if (aspect) {
          // Seitenverhältnis halten: Die Höhe folgt der Breite.
          h = Math.min(
            (w * working.width) / (working.height * aspect),
            handle.includes('n') ? bottom : 1 - y,
          );
          w = (h * working.height * aspect) / working.width;
          if (handle.includes('n')) y = bottom - h;
          if (handle.includes('w')) x = right - w;
        }
      }
      setCropRect({ x, y, w, h });
    }
  }

  function up() {
    const current = drag.current;
    drag.current = null;
    if (!current) return;
    if (current.kind === 'pixel') {
      live.current = null;
      push({
        type: 'pixel',
        r: brush,
        pts: thinStroke(
          current.pts.map(([x, y]) => [
            Math.round(x * 10000) / 10000,
            Math.round(y * 10000) / 10000,
          ]),
          brush,
        ),
      });
    } else if (current.kind === 'bar') {
      const rect = barRect;
      setBarRect(null);
      if (rect && rect.w > 0.01 && rect.h > 0.01) push({ type: 'bar', ...rect });
    }
  }

  async function save() {
    if (!edit.steps.length && !Object.keys(edit.effects).length && !item.edit) {
      onClose();
      return;
    }
    setBusy(true);
    setError('');
    try {
      // Das Ergebnis entsteht aus dem Original in voller Größe (höchstens 2000 px).
      const full = render(await loadPixels(src, MAX_SIDE), edit.steps, edit.effects);
      const blob = await encode(full);
      const name = `${source.meta.name.replace(/ \(bearbeitet\)$/, '')} (bearbeitet)`;
      const extension = blob.type === 'image/png' ? 'png' : 'jpg';
      const asset = await uploadImage(new File([blob], `bild.${extension}`, { type: blob.type }), {
        name,
        tags: [...source.meta.tags.filter((tag) => tag !== 'bearbeitet'), 'bearbeitet'].join(','),
        license: source.license,
      });
      applyImageEdit(
        item.id,
        asset,
        { width: full.width, height: full.height },
        { sourceAssetId: source.id, steps: edit.steps, effects: edit.effects },
      );
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Das Bild ließ sich nicht speichern.');
      setBusy(false);
    }
  }

  const active = EFFECT_ORDER.filter((id) => edit.effects[id] !== undefined);
  const toolButton = (id: Tool, label: string) => (
    <button
      type="button"
      aria-pressed={tool === id}
      disabled={!working || (!room && tool !== id)}
      onClick={() => chooseTool(id)}
    >
      {label}
    </button>
  );

  return (
    <dialog
      ref={dialog}
      className="help-dialog image-editor"
      aria-label="Bild bearbeiten"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <header>
        <h2>Bild bearbeiten</h2>
        <button type="button" onClick={onClose} aria-label="Schließen" disabled={busy}>
          ×
        </button>
      </header>
      <div className="editor-tools" role="toolbar" aria-label="Werkzeuge">
        {toolButton('crop', 'Zuschneiden')}
        <button
          type="button"
          disabled={!working || tool === 'crop' || !room}
          onClick={() => push({ type: 'rotate', dir: -1 })}
        >
          ⟲ Links drehen
        </button>
        <button
          type="button"
          disabled={!working || tool === 'crop' || !room}
          onClick={() => push({ type: 'rotate', dir: 1 })}
        >
          ⟳ Rechts drehen
        </button>
        <button
          type="button"
          disabled={!working || tool === 'crop' || !room}
          onClick={() => push({ type: 'flip' })}
        >
          ⇋ Spiegeln
        </button>
        {toolButton('pixel', 'Verpixeln')}
        {toolButton('bar', 'Balken')}
        <span className="editor-tools-gap" />
        <button type="button" disabled={!history.length || busy} onClick={undo}>
          ↶ Rückgängig
        </button>
      </div>

      <div className="editor-sub">
        {!room ? (
          <span className="hint" role="status">
            Sehr viele Bearbeitungsschritte – bitte übernehmen und bei Bedarf erneut bearbeiten.
          </span>
        ) : null}
        {tool === 'crop' ? (
          <>
            <span role="group" aria-label="Seitenverhältnis" className="editor-choices">
              {ASPECTS.map(([label, value]) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={aspect === value}
                  onClick={() => {
                    setAspect(value);
                    if (working) setCropRect(fitAspect(working, value));
                  }}
                >
                  {label}
                </button>
              ))}
            </span>
            <button
              type="button"
              className="primary"
              onClick={() => {
                if (cropRect) push({ type: 'crop', ...cropRect });
                setTool('none');
                setCropRect(null);
              }}
            >
              Zuschnitt übernehmen
            </button>
          </>
        ) : null}
        {tool === 'pixel' ? (
          <>
            <span className="hint">Male über Gesichter, Namen oder Kennzeichen.</span>
            <label className="editor-amount">
              <span>Pinselgröße</span>
              <input
                type="range"
                min={0.015}
                max={0.12}
                step={0.005}
                value={brush}
                onChange={(event) => setBrush(Number(event.target.value))}
              />
            </label>
          </>
        ) : null}
        {tool === 'bar' ? (
          <span className="hint">Ziehe einen Balken über die Stelle, die niemand sehen soll.</span>
        ) : null}
        {tool === 'none' ? (
          <>
            <span role="group" aria-label="Effekte" className="editor-choices">
              <button
                type="button"
                aria-pressed={!active.length}
                onClick={() => active.length && commit({ ...edit, effects: {} })}
              >
                Original
              </button>
              {EFFECT_ORDER.map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={edit.effects[id] !== undefined}
                  onClick={() => commit({ ...edit, effects: toggleEffect(edit.effects, id) })}
                >
                  {EFFECT_LABELS[id]}
                </button>
              ))}
            </span>
            {active.map((id) => {
              const what = id === 'scan' ? 'Schwelle' : 'Stärke';
              return (
                <label key={id} className="editor-amount">
                  <span>
                    {EFFECT_LABELS[id]}: {what}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={edit.effects[id]}
                    onPointerDown={() => setHistory((past) => [...past.slice(-29), edit])}
                    onChange={(event) =>
                      setEdit({
                        ...edit,
                        effects: { ...edit.effects, [id]: Number(event.target.value) },
                      })
                    }
                  />
                </label>
              );
            })}
          </>
        ) : null}
      </div>

      <div className="editor-stage-area">
        {!working && !error ? <p className="hint">Bild wird geladen …</p> : null}
        <div
          className={`editor-stage tool-${tool}`}
          style={{ display: working ? undefined : 'none' }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onPointerLeave={() => setCursor(null)}
        >
          <canvas ref={canvas} aria-label="Vorschau des Bildes" role="img" />
          {tool === 'crop' && cropRect ? (
            <div
              className="crop-box"
              data-handle="move"
              data-testid="zuschnitt"
              style={{
                left: pct(cropRect.x),
                top: pct(cropRect.y),
                width: pct(cropRect.w),
                height: pct(cropRect.h),
              }}
            >
              {['nw', 'ne', 'sw', 'se'].map((handle) => (
                <span
                  key={handle}
                  className={`crop-handle ${handle}`}
                  data-handle={handle}
                  aria-hidden="true"
                />
              ))}
            </div>
          ) : null}
          {barRect ? (
            <div
              className="bar-preview"
              style={{
                left: pct(barRect.x),
                top: pct(barRect.y),
                width: pct(barRect.w),
                height: pct(barRect.h),
              }}
            />
          ) : null}
          {tool === 'pixel' && cursor ? (
            <div
              className="brush-cursor"
              style={{
                left: pct(cursor.x),
                top: pct(cursor.y),
                width: brush * 2 * cursor.width,
                height: brush * 2 * cursor.width,
              }}
            />
          ) : null}
        </div>
      </div>

      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      <footer>
        <button type="button" onClick={onClose} disabled={busy}>
          Abbrechen
        </button>
        <button
          type="button"
          className="primary"
          disabled={!working || busy || tool === 'crop'}
          onClick={() => void save()}
        >
          {busy ? 'Wird gespeichert …' : 'Übernehmen'}
        </button>
      </footer>
    </dialog>
  );
}
