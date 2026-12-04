/**
 * Bildmaße aus den Dateiköpfen lesen – ohne zusätzliche Abhängigkeit, im Server wie im
 * Browser (`Uint8Array`; ein Node-`Buffer` ist auch einer). Unterstützt PNG, JPEG, WebP und SVG (Phase 2.4).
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

const ascii = (data: Uint8Array, start: number, end: number) =>
  String.fromCharCode(...data.subarray(start, end));
const view = (data: Uint8Array) => new DataView(data.buffer, data.byteOffset, data.byteLength);
const uint24le = (data: Uint8Array, at: number) =>
  data[at]! | (data[at + 1]! << 8) | (data[at + 2]! << 16);

export function imageSize(data: Uint8Array, mime: string): ImageSize | null {
  switch (mime) {
    case 'image/png':
      return pngSize(data);
    case 'image/jpeg':
      return jpegSize(data);
    case 'image/webp':
      return webpSize(data);
    case 'image/svg+xml':
      return svgSize(new TextDecoder().decode(data));
    default:
      return null;
  }
}

function pngSize(data: Uint8Array): ImageSize | null {
  // 8 Byte Signatur, dann IHDR mit Breite und Höhe als 32-Bit-Werte.
  if (data.length < 24 || ascii(data, 12, 16) !== 'IHDR') return null;
  return { width: view(data).getUint32(16), height: view(data).getUint32(20) };
}

function jpegSize(data: Uint8Array): ImageSize | null {
  let offset = 2;
  while (offset + 9 < data.length) {
    if (data[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = data[offset + 1]!;
    const length = view(data).getUint16(offset + 2);
    // SOF0 bis SOF15 (ohne DHT/DAC/RST) tragen die Bildmaße.
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: view(data).getUint16(offset + 5), width: view(data).getUint16(offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
}

function webpSize(data: Uint8Array): ImageSize | null {
  if (data.length < 30 || ascii(data, 0, 4) !== 'RIFF') return null;
  const format = ascii(data, 12, 16);
  if (format === 'VP8X') {
    return {
      width: 1 + (uint24le(data, 24) & 0xffffff),
      height: 1 + (uint24le(data, 27) & 0xffffff),
    };
  }
  if (format === 'VP8 ') {
    return {
      width: view(data).getUint16(26, true) & 0x3fff,
      height: view(data).getUint16(28, true) & 0x3fff,
    };
  }
  if (format === 'VP8L') {
    const bits = view(data).getUint32(21, true);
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
