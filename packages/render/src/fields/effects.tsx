import { createContext, useContext, type CSSProperties, type ReactNode } from 'react';
import type { TextEffect } from '@abgen/model';
import { applyTextEffects, type EffectResult, type Segment } from '@abgen/text';
import { seedFor } from '@abgen/generators';
import { resolveColor, type RenderContext } from '../context.js';

/**
 * Text-Effekte im Renderer (Phase 5.2). Der Quelltext bleibt unberührt: Die
 * Effekte laufen beim Zeichnen über den Text und liefern Abschnitte, die hier
 * zu Spans werden – im Editor, im Druck und später im Player gleich.
 */

export interface EffectSettings {
  effects: readonly TextEffect[];
  /** Feld-ID für den Seed der zufälligen Effekte (Anhang A.6). */
  itemId: string;
}

const EffectContext = createContext<EffectSettings | null>(null);

export function EffectProvider({
  value,
  children,
}: {
  value: EffectSettings | null;
  children: ReactNode;
}) {
  return <EffectContext.Provider value={value}>{children}</EffectContext.Provider>;
}

export function useEffects(): EffectSettings | null {
  return useContext(EffectContext);
}

/** Effekte auf einen Textabschnitt anwenden. */
export function runEffects(
  text: string,
  settings: EffectSettings,
  context: RenderContext,
  nodeIndex = 0,
): EffectResult {
  const reseed = settings.effects.reduce(
    (sum, effect) => sum + ('reseed' in effect ? effect.reseed : 0),
    0,
  );
  const rng = seedFor({
    documentSeed: context.document.seed,
    itemId: `${settings.itemId}:${nodeIndex}`,
    reseed,
    ...(context.variantIndex === undefined ? {} : { variantIndex: context.variantIndex }),
  });
  return applyTextEffects(text, settings.effects, {
    random: () => rng.next(),
    overrides: context.document.language.syllableOverrides,
    ...(context.personalSyllables ? { personal: context.personalSyllables } : {}),
  });
}

function gapWidth(segment: Segment): string {
  return `${Math.max(2, segment.gapLength ?? 3)}ch`;
}

/** Ein Abschnitt als Span. */
export function SegmentSpan({
  segment,
  context,
  base,
}: {
  segment: Segment;
  context: RenderContext;
  base?: CSSProperties;
}) {
  if (segment.gap) {
    return (
      <span
        className={`ab-gap ab-gap-${segment.gap}`}
        style={{ ...base, display: 'inline-block', minWidth: gapWidth(segment) }}
      />
    );
  }

  const style: CSSProperties & Record<string, unknown> = { ...base };
  if (segment.color) style.color = resolveColor(segment.color, context.document.setup);
  if (segment.opacity !== undefined) style.opacity = segment.opacity;
  if (segment.outline) {
    const ink = segment.color
      ? resolveColor(segment.color, context.document.setup)
      : resolveColor(context.document.styles.textColor, context.document.setup);
    style.WebkitTextStrokeColor = ink;
    style.WebkitTextFillColor = 'transparent';
  }

  const classes = [
    segment.dot ? 'ab-vowel-dot' : '',
    segment.outline ? 'ab-outline' : '',
    segment.mirrored ? 'ab-mirrored' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <span className={classes || undefined} style={style}>
      {segment.text}
    </span>
  );
}

type Group = { arcGroup?: number; segments: Segment[] };

/**
 * Abschnitte eines Textknotens zeichnen. Abschnitte derselben Silbe liegen in
 * einem gemeinsamen Span, damit der Silbenbogen unter der ganzen Silbe steht –
 * auch wenn andere Effekte die Silbe in einzelne Zeichen zerlegt haben.
 */
export function Segments({
  result,
  context,
  base,
}: {
  result: EffectResult;
  context: RenderContext;
  base?: CSSProperties;
}) {
  const groups: Group[] = [];
  for (const segment of result.segments) {
    const last = groups[groups.length - 1];
    if (last && segment.arcGroup !== undefined && last.arcGroup === segment.arcGroup) {
      last.segments.push(segment);
      continue;
    }
    groups.push({
      ...(segment.arcGroup === undefined ? {} : { arcGroup: segment.arcGroup }),
      segments: [segment],
    });
  }

  const render = (group: Group, key: number) => {
    const spans = group.segments.map((segment, position) => (
      <SegmentSpan key={position} segment={segment} context={context} {...(base ? { base } : {})} />
    ));
    return group.arcGroup === undefined ? (
      <span key={key}>{spans}</span>
    ) : (
      <span key={key} className="ab-syllable">
        {spans}
      </span>
    );
  };

  // Silbenbögen sind Inline-Blöcke, zwischen denen der Browser umbrechen darf.
  // Deshalb kommen die Silben eines Wortes samt anhängender Satzzeichen in einen
  // Span, der nicht umbricht; umbrochen wird nur an Leerzeichen.
  if (!groups.some((group) => group.arcGroup !== undefined)) {
    return <>{groups.map(render)}</>;
  }
  const out: ReactNode[] = [];
  let word: ReactNode[] = [];
  let key = 0;
  const closeWord = () => {
    if (word.length === 0) return;
    out.push(
      <span key={key++} className="ab-word">
        {word}
      </span>,
    );
    word = [];
  };
  for (const group of groups) {
    const segment = group.segments[0]!;
    if (group.arcGroup !== undefined || !/\s/.test(segment.text)) {
      word.push(render(group, key++));
      continue;
    }
    for (const part of segment.text.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        closeWord();
        out.push(render({ segments: [{ ...segment, text: part }] }, key++));
      } else {
        word.push(render({ segments: [{ ...segment, text: part }] }, key++));
      }
    }
  }
  closeWord();
  return <>{out}</>;
}

/** Lösungswörter und Schreiblinie unter dem Text. */
export function EffectExtras({
  results,
  effects,
  context,
}: {
  results: EffectResult[];
  effects: readonly TextEffect[];
  context: RenderContext;
}) {
  const cloze = effects.find((effect) => effect.type === 'cloze');
  const separator =
    cloze && cloze.type === 'cloze' && cloze.appendSolutions
      ? cloze.appendSolutions.separator
      : ' · ';
  const solutions = results.flatMap((result) => result.solutions);
  const writeLine = results.some((result) => result.writeLine);

  return (
    <>
      {solutions.length > 0 ? (
        <p className="ab-solution-words">{solutions.join(separator)}</p>
      ) : null}
      {writeLine ? (
        <p
          className="ab-write-line"
          data-ab-straight=""
          style={{ borderColor: resolveColor('text', context.document.setup) }}
        />
      ) : null}
    </>
  );
}
