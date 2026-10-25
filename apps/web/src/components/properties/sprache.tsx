import { useEffect, useState } from 'react';
import type { LetterCloudItem, WordSearchItem } from '@abgen/model';
import { api } from '../../api/client.js';
import { setItemProperty } from '../../state/actions.js';
import { NumberField } from '../NumberField.js';
import { Checkbox } from './shared.js';

/**
 * Wortsuchrätsel (Phase 5.3) und Schüttelwort (Phase 5.4) einstellen.
 * Eigene Themenlisten liegen im persönlichen Wörterbuch der Lehrkraft.
 */

export function WordSearchProperties({ item }: { item: WordSearchItem }) {
  const [topics, setTopics] = useState<Record<string, string[]>>({});
  const [topicName, setTopicName] = useState('');

  useEffect(() => {
    void api
      .dictionary()
      .then((result) => setTopics(result.wordsearchTopics ?? {}))
      .catch(() => setTopics({}));
  }, []);

  const set = <K extends keyof WordSearchItem>(key: K, value: WordSearchItem[K]) => {
    setItemProperty([item.id], key as never, value as never);
  };

  const saveTopic = async () => {
    const name = topicName.trim();
    if (!name) return;
    const next = { ...topics, [name]: item.words };
    setTopics(next);
    await api.saveDictionary({ wordsearchTopics: next }).catch(() => undefined);
    setTopicName('');
  };

  return (
    <>
      <div className="grid-two">
        <NumberField
          label="Spalten"
          min={2}
          max={30}
          step={1}
          value={item.cols}
          onChange={(value) => set('cols', Math.round(value))}
        />
        <NumberField
          label="Zeilen"
          min={2}
          max={30}
          step={1}
          value={item.rows}
          onChange={(value) => set('rows', Math.round(value))}
        />
      </div>

      <label className="field">
        <span>Schwierigkeit</span>
        <select
          aria-label="Schwierigkeit"
          value={item.difficulty}
          onChange={(event) =>
            set('difficulty', event.target.value as WordSearchItem['difficulty'])
          }
        >
          <option value="easy">leicht (→ ↓)</option>
          <option value="medium">mittel (auch schräg)</option>
          <option value="hard">schwer (auch rückwärts)</option>
        </select>
      </label>

      <label className="field">
        <span>Wörter (eines je Zeile)</span>
        <textarea
          aria-label="Wörter (eines je Zeile)"
          rows={5}
          value={item.words.join('\n')}
          onChange={(event) =>
            set(
              'words',
              event.target.value
                .split('\n')
                .map((word) => word.trim())
                .filter((word) => word.length > 0),
            )
          }
        />
      </label>

      <div className="grid-two">
        <label className="field">
          <span>Umlaute</span>
          <select
            aria-label="Umlaute"
            value={item.umlauts}
            onChange={(event) => set('umlauts', event.target.value as WordSearchItem['umlauts'])}
          >
            <option value="keep">Ä Ö Ü behalten</option>
            <option value="expand">AE OE UE schreiben</option>
          </select>
        </label>
        <label className="field">
          <span>Schreibweise</span>
          <select
            aria-label="Schreibweise"
            value={item.case}
            onChange={(event) => set('case', event.target.value as WordSearchItem['case'])}
          >
            <option value="upper">GROSS</option>
            <option value="lower">klein</option>
            <option value="keep">wie eingegeben</option>
          </select>
        </label>
      </div>

      <Checkbox
        label="Suchwörter anfügen"
        checked={item.appendWords}
        onChange={(value) => set('appendWords', value)}
      />
      <Checkbox
        label="Anfangsbuchstaben hervorheben"
        checked={item.highlightFirst}
        onChange={(value) => set('highlightFirst', value)}
      />

      <button type="button" onClick={() => set('reseed', item.reseed + 1)}>
        Neu würfeln
      </button>

      <fieldset className="topics">
        <legend>Themenlisten</legend>
        {Object.keys(topics).length > 0 ? (
          <label className="field">
            <span>Liste einsetzen</span>
            <select
              aria-label="Themenliste"
              value=""
              onChange={(event) => {
                const words = topics[event.target.value];
                if (words) set('words', words);
              }}
            >
              <option value="">Bitte wählen …</option>
              {Object.keys(topics).map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="hint">Noch keine eigene Liste.</p>
        )}
        <label className="field">
          <span>Als Liste merken</span>
          <input
            aria-label="Name der Themenliste"
            value={topicName}
            onChange={(event) => setTopicName(event.target.value)}
          />
        </label>
        <button
          type="button"
          disabled={topicName.trim().length === 0}
          onClick={() => void saveTopic()}
        >
          Liste speichern
        </button>
      </fieldset>
    </>
  );
}

export function LetterCloudProperties({ item }: { item: LetterCloudItem }) {
  const set = <K extends keyof LetterCloudItem>(key: K, value: LetterCloudItem[K]) => {
    setItemProperty([item.id], key as never, value as never);
  };

  return (
    <>
      <label className="field">
        <span>Wort</span>
        <input
          aria-label="Wort"
          value={item.text}
          onChange={(event) => set('text', event.target.value)}
        />
      </label>

      <label className="field">
        <span>Motiv</span>
        <select
          aria-label="Motiv"
          value={item.motif ?? ''}
          onChange={(event) =>
            set('motif', (event.target.value || undefined) as LetterCloudItem['motif'])
          }
        >
          <option value="">Reihe</option>
          <option value="circle">Kreis</option>
          <option value="heart">Herz</option>
          <option value="star">Stern</option>
          <option value="cloud">Wolke</option>
        </select>
      </label>

      <label className="field">
        <span>Farben</span>
        <select
          aria-label="Farben"
          value={item.colorVariant}
          onChange={(event) =>
            set('colorVariant', event.target.value as LetterCloudItem['colorVariant'])
          }
        >
          <option value="none">einfarbig</option>
          <option value="syllables">nach Silben</option>
          <option value="random">bunt</option>
        </select>
      </label>

      <Checkbox
        label="Anfangsbuchstaben hervorheben"
        checked={item.highlightFirst}
        onChange={(value) => set('highlightFirst', value)}
      />

      <button type="button" onClick={() => set('reseed', item.reseed + 1)}>
        Neu würfeln
      </button>
    </>
  );
}
