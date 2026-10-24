import type { PointerEvent as ReactPointerEvent } from 'react';
import type { LayoutGuide } from '@abgen/model';
import { cssMm, type Rect, type SnapLine, type SpacingLabel } from '@abgen/render';

export interface GuideOverlayProps {
  content: Rect;
  zoom: number;
  guides: LayoutGuide[];
  showGuides: boolean;
  snapLines: SnapLine[];
  spacing: SpacingLabel[];
  marquee: Rect | null;
  onGuidePointerDown(
    event: ReactPointerEvent,
    guide: { id: string; axis: 'horizontal' | 'vertical' },
  ): void;
}

/**
 * Layoutlinien, Einrast-Hilfslinien mit Abstandsmaßen und Auswahlrechteck.
 * Hilfslinien erscheinen nur während des Ziehens (Phase 1.3).
 */
export function GuideOverlay({
  content,
  zoom,
  guides,
  showGuides,
  snapLines,
  spacing,
  marquee,
  onGuidePointerDown,
}: GuideOverlayProps) {
  const lineWidth = `${1 / zoom}px`;
  return (
    <div className="guide-layer">
      {showGuides
        ? guides.map((guide) => (
            <button
              key={guide.id}
              type="button"
              className={`layout-guide layout-guide-${guide.axis}`}
              style={
                guide.axis === 'vertical'
                  ? { left: cssMm(guide.position), width: `${Math.max(8 / zoom, 1)}px` }
                  : { top: cssMm(guide.position), height: `${Math.max(8 / zoom, 1)}px` }
              }
              aria-label={`Layoutlinie ${guide.axis === 'vertical' ? 'senkrecht' : 'waagerecht'} bei ${guide.position} mm`}
              onPointerDown={(event) => onGuidePointerDown(event, guide)}
            >
              <span
                style={guide.axis === 'vertical' ? { width: lineWidth } : { height: lineWidth }}
              />
            </button>
          ))
        : null}

      {snapLines.map((line, index) => (
        <div
          key={`${line.axis}-${line.position}-${index}`}
          className={`snap-line snap-line-${line.kind}`}
          style={
            line.axis === 'x'
              ? {
                  left: cssMm(line.position),
                  top: cssMm(Math.min(line.from, 0)),
                  height: cssMm(Math.max(line.to, content.height) - Math.min(line.from, 0)),
                  width: lineWidth,
                }
              : {
                  top: cssMm(line.position),
                  left: cssMm(Math.min(line.from, 0)),
                  width: cssMm(Math.max(line.to, content.width) - Math.min(line.from, 0)),
                  height: lineWidth,
                }
          }
          data-kind={line.kind}
        />
      ))}

      {spacing.map((label, index) => (
        <div
          key={`spacing-${index}`}
          className={`spacing-label spacing-${label.axis}`}
          style={
            label.axis === 'x'
              ? {
                  left: cssMm(label.from),
                  width: cssMm(label.to - label.from),
                  top: cssMm(label.at),
                }
              : {
                  top: cssMm(label.from),
                  height: cssMm(label.to - label.from),
                  left: cssMm(label.at),
                }
          }
        >
          <span>{label.gap.toFixed(1).replace('.', ',')} mm</span>
        </div>
      ))}

      {marquee ? (
        <div
          className="marquee"
          style={{
            left: cssMm(marquee.x),
            top: cssMm(marquee.y),
            width: cssMm(marquee.width),
            height: cssMm(marquee.height),
            borderWidth: `${1 / zoom}px`,
          }}
        />
      ) : null}
    </div>
  );
}
