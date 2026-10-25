import { useState } from 'react';
import type { ReactElement } from 'react';
import type { ShapeItem, TaskKind } from '@abgen/model';
import { insertItem } from '../state/actions.js';
import {
  TASK_KINDS,
  TOOL_DEFAULTS,
  type CreateItemOptions,
  type ToolType,
} from '../state/factories.js';
import { ImageUploadDialog } from './ImageUploadDialog.js';

export const TOOL_MIME = 'application/x-abgen-tool';

interface Tool {
  type: ToolType;
  label: string;
  hint: string;
  icon: ReactElement;
}

const icon = (paths: ReactElement) => (
  <svg
    viewBox="0 0 24 24"
    width="22"
    height="22"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
  >
    {paths}
  </svg>
);

const TOOLS: Tool[] = [
  {
    type: 'text',
    label: 'Text',
    hint: 'Textfeld mit Formatierung',
    icon: icon(
      <>
        <path d="M5 6h14" />
        <path d="M12 6v12" />
      </>,
    ),
  },
  {
    type: 'bubble',
    label: 'Sprechblase',
    hint: 'Sprechblase oder Gedankenwolke',
    icon: icon(
      <>
        <rect x="3" y="4" width="18" height="12" rx="3" />
        <path d="M8 16l-1 4 5-4" />
      </>,
    ),
  },
  {
    type: 'linedText',
    label: 'Lineatur',
    hint: 'Schreiblineatur Klasse 1–4',
    icon: icon(
      <>
        <path d="M3 7h18" />
        <path d="M3 12h18" />
        <path d="M3 17h18" />
      </>,
    ),
  },
  {
    type: 'grid',
    label: 'Karofeld',
    hint: 'Kästchen, Punkte, Kreise, isometrisch',
    icon: icon(
      <>
        <rect x="4" y="4" width="16" height="16" />
        <path d="M4 12h16M12 4v16" />
      </>,
    ),
  },
  {
    type: 'table',
    label: 'Tabelle',
    hint: 'Tabelle mit Rahmen je Linie',
    icon: icon(
      <>
        <rect x="3" y="5" width="18" height="14" />
        <path d="M3 10h18M3 15h18M9 5v14M15 5v14" />
      </>,
    ),
  },
  {
    type: 'shape',
    label: 'Form',
    hint: 'Linie, Pfeil, Rechteck, Kreis, Stern …',
    icon: icon(
      <>
        <circle cx="9" cy="9" r="5" />
        <rect x="11" y="11" width="9" height="9" />
      </>,
    ),
  },
  {
    type: 'image',
    label: 'Bild',
    hint: 'Bild hochladen (PNG, JPG, SVG, WebP)',
    icon: icon(
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <circle cx="9" cy="10" r="1.6" />
        <path d="M5 18l5-5 4 4 2-2 3 3" />
      </>,
    ),
  },
  {
    type: 'task',
    label: 'Aufgabe',
    hint: 'Rechenpäckchen, Zahlenmauer, Zahlenhaus',
    icon: icon(
      <>
        <path d="M5 7h6M8 4v6" />
        <path d="M14 7h5" />
        <path d="M5 17h6M14 15l5 4M19 15l-5 4" />
      </>,
    ),
  },
  {
    type: 'wordSearch',
    label: 'Wortsuche',
    hint: 'Wortsuchrätsel mit eigener Wortliste',
    icon: icon(
      <>
        <rect x="4" y="4" width="16" height="16" rx="1.5" />
        <path d="M4 9h16M4 14h16M9 4v16M14 4v16" />
      </>,
    ),
  },
  {
    type: 'letterCloud',
    label: 'Schüttelwort',
    hint: 'Buchstaben verteilt in Motiv oder Reihe',
    icon: icon(
      <>
        <path d="M6 9l2 4 2-4" />
        <path d="M14 15l2-4 2 4" />
        <path d="M5 17h3M16 7h3" />
      </>,
    ),
  },
  {
    type: 'solutionText',
    label: 'Textlösung',
    hint: 'Lösungswort; erscheint nur auf dem Lösungsblatt',
    icon: icon(
      <>
        <path d="M5 16h14" />
        <path d="M8 12h8" />
        <path d="M10 8h4" />
      </>,
    ),
  },
  {
    type: 'selfCheck',
    label: 'Selbstkontrolle',
    hint: 'Lösungen mit Ablenkern zum Abhaken',
    icon: icon(
      <>
        <path d="M4 12l4 4 8-9" />
        <rect x="3" y="4" width="18" height="16" rx="2" />
      </>,
    ),
  },
  {
    type: 'pictogram',
    label: 'Piktogramm',
    hint: 'Symbol für den Arbeitsauftrag',
    icon: icon(
      <>
        <path d="M7 5l10 10M17 5L7 15" />
        <circle cx="6" cy="18" r="2" />
        <circle cx="18" cy="18" r="2" />
      </>,
    ),
  },
  {
    type: 'chart',
    label: 'Diagramm',
    hint: 'Säulen, Balken oder Kreis',
    icon: icon(
      <>
        <path d="M5 19V9M10 19V5M15 19v-7M20 19v-4" />
        <path d="M3 21h18" />
      </>,
    ),
  },
  {
    type: 'formula',
    label: 'Formel',
    hint: 'Bruch, Potenz, Wurzel (AsciiMath)',
    icon: icon(
      <>
        <path d="M5 12h6" />
        <path d="M8 7v10" />
        <path d="M14 8l5 8M19 8l-5 8" />
      </>,
    ),
  },
  {
    type: 'audio',
    label: 'Vorlesen',
    hint: 'Text vorlesen oder eigenen Ton abspielen',
    icon: icon(
      <>
        <path d="M5 10v4h3l4 3V7L8 10H5z" />
        <path d="M16 9a4 4 0 010 6" />
      </>,
    ),
  },
  {
    type: 'link',
    label: 'Link',
    hint: 'Adresse, die im digitalen Blatt anklickbar ist',
    icon: icon(
      <>
        <path d="M10 14a4 4 0 005.66 0l2.83-2.83a4 4 0 00-5.66-5.66L11.5 6.5" />
        <path d="M14 10a4 4 0 00-5.66 0L5.5 12.83a4 4 0 005.66 5.66l1.33-1.33" />
      </>,
    ),
  },
  {
    type: 'qr',
    label: 'QR-Code',
    hint: 'Verweis auf das digitale Blatt',
    icon: icon(
      <>
        <rect x="4" y="4" width="6" height="6" />
        <rect x="14" y="4" width="6" height="6" />
        <rect x="4" y="14" width="6" height="6" />
        <path d="M14 14h3v3h-3zM19 19h1M17 19h0.01" />
      </>,
    ),
  },
  {
    type: 'numbering',
    label: 'Nummer',
    hint: 'Aufgabennummer, fortlaufend',
    icon: icon(
      <>
        <path d="M8 8l2-2v12" />
        <path d="M14 18h4" />
      </>,
    ),
  },
];

export const SHAPE_KINDS: { kind: ShapeItem['kind']; label: string }[] = [
  { kind: 'rect', label: 'Rechteck' },
  { kind: 'roundRect', label: 'Abgerundetes Rechteck' },
  { kind: 'ellipse', label: 'Ellipse / Kreis' },
  { kind: 'line', label: 'Linie' },
  { kind: 'arrow', label: 'Pfeil' },
  { kind: 'arc', label: 'Bogen' },
  { kind: 'diamond', label: 'Raute' },
  { kind: 'polygon', label: 'Vieleck' },
  { kind: 'star', label: 'Stern' },
  { kind: 'pyramid', label: 'Dreieck' },
  { kind: 'fractionCircle', label: 'Bruchkreis' },
];

export const GRID_DISPLAYS: {
  display: 'squares' | 'circles' | 'octagons' | 'dots' | 'iso';
  label: string;
}[] = [
  { display: 'squares', label: 'Karos' },
  { display: 'circles', label: 'Kreise' },
  { display: 'octagons', label: 'Achtecke' },
  { display: 'dots', label: 'Punkte' },
  { display: 'iso', label: 'Isometrisch' },
];

/**
 * Werkzeugleiste: Felder per Klick in die Blattmitte oder per Drag & Drop an
 * eine Stelle einfügen (Phase 2).
 */
export function Toolbar() {
  const [shapeKind, setShapeKind] = useState<ShapeItem['kind']>('rect');
  const [gridDisplay, setGridDisplay] = useState<
    'squares' | 'circles' | 'octagons' | 'dots' | 'iso'
  >('squares');
  const [taskKind, setTaskKind] = useState<TaskKind>('operations');
  const [uploadOpen, setUploadOpen] = useState(false);

  const optionsFor = (type: ToolType): CreateItemOptions =>
    type === 'shape'
      ? { shapeKind }
      : type === 'grid'
        ? { display: gridDisplay }
        : type === 'task'
          ? { taskKind }
          : {};

  const insert = (type: ToolType) => {
    if (type === 'image') {
      setUploadOpen(true);
      return;
    }
    insertItem(type, optionsFor(type));
  };

  return (
    <section className="toolbar">
      <h2>Felder</h2>
      <ul className="tool-list">
        {TOOLS.map((tool) => (
          <li key={tool.type}>
            <button
              type="button"
              className="tool"
              title={tool.hint}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.setData(
                  TOOL_MIME,
                  JSON.stringify({ type: tool.type, options: optionsFor(tool.type) }),
                );
                event.dataTransfer.effectAllowed = 'copy';
              }}
              onClick={() => insert(tool.type)}
            >
              {tool.icon}
              <span>{tool.label}</span>
            </button>
          </li>
        ))}
      </ul>

      <label className="field">
        <span>Form für neue Felder</span>
        <select
          aria-label="Form für neue Felder"
          value={shapeKind}
          onChange={(event) => setShapeKind(event.target.value as ShapeItem['kind'])}
        >
          {SHAPE_KINDS.map((entry) => (
            <option key={entry.kind} value={entry.kind}>
              {entry.label}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span>Karofeld-Darstellung</span>
        <select
          aria-label="Karofeld-Darstellung"
          value={gridDisplay}
          onChange={(event) =>
            setGridDisplay(
              event.target.value as 'squares' | 'circles' | 'octagons' | 'dots' | 'iso',
            )
          }
        >
          {GRID_DISPLAYS.map((entry) => (
            <option key={entry.display} value={entry.display}>
              {entry.label}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span>Aufgabenart</span>
        <select
          aria-label="Aufgabenart für neue Felder"
          value={taskKind}
          onChange={(event) => setTaskKind(event.target.value as TaskKind)}
        >
          {TASK_KINDS.map((entry) => (
            <option key={entry.kind} value={entry.kind}>
              {entry.label}
            </option>
          ))}
        </select>
      </label>

      <p className="hint">
        Werkzeug anklicken oder auf das Blatt ziehen. Standardgröße z. B. Text{' '}
        {TOOL_DEFAULTS.text.size.width} × {TOOL_DEFAULTS.text.size.height} mm.
      </p>

      <ImageUploadDialog
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={(asset) => insertItem('image', { assetId: asset.id, asset })}
      />
    </section>
  );
}
