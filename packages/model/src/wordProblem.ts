import { z } from 'zod';
import type { BaseTaskConfig, Operation } from './task.js';

// ---------------------------------------------------------------------------
// Textaufgabe: Vorlagen (mitgeliefert und eigene) haben dieselbe Form.
// ---------------------------------------------------------------------------

export const WORD_PROBLEM_THEMES = ['sach', 'raetsel', 'zeit', 'geld'] as const;
export type WordProblemTheme = (typeof WORD_PROBLEM_THEMES)[number];

/** Zahl; Euro (Wert in Cent); Uhrzeit (Minuten seit Mitternacht); Dauer (Minuten). */
export const VALUE_FORMATS = ['number', 'euro', 'time', 'duration'] as const;
export type ValueFormat = (typeof VALUE_FORMATS)[number];

export const wordProblemVarSchema = z.object({
  /** Kleinster/größter Wert in gedruckter Einheit (Euro in ganzen Euro). */
  min: z.number().optional(),
  max: z.number().optional(),
  /** Schrittweite in gespeicherter Einheit (Euro in Cent). */
  step: z.number().positive().optional(),
  format: z.enum(VALUE_FORMATS).optional(),
  /** Zahl-Platzhalter darf Kommawerte bekommen. */
  decimal: z.boolean().optional(),
  /** Nur diese Werte (gedruckte Einheit, Euro in ganzen Euro), z. B. Scheine 5/10/20/50. */
  values: z.array(z.number()).min(1).optional(),
});
export type WordProblemVar = z.infer<typeof wordProblemVarSchema>;

export const wordProblemTemplateSchema = z.object({
  id: z.string().min(1),
  theme: z.enum(WORD_PROBLEM_THEMES),
  title: z.string().min(1),
  text: z.string(),
  question: z.string(),
  calcs: z.array(z.string()).min(1).max(9),
  answer: z.string(),
  vars: z
    .record(
      z.string().regex(/^[a-f]$/u, { error: 'Platzhalter heißen a bis f' }),
      wordProblemVarSchema,
    )
    .default({}),
});
export type WordProblemTemplate = z.infer<typeof wordProblemTemplateSchema>;

export type WordProblemConfig = BaseTaskConfig & {
  /** „random“ = zufällig passend, „custom“ = eigener Text, sonst Vorlagen-id. */
  template?: string;
  themes?: WordProblemTheme[];
  operations?: Operation[];
  steps?: 1 | 2 | 'any';
  decimals?: 0 | 1 | 2;
  custom?: WordProblemTemplate;
  [key: string]: unknown;
};

/** Was auf dem Arbeitsblatt steht (liegt in `item.display`). */
export interface WordProblemDisplay {
  question?: 'given' | 'line';
  calc?: 'line' | 'noResult' | 'given';
  answer?: 'line' | 'start' | 'given';
  drawing?: boolean;
  grid?: boolean;
}

export const WORD_PROBLEM_DISPLAY_DEFAULTS: Required<WordProblemDisplay> = {
  question: 'given',
  calc: 'line',
  answer: 'line',
  drawing: false,
  grid: true,
};
