import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { WorksheetDocument } from '@abgen/model';
import {
  evaluateAnswers,
  isCorrect,
  richTextToPlain,
  solutionBar,
  solutionTargets,
  targetKey,
} from '@abgen/model';
import { FIELD_CSS, PageView } from '@abgen/render';
import { assetUrl } from '../api/assets.js';
import { AnswerLayer } from '../components/player/AnswerLayer.js';
import { AssistanceDialog } from '../components/player/AssistanceDialog.js';
import { usePlayerStore } from '../state/playerStore.js';
import { flushSubmissions, pendingSubmissions, queueSubmission } from '../api/submissions.js';

/**
 * Digitales Arbeitsblatt (Phase 7.1–7.3). Es zeigt dasselbe Dokument wie das
 * Papierblatt – nur mit Eingabefeldern, Lösungsleiste, Prüfung je Seite und
 * Assistenz. Der Stand bleibt im Browser, auch ohne Netz.
 */

interface PlaySheet {
  code: string;
  documentId: string;
  revision: number;
  collectResults: boolean;
  document: WorksheetDocument;
}

const cacheKey = (code: string) => `abgen.sheet.${code}`;

async function loadSheet(code: string): Promise<PlaySheet> {
  try {
    const response = await fetch(`/api/play/${encodeURIComponent(code)}`);
    if (!response.ok) {
      if (response.status === 404 || response.status === 403) {
        localStorage.removeItem(cacheKey(code));
        throw new Error('Dieses Blatt wurde zurückgezogen.');
      }
      const problem = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(problem.error ?? 'Blatt nicht gefunden');
    }
    const sheet = (await response.json()) as PlaySheet;
    try {
      localStorage.setItem(cacheKey(code), JSON.stringify(sheet));
    } catch {
      // Ohne Speicher geht es auch, dann eben nur online.
    }
    return sheet;
  } catch (error) {
    // Offline: das zuletzt geladene Blatt nehmen (Phase 7.1, PWA).
    if (error instanceof Error && error.message === 'Dieses Blatt wurde zurückgezogen.')
      throw error;
    let cached: string | null = null;
    try {
      cached = localStorage.getItem(cacheKey(code));
    } catch {
      /* Onlinefehler bleibt sichtbar. */
    }
    if (cached) return JSON.parse(cached) as PlaySheet;
    throw error;
  }
}

export function PlayerView({ code }: { code: string }) {
  const [sheet, setSheet] = useState<PlaySheet | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [reward, setReward] = useState(false);
  const [assistanceOpen, setAssistanceOpen] = useState(false);
  const [submissionStatus, setSubmissionStatus] = useState('');
  const rewardTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  const start = usePlayerStore((state) => state.start);
  const pageIndex = usePlayerStore((state) => state.pageIndex);
  const setPage = usePlayerStore((state) => state.setPage);
  const settings = usePlayerStore((state) => state.settings);
  const answers = usePlayerStore((state) => state.answers);
  const check = usePlayerStore((state) => state.check);
  const reset = usePlayerStore((state) => state.reset);
  const pseudonym = usePlayerStore((state) => state.pseudonym);
  const setPseudonym = usePlayerStore((state) => state.setPseudonym);

  useEffect(() => {
    let active = true;
    setSheet(null);
    setError(null);
    void loadSheet(code)
      .then((value) => {
        if (active) {
          start(code, value.revision);
          setSheet(value);
        }
      })
      .catch(
        (cause: unknown) =>
          active && setError(cause instanceof Error ? cause.message : 'Blatt nicht ladbar.'),
      );
    return () => {
      active = false;
    };
  }, [code, start]);

  useEffect(() => {
    setMessage(null);
    setReward(false);
    setSubmissionStatus(
      pseudonym && Object.keys(answers).length
        ? 'Auf diesem Gerät gespeichert. Zum Abgeben auf Prüfen tippen.'
        : '',
    );
    if (rewardTimer.current) clearTimeout(rewardTimer.current);
  }, [pageIndex, pseudonym, answers]);

  useEffect(() => {
    let active = true;
    const sync = async () => {
      const pending = pendingSubmissions();
      if (!pending.length) return;
      const name = usePlayerStore.getState().pseudonym.trim();
      const snapshot = usePlayerStore.getState().answers;
      const relevant = pending.some(
        (entry) =>
          entry.code === code &&
          entry.pseudonymId === name &&
          JSON.stringify(entry.answers) === JSON.stringify(snapshot),
      );
      const current = () =>
        active &&
        relevant &&
        usePlayerStore.getState().pseudonym.trim() === name &&
        usePlayerStore.getState().answers === snapshot;
      if (current()) setSubmissionStatus('Lokal gespeichert. Wird übertragen …');
      try {
        await flushSubmissions();
        if (current())
          setSubmissionStatus(
            pendingSubmissions().some((entry) => entry.code === code && entry.pseudonymId === name)
              ? 'Lokal gespeichert. Übertragung steht noch aus.'
              : 'Bei der Lehrkraft angekommen.',
          );
      } catch (cause) {
        if (current())
          setSubmissionStatus(
            pendingSubmissions().some((entry) => entry.code === code && entry.pseudonymId === name)
              ? `Lokal gespeichert. ${navigator.onLine ? (cause instanceof Error ? cause.message : 'Übertragung steht noch aus.') : 'Wird bei Verbindung automatisch übertragen.'}`
              : 'Bei der Lehrkraft angekommen.',
          );
      }
    };
    void sync();
    window.addEventListener('online', sync);
    window.addEventListener('abgen-submission', sync);
    const timer = setInterval(() => void sync(), 15000);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('online', sync);
      window.removeEventListener('abgen-submission', sync);
    };
  }, [code]);

  // Die Felder brauchen denselben Stil wie auf dem Papier.
  useEffect(() => {
    const style = document.createElement('style');
    style.dataset.abgen = 'player';
    style.textContent = FIELD_CSS;
    document.head.append(style);
    return () => style.remove();
  }, []);

  const targets = useMemo(() => (sheet ? solutionTargets(sheet.document) : []), [sheet]);
  const pageTargets = useMemo(
    () => targets.filter((target) => target.pageIndex === pageIndex),
    [targets, pageIndex],
  );

  const bar = useMemo(() => {
    if (!sheet) return [];
    let entries = solutionBar(sheet.document, pageIndex, {
      sorted: settings.sortedSolutions,
    });
    if (settings.onlyValidSolutions) {
      entries = [...entries];
      for (const target of pageTargets) {
        if (!isCorrect(target, answers[targetKey(target)])) continue;
        const index = entries.indexOf(String(target.expected));
        if (index >= 0) entries.splice(index, 1);
      }
    }
    return settings.groupedSolutions ? [...new Set(entries)] : entries;
  }, [sheet, pageIndex, settings, answers, pageTargets]);

  const speak = useCallback(
    (text: string, lang = 'de-DE') => {
      if (!settings.readAloud || typeof window === 'undefined') return;
      const synthesis = window.speechSynthesis;
      if (!synthesis) return;
      synthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      synthesis.speak(utterance);
    },
    [settings.readAloud],
  );

  const onCheck = async () => {
    if (pageTargets.length === 0) {
      setMessage('Auf dieser Seite gibt es nichts zu prüfen.');
      return;
    }
    const result = check(pageTargets, sheet?.document);
    const complete = result.correct === result.total && result.total > 0;
    setMessage(
      complete
        ? 'Alles richtig!'
        : `${result.correct} von ${result.total} stimmen. Schau dir die anderen noch einmal an.`,
    );
    if (complete && settings.reward) {
      setReward(true);
      rewardTimer.current = setTimeout(() => setReward(false), 2000);
    }
    if (complete) speak('Alles richtig!');
    if (sheet?.collectResults) await send();
  };

  const send = async () => {
    if (!sheet?.collectResults) return;
    const current = usePlayerStore.getState();
    if (!current.pseudonym.trim()) {
      setSubmissionStatus('Trage dein Kürzel ein, damit deine Lehrkraft die Antworten erhält.');
      return;
    }
    try {
      queueSubmission({
        code,
        documentRevision: sheet.revision,
        pseudonymId: current.pseudonym.trim(),
        answers: current.answers,
        attempts: current.attempts,
        completed:
          targets.length > 0 &&
          Object.values(evaluateAnswers(sheet.document, current.answers)).every(Boolean),
      });
      window.dispatchEvent(new Event('abgen-submission'));
    } catch {
      setSubmissionStatus(
        'Die Abgabe konnte auf diesem Gerät nicht gespeichert werden. Bitte zeige sie deiner Lehrkraft.',
      );
    }
  };

  if (error) {
    return (
      <main className="player">
        <p className="error" role="alert">
          {error}
        </p>
      </main>
    );
  }
  if (!sheet) return <p className="hint">Wird geladen …</p>;

  const pages = sheet.document.pages.length;

  return (
    <main className="player" data-testid="player">
      <header className="player-bar">
        <span className="player-code">Code {sheet.code}</span>
        <span className="player-pages">
          <button
            type="button"
            disabled={pageIndex === 0}
            onClick={() => setPage(pageIndex - 1)}
            aria-label="Vorherige Seite"
          >
            ◀
          </button>
          <span>
            Seite {pageIndex + 1} von {pages}
          </span>
          <button
            type="button"
            disabled={pageIndex >= pages - 1}
            onClick={() => setPage(pageIndex + 1)}
            aria-label="Nächste Seite"
          >
            ▶
          </button>
        </span>
        <span className="player-actions">
          <button
            type="button"
            onClick={() =>
              speak(
                (sheet.document.pages[pageIndex]?.items ?? [])
                  .filter((item) => item.type === 'text' && !item.hidden?.digital)
                  .map((item) => (item.type === 'text' ? richTextToPlain(item.content) : ''))
                  .join('. '),
              )
            }
          >
            Aufträge vorlesen
          </button>
          <button type="button" className="primary" onClick={() => void onCheck()}>
            Prüfen
          </button>
          <button type="button" onClick={() => reset()}>
            Noch einmal
          </button>
          <button type="button" onClick={() => setAssistanceOpen(true)}>
            Einstellungen
          </button>
        </span>
      </header>

      {sheet.collectResults ? (
        <div className="player-identity">
          <label className="field player-name">
            <span>Dein Kürzel</span>
            <input
              aria-label="Dein Kürzel"
              value={pseudonym}
              placeholder="z. B. Hase-7"
              onChange={(event) => setPseudonym(event.target.value)}
            />
          </label>
          <button
            type="button"
            onClick={() => {
              setPseudonym('');
              reset();
              setSubmissionStatus('');
            }}
          >
            Nächstes Kind
          </button>
        </div>
      ) : null}

      {submissionStatus ? (
        <p className="player-message" role="status">
          {submissionStatus}
        </p>
      ) : null}

      {message ? (
        <p className="player-message" role="status">
          {message}
        </p>
      ) : null}
      {reward ? (
        <p className="player-reward" aria-hidden="true">
          🎉
        </p>
      ) : null}

      <div className="player-sheet" ref={sheetRef}>
        <PageView
          document={sheet.document}
          pageIndex={pageIndex}
          mode="digital"
          assetUrl={(id) => assetUrl(sheet.document.assets[id])}
        />
        <AnswerLayer
          document={sheet.document}
          targets={pageTargets}
          sheetRef={sheetRef}
          deps={[pageIndex, settings.bigDragItems]}
        />
        <ClickableMedia document={sheet.document} pageIndex={pageIndex} speak={speak} />
      </div>

      {bar.length > 0 ? (
        <section
          className={settings.bigDragItems ? 'player-bar-solutions is-big' : 'player-bar-solutions'}
          aria-label="Lösungen"
        >
          {bar.map((entry, index) => (
            <button
              key={`${entry}-${index}`}
              type="button"
              className="player-chip"
              draggable
              onDragStart={(event) => event.dataTransfer.setData('text/plain', entry)}
              onClick={() => {
                const key = sheetRef.current?.getAttribute('data-active-answer');
                if (key) usePlayerStore.getState().setAnswer(key, entry);
                speak(entry);
              }}
            >
              {entry}
            </button>
          ))}
        </section>
      ) : null}

      <AssistanceDialog open={assistanceOpen} onClose={() => setAssistanceOpen(false)} />
    </main>
  );
}

/**
 * Vorlese- und Linkfelder anklickbar machen (Phase 7.4). Die Felder zeichnet
 * der gemeinsame Renderer; hier kommen nur die Flächen darüber.
 */
function ClickableMedia({
  document: document_,
  pageIndex,
  speak,
}: {
  document: WorksheetDocument;
  pageIndex: number;
  speak(text: string, lang?: string): void;
}) {
  const items = document_.pages[pageIndex]?.items ?? [];
  return (
    <>
      {items.map((item) => {
        if (item.type === 'audio') {
          const label = item.speechText ?? 'Vorlesen';
          return (
            <button
              key={item.id}
              type="button"
              className="player-hotspot"
              style={box(item)}
              aria-label={`Vorlesen: ${label}`}
              onClick={() => {
                const url = item.soundAssetId
                  ? assetUrl(document_.assets[item.soundAssetId])
                  : undefined;
                if (url) {
                  void new Audio(url).play().catch(() => undefined);
                  return;
                }
                if (item.speechText) speak(item.speechText, item.lang);
              }}
            />
          );
        }
        if (item.type === 'link') {
          return (
            <button
              key={item.id}
              type="button"
              className="player-hotspot"
              style={box(item)}
              aria-label={`Link: ${item.label ?? item.url}`}
              onClick={() => {
                if (item.security === 'open') {
                  window.open(item.url, '_blank', 'noopener');
                  return;
                }
                if (window.confirm(`Die Seite „${item.url}“ öffnen?`)) {
                  window.open(item.url, '_blank', 'noopener');
                }
              }}
            />
          );
        }
        return null;
      })}
    </>
  );
}

function box(item: { x: number; y: number; width: number; height: number }) {
  return {
    left: `${item.x}mm`,
    top: `${item.y}mm`,
    width: `${item.width}mm`,
    height: `${item.height}mm`,
  };
}
