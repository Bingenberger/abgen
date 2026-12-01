import type { CSSProperties } from 'react';
import type { LetterCloudItem, WordSearchItem } from '@abgen/model';
import { buildLetterCloud, buildWordSearch, seedFor, solutionCells } from '@abgen/generators';
import { syllables } from '@abgen/text';
import { cssMm } from '../units.js';
import { fontStyle, resolveColor, type RenderContext } from '../context.js';

/**
 * Wortsuchrätsel (Phase 5.3) und Schüttelwort (Phase 5.4). Beide entstehen
 * deterministisch aus dem Seed des Dokuments: gleiches Blatt, gleiches Rätsel.
 */

function itemRng(item: { id: string; reseed: number }, context: RenderContext) {
  return seedFor({
    documentSeed: context.document.seed,
    itemId: item.id,
    reseed: item.reseed,
    ...(context.variantIndex === undefined ? {} : { variantIndex: context.variantIndex }),
  });
}

export function WordSearchContent({
  item,
  context,
}: {
  item: WordSearchItem;
  context: RenderContext;
}) {
  const { styles, setup } = context.document;
  const result = buildWordSearch(item, itemRng(item, context));
  const solution = solutionCells(result.placed);
  const showSolution = context.mode === 'solution';

  const style: CSSProperties = {
    ...fontStyle(item.font, styles.defaultFont),
    fontSize: `${item.fontSize ?? styles.defaultFontSize}pt`,
    color: resolveColor(styles.textColor, setup),
  };

  return (
    <div className="ab-field ab-wordsearch" style={style} data-difficulty={item.difficulty}>
      <div
        className="ab-wordsearch-grid"
        style={{ gridTemplateColumns: `repeat(${item.cols}, 1fr)` }}
      >
        {result.grid.flatMap((row, rowIndex) =>
          row.map((letter, colIndex) => {
            const found = solution.has(`${rowIndex}:${colIndex}`);
            return (
              <span
                key={`${rowIndex}-${colIndex}`}
                className={
                  found && showSolution ? 'ab-wordsearch-cell ab-found' : 'ab-wordsearch-cell'
                }
                style={
                  found && showSolution ? { color: resolveColor('solution', setup) } : undefined
                }
                data-row={rowIndex}
                data-col={colIndex}
              >
                {letter}
              </span>
            );
          }),
        )}
      </div>

      {item.appendWords ? (
        <p className="ab-wordsearch-words">
          {result.placed.map((entry, index) => (
            <span key={index} className="ab-wordsearch-word">
              {item.highlightFirst ? (
                <>
                  <span className="ab-wordsearch-first">{entry.word.slice(0, 1)}</span>
                  {entry.word.slice(1)}
                </>
              ) : (
                entry.word
              )}
            </span>
          ))}
        </p>
      ) : null}

      {result.missing.length > 0 && context.mode === 'edit' ? (
        <p className="ab-warning">Kein Platz für: {result.missing.join(', ')}</p>
      ) : null}
    </div>
  );
}

export function LetterCloudContent({
  item,
  context,
}: {
  item: LetterCloudItem;
  context: RenderContext;
}) {
  const { styles, setup } = context.document;
  const result = buildLetterCloud(
    {
      text: item.text,
      highlightFirst: item.highlightFirst,
      ...(item.motif ? { motif: item.motif } : {}),
    },
    itemRng(item, context),
  );

  // Silbenfarben: jede Silbe des Wortes bekommt ihre Farbe (Anhang A.5).
  const palette = ['#c0392b', '#1f5fbf', '#2b9e63', '#8e44ad'];
  const syllableOf = new Map<number, number>();
  if (item.colorVariant === 'syllables') {
    let position = 0;
    syllables(item.text, { overrides: context.document.language.syllableOverrides }).forEach(
      (syllable, index) => {
        for (let offset = 0; offset < syllable.length; offset += 1) {
          syllableOf.set(position, index);
          position += 1;
        }
      },
    );
  }

  const color = (piece: { index: number }): string | undefined => {
    if (item.colorVariant === 'syllables') {
      const group = syllableOf.get(piece.index) ?? 0;
      return palette[group % palette.length];
    }
    if (item.colorVariant === 'random') {
      return palette[piece.index % palette.length];
    }
    return undefined;
  };

  return (
    <div
      className="ab-field ab-lettercloud"
      style={{
        ...fontStyle(item.font, styles.defaultFont),
        // Ohne eigene Größe groß genug, um die Buchstaben gut zu erkennen.
        fontSize: `${item.fontSize ?? Math.max(styles.defaultFontSize, 20)}pt`,
        color: resolveColor(styles.textColor, setup),
      }}
      data-motif={item.motif ?? 'list'}
    >
      {item.motif === 'cloud' ? (
        // Zarter Umriss, damit die Wolke sofort als Wolke erkennbar ist.
        <svg
          className="ab-cloud-outline"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M18 84Q4 84 6 70Q2 54 18 52Q16 32 34 30Q42 12 60 20Q78 14 82 34Q98 38 95 56Q100 80 80 84Z"
            fill="none"
            stroke="currentColor"
            strokeWidth={0.8}
            strokeDasharray="3 2"
            vectorEffect="non-scaling-stroke"
            opacity={0.55}
          />
        </svg>
      ) : null}
      {result.pieces.map((piece, index) => (
        <span
          key={index}
          className={piece.first ? 'ab-cloud-piece ab-cloud-first' : 'ab-cloud-piece'}
          style={{
            left: `${piece.x}%`,
            top: `${piece.y}%`,
            transform: `translate(-50%, -50%) rotate(${piece.rotation}deg)`,
            ...(color(piece) ? { color: color(piece) } : {}),
          }}
        >
          {piece.text}
        </span>
      ))}
      {context.mode === 'solution' ? (
        <p className="ab-cloud-solution" style={{ color: resolveColor('solution', setup) }}>
          {result.solution}
        </p>
      ) : null}
    </div>
  );
}

/** Höhe einer Rasterzeile – für die automatische Feldgröße im Editor. */
export function wordSearchCellSize(item: WordSearchItem): { width: number; height: number } {
  return { width: item.width / item.cols, height: item.height / item.rows };
}

export { cssMm };
