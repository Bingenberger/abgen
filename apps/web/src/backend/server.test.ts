import { describe, expect, it } from 'vitest';
import type { Asset } from '@abgen/model';
import { backend } from './index.js';

describe('Server-Backend', () => {
  it('kann alles außer der lokalen Sicherung', () => {
    expect(backend.capabilities).toEqual({
      accounts: true,
      share: true,
      schoolLibrary: true,
      collaboration: true,
      phoneUpload: true,
      revisions: true,
      schoolGallery: true,
      pdfService: true,
      localBackup: false,
      directImageSearch: false,
    });
    expect(backend.backup).toBeUndefined();
  });

  it('liefert Bilder und Schriften über den Server aus', () => {
    expect(backend.images.assetUrl({ hash: 'ab12' } as Asset)).toBe('/api/assets/ab12');
    expect(backend.images.assetUrl(undefined)).toBeUndefined();
    expect(backend.fontUrl('andika', 'OFL.txt')).toBe('/fonts/andika/OFL.txt');
  });
});
