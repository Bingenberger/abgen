import { useEffect, useRef } from 'react';
import { PAGE_SIZES, type Locale, type PageSetup } from '@abgen/model';
import { useEditorStore } from '../state/editorStore.js';
import { DEFAULT_PLACE_VALUE_COLORS, setPageSetup } from '../state/documentActions.js';
import { NumberField } from './NumberField.js';
import { Checkbox, ColorField, Select } from './properties/shared.js';

export interface PageSetupDialogProps {
  open: boolean;
  onClose(): void;
}

const SIZE_OPTIONS = [
  { value: 'A4', label: 'A4 (210 × 297 mm)' },
  { value: 'A5', label: 'A5 (148 × 210 mm)' },
  { value: 'A3', label: 'A3 (297 × 420 mm)' },
  { value: 'custom', label: 'eigenes Maß' },
];

function sizeName(setup: PageSetup): string {
  for (const [name, size] of Object.entries(PAGE_SIZES)) {
    if (size.width === setup.size.width && size.height === setup.size.height) return name;
  }
  return 'custom';
}

/** Seiteneinrichtung: Format, Ränder, Farben und Region (Phase 2.10). */
export function PageSetupDialog({ open, onClose }: PageSetupDialogProps) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const setup = useEditorStore((state) => state.document.setup);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  const margins = (side: keyof PageSetup['margins']) => (value: number) =>
    setPageSetup({ margins: { ...setup.margins, [side]: value } });

  return (
    <dialog
      className="help-dialog setup-dialog"
      ref={dialog}
      onClose={onClose}
      aria-label="Seiteneinrichtung"
    >
      <header>
        <h2>Seiteneinrichtung</h2>
        <button type="button" onClick={onClose} aria-label="Schließen">
          ×
        </button>
      </header>

      <div className="setup-body">
        <fieldset>
          <legend>Blatt</legend>
          <Select
            label="Format"
            value={sizeName(setup)}
            options={SIZE_OPTIONS}
            onChange={(value) => {
              if (value && value !== 'custom') {
                setPageSetup({ size: { ...PAGE_SIZES[value as keyof typeof PAGE_SIZES] } });
              }
            }}
          />
          <div className="grid-two">
            <NumberField
              label="Breite"
              unit="mm"
              min={50}
              max={1000}
              value={setup.size.width}
              onChange={(width) => setPageSetup({ size: { ...setup.size, width } })}
            />
            <NumberField
              label="Höhe"
              unit="mm"
              min={50}
              max={1000}
              value={setup.size.height}
              onChange={(height) => setPageSetup({ size: { ...setup.size, height } })}
            />
          </div>
          <Select
            label="Ausrichtung"
            value={setup.orientation}
            options={[
              { value: 'portrait', label: 'Hochformat' },
              { value: 'landscape', label: 'Querformat' },
            ]}
            onChange={(value) =>
              setPageSetup({ orientation: (value ?? 'portrait') as PageSetup['orientation'] })
            }
          />
        </fieldset>

        <fieldset>
          <legend>Ränder</legend>
          <div className="grid-two">
            <NumberField
              label="Oben"
              unit="mm"
              min={0}
              max={100}
              value={setup.margins.top}
              onChange={margins('top')}
            />
            <NumberField
              label="Rechts"
              unit="mm"
              min={0}
              max={100}
              value={setup.margins.right}
              onChange={margins('right')}
            />
            <NumberField
              label="Unten"
              unit="mm"
              min={0}
              max={100}
              value={setup.margins.bottom}
              onChange={margins('bottom')}
            />
            <NumberField
              label="Links"
              unit="mm"
              min={0}
              max={100}
              value={setup.margins.left}
              onChange={margins('left')}
            />
          </div>
          <Checkbox
            label="Beidseitig drucken (Ränder spiegeln)"
            checked={setup.duplex}
            onChange={(duplex) => setPageSetup({ duplex })}
          />
        </fieldset>

        <fieldset>
          <legend>Linien und Farben</legend>
          <NumberField
            label="Liniendicke insgesamt"
            step={0.1}
            min={0.5}
            max={3}
            value={setup.lineWeight}
            onChange={(lineWeight) => setPageSetup({ lineWeight })}
          />
          <ColorField
            label="Lösungsfarbe"
            value={setup.solutionColor}
            onChange={(solutionColor) => setPageSetup({ solutionColor })}
          />
          <Checkbox
            label="Stellenwertfarben verwenden"
            checked={setup.placeValueColors !== null}
            onChange={(value) =>
              setPageSetup({ placeValueColors: value ? { ...DEFAULT_PLACE_VALUE_COLORS } : null })
            }
          />
          {setup.placeValueColors ? (
            <div className="grid-two">
              {(
                [
                  ['ones', 'Einer'],
                  ['tens', 'Zehner'],
                  ['hundreds', 'Hunderter'],
                  ['thousands', 'Tausender'],
                ] as const
              ).map(([key, label]) => (
                <ColorField
                  key={key}
                  label={label}
                  allowEmpty={false}
                  value={setup.placeValueColors![key]}
                  onChange={(color) =>
                    setPageSetup({
                      placeValueColors: {
                        ...setup.placeValueColors!,
                        [key]: color ?? DEFAULT_PLACE_VALUE_COLORS[key],
                      },
                    })
                  }
                />
              ))}
            </div>
          ) : null}
          {setup.placeValueColors ? (
            <Checkbox
              label="Auf alle Zahlen anwenden"
              checked={setup.placeValueAll === true}
              onChange={(placeValueAll) => setPageSetup({ placeValueAll })}
            />
          ) : null}
        </fieldset>

        <fieldset>
          <legend>Region</legend>
          <Select
            label="Sprachraum"
            value={setup.locale}
            options={[
              { value: 'de-DE', label: 'Deutschland' },
              { value: 'de-AT', label: 'Österreich' },
              { value: 'de-CH', label: 'Schweiz' },
              { value: 'en-US', label: 'English (US)' },
            ]}
            onChange={(value) => setPageSetup({ locale: (value ?? 'de-DE') as Locale })}
          />
          <Checkbox
            label="Handgezeichneter Stil"
            checked={setup.handDrawn}
            onChange={(handDrawn) => setPageSetup({ handDrawn })}
          />
        </fieldset>
      </div>
    </dialog>
  );
}
