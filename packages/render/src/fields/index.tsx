import type { ReactNode } from 'react';
import { RoughOverlay } from '../handDrawn/RoughOverlay.js';
import type { Item } from '@abgen/model';
import type { RenderContext } from '../context.js';
import { BubbleContent, NumberingContent, TextContent } from './text.js';
import { LinedTextContent } from './lineature.js';
import { GridContent } from './grid.js';
import { ShapeContent } from './shapes.js';
import { TableContent } from './table.js';
import { ImageContent } from './image.js';
import { PlaceholderContent } from './placeholder.js';
import { TaskContent } from './task.js';
import { LetterCloudContent, WordSearchContent } from './sprache.js';
import { SelfCheckContent, SolutionImageContent, SolutionTextContent } from './solutions.js';
import { QrContent } from './media.js';
import { ChartContent, FormulaContent } from './chart.js';
import { PictogramContent } from './formats.js';

export * from './text.js';
export * from './lineature.js';
export * from './grid.js';
export * from './shapes.js';
export * from './table.js';
export * from './image.js';
export * from './placeholder.js';
export * from './task.js';
export * from './sprache.js';
export * from './solutions.js';
export * from './media.js';
export * from './math.js';
export * from './advanced.js';
export * from './chart.js';
export * from './formats.js';

export interface FieldContentProps {
  item: Item;
  context: RenderContext;
}

/**
 * Inhalt eines Feldes. Lage, Größe und Drehung setzt der Aufrufer (Editor oder
 * Druckansicht); hier entsteht nur die Darstellung innerhalb des Feldkastens.
 */
/** Feldtypen, deren Inhalt mit „Größe“ (contentScale) gleichmäßig wächst: alles aus „Üben“. */
export const SCALES_CONTENT: ReadonlySet<Item['type']> = new Set([
  'task',
  'wordSearch',
  'letterCloud',
  'solutionText',
  'solutionImage',
  'selfCheck',
]);

/** Wirksame Inhaltsgröße eines Feldes (1 = 100 %). */
export function contentScaleOf(item: Item): number {
  return SCALES_CONTENT.has(item.type) && typeof item.contentScale === 'number'
    ? item.contentScale
    : 1;
}

/**
 * Legt den Inhalt in einen Kasten von Rahmen ÷ Größe und vergrößert ihn
 * gleichmäßig (im Druck bleibt alles Vektor). Bei 100 % kein zusätzlicher Kasten.
 */
export function ScaledContent({ item, children }: { item: Item; children: ReactNode }) {
  const scale = contentScaleOf(item);
  if (scale === 1) return <>{children}</>;
  const percent = `${Math.round((100 / scale) * 1000) / 1000}%`;
  return (
    <div
      className="ab-scaled"
      style={{ transform: `scale(${scale})`, width: percent, height: percent }}
    >
      {children}
    </div>
  );
}

export function FieldContent({ item, context }: FieldContentProps) {
  return (
    <ScaledContent item={item}>
      <FieldBody item={item} context={context} />
      <RoughOverlay enabled={context.document.setup.handDrawn} seedKey={item.id} />
    </ScaledContent>
  );
}

function FieldBody({ item, context }: FieldContentProps) {
  switch (item.type) {
    case 'text':
      return <TextContent item={item} context={context} />;
    case 'bubble':
      return <BubbleContent item={item} context={context} />;
    case 'linedText':
      return <LinedTextContent item={item} context={context} />;
    case 'numbering':
      return <NumberingContent item={item} context={context} />;
    case 'shape':
      return <ShapeContent item={item} context={context} />;
    case 'grid':
      return <GridContent item={item} context={context} />;
    case 'table':
      return <TableContent item={item} context={context} />;
    case 'image':
      return <ImageContent item={item} context={context} />;
    case 'task':
      return <TaskContent item={item} context={context} />;
    case 'wordSearch':
      return <WordSearchContent item={item} context={context} />;
    case 'letterCloud':
      return <LetterCloudContent item={item} context={context} />;
    case 'solutionText':
      return <SolutionTextContent item={item} context={context} />;
    case 'solutionImage':
      return <SolutionImageContent item={item} context={context} />;
    case 'selfCheck':
      return <SelfCheckContent item={item} context={context} />;
    case 'qr':
      return <QrContent item={item} context={context} />;
    case 'chart':
      return <ChartContent item={item} context={context} />;
    case 'formula':
      return <FormulaContent item={item} context={context} />;
    case 'pictogram':
      return <PictogramContent item={item} context={context} />;
    default:
      return <PlaceholderContent item={item} context={context} />;
  }
}
export * from './effects.js';
