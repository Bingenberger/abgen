/** Lage der Karte am Feld: daneben, sonst darunter/darüber, sonst innen. */

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export type CardSide = 'right' | 'left' | 'below' | 'above' | 'inside';

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function placeCard(
  target: Box,
  bounds: Box,
  card: { width: number; height: number },
  gap = 12,
): { left: number; top: number; side: CardSide } {
  const right = bounds.left + bounds.width;
  const bottom = bounds.top + bounds.height;
  const top = clamp(target.top, bounds.top, bottom - card.height);
  const left = clamp(target.left, bounds.left, right - card.width);

  if (target.left + target.width + gap + card.width <= right)
    return { left: target.left + target.width + gap, top, side: 'right' };
  if (target.left - gap - card.width >= bounds.left)
    return { left: target.left - gap - card.width, top, side: 'left' };
  if (target.top + target.height + gap + card.height <= bottom)
    return { left, top: target.top + target.height + gap, side: 'below' };
  if (target.top - gap - card.height >= bounds.top)
    return { left, top: target.top - gap - card.height, side: 'above' };
  return {
    left: right - gap - card.width,
    top: bottom - gap - card.height,
    side: 'inside',
  };
}
