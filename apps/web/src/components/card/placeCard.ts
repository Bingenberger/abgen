/**
 * Lage der Karte am Feld: daneben, sonst darunter/darüber, sonst innen. Liegen
 * andere Felder im Weg, wird eine freie Seite bevorzugt.
 */

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export type CardSide = 'right' | 'left' | 'below' | 'above' | 'inside';

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const overlaps = (a: Box, b: Box) =>
  a.left < b.left + b.width &&
  b.left < a.left + a.width &&
  a.top < b.top + b.height &&
  b.top < a.top + a.height;

export function placeCard(
  target: Box,
  bounds: Box,
  card: { width: number; height: number },
  gap = 12,
  avoid: readonly Box[] = [],
): { left: number; top: number; side: CardSide } {
  const right = bounds.left + bounds.width;
  const bottom = bounds.top + bounds.height;
  const top = clamp(target.top, bounds.top, bottom - card.height);
  const left = clamp(target.left, bounds.left, right - card.width);

  const candidates: { left: number; top: number; side: CardSide; fits: boolean }[] = [
    {
      left: target.left + target.width + gap,
      top,
      side: 'right',
      fits: target.left + target.width + gap + card.width <= right,
    },
    {
      left: target.left - gap - card.width,
      top,
      side: 'left',
      fits: target.left - gap - card.width >= bounds.left,
    },
    {
      left,
      top: target.top + target.height + gap,
      side: 'below',
      fits: target.top + target.height + gap + card.height <= bottom,
    },
    {
      left,
      top: target.top - gap - card.height,
      side: 'above',
      fits: target.top - gap - card.height >= bounds.top,
    },
  ];
  const fitting = candidates.filter((candidate) => candidate.fits);
  const free = fitting.find(
    (candidate) =>
      !avoid.some((box) => overlaps({ left: candidate.left, top: candidate.top, ...card }, box)),
  );
  const chosen = free ?? fitting[0];
  if (chosen) return { left: chosen.left, top: chosen.top, side: chosen.side };
  return {
    left: right - gap - card.width,
    top: bottom - gap - card.height,
    side: 'inside',
  };
}
