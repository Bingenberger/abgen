import type { Item, SelfCheckItem, SolutionTextItem } from '@abgen/model';
import { itemsOnPage, useEditorStore } from '../../state/editorStore.js';
import { useSelectionStore } from '../../state/selectionStore.js';
import { setItemProperty } from '../../state/actions.js';
import { NumberField } from '../NumberField.js';
import { Checkbox, Select } from './shared.js';

/** Einstellungen der Lösungsfelder und der Selbstkontrolle (Phase 6.2/6.3). */

export function SolutionTextProperties({ item }: { item: SolutionTextItem }) {
  const set = <K extends keyof SolutionTextItem>(key: K, value: SolutionTextItem[K]) => {
    setItemProperty([item.id], key as keyof Item, value as never);
  };

  return (
    <>
      <label className="field">
        <span>Lösung</span>
        <input
          aria-label="Lösung"
          value={item.answer}
          onChange={(event) => set('answer', event.target.value)}
        />
      </label>

      <label className="field">
        <span>Auch richtig (mit Komma getrennt)</span>
        <input
          aria-label="Auch richtig"
          value={(item.accept ?? []).join(', ')}
          onChange={(event) =>
            set(
              'accept',
              event.target.value
                .split(',')
                .map((entry) => entry.trim())
                .filter((entry) => entry.length > 0),
            )
          }
        />
      </label>

      <Checkbox
        label="Groß- und Kleinschreibung beachten"
        checked={item.caseSensitive === true}
        onChange={(value) => set('caseSensitive', value)}
      />

      <label className="field">
        <span>Ablenker (mit Komma getrennt)</span>
        <input
          aria-label="Ablenker"
          value={item.distractors.join(', ')}
          onChange={(event) =>
            set(
              'distractors',
              event.target.value
                .split(',')
                .map((entry) => entry.trim())
                .filter((entry) => entry.length > 0),
            )
          }
        />
      </label>

      <Select
        label="Rahmen"
        value={item.frame}
        options={[
          { value: 'underline', label: 'Unterstrich' },
          { value: 'box', label: 'Kasten' },
          { value: 'none', label: 'kein Rahmen' },
        ]}
        onChange={(frame) => set('frame', (frame ?? 'underline') as SolutionTextItem['frame'])}
      />

      <Checkbox
        label="Gleiche Breite auf der Seite"
        checked={item.equalWidthOnPage}
        onChange={(value) => set('equalWidthOnPage', value)}
      />
    </>
  );
}

export function SelfCheckProperties({ item }: { item: SelfCheckItem }) {
  const document_ = useEditorStore((state) => state.document);
  const pageIndex = useSelectionStore((state) => state.pageIndex);
  const candidates = itemsOnPage(document_, pageIndex).filter(
    (entry) => entry.type === 'solutionText' || entry.type === 'task',
  );

  const set = <K extends keyof SelfCheckItem>(key: K, value: SelfCheckItem[K]) => {
    setItemProperty([item.id], key as keyof Item, value as never);
  };

  const toggle = (id: string, linked: boolean) => {
    set(
      'linkedItemIds',
      linked ? [...item.linkedItemIds, id] : item.linkedItemIds.filter((entry) => entry !== id),
    );
  };

  return (
    <>
      <fieldset>
        <legend>Verknüpfte Felder</legend>
        {candidates.length === 0 ? (
          <p className="hint">Auf dieser Seite gibt es noch keine Lösungen.</p>
        ) : (
          candidates.map((entry, index) => (
            <Checkbox
              key={entry.id}
              label={
                entry.type === 'solutionText'
                  ? `Textlösung ${index + 1}: ${entry.answer || '—'}`
                  : `Aufgabe ${index + 1}`
              }
              checked={item.linkedItemIds.includes(entry.id)}
              onChange={(linked) => toggle(entry.id, linked)}
            />
          ))
        )}
      </fieldset>

      <Select
        label="Motiv"
        value={item.motif}
        options={[
          { value: 'rect', label: 'Streifen' },
          { value: 'snake', label: 'Schlange' },
          { value: 'car', label: 'Auto' },
          { value: 'hedgehog', label: 'Igel' },
        ]}
        onChange={(motif) => set('motif', (motif ?? 'rect') as SelfCheckItem['motif'])}
      />

      <NumberField
        label="Ablenker"
        step={1}
        min={0}
        max={20}
        value={item.distractorCount}
        onChange={(distractorCount) => set('distractorCount', Math.round(distractorCount))}
      />

      <button type="button" onClick={() => set('reseed', item.reseed + 1)}>
        Neu mischen
      </button>
    </>
  );
}
