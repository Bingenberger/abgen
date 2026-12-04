import type { CSSProperties } from 'react';
import type { FrameBlock, FrameRow, Mm, PageFrame } from '@abgen/model';
import { cssMm } from '../units.js';
import { fontStyle, lineWeight, resolveColor, type RenderContext } from '../context.js';
import { RichText } from '../fields/text.js';
import { RoughOverlay } from '../handDrawn/RoughOverlay.js';

/** Höhe einer Zeile des Seitenrahmens in mm. */
export const FRAME_ROW_HEIGHT: Mm = 10;

/** Breite der Punktespalte in mm. */
export const POINTS_COLUMN_WIDTH: Mm = 14;

type AssessmentStyle = 'smileys' | 'stars' | 'traffic';

/** Frühere feste Anzahl, wenn ein Blatt keine Stufenzahl nennt. */
export function assessmentLevels(style: AssessmentStyle, levels?: number | undefined): number {
  return levels ?? (style === 'smileys' ? 2 : 3);
}

/** Mundform je Stufe: 1 = breites Lachen … −1 = traurig. */
const MOODS: Record<number, number[]> = {
  2: [1, -1],
  3: [1, 0, -1],
  4: [1, 0.45, -0.45, -1],
  5: [1, 0.5, 0, -0.5, -1],
};

/** Ampel von Grün nach Rot. */
const LIGHTS: Record<number, string[]> = {
  2: ['#2b9e63', '#c0392b'],
  3: ['#2b9e63', '#e0a500', '#c0392b'],
  4: ['#2b9e63', '#9bbf2f', '#e58a1f', '#c0392b'],
  5: ['#2b9e63', '#9bbf2f', '#e0a500', '#e5701f', '#c0392b'],
};

function Face({ mood }: { mood: number }) {
  // Mundwinkel um y = 15.4; beim Lachen hängt die Mitte durch, beim Traurigsein wölbt sie sich.
  const corner = 15.4 - mood * 1.3;
  const middle = 15.4 + mood * 3.8;
  return (
    <svg className="ab-assessment-face" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10.6" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="8.4" cy="9.3" r="1.45" fill="currentColor" />
      <circle cx="15.6" cy="9.3" r="1.45" fill="currentColor" />
      <path
        d={`M 7.2 ${corner} Q 12 ${middle} 16.8 ${corner}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Star() {
  return (
    <svg className="ab-assessment-star" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2.2 l2.95 6.2 6.8 .8 -5 4.7 1.3 6.7 -6.05 -3.35 -6.05 3.35 1.3 -6.7 -5 -4.7 6.8 -.8 z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Light({ color }: { color: string }) {
  return (
    <svg className="ab-assessment-light" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" fill={color} stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

function SelfAssessment({
  style,
  levels,
}: {
  style: AssessmentStyle;
  levels?: number | undefined;
}) {
  const count = assessmentLevels(style, levels);
  return (
    <span className="ab-frame-assessment" data-style={style}>
      {style === 'smileys'
        ? MOODS[count]!.map((mood, index) => <Face key={index} mood={mood} />)
        : style === 'stars'
          ? Array.from({ length: count }, (_, index) => <Star key={index} />)
          : LIGHTS[count]!.map((color, index) => <Light key={index} color={color} />)}
    </span>
  );
}

function Block({
  block,
  context,
  pageNumber,
  pageCount,
}: {
  block: FrameBlock;
  context: RenderContext;
  pageNumber: number;
  pageCount: number;
}) {
  switch (block.kind) {
    case 'name':
    case 'date':
    case 'class':
      return (
        <span className="ab-frame-field">
          <span className="ab-frame-label">{block.label}</span>
          <span className="ab-frame-line" />
        </span>
      );
    case 'pageNumber':
      return (
        <span className="ab-frame-page">
          {block.format === 'n/m' ? `${pageNumber}/${pageCount}` : pageNumber}
        </span>
      );
    case 'title':
      return <span className="ab-frame-title">{context.document.meta.title}</span>;
    case 'text':
      return (
        <span className="ab-frame-text">
          <RichText doc={block.content} context={context} />
        </span>
      );
    case 'image': {
      const url = context.assetUrl?.(block.assetId);
      return url ? (
        <img className="ab-frame-image" src={url} alt="" />
      ) : (
        <span className="ab-frame-image ab-frame-image-missing" />
      );
    }
    case 'selfAssessment':
      return <SelfAssessment style={block.style} levels={block.levels} />;
  }
}

function Row({
  row,
  context,
  pageNumber,
  pageCount,
  striped = false,
}: {
  row: FrameRow;
  context: RenderContext;
  pageNumber: number;
  pageCount: number;
  striped?: boolean;
}) {
  return (
    <div
      className={striped ? 'ab-frame-row is-striped' : 'ab-frame-row'}
      style={{ height: cssMm(FRAME_ROW_HEIGHT) }}
    >
      {row.blocks.map((block, index) => (
        <Block
          key={index}
          block={block}
          context={context}
          pageNumber={pageNumber}
          pageCount={pageCount}
        />
      ))}
    </div>
  );
}

export interface PageFrameViewProps {
  frame: PageFrame;
  context: RenderContext;
  /** Inhaltsbereich der Seite in mm. */
  content: { width: Mm; height: Mm };
}

export function frameHeaderHeight(frame: PageFrame): Mm {
  return frame.header.length * FRAME_ROW_HEIGHT;
}

export function frameFooterHeight(frame: PageFrame): Mm {
  return frame.footer.length * FRAME_ROW_HEIGHT;
}

/**
 * Seitenrahmen: Kopf- und Fußzeile aus Bausteinen, Trennlinien der
 * Aufgabenblöcke und Punktespalte (Phase 2.9). Er wird im Inhaltsbereich
 * gezeichnet, damit Felder und Rahmen dieselben Koordinaten teilen.
 */
export function PageFrameView({ frame, context, content }: PageFrameViewProps) {
  const { setup } = context.document;
  const pageNumber = context.pageIndex + 1;
  const pageCount = context.document.pages.length;
  const ink = resolveColor('#1a1a1a', setup);
  const headerHeight = frameHeaderHeight(frame);
  const footerHeight = frameFooterHeight(frame);
  const blocks = Math.max(1, frame.taskBlocks);
  const blockArea = content.height - headerHeight - footerHeight;

  const style: CSSProperties = {
    ...fontStyle(frame.font, context.document.styles.defaultFont),
    fontSize: `${frame.fontSize}pt`,
    color: ink,
  };

  return (
    <div className="ab-frame" style={style} aria-hidden="true">
      {frame.header.length > 0 ? (
        <div className={frame.stripes?.header ? 'ab-frame-header has-stripes' : 'ab-frame-header'}>
          {frame.header.map((row, index) => (
            <Row
              key={index}
              striped={Boolean(frame.stripes?.header) && index % 2 === 1}
              row={row}
              context={context}
              pageNumber={pageNumber}
              pageCount={pageCount}
            />
          ))}
          <div
            className="ab-frame-rule"
            style={{ borderTopWidth: `${lineWeight(0.4, setup)}mm`, borderTopColor: ink }}
          />
        </div>
      ) : null}

      {blocks > 1
        ? Array.from({ length: blocks - 1 }, (_, index) => (
            <div
              key={index}
              className="ab-frame-block-rule"
              style={{
                top: cssMm(headerHeight + (blockArea / blocks) * (index + 1)),
                borderTopWidth: `${lineWeight(0.3, setup)}mm`,
                borderTopColor: ink,
              }}
            />
          ))
        : null}

      {frame.pointsColumn.enabled ? (
        <div
          className="ab-frame-points"
          style={{
            top: cssMm(headerHeight),
            width: cssMm(POINTS_COLUMN_WIDTH),
            height: cssMm(blockArea),
            borderLeftWidth: `${lineWeight(0.3, setup)}mm`,
            borderLeftColor: ink,
          }}
        >
          {Array.from({ length: blocks }, (_, index) => (
            <span key={index} style={{ height: cssMm(blockArea / blocks) }}>
              /
            </span>
          ))}
        </div>
      ) : null}

      {frame.footer.length > 0 || frame.pointsColumn.sumInFooter ? (
        <div
          className={frame.stripes?.footer ? 'ab-frame-footer has-stripes' : 'ab-frame-footer'}
          style={{ height: cssMm(footerHeight || FRAME_ROW_HEIGHT) }}
        >
          <div
            className="ab-frame-rule"
            style={{ borderTopWidth: `${lineWeight(0.4, setup)}mm`, borderTopColor: ink }}
          />
          {frame.footer.map((row, index) => (
            <Row
              key={index}
              striped={Boolean(frame.stripes?.footer) && index % 2 === 1}
              row={row}
              context={context}
              pageNumber={pageNumber}
              pageCount={pageCount}
            />
          ))}
          {frame.pointsColumn.sumInFooter ? (
            <span className="ab-frame-sum">
              Punkte: <span className="ab-frame-line ab-frame-line-short" /> / ___
            </span>
          ) : null}
        </div>
      ) : null}
      <RoughOverlay enabled={setup.handDrawn} seedKey={`frame:${frame.id}:${context.pageIndex}`} />
    </div>
  );
}
