import { useEffect, useRef, useState } from 'react';
import { availableFonts, type FontId, type FrameBlock } from '@abgen/model';
import { assessmentLevels } from '@abgen/render';
import { useEditorStore } from '../state/editorStore.js';
import { useSelectionStore } from '../state/selectionStore.js';
import {
  addFrameBlock,
  assignFrame,
  createFrame,
  deleteFrame,
  frameBlockLabel,
  FRAME_BLOCK_LABEL,
  removeFrameBlock,
  setFrameBlock,
  setFrameBlockLabel,
  updateFrame,
} from '../state/documentActions.js';
import { NumberField } from './NumberField.js';
import { Checkbox, Select } from './properties/shared.js';

export interface FrameDialogProps {
  open: boolean;
  onClose(): void;
}

const BLOCK_KINDS: FrameBlock['kind'][] = [
  'name',
  'date',
  'class',
  'title',
  'pageNumber',
  'text',
  'selfAssessment',
];

/** Seitenrahmen bearbeiten: Kopf, Fuß, Aufgabenblöcke, Punktespalte (2.9). */
export function FrameDialog({ open, onClose }: FrameDialogProps) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const document_ = useEditorStore((state) => state.document);
  const pageIndex = useSelectionStore((state) => state.pageIndex);
  const page = document_.pages[pageIndex];
  const [selected, setSelected] = useState<string | null>(page?.frameId ?? null);
  const frameId = selected && document_.frames[selected] ? selected : (page?.frameId ?? null);
  const frame = frameId ? document_.frames[frameId] : undefined;

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  useEffect(() => {
    if (open) setSelected(page?.frameId ?? null);
  }, [open, page?.frameId]);

  const frames = Object.values(document_.frames);

  return (
    <dialog
      className="help-dialog setup-dialog"
      ref={dialog}
      onClose={onClose}
      aria-label="Seitenrahmen"
    >
      <header>
        <h2>Seitenrahmen</h2>
        <button type="button" onClick={onClose} aria-label="Schließen">
          ×
        </button>
      </header>

      <div className="setup-body">
        <fieldset>
          <legend>Rahmen</legend>
          <Select
            label="Rahmen dieser Seite"
            value={frameId}
            allowEmpty
            emptyLabel="ohne Rahmen"
            options={frames.map((entry) => ({ value: entry.id, label: entry.name }))}
            onChange={(value) => {
              setSelected(value);
              assignFrame(value, 'page');
            }}
          />
          <div className="button-row">
            <button type="button" onClick={() => setSelected(createFrame())}>
              Neuer Rahmen
            </button>
            <button
              type="button"
              disabled={!frameId}
              onClick={() => frameId && assignFrame(frameId, 'all')}
            >
              Auf alle Seiten
            </button>
            <button
              type="button"
              disabled={!frameId}
              onClick={() => {
                if (frameId && window.confirm('Rahmen wirklich löschen?')) {
                  deleteFrame(frameId);
                  setSelected(null);
                }
              }}
            >
              Löschen
            </button>
          </div>
        </fieldset>

        {frame ? (
          <>
            <fieldset>
              <legend>Name und Schrift</legend>
              <label className="field">
                <span>Name des Rahmens</span>
                <input
                  type="text"
                  value={frame.name}
                  onChange={(event) => updateFrame(frame.id, { name: event.target.value })}
                />
              </label>
              <div className="grid-two">
                <Select
                  label="Schrift"
                  value={frame.font.family}
                  options={availableFonts().map(({ id, entry }) => ({
                    value: id,
                    label: entry.name,
                  }))}
                  onChange={(value) =>
                    updateFrame(frame.id, { font: { family: (value ?? 'andika') as FontId } })
                  }
                />
                <NumberField
                  label="Schriftgröße"
                  unit="pt"
                  step={1}
                  min={6}
                  max={30}
                  value={frame.fontSize}
                  onChange={(fontSize) => updateFrame(frame.id, { fontSize })}
                />
              </div>
            </fieldset>

            {(['header', 'footer'] as const).map((area) => (
              <fieldset key={area}>
                <legend>{area === 'header' ? 'Kopfzeile' : 'Fußzeile'}</legend>
                {frame[area].map((row, rowIndex) => (
                  <div key={rowIndex} className="frame-row-edit">
                    <span className="hint">Zeile {rowIndex + 1}</span>
                    <ul className="frame-blocks">
                      {row.blocks.map((block, blockIndex) => (
                        <li key={blockIndex}>
                          <span>{FRAME_BLOCK_LABEL[block.kind]}</span>
                          {['name', 'date', 'class', 'text'].includes(block.kind) ? (
                            <input
                              type="text"
                              aria-label={`Beschriftung ${FRAME_BLOCK_LABEL[block.kind]}`}
                              value={frameBlockLabel(block)}
                              onChange={(event) =>
                                setFrameBlockLabel(
                                  frame.id,
                                  area,
                                  rowIndex,
                                  blockIndex,
                                  event.target.value,
                                )
                              }
                            />
                          ) : null}
                          {block.kind === 'selfAssessment' ? (
                            <>
                              <select
                                aria-label="Art der Selbsteinschätzung"
                                value={block.style}
                                onChange={(event) =>
                                  setFrameBlock(frame.id, area, rowIndex, blockIndex, {
                                    style: event.target.value as 'smileys' | 'stars' | 'traffic',
                                  })
                                }
                              >
                                <option value="smileys">Gesichter</option>
                                <option value="stars">Sterne</option>
                                <option value="traffic">Ampel</option>
                              </select>
                              <select
                                aria-label="Stufen der Selbsteinschätzung"
                                value={assessmentLevels(block.style, block.levels)}
                                onChange={(event) =>
                                  setFrameBlock(frame.id, area, rowIndex, blockIndex, {
                                    levels: Number(event.target.value),
                                  })
                                }
                              >
                                {[2, 3, 4, 5].map((count) => (
                                  <option key={count} value={count}>
                                    {count} Stufen
                                  </option>
                                ))}
                              </select>
                            </>
                          ) : null}
                          <button
                            type="button"
                            aria-label={`${FRAME_BLOCK_LABEL[block.kind]} entfernen`}
                            onClick={() => removeFrameBlock(frame.id, area, rowIndex, blockIndex)}
                          >
                            ×
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                <label className="field">
                  <span>Baustein hinzufügen</span>
                  <select
                    aria-label={`Baustein in ${area === 'header' ? 'Kopfzeile' : 'Fußzeile'}`}
                    value=""
                    onChange={(event) => {
                      if (!event.target.value) return;
                      addFrameBlock(
                        frame.id,
                        area,
                        Math.max(0, frame[area].length - (frame[area].length ? 1 : 0)),
                        event.target.value as FrameBlock['kind'],
                      );
                      event.target.value = '';
                    }}
                  >
                    <option value="">auswählen …</option>
                    {BLOCK_KINDS.map((kind) => (
                      <option key={kind} value={kind}>
                        {FRAME_BLOCK_LABEL[kind]}
                      </option>
                    ))}
                  </select>
                </label>
                <Checkbox
                  label="Zeilen abwechselnd hinterlegen"
                  checked={Boolean(frame.stripes?.[area])}
                  onChange={(checked) =>
                    updateFrame(frame.id, {
                      stripes: {
                        header: frame.stripes?.header ?? false,
                        footer: frame.stripes?.footer ?? false,
                        [area]: checked,
                      },
                    })
                  }
                />
                <div className="button-row">
                  <button
                    type="button"
                    onClick={() =>
                      updateFrame(frame.id, { [area]: [...frame[area], { blocks: [] }] } as never)
                    }
                  >
                    Zeile hinzufügen
                  </button>
                </div>
              </fieldset>
            ))}

            <fieldset>
              <legend>Aufgabenblöcke und Punkte</legend>
              <NumberField
                label="Aufgabenblöcke"
                step={1}
                min={1}
                max={8}
                value={frame.taskBlocks}
                onChange={(taskBlocks) => updateFrame(frame.id, { taskBlocks })}
              />
              <Checkbox
                label="Punktespalte"
                checked={frame.pointsColumn.enabled}
                onChange={(enabled) =>
                  updateFrame(frame.id, {
                    pointsColumn: { ...frame.pointsColumn, enabled },
                  })
                }
              />
              <Checkbox
                label="Summe in der Fußzeile"
                checked={frame.pointsColumn.sumInFooter}
                onChange={(sumInFooter) =>
                  updateFrame(frame.id, {
                    pointsColumn: { ...frame.pointsColumn, sumInFooter },
                  })
                }
              />
            </fieldset>
          </>
        ) : (
          <p className="hint">Diese Seite hat keinen Rahmen. Lege einen neuen an.</p>
        )}
      </div>
    </dialog>
  );
}
