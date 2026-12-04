import { describe, expect, it } from 'vitest';
import { imageSize, isSupportedImage, svgIsSafe } from './imageFiles.js';

function png(width: number, height: number): Uint8Array {
  const data = new Uint8Array(24);
  data.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13], 0);
  data.set(new TextEncoder().encode('IHDR'), 12);
  const view = new DataView(data.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return data;
}

describe('Bilddateien', () => {
  it('liest die Maße einer PNG aus einem Uint8Array', () => {
    expect(imageSize(png(640, 480), 'image/png')).toEqual({ width: 640, height: 480 });
  });

  it('liest die Maße einer SVG aus der viewBox', () => {
    const svg = new TextEncoder().encode('<svg viewBox="0 0 120 80"></svg>');
    expect(imageSize(svg, 'image/svg+xml')).toEqual({ width: 120, height: 80 });
  });

  it('lehnt SVG mit Skript ab', () => {
    expect(svgIsSafe('<svg><script>alert(1)</script></svg>')).toBe(false);
    expect(svgIsSafe('<svg><circle r="3"/></svg>')).toBe(true);
  });

  it('kennt die unterstützten Formate', () => {
    expect(isSupportedImage('image/webp')).toBe(true);
    expect(isSupportedImage('image/gif')).toBe(false);
  });
});
