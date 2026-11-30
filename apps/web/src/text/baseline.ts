import type { Mm, TextItem, WorksheetDocument } from '@abgen/model';
import { fontStyle, ptToMm, pxToMm } from '@abgen/render';

const cache = new Map<string, Mm>();

/** Grobe Schätzung, wenn der Browser (z. B. in Tests) nicht misst. */
function estimate(fontSizePt: number, lineHeightPercent: number): Mm {
  const font = ptToMm(fontSizePt);
  const line = (font * lineHeightPercent) / 100;
  return (line - font) / 2 + font * 0.8;
}

/**
 * Abstand von der Oberkante der ersten Textzeile zu ihrer Grundlinie, mit der
 * echten Schrift gemessen: Ein leeres Inline-Element steht auf der Grundlinie.
 */
function measure(fontFamily: string, fontSizePt: number, lineHeightPercent: number): Mm {
  const key = `${fontFamily}|${fontSizePt}|${lineHeightPercent}`;
  const cached = cache.get(key);
  if (cached !== undefined) return cached;
  if (typeof document === 'undefined') return estimate(fontSizePt, lineHeightPercent);
  const box = document.createElement('div');
  box.style.cssText =
    'position:absolute;visibility:hidden;left:-9999px;top:0;white-space:pre;margin:0;padding:0';
  box.style.fontFamily = fontFamily;
  box.style.fontSize = `${fontSizePt}pt`;
  box.style.lineHeight = `${lineHeightPercent}%`;
  const probe = document.createElement('span');
  probe.style.cssText = 'display:inline-block;width:0;height:0';
  box.append('x', probe);
  document.body.append(box);
  const top = probe.getBoundingClientRect().top - box.getBoundingClientRect().top;
  const height = box.getBoundingClientRect().height;
  box.remove();
  if (!(height > 0)) return estimate(fontSizePt, lineHeightPercent);
  const value = pxToMm(top);
  // Erst nach dem Laden der Schrift stimmt die Messung dauerhaft.
  if (document.fonts?.check?.(`${fontSizePt}pt ${fontFamily}`) !== false) cache.set(key, value);
  return value;
}

/**
 * Abstand von der Oberkante des Textfelds zur ersten Grundlinie – mit
 * Innenabstand und Rahmen, so wie `textBoxStyle` das Feld zeichnet.
 */
export function baselineOffsetFor(
  item: TextItem,
  document_: WorksheetDocument,
): (fontSizePt: number, lineHeightPercent: number) => Mm {
  const padding = item.padding ?? 1;
  const border =
    item.border && item.border.kind !== 'none'
      ? (item.border.weight ?? 0.3) * document_.setup.lineWeight
      : 0;
  const { fontFamily } = fontStyle(item.font, document_.styles.defaultFont);
  return (fontSizePt, lineHeightPercent) =>
    padding + border + measure(fontFamily, fontSizePt, lineHeightPercent);
}
