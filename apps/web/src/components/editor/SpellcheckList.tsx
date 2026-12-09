import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircleIcon } from '@phosphor-icons/react';
import { ITEM_TYPE_LABEL } from '@abgen/render';
import type { WorksheetDocument } from '@abgen/model';
import { commandById, readCommandContext, type CommandContext } from '../../commands/commands.js';
import { replaceWord } from '../../state/actions.js';
import { useEditorStore } from '../../state/editorStore.js';
import { useSelectionStore } from '../../state/selectionStore.js';
import { useSpellStore } from '../../state/spellStore.js';
import { useUiStore } from '../../state/uiStore.js';
import { documentFindings, type Finding } from '../../text/documentSpellcheck.js';

/** Tipppause, nach der das Blatt neu geprüft wird (wie im Textfeld). */
const TYPING_PAUSE_MS = 700;

/**
 * Funde im ganzen Dokument. Das Wörterbuch lädt beim Öffnen des Editors;
 * geprüft wird erst nach einer Tipppause, damit das Schreiben nicht stockt.
 */
export function useDocumentFindings(): { findings: Finding[]; ready: boolean } {
  const document_ = useEditorStore((state) => state.document);
  const locale = document_.setup.locale;
  const checker = useSpellStore((state) => state.checker);
  const personal = useSpellStore((state) => state.personal);
  const load = useSpellStore((state) => state.load);
  // Ergebnisse aus dem Hintergrund: neu prüfen.
  const revision = useSpellStore((state) => state.revision);
  const [settled, setSettled] = useState<WorksheetDocument>(document_);

  useEffect(() => {
    void load(locale);
  }, [load, locale]);

  useEffect(() => {
    if (settled === document_) return;
    const timer = window.setTimeout(() => setSettled(document_), TYPING_PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [document_, settled]);

  const findings = useMemo(
    () => (checker ? documentFindings(settled, checker, personal) : []),
    // `revision` zählt mit, wenn das Wörterbuch Ergebnisse nachliefert.
    [checker, personal, settled, revision],
  );
  return { findings, ready: !!checker };
}

const fundLabel = (count: number) =>
  count === 0 ? 'keine Funde' : count === 1 ? '1 Fund' : `${count} Funde`;

/** „✓ Prüfen“ in der Kopfzeile mit Liste aller Funde im Blatt. */
export function SpellcheckList({ context }: { context: Partial<CommandContext> }) {
  const { findings, ready } = useDocumentFindings();
  const open = useUiStore((state) => state.spellOpen);
  const setOpen = useUiStore((state) => state.setSpellOpen);
  const root = useRef<HTMLDivElement | null>(null);
  const button = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setOpen(false);
      button.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (root.current?.contains(event.target as Node)) return;
      if ((event.target as Element | null)?.closest?.('dialog')) return;
      setOpen(false);
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, [open, setOpen]);

  const label = ready ? `Prüfen, ${fundLabel(findings.length)}` : 'Prüfen';

  return (
    <div className="spell-menu" ref={root}>
      <button
        ref={button}
        type="button"
        className="spell-button"
        aria-label={label}
        title={label}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <CheckCircleIcon size={20} aria-hidden="true" />
        <span>Prüfen</span>
        {findings.length ? (
          <span className="spell-badge" aria-hidden="true">
            {findings.length}
          </span>
        ) : null}
      </button>
      {open ? <FindingList findings={findings} ready={ready} context={context} /> : null}
    </div>
  );
}

function FindingList({
  findings,
  ready,
  context,
}: {
  findings: Finding[];
  ready: boolean;
  context: Partial<CommandContext>;
}) {
  const document_ = useEditorStore((state) => state.document);
  const checker = useSpellStore((state) => state.checker);
  const addWord = useSpellStore((state) => state.addWord);
  const setOpen = useUiStore((state) => state.setSpellOpen);
  const syllables = commandById('edit.syllables');
  const commandContext = readCommandContext(context);

  const typeOf = (finding: Finding) => {
    const item = document_.pages[finding.pageIndex]?.items.find(
      (candidate) => candidate.id === finding.itemId,
    );
    return item ? ITEM_TYPE_LABEL[item.type] : '';
  };

  const jump = (finding: Finding) => {
    const selection = useSelectionStore.getState();
    selection.setPage(finding.pageIndex);
    selection.select([finding.itemId]);
  };

  return (
    <div className="spell-list" role="dialog" aria-label="Prüfen">
      <h2>Rechtschreibung im ganzen Blatt</h2>
      {!ready ? <p className="hint">Wörterbuch wird geladen …</p> : null}
      {ready && findings.length === 0 ? <p className="hint">Keine unbekannten Wörter.</p> : null}
      <ul>
        {findings.map((finding) => (
          <li key={`${finding.itemId}-${finding.word}`}>
            <div className="spell-row">
              <button type="button" className="spell-word" onClick={() => jump(finding)}>
                {finding.word}
              </button>
              <span className="spell-where">
                Seite {finding.pageIndex + 1} · {typeOf(finding)}
                {finding.count > 1 ? ` · ${finding.count}×` : ''}
              </span>
            </div>
            <div className="spell-suggestions">
              {checker?.suggest(finding.word).map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => replaceWord(finding.itemId, finding.word, suggestion)}
                >
                  {suggestion}
                </button>
              ))}
              <button type="button" onClick={() => void addWord(finding.word)}>
                ins Wörterbuch
              </button>
            </div>
          </li>
        ))}
      </ul>
      {syllables ? (
        <button
          type="button"
          className="spell-syllables"
          disabled={!syllables.enabled(commandContext)}
          onClick={() => {
            setOpen(false);
            syllables.run(commandContext);
          }}
        >
          {syllables.label}
        </button>
      ) : null}
    </div>
  );
}
