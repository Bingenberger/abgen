import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { filterWords, type WordEntry, type WordListFilter } from '@abgen/text';
import type { WordListInfo, WordListTag } from '@abgen/text';
import { api } from '../../api/client.js';
import { fetchWordList, fetchWordLists } from '../../api/wordlists.js';
import { useWordListStore } from './wordListState.js';

/**
 * Wortlisten-Werkstatt (Dezember 2026): Grundwortschatz der Länder und eigene Listen
 * filtern, Wörter auswählen, Bilder holen und Übungen erstellen.
 */

const OWN = 'own:';

export interface WordListDialogProps {
  open: boolean;
  onClose(): void;
  /** Platz für die Knöpfe unter der Auswahl (Bilder, Übungen). */
  actions?: (selected: WordEntry[]) => ReactNode;
  /** Ersetzt Filter und Trefferliste (z. B. die Bilder zur Auswahl). */
  panel?: ReactNode;
}

/** Zahl aus einem Eingabefeld; leer = kein Filter. */
const numberOrUndefined = (value: string) => {
  const number = Number.parseInt(value, 10);
  return Number.isFinite(number) && number > 0 ? number : undefined;
};

/** Wörter aus einer Eingabe: eine Zeile je Wort oder durch Komma/Semikolon getrennt. */
export function parseWordInput(input: string): string[] {
  const words = input
    .split(/[\n,;]+/u)
    .map((word) => word.trim().replace(/\s+/gu, ' '))
    .filter(Boolean);
  return [...new Set(words)];
}

function TextFilter({
  label,
  field,
  placeholder,
}: {
  label: string;
  field: keyof WordListFilter;
  placeholder?: string;
}) {
  const value = useWordListStore((state) => state.filter[field]) as string | undefined;
  const setFilter = useWordListStore((state) => state.setFilter);
  return (
    <label className="field">
      <span>{label}</span>
      <input
        aria-label={label}
        value={value ?? ''}
        placeholder={placeholder}
        onChange={(event) => setFilter({ [field]: event.target.value || undefined })}
      />
    </label>
  );
}

function RangeFilter({
  label,
  min,
  max,
}: {
  label: string;
  min: 'syllablesMin' | 'lengthMin';
  max: 'syllablesMax' | 'lengthMax';
}) {
  const filter = useWordListStore((state) => state.filter);
  const setFilter = useWordListStore((state) => state.setFilter);
  return (
    <div className="field wordlist-range">
      <span>{label}</span>
      <input
        type="number"
        min={1}
        aria-label={`${label} von`}
        value={filter[min] ?? ''}
        onChange={(event) => setFilter({ [min]: numberOrUndefined(event.target.value) })}
      />
      <span aria-hidden>–</span>
      <input
        type="number"
        min={1}
        aria-label={`${label} bis`}
        value={filter[max] ?? ''}
        onChange={(event) => setFilter({ [max]: numberOrUndefined(event.target.value) })}
      />
    </div>
  );
}

function TagFilter({ tags }: { tags: WordListTag[] }) {
  const selected = useWordListStore((state) => state.filter.tags) ?? [];
  const setFilter = useWordListStore((state) => state.setFilter);
  const groups = useMemo(() => {
    const out = new Map<string, WordListTag[]>();
    for (const tag of tags) out.set(tag.group, [...(out.get(tag.group) ?? []), tag]);
    return [...out.entries()];
  }, [tags]);
  if (!tags.length) return null;
  const toggle = (id: string) => {
    const next = selected.includes(id) ? selected.filter((tag) => tag !== id) : [...selected, id];
    setFilter({ tags: next.length ? next : undefined });
  };
  return (
    <>
      {groups.map(([group, entries]) => (
        <details
          key={group}
          className="wordlist-tags"
          open={group !== 'Rechtschreibung' || entries.some((tag) => selected.includes(tag.id))}
        >
          <summary>{group}</summary>
          {entries.map((tag) => (
            <label key={tag.id} className="checkbox">
              <input
                type="checkbox"
                checked={selected.includes(tag.id)}
                onChange={() => toggle(tag.id)}
              />
              {tag.label}
            </label>
          ))}
        </details>
      ))}
    </>
  );
}

export function WordListDialog({ open, onClose, actions, panel }: WordListDialogProps) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const [infos, setInfos] = useState<WordListInfo[]>([]);
  const [own, setOwn] = useState<Record<string, string[]>>({});
  const [entries, setEntries] = useState<WordEntry[]>([]);
  const [problem, setProblem] = useState('');
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newWords, setNewWords] = useState('');
  const [saveName, setSaveName] = useState('');
  const { listId, filter, selected, setList, resetFilter, toggle, selectAll, clear } =
    useWordListStore();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    void fetchWordLists()
      .then(setInfos)
      .catch((error: Error) => setProblem(error.message));
    void api
      .dictionary()
      .then((dictionary) => setOwn(dictionary.wordsearchTopics ?? {}))
      .catch(() => setOwn({}));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (listId.startsWith(OWN)) {
      setEntries((own[listId.slice(OWN.length)] ?? []).map((word) => ({ word })));
      return;
    }
    let current = true;
    void fetchWordList(listId)
      .then((list) => current && setEntries(list.words))
      .catch((error: Error) => current && setProblem(error.message));
    return () => {
      current = false;
    };
  }, [open, listId, own]);

  const info = infos.find((entry) => entry.id === listId);
  const found = useMemo(() => filterWords(entries, filter), [entries, filter]);
  const byWord = useMemo(() => new Map(entries.map((entry) => [entry.word, entry])), [entries]);
  const selectedEntries = selected.map((word) => byWord.get(word) ?? { word });

  const chooseList = async (id: string) => {
    resetFilter();
    const words = id.startsWith(OWN)
      ? (own[id.slice(OWN.length)] ?? [])
      : (await fetchWordList(id).catch(() => ({ words: [] as WordEntry[] }))).words.map(
          (entry) => entry.word,
        );
    setList(id, words);
  };

  const saveOwn = async (name: string, words: string[]) => {
    const trimmed = name.trim();
    if (!trimmed || !words.length) return;
    const next = { ...own, [trimmed]: words };
    setOwn(next);
    await api.saveDictionary({ wordsearchTopics: next }).catch(() => undefined);
    return `${OWN}${trimmed}`;
  };

  const createList = async () => {
    const id = await saveOwn(newName, parseWordInput(newWords));
    if (!id) return;
    setCreating(false);
    setNewName('');
    setNewWords('');
    await chooseList(id);
  };

  const deleteOwn = async () => {
    if (!listId.startsWith(OWN)) return;
    const name = listId.slice(OWN.length);
    if (!window.confirm(`Die eigene Liste „${name}“ löschen?`)) return;
    const next = { ...own };
    delete next[name];
    setOwn(next);
    await api.saveDictionary({ wordsearchTopics: next }).catch(() => undefined);
    await chooseList('nrw');
  };

  const states = infos.filter((entry) => entry.state);
  const general = infos.filter((entry) => !entry.state);

  return (
    <dialog
      className="help-dialog wordlist-dialog"
      ref={dialog}
      onClose={onClose}
      aria-label="Wortlisten"
    >
      <header>
        <h2>Wortlisten</h2>
        <button type="button" onClick={onClose} aria-label="Schließen">
          ×
        </button>
      </header>

      <div className="wordlist-top">
        <label className="field">
          <span>Liste</span>
          <select
            aria-label="Liste"
            value={listId}
            onChange={(event) => void chooseList(event.target.value)}
          >
            <optgroup label="Grundwortschatz der Länder">
              {states.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.state} ({entry.count})
                </option>
              ))}
            </optgroup>
            <optgroup label="Allgemein">
              {general.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.title} ({entry.count})
                </option>
              ))}
            </optgroup>
            {Object.keys(own).length ? (
              <optgroup label="Eigene Listen">
                {Object.entries(own).map(([name, words]) => (
                  <option key={name} value={`${OWN}${name}`}>
                    Eigene: {name} ({words.length})
                  </option>
                ))}
              </optgroup>
            ) : null}
          </select>
        </label>
        <button type="button" onClick={() => setCreating((value) => !value)}>
          Neue Liste
        </button>
        {listId.startsWith(OWN) ? (
          <button type="button" onClick={() => void deleteOwn()}>
            Liste löschen
          </button>
        ) : null}
        {info?.source ? (
          <p className="hint wordlist-source">
            Quelle:{' '}
            <a href={info.source.url} target="_blank" rel="noreferrer">
              {info.source.publisher} – {info.source.title}
            </a>{' '}
            (abgerufen {info.source.retrieved.split('-').reverse().join('. ')})
          </p>
        ) : null}
      </div>

      {creating ? (
        <div className="wordlist-create">
          <label className="field">
            <span>Name der Liste</span>
            <input
              aria-label="Name der Liste"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Wörter (eines je Zeile oder durch Komma getrennt)</span>
            <textarea
              aria-label="Wörter der Liste"
              rows={4}
              value={newWords}
              onChange={(event) => setNewWords(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="primary"
            disabled={!newName.trim() || !parseWordInput(newWords).length}
            onClick={() => void createList()}
          >
            Liste anlegen
          </button>
        </div>
      ) : null}

      {problem ? <p className="hint wordlist-problem">{problem}</p> : null}

      {panel ?? (
        <div className="wordlist-body">
          <aside className="wordlist-filters" aria-label="Filter">
            <TextFilter label="Enthält alle von" field="containsAll" placeholder="z. B. ie" />
            <TextFilter label="Enthält eines von" field="containsAny" placeholder="z. B. ei au" />
            <TextFilter label="Enthält nicht" field="containsNone" />
            <TextFilter
              label="Nur aus diesen Buchstaben"
              field="onlyLetters"
              placeholder="z. B. m a l i sch"
            />
            <div className="grid-two">
              <TextFilter label="Beginnt mit" field="startsWith" />
              <TextFilter label="Endet auf" field="endsWith" />
            </div>
            <RangeFilter label="Silben" min="syllablesMin" max="syllablesMax" />
            <RangeFilter label="Buchstaben" min="lengthMin" max="lengthMax" />
            <label className="field">
              <span>Großschreibung (Nomen)</span>
              <select
                aria-label="Großschreibung"
                value={filter.nouns ?? ''}
                onChange={(event) =>
                  useWordListStore.getState().setFilter({
                    nouns: (event.target.value || undefined) as WordListFilter['nouns'],
                  })
                }
              >
                <option value="">alle Wörter</option>
                <option value="only">nur Nomen</option>
                <option value="none">keine Nomen</option>
              </select>
            </label>
            <TagFilter tags={info?.tags ?? []} />
            <button type="button" onClick={resetFilter}>
              Filter zurücksetzen
            </button>
          </aside>

          <section className="wordlist-results" aria-label="Treffer">
            <div className="wordlist-count">
              <strong>{found.length} Treffer</strong>
              <button type="button" onClick={() => selectAll(found.map((entry) => entry.word))}>
                Alle
              </button>
              <button type="button" onClick={clear}>
                Keine
              </button>
            </div>
            <ul>
              {found.map((entry) => (
                <li key={entry.word}>
                  <label>
                    <input
                      type="checkbox"
                      aria-label={entry.word}
                      checked={selected.includes(entry.word)}
                      onChange={() => toggle(entry.word)}
                    />
                    {entry.word}
                  </label>
                </li>
              ))}
            </ul>
            {found.length === 0 ? <p className="hint">Kein Wort passt zu diesen Filtern.</p> : null}
          </section>
        </div>
      )}

      <footer className="wordlist-footer">
        <div className="wordlist-selected" aria-label="Auswahl">
          <strong>{selected.length} ausgewählt</strong>
          {selected.slice(0, 30).map((word) => (
            <button
              key={word}
              type="button"
              className="wordlist-chip"
              aria-label={`${word} abwählen`}
              onClick={() => toggle(word)}
            >
              {word} ×
            </button>
          ))}
          {selected.length > 30 ? (
            <span className="hint">… und {selected.length - 30} mehr</span>
          ) : null}
        </div>
        <div className="wordlist-actions">
          {actions?.(selectedEntries)}
          <input
            aria-label="Name für die Auswahl"
            placeholder="Name"
            value={saveName}
            onChange={(event) => setSaveName(event.target.value)}
          />
          <button
            type="button"
            disabled={!selected.length || !saveName.trim()}
            onClick={() => void saveOwn(saveName, selected).then(() => setSaveName(''))}
          >
            Als eigene Liste speichern
          </button>
        </div>
      </footer>
    </dialog>
  );
}
