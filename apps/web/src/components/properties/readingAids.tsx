import type { Item, TextEffect } from '@abgen/model';
import { setItemProperty } from '../../state/actions.js';
import { EFFECT_LABEL, EffectFields } from './effects.js';
import { READING_AIDS, toggleReadingAid } from './effectGroups.js';

/** Lesehilfen als Schalter: Silbenfarben, Silbenbögen, Vokalpunkte. */
export function ReadingAids({ items }: { items: Extract<Item, { effects?: TextEffect[] }>[] }) {
  const item = items[0];
  if (!item || items.length > 1) return null;
  const effects = item.effects ?? [];
  const write = (next: TextEffect[]) =>
    setItemProperty([item.id], 'effects' as keyof Item, next as never);

  return (
    <div className="reading-aids">
      {READING_AIDS.map((type) => {
        const index = effects.findIndex((effect) => effect.type === type);
        const on = index >= 0;
        return (
          <div key={type} className="reading-aid">
            <button
              type="button"
              role="switch"
              className="switch-row"
              aria-checked={on}
              onClick={() => write(toggleReadingAid(effects, type))}
            >
              <span className={`aid-label aid-${type}`}>{EFFECT_LABEL[type]}</span>
              <span className="switch" aria-hidden="true" />
            </button>
            {on ? (
              <EffectFields
                effect={effects[index]!}
                onChange={(patch) =>
                  write(
                    effects.map((effect, i) =>
                      i === index ? ({ ...effect, ...patch } as TextEffect) : effect,
                    ),
                  )
                }
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
