import { describe, expect, it } from 'vitest';
import { createDocument } from '@abgen/model';
import { contentBox, sheetSize } from '@abgen/render';
import { isRetiredPlayAddress, phoneUploadRequest } from './App.js';

// Oberflächentests laufen als E2E mit Playwright (siehe e2e/). Hier wird
// geprüft, dass die Vorgaben für das leere Blatt stimmen.
describe('Leeres Dokument im Editor', () => {
  const doc = createDocument({ now: new Date(0), seed: 1 });

  it('ist ein A4-Blatt im Hochformat', () => {
    expect(sheetSize(doc.setup)).toEqual({ width: 210, height: 297 });
  });

  it('hat 15 mm Ränder', () => {
    expect(contentBox(doc.setup)).toEqual({ x: 15, y: 15, width: 180, height: 267 });
  });

  it('startet mit einer leeren Seite und Standardrahmen', () => {
    expect(doc.pages).toHaveLength(1);
    expect(doc.pages[0]!.items).toEqual([]);
    expect(Object.values(doc.frames)[0]!.name).toBe('Standard');
  });
});

describe('Alte Adressen des digitalen Arbeitsblatts', () => {
  const at = (pathname: string, search = '') => ({ pathname, search }) as Location;

  it('erkennt /play/<Code> und ?spielen=<Code>', () => {
    expect(isRetiredPlayAddress(at('/play/ABC234'))).toBe(true);
    expect(isRetiredPlayAddress(at('/', '?spielen=ABC234'))).toBe(true);
  });

  it('lässt andere Adressen in Ruhe', () => {
    expect(isRetiredPlayAddress(at('/'))).toBe(false);
    expect(isRetiredPlayAddress(at('/board/abc'))).toBe(false);
  });
});

describe('Upload-Seite fürs Smartphone', () => {
  const at = (pathname: string) => ({ pathname, search: '' }) as Location;
  const token = 'abcDEF_-0123456789abcDEF_-012345';

  it('erkennt /handy/<Token>', () => {
    expect(phoneUploadRequest(at(`/handy/${token}`))).toEqual({ token });
  });

  it('lässt andere Adressen in Ruhe', () => {
    expect(phoneUploadRequest(at('/handy/'))).toBeNull();
    expect(phoneUploadRequest(at('/handy/zu-kurz'))).toEqual({ token: 'zu-kurz' });
    expect(phoneUploadRequest(at('/board/abc'))).toBeNull();
  });
});
