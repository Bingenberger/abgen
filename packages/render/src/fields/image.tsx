import type { CSSProperties } from 'react';
import type { ImageItem } from '@abgen/model';
import { lineWeight, resolveColor, type RenderContext } from '../context.js';

/** Bildfeld mit Zuschnitt, Spiegeln, Stil und Rahmen (Phase 2.4). */
export function ImageContent({ item, context }: { item: ImageItem; context: RenderContext }) {
  const { setup } = context.document;
  const asset = context.document.assets[item.assetId];
  const url = context.assetUrl?.(item.assetId);

  const filters: string[] = [];
  if (item.style === 'bw') filters.push('grayscale(1)');
  if (item.style === 'outline') filters.push('grayscale(1)', 'contrast(2.5)', 'brightness(1.15)');
  if (item.recolor) {
    // Einfärben: Graustufen, dann über die Mischung die Zielfarbe legen.
    filters.push('grayscale(1)');
  }

  const border =
    item.border && item.border.kind !== 'none'
      ? {
          border: `${lineWeight(item.border.weight ?? 0.3, setup)}mm ${
            item.border.kind === 'dashed' ? 'dashed' : 'solid'
          } ${resolveColor(item.border.color ?? '#1a1a1a', setup)}`,
          ...(item.border.kind === 'roundBox'
            ? { borderRadius: `${item.border.radius ?? 2}mm` }
            : {}),
        }
      : {};

  const style: CSSProperties = {
    width: '100%',
    height: '100%',
    objectFit: 'fill',
    opacity: item.opacity,
    ...(item.flip.horizontal || item.flip.vertical
      ? {
          transform: `scale(${item.flip.horizontal ? -1 : 1}, ${item.flip.vertical ? -1 : 1})`,
        }
      : {}),
    ...(filters.length > 0 ? { filter: filters.join(' ') } : {}),
    // Weiß transparent: multiplizieren lässt weiße Flächen verschwinden.
    ...(item.whiteToTransparent ? { mixBlendMode: 'multiply' as const } : {}),
  };

  // Zuschnitt: Das Bild wird so vergrößert und verschoben, dass genau der
  // gewählte Ausschnitt das Feld füllt (der Rahmen schneidet den Rest ab).
  // Gespiegelt wird das Bild selbst (um seine Mitte); der Versatz kommt dann von
  // der gegenüberliegenden Seite. Kein Zwischen-Element mit Transformation –
  // sonst mischte „Weiß transparent“ nicht mehr mit Hintergrund und Einfärben.
  const { top, right, bottom, left } = item.crop;
  const visibleWidth = Math.max(1 - left - right, 0.01);
  const visibleHeight = Math.max(1 - top - bottom, 0.01);
  const percent = (value: number) => `${Math.round(value * 1e4) / 100}%`;
  const cropped: CSSProperties =
    top || right || bottom || left
      ? {
          position: 'absolute',
          width: percent(1 / visibleWidth),
          height: percent(1 / visibleHeight),
          left: percent(-(item.flip.horizontal ? right : left) / visibleWidth),
          top: percent(-(item.flip.vertical ? bottom : top) / visibleHeight),
        }
      : {};

  return (
    <div
      className="ab-field ab-image"
      style={{
        ...border,
        overflow: 'hidden',
        position: 'relative',
        background: item.recolor ? resolveColor(item.recolor, setup) : undefined,
      }}
    >
      {url ? (
        <img src={url} alt={asset?.meta.name ?? ''} style={{ ...style, ...cropped }} />
      ) : (
        <span className="ab-image-missing">Bild fehlt</span>
      )}
    </div>
  );
}
