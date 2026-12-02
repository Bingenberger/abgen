import { useMemo } from 'react';
import { createDocument, type Item, type TaskItem } from '@abgen/model';
import { generateTask } from '@abgen/generators';
import { FieldContent } from '@abgen/render';
import {
  createItemOfType,
  defaultTaskSize,
  TOOL_DEFAULTS,
  type CreateItemOptions,
  type ToolType,
} from '../../state/factories.js';
import { useEditorStore } from '../../state/editorStore.js';

const previewDocument = createDocument({ seed: 4711, now: new Date(0) });
previewDocument.styles.defaultFont = { family: 'andika' };
/** Dieselbe Vorschau im handgezeichneten Stil, wenn das Blatt ihn nutzt. */
const handDrawnPreview = {
  ...previewDocument,
  setup: { ...previewDocument.setup, handDrawn: true },
};

/**
 * Vorschau-Felder werden je Art nur einmal erzeugt (fester Seed) und für die
 * Sitzung aufgehoben – das Öffnen der Auswahl bleibt auch auf dem iPad flüssig.
 */
const previews = new Map<string, Item>();

export function previewItem(type: ToolType, options: CreateItemOptions = {}): Item {
  const key = `${type}-${options.taskKind ?? options.shapeKind ?? options.display ?? ''}`;
  const cached = previews.get(key);
  if (cached) return cached;
  const size = options.taskKind ? defaultTaskSize(options.taskKind) : TOOL_DEFAULTS[type].size;
  let item = createItemOfType(type, { x: 0, y: 0, ...size }, options);
  item.id = `preview-${key}`;
  if (item.type === 'task')
    item = { ...item, resolved: generateTask(previewDocument, item).cells } as TaskItem;
  previews.set(key, item);
  return item;
}

/** Echte Übung in klein, eingepasst in `width` × `height` Pixel. */
export function ExercisePreview({
  type,
  options,
  width,
  height,
  className = 'exercise-preview',
}: {
  type: ToolType;
  options?: CreateItemOptions;
  width: number;
  height: number;
  className?: string;
}) {
  const item = useMemo(() => previewItem(type, options), [type, options]);
  const handDrawn = useEditorStore((state) => state.document.setup.handDrawn);
  const pxWidth = (item.width * 96) / 25.4;
  const pxHeight = (item.height * 96) / 25.4;
  const scale = Math.min(width / pxWidth, height / pxHeight);
  return (
    <span className={className} aria-hidden="true" data-task-style="friendly">
      <span
        style={{
          width: `${item.width}mm`,
          height: `${item.height}mm`,
          zoom: scale,
          position: 'relative',
        }}
      >
        <FieldContent
          item={item}
          context={{
            document: handDrawn ? handDrawnPreview : previewDocument,
            pageIndex: 0,
            mode: 'print',
          }}
        />
      </span>
    </span>
  );
}
