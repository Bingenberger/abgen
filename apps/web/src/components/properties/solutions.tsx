import { useState } from 'react';
import type { Asset, Item, SelfCheckItem, SolutionImageItem, SolutionTextItem } from '@abgen/model';
import { assetUrl } from '../../api/assets.js';
import { ImageUploadDialog } from '../ImageUploadDialog.js';
import { itemsOnPage, useEditorStore } from '../../state/editorStore.js';
import { useSelectionStore } from '../../state/selectionStore.js';
import { addAssets, setItemProperty } from '../../state/actions.js';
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

/** Bild als Lösung: richtiges und falsche Bilder aus den Bildern des Blatts wählen. */
export function SolutionImageProperties({ item }: { item: SolutionImageItem }) {
  const assets = useEditorStore((state) => state.document.assets);
  const [uploading, setUploading] = useState(false);
  const images = Object.values(assets).filter((asset) => asset.kind === 'image');
  const set = <K extends keyof SolutionImageItem>(key: K, value: SolutionImageItem[K]) =>
    setItemProperty([item.id], key as keyof Item, value as never);

  const thumb = (asset: Asset) => (
    <img src={assetUrl(asset)} alt="" className="solution-image-thumb" />
  );

  return (
    <>
      {images.length === 0 ? (
        <p className="hint">Noch keine Bilder auf diesem Blatt – hole zuerst ein Bild.</p>
      ) : (
        <>
          <fieldset className="solution-image-picker">
            <legend>Richtiges Bild</legend>
            {images.map((asset) => (
              <button
                key={asset.id}
                type="button"
                aria-label={`Richtig: ${asset.meta.name}`}
                aria-pressed={item.correctAssetId === asset.id}
                onClick={() => {
                  set('correctAssetId', asset.id);
                  set(
                    'distractorAssetIds',
                    item.distractorAssetIds.filter((id) => id !== asset.id),
                  );
                }}
              >
                {thumb(asset)}
              </button>
            ))}
          </fieldset>
          <fieldset className="solution-image-picker">
            <legend>Falsche Bilder</legend>
            {images
              .filter((asset) => asset.id !== item.correctAssetId)
              .map((asset) => {
                const chosen = item.distractorAssetIds.includes(asset.id);
                return (
                  <button
                    key={asset.id}
                    type="button"
                    aria-label={`Falsch: ${asset.meta.name}`}
                    aria-pressed={chosen}
                    onClick={() =>
                      set(
                        'distractorAssetIds',
                        chosen
                          ? item.distractorAssetIds.filter((id) => id !== asset.id)
                          : [...item.distractorAssetIds, asset.id],
                      )
                    }
                  >
                    {thumb(asset)}
                  </button>
                );
              })}
          </fieldset>
          <p className="hint">
            Ohne falsche Bilder bleibt auf dem Arbeitsblatt ein leerer Rahmen zum Zeichnen.
          </p>
        </>
      )}
      <div className="button-row">
        <button type="button" onClick={() => setUploading(true)}>
          Bild holen …
        </button>
        <button
          type="button"
          disabled={item.distractorAssetIds.length === 0}
          onClick={() => set('reseed', (item.reseed ?? 0) + 1)}
        >
          Neu mischen
        </button>
      </div>
      <ImageUploadDialog
        open={uploading}
        onClose={() => setUploading(false)}
        onUploaded={(added) => {
          addAssets(added);
          if (!item.correctAssetId && added[0]) set('correctAssetId', added[0].id);
          setUploading(false);
        }}
      />
    </>
  );
}
