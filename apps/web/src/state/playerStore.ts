import { create } from 'zustand';
import type { SolutionTargetWithPage, WorksheetDocument } from '@abgen/model';
import { evaluateAnswers, isCorrect, targetKey } from '@abgen/model';

/**
 * Zustand des digitalen Arbeitsblatts (Phase 7.1–7.3): Antworten, Versuche,
 * Assistenz-Einstellungen. Alles liegt lokal im Browser; an den Server geht
 * nur eine Abgabe, und auch die nur pseudonym.
 */

export interface AssistanceSettings {
  /** Größere Ziehobjekte für kleine Hände. */
  bigDragItems: boolean;
  /** Lösungen in der Leiste sortieren. */
  sortedSolutions: boolean;
  /** Gleiche Lösungen zusammenfassen. */
  groupedSolutions: boolean;
  /** Nur Lösungen anbieten, die noch gebraucht werden. */
  onlyValidSolutions: boolean;
  /** Vorlesen per Sprachausgabe anbieten. */
  readAloud: boolean;
  /** Belohnungsanimation nach einer richtigen Seite. */
  reward: boolean;
  /** Versuche je Lösung; 0 = unbegrenzt. */
  maxAttempts: number;
}

export const DEFAULT_ASSISTANCE: AssistanceSettings = {
  bigDragItems: false,
  sortedSolutions: false,
  groupedSolutions: false,
  onlyValidSolutions: false,
  readAloud: true,
  reward: true,
  maxAttempts: 0,
};

export type AnswerValue = string | number | null;

export interface PlayerState {
  code: string | null;
  /** Antworten je Lösungsziel. */
  answers: Record<string, AnswerValue>;
  /** Versuche je Lösungsziel. */
  attempts: Record<string, number>;
  /** Nach dem Prüfen: richtig oder falsch je Ziel. */
  checked: Record<string, boolean>;
  settings: AssistanceSettings;
  /** Pseudonym des Kindes (nur lokal, für die Abgabe). */
  pseudonym: string;
  pageIndex: number;

  revision: number | null;
  start(code: string, revision?: number): void;
  setAnswer(key: string, value: AnswerValue): void;
  setPage(index: number): void;
  setPseudonym(name: string): void;
  setSettings(patch: Partial<AssistanceSettings>): void;
  /** Eine Seite prüfen; gibt zurück, wie viele Ziele richtig sind. */
  check(
    targets: SolutionTargetWithPage[],
    document?: WorksheetDocument,
  ): { correct: number; total: number };
  reset(): void;
}

const storageKey = (code: string) => `abgen.play.${code}`;

interface StoredState {
  answers: Record<string, AnswerValue>;
  attempts: Record<string, number>;
  settings: AssistanceSettings;
  pseudonym: string;
  revision?: number | null;
}

/** Stand aus dem Browserspeicher holen (Offline-Betrieb, Phase 7.1). */
export function loadStored(code: string): StoredState | null {
  try {
    const raw = localStorage.getItem(storageKey(code));
    return raw ? (JSON.parse(raw) as StoredState) : null;
  } catch {
    return null;
  }
}

function save(code: string | null, state: StoredState): void {
  if (!code) return;
  try {
    localStorage.setItem(
      storageKey(code),
      JSON.stringify({ ...state, revision: usePlayerStore.getState().revision }),
    );
  } catch {
    // Kein Speicher (privates Fenster): Dann bleibt der Stand eben nur im Tab.
  }
}

export const usePlayerStore = create<PlayerState>((set, get) => ({
  code: null,
  answers: {},
  attempts: {},
  checked: {},
  settings: { ...DEFAULT_ASSISTANCE },
  pseudonym: '',
  pageIndex: 0,
  revision: null,

  start(code, revision) {
    const previous = loadStored(code);
    const stored = revision !== undefined && previous?.revision !== revision ? null : previous;
    set({
      code,
      revision: revision ?? null,
      answers: stored?.answers ?? {},
      attempts: stored?.attempts ?? {},
      checked: {},
      settings: { ...DEFAULT_ASSISTANCE, ...(stored?.settings ?? {}) },
      pseudonym: stored?.pseudonym ?? '',
      pageIndex: 0,
    });
  },

  setAnswer(key, value) {
    const next = { ...get().answers, [key]: value };
    const checked = { ...get().checked };
    delete checked[key];
    set({ answers: next, checked });
    save(get().code, {
      answers: next,
      attempts: get().attempts,
      settings: get().settings,
      pseudonym: get().pseudonym,
    });
  },

  setPage(index) {
    set({ pageIndex: index });
  },

  setPseudonym(name) {
    if (name !== get().pseudonym)
      set({ pseudonym: name, answers: {}, attempts: {}, checked: {}, pageIndex: 0 });
    save(get().code, {
      answers: get().answers,
      attempts: get().attempts,
      settings: get().settings,
      pseudonym: name,
    });
  },

  setSettings(patch) {
    const settings = { ...get().settings, ...patch };
    set({ settings });
    save(get().code, {
      answers: get().answers,
      attempts: get().attempts,
      settings,
      pseudonym: get().pseudonym,
    });
  },

  check(targets, document) {
    const { answers, attempts } = get();
    const checked = { ...get().checked };
    const nextAttempts = { ...attempts };
    let correct = 0;
    const evaluated = document ? evaluateAnswers(document, answers) : null;

    for (const target of targets) {
      const key = targetKey(target);
      const answer = answers[key];
      if (answer === undefined || answer === null || answer === '') continue;
      const right = evaluated?.[key] ?? isCorrect(target, answer);
      checked[key] = right;
      if (right) correct += 1;
      else nextAttempts[key] = (nextAttempts[key] ?? 0) + 1;
    }

    set({ checked, attempts: nextAttempts });
    save(get().code, {
      answers,
      attempts: nextAttempts,
      settings: get().settings,
      pseudonym: get().pseudonym,
    });
    return { correct, total: targets.length };
  },

  reset() {
    set({ answers: {}, attempts: {}, checked: {} });
    save(get().code, {
      answers: {},
      attempts: {},
      settings: get().settings,
      pseudonym: get().pseudonym,
    });
  },
}));

/** Sind für ein Ziel keine Versuche mehr übrig? */
export function attemptsLeft(
  key: string,
  attempts: Record<string, number>,
  settings: AssistanceSettings,
): number | null {
  if (settings.maxAttempts <= 0) return null;
  return Math.max(0, settings.maxAttempts - (attempts[key] ?? 0));
}
