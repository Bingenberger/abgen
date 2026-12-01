import {
  WORD_PROBLEM_DISPLAY_DEFAULTS,
  type Cell,
  type TaskItem,
  type WordProblemDisplay,
} from '@abgen/model';
import type { ReactNode } from 'react';
import { resolveColor, type RenderContext } from '../context.js';
import { cellMap } from './task.js';

interface FieldProps {
  item: TaskItem;
  context: RenderContext;
}

type Segment = { text: string } | { ref: number };

/** Text in Stücke zerlegen: feste Teile und Bezüge `{=k}` auf Ergebnisse. */
function segments(source: string): Segment[] {
  const parts: Segment[] = [];
  let last = 0;
  for (const match of source.matchAll(/\{=(\d)\}/gu)) {
    if (match.index > last) parts.push({ text: source.slice(last, match.index) });
    parts.push({ ref: Number(match[1]) });
    last = match.index + match[0].length;
  }
  if (last < source.length) parts.push({ text: source.slice(last) });
  return parts;
}

const value = (cell: Cell | undefined) =>
  cell?.value === null || cell?.value === undefined ? '' : String(cell.value);

function displayOf(display: Record<string, unknown>): Required<WordProblemDisplay> {
  const own = display as WordProblemDisplay;
  return {
    question: own.question ?? WORD_PROBLEM_DISPLAY_DEFAULTS.question,
    calc: own.calc ?? WORD_PROBLEM_DISPLAY_DEFAULTS.calc,
    answer: own.answer ?? WORD_PROBLEM_DISPLAY_DEFAULTS.answer,
    drawing: own.drawing ?? WORD_PROBLEM_DISPLAY_DEFAULTS.drawing,
    grid: own.grid ?? WORD_PROBLEM_DISPLAY_DEFAULTS.grid,
  };
}

/**
 * Textaufgabe (Vorhaben Bausteine): Text, Frage, Zeichenplatz, Rechenkaro,
 * Rechnung(en) und Antwortsatz. Was auf dem Arbeitsblatt steht, entscheidet
 * `item.display`; Lösungsblatt und Editor zeigen alles in Lösungsfarbe.
 */
export function WordProblemField({ item, context }: FieldProps) {
  const cells = cellMap(item.resolved);
  const show = displayOf(item.display as Record<string, unknown>);
  const solved = context.mode === 'solution' || context.mode === 'edit';
  const solutionColor = resolveColor('solution', context.document.setup);
  const result = (step: number) => value(cells.get(`calc${step - 1}.result`));

  const solution = (content: ReactNode, key?: string | number) => (
    <span key={key} className="ab-wordproblem-solution" style={{ color: solutionColor }}>
      {content}
    </span>
  );
  const line = (key?: string | number) => (
    <span key={key} className="ab-write-line ab-wordproblem-line" data-ab-straight="" />
  );
  const gap = (key?: string | number) => (
    <span key={key} className="ab-write-line ab-wordproblem-gap" data-ab-straight="" />
  );

  /** Text mit Ergebnisbezügen: gelöst eingesetzt, sonst als Lücke. */
  const withResults = (source: string, reveal: 'all' | 'solved') =>
    segments(source).map((part, index) =>
      'text' in part ? (
        <span key={index}>{part.text}</span>
      ) : reveal === 'all' ? (
        <span key={index}>{result(part.ref)}</span>
      ) : solved ? (
        solution(result(part.ref), index)
      ) : (
        gap(index)
      ),
    );

  const steps = item.resolved
    .filter((cell) => /^calc\d+\.expr$/u.test(cell.slot))
    .map((cell) => Number(cell.slot.slice(4, cell.slot.indexOf('.'))))
    .sort((a, b) => a - b);

  const row = (label: string, content: ReactNode, key?: string | number) => (
    <div key={key} className="ab-wordproblem-row">
      <span className="ab-wordproblem-label">{label}</span>
      <span className="ab-wordproblem-content">{content}</span>
    </div>
  );

  const question = value(cells.get('question'));
  const answer = value(cells.get('answer'));
  const firstRef = answer.search(/\{=\d\}/u);

  return (
    <div className="ab-wordproblem">
      <p className="ab-wordproblem-text">{value(cells.get('text'))}</p>
      {row('F:', show.question === 'given' ? question : solved ? solution(question) : line())}
      {show.drawing ? <div className="ab-wordproblem-drawing" /> : null}
      {show.grid ? <div className="ab-wordproblem-grid" /> : null}
      {steps.map((step) => {
        const expr = value(cells.get(`calc${step}.expr`));
        const own = value(cells.get(`calc${step}.result`));
        if (show.calc === 'given')
          return row('R:', [...withResults(expr, 'all'), <span key="eq"> = {own}</span>], step);
        if (show.calc === 'noResult')
          return row(
            'R:',
            [
              ...withResults(expr, 'solved'),
              <span key="eq"> = </span>,
              solved ? solution(own, 'own') : gap('own'),
            ],
            step,
          );
        return row(
          'R:',
          solved ? solution([...withResults(expr, 'all'), <span key="eq"> = {own}</span>]) : line(),
          step,
        );
      })}
      {row(
        'A:',
        show.answer === 'given'
          ? withResults(answer, 'all')
          : show.answer === 'start' && firstRef > 0
            ? [
                <span key="start">{answer.slice(0, firstRef)}</span>,
                solved
                  ? solution(withResults(answer.slice(firstRef), 'all'), 'rest')
                  : line('rest'),
              ]
            : solved
              ? solution(withResults(answer, 'all'))
              : line(),
      )}
    </div>
  );
}
