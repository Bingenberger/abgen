import { PAGE_SIZES, taskStyleOf, type PageSetup } from '@abgen/model';
import { commandById, readCommandContext, type CommandContext } from '../../commands/commands.js';
import { headerEnabled, setHeaderEnabled, setPageSetup } from '../../state/documentActions.js';
import { useEditorStore } from '../../state/editorStore.js';
import { useUiStore } from '../../state/uiStore.js';
import { GuideList } from '../PagePanel.js';

/** Ränder zum schnellen Wählen (mm, alle vier Seiten gleich). */
export const MARGIN_PRESETS = { schmal: 10, normal: 15, breit: 20 } as const;

function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange(value: T): void;
}) {
  return (
    <div className="chips" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function sizeName(setup: PageSetup): keyof typeof PAGE_SIZES | null {
  for (const [name, size] of Object.entries(PAGE_SIZES))
    if (size.width === setup.size.width && size.height === setup.size.height)
      return name as keyof typeof PAGE_SIZES;
  return null;
}

function marginName(setup: PageSetup): keyof typeof MARGIN_PRESETS | null {
  const { top, right, bottom, left } = setup.margins;
  for (const [name, mm] of Object.entries(MARGIN_PRESETS))
    if ([top, right, bottom, left].every((value) => value === mm))
      return name as keyof typeof MARGIN_PRESETS;
  return null;
}

/** Reiter „Blatt“: Format, Ränder, Kopfzeile, Rahmen, Layoutlinien, Würfeln. */
export function SheetTab({ context }: { context: Partial<CommandContext> }) {
  const setup = useEditorStore((state) => state.document.setup);
  const seed = useEditorStore((state) => state.document.seed);
  const header = useEditorStore((state) => headerEnabled(state.document));
  const run = (id: string) => {
    // Ein Dialog übernimmt: die (nicht angeheftete) Auswahl schließt.
    useUiStore.getState().openTray(null);
    commandById(id)?.run(readCommandContext(context));
  };

  return (
    <div className="sheet-tab">
      <h3 className="tab-heading">Format</h3>
      <div className="chip-row">
        <Chips
          label="Format"
          value={sizeName(setup)}
          options={(Object.keys(PAGE_SIZES) as (keyof typeof PAGE_SIZES)[]).map((name) => ({
            value: name,
            label: name,
          }))}
          onChange={(name) => setPageSetup({ size: { ...PAGE_SIZES[name] } })}
        />
        <Chips
          label="Ausrichtung"
          value={setup.orientation}
          options={[
            { value: 'portrait', label: 'Hoch' },
            { value: 'landscape', label: 'Quer' },
          ]}
          onChange={(orientation) => setPageSetup({ orientation })}
        />
      </div>

      <h3 className="tab-heading">Ränder</h3>
      <div className="chip-row">
        <Chips
          label="Ränder"
          value={marginName(setup)}
          options={(Object.keys(MARGIN_PRESETS) as (keyof typeof MARGIN_PRESETS)[]).map((name) => ({
            value: name,
            label: name,
          }))}
          onChange={(name) => {
            const mm = MARGIN_PRESETS[name];
            setPageSetup({ margins: { top: mm, right: mm, bottom: mm, left: mm } });
          }}
        />
        <button type="button" className="chip-extra" onClick={() => run('file.pageSetup')}>
          eigene …
        </button>
      </div>

      <h3 className="tab-heading">Übungen</h3>
      <Chips
        label="Stil der Übungen"
        value={taskStyleOf(setup)}
        options={[
          { value: 'classic', label: 'Klassisch' },
          { value: 'friendly', label: 'Freundlich' },
          { value: 'colorful', label: 'Bunt' },
        ]}
        onChange={(taskStyle) => setPageSetup({ taskStyle })}
      />

      <h3 className="tab-heading">Kopf und Rahmen</h3>
      <button
        type="button"
        role="switch"
        className="switch-row"
        aria-checked={header}
        onClick={() => setHeaderEnabled(!header)}
      >
        <span>Kopfzeile „Name / Datum“</span>
        <span className="switch" aria-hidden="true" />
      </button>
      <button type="button" className="link-row" onClick={() => run('file.frame')}>
        Seitenrahmen bearbeiten …
      </button>

      <h3 className="tab-heading">Hilfen</h3>
      <details className="guides-details">
        <summary>Layoutlinien</summary>
        <GuideList />
      </details>
      <p className="hint seed">Zufallszahl {seed}</p>
    </div>
  );
}
