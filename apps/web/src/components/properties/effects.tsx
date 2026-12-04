import type { ClozeMode, Item, TextEffect } from '@abgen/model';
import { setItemProperty } from '../../state/actions.js';
import { NumberField } from '../NumberField.js';
import { Checkbox } from './shared.js';
import {
  EFFECT_GROUPS,
  EFFECT_PREVIEW,
  paletteWithCount,
  READING_AIDS,
  SYLLABLE_COLOR_COUNTS,
  SYLLABLE_PALETTE,
} from './effectGroups.js';

/**
 * Text-Effekte einstellen (Phase 5.2). Die Effekte liegen als Liste am Feld;
 * sie lassen sich stapeln, einzeln abschalten und wieder entfernen – der Text
 * selbst bleibt dabei unverändert.
 */

export type EffectType = TextEffect['type'];

export const EFFECT_LABEL: Record<EffectType, string> = {
  syllableColors: 'Silbenfarben',
  syllableArcs: 'Silbenbögen',
  vowelDots: 'Vokalpunkte',
  highlightChars: 'Zeichen markieren',
  cloze: 'Lückentext',
  shuffle: 'Schütteln',
  reverse: 'Rückwärts',
  wordSnake: 'Wörterschlange',
  shuffleSentences: 'Sätze mischen',
  case: 'Groß-/Kleinschreibung',
  mirror: 'Spiegeln',
  eraser: 'Radierer',
  strokesOnly: 'Nur Striche',
};

const CLOZE_LABEL: Record<ClozeMode, string> = {
  word: 'ganzes Wort',
  wordStart: 'erster Buchstabe',
  wordInner: 'Wortinneres',
  wordEnd: 'letzter Buchstabe',
  letter: 'ein Buchstabe',
  letterGroup: 'Buchstabengruppe',
  punctuation: 'Satzzeichen',
};

/** Vorgaben für einen neu hinzugefügten Effekt. */
export function defaultEffect(type: EffectType): TextEffect {
  switch (type) {
    case 'syllableColors':
      return { type, palette: [...SYLLABLE_PALETTE] };
    case 'highlightChars':
      return { type, rules: [{ match: 'vowels', position: 'any', color: '#c0392b' }] };
    case 'cloze':
      return {
        type,
        mode: 'word',
        placement: 'random',
        count: 3,
        minWordLength: 4,
        gapStyle: 'line',
        reseed: 0,
      };
    case 'shuffle':
      return { type, mode: 'letters', writeLine: true, reseed: 0 };
    case 'reverse':
      return { type, mode: 'letters', writeLine: true };
    case 'wordSnake':
      return { type, case: 'keep', stripPunctuation: true };
    case 'shuffleSentences':
      return { type, reseed: 0 };
    case 'case':
      return { type, to: 'upper' };
    case 'eraser':
      return { type, strength: 0.5 };
    default:
      return { type } as TextEffect;
  }
}

export interface EffectsSectionProps {
  items: Extract<Item, { effects?: TextEffect[] }>[];
}

/**
 * Reiter „Effekte“: Kacheln fügen einen Effekt hinzu; darunter stehen die
 * aktiven Effekte in ihrer Reihenfolge mit Einstellungen, ↑ und Entfernen.
 * Lesehilfen (Silbenfarben, Silbenbögen, Vokalpunkte) stehen im Reiter „Text“.
 */
export function EffectsSection({ items }: EffectsSectionProps) {
  const item = items[0];
  if (!item || items.length > 1) {
    return <p className="hint">Effekte werden an einem Feld eingestellt.</p>;
  }
  const effects = item.effects ?? [];

  const write = (next: TextEffect[]) => {
    setItemProperty([item.id], 'effects' as keyof Item, next as never);
  };
  const update = (index: number, patch: Partial<TextEffect>) => {
    write(
      effects.map((effect, i) => (i === index ? ({ ...effect, ...patch } as TextEffect) : effect)),
    );
  };
  // Lesehilfen bleiben in der Liste, erscheinen hier aber nicht.
  const shown = effects
    .map((effect, index) => ({ effect, index }))
    .filter(({ effect }) => !READING_AIDS.includes(effect.type));

  return (
    <div className="effects">
      {EFFECT_GROUPS.map((group) => (
        <section key={group.title} className="effect-group">
          <h3 className="tab-heading">{group.title}</h3>
          <div className="effect-tiles">
            {group.types.map((type) => (
              <button
                key={type}
                type="button"
                className="effect-tile"
                data-effect={type}
                aria-pressed={effects.some((effect) => effect.type === type)}
                onClick={() => write([...effects, defaultEffect(type)])}
              >
                <span className="effect-preview" aria-hidden="true">
                  {EFFECT_PREVIEW[type]}
                </span>
                <span>{EFFECT_LABEL[type]}</span>
              </button>
            ))}
          </div>
        </section>
      ))}

      <h3 className="tab-heading">Aktiv</h3>
      {shown.length === 0 ? <p className="hint">Noch kein Effekt. Tippe auf eine Kachel.</p> : null}
      <ol className="effect-list">
        {shown.map(({ effect, index }, position) => (
          <li key={`${effect.type}-${index}`} data-effect={effect.type}>
            <details open={position === shown.length - 1}>
              <summary className="effect-head">
                <strong>{EFFECT_LABEL[effect.type]}</strong>
                <span>
                  <button
                    type="button"
                    aria-label={`${EFFECT_LABEL[effect.type]} nach oben`}
                    disabled={position === 0}
                    onClick={(event) => {
                      event.preventDefault();
                      const previous = shown[position - 1]!.index;
                      const next = [...effects];
                      [next[previous], next[index]] = [next[index]!, next[previous]!];
                      write(next);
                    }}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={`${EFFECT_LABEL[effect.type]} entfernen`}
                    onClick={(event) => {
                      event.preventDefault();
                      write(effects.filter((_, i) => i !== index));
                    }}
                  >
                    Entfernen
                  </button>
                </span>
              </summary>
              <EffectFields effect={effect} onChange={(patch) => update(index, patch)} />
            </details>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function EffectFields({
  effect,
  onChange,
}: {
  effect: TextEffect;
  onChange(patch: Partial<TextEffect>): void;
}) {
  switch (effect.type) {
    case 'case':
      return (
        <label className="field">
          <span>Schreibweise</span>
          <select
            aria-label="Schreibweise"
            value={effect.to}
            onChange={(event) => onChange({ to: event.target.value as 'upper' | 'lower' } as never)}
          >
            <option value="upper">GROSS</option>
            <option value="lower">klein</option>
          </select>
        </label>
      );

    case 'shuffle':
      return (
        <>
          <label className="field">
            <span>Was wird geschüttelt?</span>
            <select
              aria-label="Was wird geschüttelt?"
              value={effect.mode}
              onChange={(event) => onChange({ mode: event.target.value } as never)}
            >
              <option value="letters">Buchstaben</option>
              <option value="inner">Wortinneres</option>
              <option value="words">Wortfolge</option>
            </select>
          </label>
          <Checkbox
            label="Schreiblinie darunter"
            checked={effect.writeLine}
            onChange={(value) => onChange({ writeLine: value } as never)}
          />
        </>
      );

    case 'reverse':
      return (
        <>
          <label className="field">
            <span>Umkehren</span>
            <select
              aria-label="Umkehren"
              value={effect.mode}
              onChange={(event) => onChange({ mode: event.target.value } as never)}
            >
              <option value="letters">Buchstaben je Wort</option>
              <option value="words">Wortfolge</option>
              <option value="all">alles</option>
            </select>
          </label>
          <Checkbox
            label="Schreiblinie darunter"
            checked={effect.writeLine}
            onChange={(value) => onChange({ writeLine: value } as never)}
          />
        </>
      );

    case 'wordSnake':
      return (
        <>
          <label className="field">
            <span>Schreibweise</span>
            <select
              aria-label="Schreibweise der Schlange"
              value={effect.case}
              onChange={(event) => onChange({ case: event.target.value } as never)}
            >
              <option value="keep">wie im Text</option>
              <option value="upper">GROSS</option>
              <option value="lower">klein</option>
            </select>
          </label>
          <Checkbox
            label="Satzzeichen weglassen"
            checked={effect.stripPunctuation}
            onChange={(value) => onChange({ stripPunctuation: value } as never)}
          />
        </>
      );

    case 'eraser':
      return (
        <NumberField
          label="Stärke"
          unit="%"
          min={0}
          max={100}
          step={5}
          value={Math.round(effect.strength * 100)}
          onChange={(value) => onChange({ strength: value / 100 } as never)}
        />
      );

    case 'syllableColors':
      return (
        <>
          <div className="chips" role="radiogroup" aria-label="Anzahl der Silbenfarben">
            {SYLLABLE_COLOR_COUNTS.map((count) => (
              <button
                key={count}
                type="button"
                role="radio"
                aria-checked={effect.palette.length === count}
                onClick={() =>
                  onChange({ palette: paletteWithCount(effect.palette, count) } as never)
                }
              >
                {`${count} Farben`}
              </button>
            ))}
          </div>
          <div className="palette">
            {effect.palette.map((color, index) => (
              <label key={index} className="field">
                <span className="visually-hidden">{`Silbenfarbe ${index + 1}`}</span>
                <input
                  type="color"
                  aria-label={`Silbenfarbe ${index + 1}`}
                  value={color.startsWith('#') ? color : '#c0392b'}
                  onChange={(event) =>
                    onChange({
                      palette: effect.palette.map((entry, i) =>
                        i === index ? event.target.value : entry,
                      ),
                    } as never)
                  }
                />
              </label>
            ))}
          </div>
        </>
      );

    case 'highlightChars':
      return (
        <>
          {effect.rules.map((rule, index) => (
            <div key={index} className="grid-two">
              <label className="field">
                <span>Zeichen</span>
                <select
                  aria-label={`Zeichen ${index + 1}`}
                  value={typeof rule.match === 'string' ? rule.match : 'custom'}
                  onChange={(event) =>
                    onChange({
                      rules: effect.rules.map((entry, i) =>
                        i === index
                          ? {
                              ...entry,
                              match:
                                event.target.value === 'custom'
                                  ? { chars: '', caseSensitive: false }
                                  : (event.target.value as never),
                            }
                          : entry,
                      ),
                    } as never)
                  }
                >
                  <option value="vowels">Vokale</option>
                  <option value="umlauts">Umlaute</option>
                  <option value="consonants">Konsonanten</option>
                  <option value="first">erster Buchstabe</option>
                  <option value="last">letzter Buchstabe</option>
                  <option value="custom">eigene Zeichen</option>
                </select>
              </label>
              <label className="field">
                <span>Farbe</span>
                <input
                  type="color"
                  aria-label={`Farbe ${index + 1}`}
                  value={rule.color.startsWith('#') ? rule.color : '#c0392b'}
                  onChange={(event) =>
                    onChange({
                      rules: effect.rules.map((entry, i) =>
                        i === index ? { ...entry, color: event.target.value } : entry,
                      ),
                    } as never)
                  }
                />
              </label>
              {typeof rule.match === 'object' ? (
                <label className="field">
                  <span>Eigene Zeichen</span>
                  <input
                    aria-label={`Eigene Zeichen ${index + 1}`}
                    value={rule.match.chars}
                    onChange={(event) =>
                      onChange({
                        rules: effect.rules.map((entry, i) =>
                          i === index
                            ? {
                                ...entry,
                                match: { chars: event.target.value, caseSensitive: false },
                              }
                            : entry,
                        ),
                      } as never)
                    }
                  />
                </label>
              ) : null}
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                rules: [
                  ...effect.rules,
                  { match: 'consonants', position: 'any', color: '#1f5fbf' },
                ],
              } as never)
            }
          >
            Regel hinzufügen
          </button>
        </>
      );

    case 'cloze':
      return (
        <>
          <label className="field">
            <span>Was fehlt?</span>
            <select
              aria-label="Was fehlt?"
              value={effect.mode}
              onChange={(event) => onChange({ mode: event.target.value } as never)}
            >
              {(Object.keys(CLOZE_LABEL) as ClozeMode[]).map((mode) => (
                <option key={mode} value={mode}>
                  {CLOZE_LABEL[mode]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Auswahl</span>
            <select
              aria-label="Auswahl der Lücken"
              value={effect.placement}
              onChange={(event) => onChange({ placement: event.target.value } as never)}
            >
              <option value="random">zufällig</option>
              <option value="manual">alle passenden Wörter</option>
            </select>
          </label>
          {effect.placement === 'random' ? (
            <NumberField
              label="Anzahl"
              min={1}
              max={50}
              step={1}
              value={effect.count ?? 3}
              onChange={(value) => onChange({ count: value } as never)}
            />
          ) : null}
          <NumberField
            label="Mindestlänge"
            min={1}
            max={20}
            step={1}
            value={effect.minWordLength}
            onChange={(value) => onChange({ minWordLength: value } as never)}
          />
          <label className="field">
            <span>Lücke</span>
            <select
              aria-label="Lücke"
              value={effect.gapStyle}
              onChange={(event) => onChange({ gapStyle: event.target.value } as never)}
            >
              <option value="line">Linie</option>
              <option value="box">Kästchen</option>
              <option value="dots">Punkte</option>
            </select>
          </label>
          <Checkbox
            label="Lösungswörter anhängen"
            checked={!!effect.appendSolutions}
            onChange={(value) =>
              onChange({
                appendSolutions: value ? { order: 'random', separator: ' · ' } : undefined,
              } as never)
            }
          />
          {effect.appendSolutions ? (
            <label className="field">
              <span>Reihenfolge</span>
              <select
                aria-label="Reihenfolge der Lösungswörter"
                value={effect.appendSolutions.order}
                onChange={(event) =>
                  onChange({
                    appendSolutions: {
                      order: event.target.value as 'original' | 'alpha' | 'random',
                      separator: effect.appendSolutions?.separator ?? ' · ',
                    },
                  } as never)
                }
              >
                <option value="original">wie im Text</option>
                <option value="alpha">alphabetisch</option>
                <option value="random">gemischt</option>
              </select>
            </label>
          ) : null}
        </>
      );

    default:
      return <p className="hint">Dieser Effekt hat keine weiteren Einstellungen.</p>;
  }
}
