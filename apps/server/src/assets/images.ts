/**
 * Bildmaße aus den Dateiköpfen lesen – ohne zusätzliche Abhängigkeit, damit
 * der Server klein bleibt. Unterstützt PNG, JPEG, WebP und SVG (Phase 2.4).
 */
export interface ImageSize {
  width: number;
  height: number;
}

export const SUPPORTED_IMAGE_MIME = [
  'image/png',
  'image/jpeg',
  'image/svg+xml',
  'image/webp',
] as const;

export type SupportedImageMime = (typeof SUPPORTED_IMAGE_MIME)[number];

export function isSupportedImage(mime: string): mime is SupportedImageMime {
  return (SUPPORTED_IMAGE_MIME as readonly string[]).includes(mime);
}

export function imageSize(data: Buffer, mime: string): ImageSize | null {
  switch (mime) {
    case 'image/png':
      return pngSize(data);
    case 'image/jpeg':
      return jpegSize(data);
    case 'image/webp':
      return webpSize(data);
    case 'image/svg+xml':
      return svgSize(data.toString('utf8'));
    default:
      return null;
  }
}

function pngSize(data: Buffer): ImageSize | null {
  // 8 Byte Signatur, dann IHDR mit Breite und Höhe als 32-Bit-Werte.
  if (data.length < 24 || data.toString('ascii', 12, 16) !== 'IHDR') return null;
  return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
}

function jpegSize(data: Buffer): ImageSize | null {
  let offset = 2;
  while (offset + 9 < data.length) {
    if (data[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = data[offset + 1]!;
    const length = data.readUInt16BE(offset + 2);
    // SOF0 bis SOF15 (ohne DHT/DAC/RST) tragen die Bildmaße.
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: data.readUInt16BE(offset + 5), width: data.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
}

function webpSize(data: Buffer): ImageSize | null {
  if (data.length < 30 || data.toString('ascii', 0, 4) !== 'RIFF') return null;
  const format = data.toString('ascii', 12, 16);
  if (format === 'VP8X') {
    return {
      width: 1 + (data.readUIntLE(24, 3) & 0xffffff),
      height: 1 + (data.readUIntLE(27, 3) & 0xffffff),
    };
  }
  if (format === 'VP8 ') {
    return { width: data.readUInt16LE(26) & 0x3fff, height: data.readUInt16LE(28) & 0x3fff };
  }
  if (format === 'VP8L') {
    const bits = data.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  return null;
}

function svgSize(source: string): ImageSize | null {
  const viewBox = /viewBox\s*=\s*"([^"]+)"/i.exec(source);
  if (viewBox) {
    const parts = viewBox[1]!
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (parts.length === 4 && parts.every(Number.isFinite)) {
      return { width: Math.round(parts[2]!), height: Math.round(parts[3]!) };
    }
  }
  const width = /\bwidth\s*=\s*"([\d.]+)/i.exec(source);
  const height = /\bheight\s*=\s*"([\d.]+)/i.exec(source);
  if (width && height) {
    return { width: Math.round(Number(width[1])), height: Math.round(Number(height[1])) };
  }
  return null;
}

/** SVG-Dateien dürfen keine Skripte enthalten (Datenschutz, keine Fremdinhalte). */
export function svgIsSafe(source: string): boolean {
  return !/<script|onload\s*=|javascript:|<foreignObject/i.test(source);
}
