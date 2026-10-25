import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type {
  BubbleItem,
  LinedTextItem,
  Mark,
  NumberingItem,
  PMDoc,
  PMNode,
  TextItem,
} from '@abgen/model';
import { cssMm } from '../units.js';
import { fontStyle, resolveColor, type RenderContext } from '../context.js';
import {
  EffectExtras,
  EffectProvider,
  runEffects,
  Segments,
  useEffects,
  type EffectSettings,
} from './effects.js';

/** Einzugsstufe in mm (Phase 2.1). */
export const INDENT_STEP_MM = 5;

interface MarkStyle {
  style: CSSProperties;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  /** Nur auf dem Lösungsblatt sichtbar. */
  solution: boolean;
  /** Manuell gesetzte Lücke zum Schreiben. */
  gap?: { id: string; length?: number };
}

function collectMarks(marks: Mark[] | undefined, context: RenderContext): MarkStyle {
  const result: MarkStyle = {
    style: {},
    bold: false,
    italic: false,
    underline: false,
    solution: false,
  };
  for (const mark of marks ?? []) {
    switch (mark.type) {
      case 'bold':
        result.bold = true;
        break;
      case 'italic':
        result.italic = true;
        break;
      case 'underline':
        result.underline = true;
        break;
      case 'font':
        Object.assign(result.style, fontStyle(mark.attrs, mark.attrs));
        break;
      case 'size':
        result.style.fontSize = `${mark.attrs.pt}pt`;
        break;
      case 'color':
        result.style.color = resolveColor(mark.attrs.color, context.document.setup);
        break;
      case 'spacing':
        result.style.letterSpacing = `${mark.attrs.letter}em`;
        break;
      case 'gap':
        result.gap = {
          id: mark.attrs.id,
          ...(mark.attrs.length === undefined ? {} : { length: mark.attrs.length }),
        };
        break;
      case 'solution':
        result.solution = true;
        break;
    }
  }
  return result;
}

function Leaf({ node, context, index }: { node: PMNode; context: RenderContext; index: number }) {
  const effects = useEffects();
  if (node.type === 'hardBreak') return <br />;
  if (node.type !== 'text') return <Block node={node} context={context} index={index} />;

  const marks = collectMarks(node.marks, context);
  if (marks.gap) {
    // Lücke: im Druck eine Linie zum Schreiben, auf dem Lösungsblatt der Text.
    const width = marks.gap.length ? cssMm(marks.gap.length) : `${node.text.length}ch`;
    if (context.mode === 'solution') {
      return (
        <span className="ab-gap ab-gap-filled" style={{ ...marks.style, minWidth: width }}>
          {node.text}
        </span>
      );
    }
    return <span className="ab-gap" style={{ display: 'inline-block', minWidth: width }} />;
  }

  // Lösungstext erscheint auf dem Lösungsblatt und im Editor (dort markiert),
  // nicht aber auf dem Arbeitsblatt (Anhang A.5).
  if (marks.solution && context.mode !== 'solution' && context.mode !== 'edit') {
    return null;
  }

  const style: CSSProperties = { ...marks.style };
  if (marks.solution) {
    style.color = resolveColor('solution', context.document.setup);
    if (context.mode === 'edit') style.textDecoration = 'underline dotted';
  }
  if (marks.underline) style.textDecoration = 'underline';

  // Text-Effekte (Phase 5.2): verändern nur die Darstellung, nie das Dokument.
  let content: ReactNode = node.text;
  if (effects && effects.effects.length > 0) {
    content = (
      <Segments result={runEffects(node.text, effects, context, index)} context={context} />
    );
  }
  if (marks.bold) content = <strong>{content}</strong>;
  if (marks.italic) content = <em>{content}</em>;
  return <span style={style}>{content}</span>;
}

/** Alle Textknoten eines Dokuments – für Lösungswörter und Schreiblinie. */
function textNodes(doc: PMDoc): string[] {
  const out: string[] = [];
  const walk = (nodes: PMNode[] | undefined) => {
    for (const node of nodes ?? []) {
      if (node.type === 'text') out.push(node.text);
      else if (node.type !== 'hardBreak') walk(node.content);
    }
  };
  walk(doc.content);
  return out;
}

/**
 * Text mit Effekten: Die Abschnitte entstehen in `Leaf`, hier kommen nur die
 * Zugaben dazu (angehängte Lösungswörter, Schreiblinie).
 */
export function EffectedText({
  doc,
  settings,
  context,
}: {
  doc: PMDoc;
  settings: EffectSettings | null;
  context: RenderContext;
}) {
  if (!settings || settings.effects.length === 0) {
    return <RichText doc={doc} context={context} />;
  }
  const results = textNodes(doc).map((text, index) => runEffects(text, settings, context, index));
  return (
    <EffectProvider value={settings}>
      <RichText doc={doc} context={context} />
      <EffectExtras results={results} effects={settings.effects} context={context} />
    </EffectProvider>
  );
}

function children(node: PMNode, context: RenderContext): ReactNode[] | null {
  if (node.type === 'text' || node.type === 'hardBreak') return null;
  const nodes = node.content ?? [];
  if (nodes.length === 0) return null;
  return nodes.map((child, index) => (
    <Leaf key={index} node={child} context={context} index={index} />
  ));
}

function Block({ node, context }: { node: PMNode; context: RenderContext; index: number }) {
  if (node.type === 'text' || node.type === 'hardBreak') {
    return <Leaf node={node} context={context} index={0} />;
  }
  const attrs = node.attrs ?? {};
  const style: CSSProperties = {};
  if (attrs.align) style.textAlign = attrs.align;
  if (attrs.indent) style.marginInlineStart = cssMm(attrs.indent * INDENT_STEP_MM);

  switch (node.type) {
    case 'paragraph':
      // Ein leerer Absatz braucht einen Umbruch, sonst ist er 0 hoch.
      return (
        <p className="ab-paragraph" style={style}>
          {children(node, context) ?? <br />}
        </p>
      );
    case 'bulletList':
      return (
        <ul className="ab-list" style={style}>
          {children(node, context)}
        </ul>
      );
    case 'orderedList':
      return (
        <ol className="ab-list" style={style}>
          {children(node, context)}
        </ol>
      );
    case 'listItem':
      return <li style={style}>{children(node, context)}</li>;
  }
}

/** ProseMirror-Dokument als React-Baum (gemeinsam für Editor und Druck). */
export function RichText({ doc, context }: { doc: PMDoc; context: RenderContext }) {
  return (
    <>
      {doc.content.map((node, index) => (
        <Block key={index} node={node} context={context} index={index} />
      ))}
    </>
  );
}

export interface TextBoxStyle {
  padding: number;
  style: CSSProperties;
}

/** Gemeinsame Textkasten-Eigenschaften für Text, Sprechblase und Lineatur. */
export function textBoxStyle(
  item: TextItem | BubbleItem | LinedTextItem,
  context: RenderContext,
): TextBoxStyle {
  const { styles, setup } = context.document;
  const padding = 'padding' in item && item.padding !== undefined ? item.padding : 1;
  const style: CSSProperties = {
    ...fontStyle('font' in item ? item.font : undefined, styles.defaultFont),
    fontSize: `${('fontSize' in item && item.fontSize) || styles.defaultFontSize}pt`,
    color: resolveColor(styles.textColor, setup),
    padding: cssMm(padding),
  };
  if ('lineHeightPercent' in item && item.lineHeightPercent) {
    style.lineHeight = `${item.lineHeightPercent}%`;
  }
  if ('valign' in item && item.valign) {
    style.display = 'flex';
    style.flexDirection = 'column';
    style.justifyContent =
      item.valign === 'middle' ? 'center' : item.valign === 'bottom' ? 'flex-end' : 'flex-start';
  }
  if ('align' in item && item.align) style.textAlign = item.align;
  return { padding, style };
}

export function borderStyle(border: TextItem['border'], context: RenderContext): CSSProperties {
  if (!border || border.kind === 'none') return {};
  const weight = (border.weight ?? 0.3) * context.document.setup.lineWeight;
  const color = resolveColor(border.color ?? '#1a1a1a', context.document.setup);
  const style = border.kind === 'dashed' ? 'dashed' : 'solid';
  return {
    border: `${weight}mm ${style} ${color}`,
    ...(border.kind === 'roundBox' ? { borderRadius: cssMm(border.radius ?? 2) } : {}),
  };
}

/** Textfeld (Phase 2.1). */
export function TextContent({ item, context }: { item: TextItem; context: RenderContext }) {
  const { style } = textBoxStyle(item, context);
  const body = useRef<HTMLDivElement | null>(null);
  const lines = useLineTops(body, item.lineNumbers === true, [
    item.content,
    item.width,
    item.height,
  ]);
  const flow = context.flow?.get(item.id);
  const source = flow ? findFlowRoot(context, flow.rootId) : undefined;

  return (
    <div
      className="ab-field ab-text"
      style={{ ...style, ...borderStyle(item.border, context) }}
      data-flow={flow ? 'continued' : undefined}
    >
      {item.lineNumbers ? <LineNumbers tops={lines} /> : null}
      <div
        className="ab-text-body"
        ref={body}
        style={flow ? { marginTop: cssMm(-flow.shift) } : undefined}
      >
        <EffectedText
          doc={source ? source.content : item.content}
          settings={{ effects: item.effects ?? [], itemId: item.id }}
          context={context}
        />
      </div>
    </div>
  );
}

function findFlowRoot(context: RenderContext, rootId: string): TextItem | undefined {
  for (const page of context.document.pages) {
    for (const candidate of page.items) {
      if (candidate.id === rootId && candidate.type === 'text') return candidate;
    }
  }
  return undefined;
}

/**
 * Oberkanten der sichtbaren Textzeilen messen – Grundlage für Zeilennummern.
 * Läuft im Editor und in der Druckansicht, weil beide im Browser zeichnen.
 */
function useLineTops(
  ref: React.RefObject<HTMLDivElement | null>,
  enabled: boolean,
  deps: unknown[],
): number[] {
  const [tops, setTops] = useState<number[]>([]);

  useEffect(() => {
    if (!enabled || !ref.current || typeof document === 'undefined') {
      setTops([]);
      return;
    }
    const element = ref.current;
    const measure = () => {
      const rects: number[] = [];
      const base = element.getBoundingClientRect().top;
      // Listen zählen je Eintrag, nicht als Ganzes.
      const blocks: Element[] = [];
      for (const child of element.children) {
        if (child.tagName === 'UL' || child.tagName === 'OL') blocks.push(...child.children);
        else blocks.push(child);
      }
      for (const block of blocks) {
        const range = document.createRange();
        range.selectNodeContents(block);
        for (const rect of range.getClientRects()) {
          if (rect.height === 0 || rect.width === 0) continue;
          const top = Math.round((rect.top - base) * 10) / 10;
          if (!rects.some((value) => Math.abs(value - top) < 2)) rects.push(top);
        }
        range.detach();
      }
      setTops(rects.sort((a, b) => a - b));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
    // Die Messung hängt an Inhalt und Größe des Feldes (deps).
  }, [enabled, ref, deps]);

  return tops;
}

/** Zeilennummern am linken Rand (Phase 2.1). */
function LineNumbers({ tops }: { tops: number[] }) {
  return (
    <span className="ab-line-numbers" aria-hidden="true">
      {tops.map((top, index) => (
        <span key={top} style={{ top: `${top}px` }}>
          {index + 1}
        </span>
      ))}
    </span>
  );
}

/** Sprechblase und Gedankenwolke (Phase 2.2). */
export function BubbleContent({ item, context }: { item: BubbleItem; context: RenderContext }) {
  const { style } = textBoxStyle(item, context);
  const stroke = resolveColor('#1a1a1a', context.document.setup);
  const weight = 0.4 * context.document.setup.lineWeight;
  const width = item.width;
  const height = item.height;
  // Die Blase endet oberhalb der Spitze, damit Text und Spitze sich nicht überlappen.
  const bodyHeight = Math.max(height - 6, height * 0.6);
  const tail = { x: Math.min(Math.max(item.tail.x, 0), width), y: Math.min(item.tail.y, height) };

  return (
    <div className="ab-field ab-bubble">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {item.shape === 'speech' ? (
          <>
            <rect
              x={weight}
              y={weight}
              width={width - weight * 2}
              height={bodyHeight - weight * 2}
              rx={Math.min(width, bodyHeight) * 0.12}
              fill={item.fillBackground ? '#ffffff' : 'none'}
              stroke={stroke}
              strokeWidth={weight}
            />
            <path
              d={`M ${Math.max(tail.x - 4, 2)} ${bodyHeight - weight} L ${tail.x} ${tail.y} L ${Math.min(tail.x + 4, width - 2)} ${bodyHeight - weight} Z`}
              fill={item.fillBackground ? '#ffffff' : '#ffffff'}
              stroke={stroke}
              strokeWidth={weight}
              strokeLinejoin="round"
            />
            <line
              x1={Math.max(tail.x - 4, 2) + weight}
              y1={bodyHeight - weight}
              x2={Math.min(tail.x + 4, width - 2) - weight}
              y2={bodyHeight - weight}
              stroke={item.fillBackground ? '#ffffff' : '#ffffff'}
              strokeWidth={weight * 1.5}
            />
          </>
        ) : (
          <>
            <ellipse
              cx={width / 2}
              cy={bodyHeight / 2}
              rx={width / 2 - weight}
              ry={bodyHeight / 2 - weight}
              fill={item.fillBackground ? '#ffffff' : 'none'}
              stroke={stroke}
              strokeWidth={weight}
            />
            {[0.55, 0.8, 1].map((factor, index) => (
              <circle
                key={factor}
                cx={tail.x}
                cy={bodyHeight + (tail.y - bodyHeight) * factor}
                r={(3 - index) * 0.9}
                fill={item.fillBackground ? '#ffffff' : 'none'}
                stroke={stroke}
                strokeWidth={weight}
              />
            ))}
          </>
        )}
      </svg>
      <div
        className="ab-bubble-text"
        style={{ ...style, height: cssMm(bodyHeight), width: cssMm(width) }}
      >
        <EffectedText
          doc={item.content}
          settings={{ effects: item.effects ?? [], itemId: item.id }}
          context={context}
        />
      </div>
    </div>
  );
}

/** Nummerierung (Phase 2.6). */
export function NumberingContent({
  item,
  context,
}: {
  item: NumberingItem;
  context: RenderContext;
}) {
  const { styles, setup } = context.document;
  const text = item.auto ? (context.numbers?.get(item.id) ?? '') : (item.value ?? '');
  return (
    <div
      className="ab-field ab-numbering"
      style={{
        ...fontStyle(item.font, styles.defaultFont),
        fontSize: `${item.fontSize ?? styles.defaultFontSize}pt`,
        color: resolveColor(styles.textColor, setup),
      }}
    >
      {text}
    </div>
  );
}
