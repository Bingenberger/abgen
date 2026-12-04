import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createDocument, type FrameBlock, type PageFrame } from '@abgen/model';
import { numberingMap } from '../context.js';
import { PageFrameView } from './PageFrameView.js';

const doc = createDocument({ seed: 1, now: new Date(0) });

function frame(footer: FrameBlock[][], extra: Partial<PageFrame> = {}): PageFrame {
  return {
    id: 'r',
    name: 'Rahmen',
    header: [],
    footer: footer.map((blocks) => ({ blocks })),
    taskBlocks: 1,
    pointsColumn: { enabled: false, sumInFooter: false },
    lines: [],
    font: { family: 'andika' },
    fontSize: 11,
    ...extra,
  };
}

const markup = (value: PageFrame) =>
  renderToStaticMarkup(
    <PageFrameView
      frame={value}
      context={{ document: doc, pageIndex: 0, mode: 'print', numbers: numberingMap(doc) }}
      content={{ width: 180, height: 260 }}
    />,
  );

const count = (html: string, pattern: RegExp) => [...html.matchAll(pattern)].length;

describe('Selbsteinschätzung im Seitenrahmen', () => {
  it('zeichnet Gesichter als Grafik in der gewählten Stufenzahl', () => {
    for (const levels of [2, 3, 4, 5] as const) {
      const html = markup(frame([[{ kind: 'selfAssessment', style: 'smileys', levels }]]));
      expect(count(html, /ab-assessment-face/g), `${levels} Stufen`).toBe(levels);
      expect(html).not.toMatch(/[☺☹]/);
    }
  });

  it('Sterne und Ampel folgen der Stufenzahl', () => {
    const stars = markup(frame([[{ kind: 'selfAssessment', style: 'stars', levels: 5 }]]));
    expect(count(stars, /ab-assessment-star/g)).toBe(5);
    const traffic = markup(frame([[{ kind: 'selfAssessment', style: 'traffic', levels: 4 }]]));
    expect(count(traffic, /ab-assessment-light/g)).toBe(4);
  });

  it('ältere Blätter ohne Stufenzahl behalten ihre Anzahl', () => {
    expect(
      count(markup(frame([[{ kind: 'selfAssessment', style: 'smileys' }]])), /ab-assessment-face/g),
    ).toBe(2);
    expect(
      count(markup(frame([[{ kind: 'selfAssessment', style: 'stars' }]])), /ab-assessment-star/g),
    ).toBe(3);
  });

  it('hinterlegt auf Wunsch jede zweite Zeile', () => {
    const rows = [1, 2, 3, 4].map(() => [
      { kind: 'text', content: { type: 'doc', content: [] } } as FrameBlock,
      { kind: 'selfAssessment', style: 'smileys', levels: 3 } as FrameBlock,
    ]);
    expect(count(markup(frame(rows)), /is-striped/g)).toBe(0);
    const html = markup(frame(rows, { stripes: { header: false, footer: true } }));
    expect(count(html, /is-striped/g)).toBe(2);
  });
});
