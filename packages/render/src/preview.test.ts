import { describe, expect, it } from 'vitest';
import { exampleDocument } from '@abgen/model';
import { pagePreviewDataUrl, pagePreviewSvg } from './preview.js';

describe('Vorschaubild', () => {
  const doc = exampleDocument();

  it('zeichnet Blatt, Ränder und jedes Feld', () => {
    const svg = pagePreviewSvg(doc);
    expect(svg).toContain('viewBox="0 0 210 297"');
    expect(svg.match(/<rect /g)).toHaveLength(4); // Blatt, Ränder, zwei Felder
    expect(svg).toContain('aria-label="Vorschau: Zahlenmauern bis 20, Seite 1"');
  });

  it('versetzt Felder um die Ränder', () => {
    const svg = pagePreviewSvg(doc);
    // Feld it-02 liegt bei y = 25 mm im Inhaltsbereich, also 40 mm auf dem Blatt.
    expect(svg).toContain('x="15.0" y="40.0" width="60.0" height="45.0"');
  });

  it('maskiert Sonderzeichen im Titel', () => {
    const svg = pagePreviewSvg({ ...doc, meta: { ...doc.meta, title: 'Mathe & "Zahlen"' } });
    expect(svg).toContain('Mathe &amp; &quot;Zahlen&quot;');
    expect(svg).not.toContain('& "');
  });

  it('liefert eine Data-URL für die Dokumentliste', () => {
    expect(pagePreviewDataUrl(doc, 0, { width: 120 })).toMatch(
      /^data:image\/svg\+xml;charset=utf-8,/,
    );
  });

  it('bleibt bei leerer Seite gültig', () => {
    const svg = pagePreviewSvg({ ...doc, pages: [{ ...doc.pages[0]!, items: [] }] });
    expect(svg.match(/<rect /g)).toHaveLength(2);
  });
});
