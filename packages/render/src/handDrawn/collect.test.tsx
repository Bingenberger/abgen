import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import {
  clearRough,
  collectHtmlOutlines,
  roughenSvg,
  ROUGH_GENERATED,
  ROUGH_SOURCE,
  type Measure,
} from './collect.js';
import { RoughOverlay } from './RoughOverlay.js';
import { beginRough, roughSettled } from './settle.js';

const fakeMeasure: Measure = () => ({ x: 0, y: 0, width: 20, height: 10 });

function mount(html: string): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = html;
  document.body.appendChild(root);
  return root;
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('collectHtmlOutlines', () => {
  it('voller Rahmen → vier Kanten', () => {
    const root = mount('<div style="border: 1px solid black"></div>');
    const { outlines, sources } = collectHtmlOutlines(root, fakeMeasure);
    expect(outlines).toHaveLength(4);
    expect(sources).toHaveLength(1);
  });

  it('nur unten → eine Kante', () => {
    const root = mount('<div style="border-bottom: 1px solid black"></div>');
    expect(collectHtmlOutlines(root, fakeMeasure).outlines).toHaveLength(1);
  });

  it('glatte Teilbäume und Bilder bleiben außen vor', () => {
    const root = mount(
      '<div data-ab-straight><div style="border: 1px solid black"></div></div>' +
        '<img style="border: 1px solid black">',
    );
    expect(collectHtmlOutlines(root, fakeMeasure).outlines).toHaveLength(0);
  });

  it('runder Rahmen → Ellipse, gestrichelt → Strichmuster', () => {
    const root = mount('<div style="border: 1px dashed black; border-radius: 50%"></div>');
    const [outline] = collectHtmlOutlines(root, fakeMeasure).outlines;
    expect(outline?.kind).toBe('ellipse');
    expect(outline && 'dash' in outline && outline.dash).toBeTruthy();
  });

  it('kleine Rundung → krummer Pfad mit runden Ecken', () => {
    const root = mount('<div style="border: 1px solid black; border-radius: 4px"></div>');
    const outlines = collectHtmlOutlines(root, fakeMeasure).outlines;
    expect(outlines).toHaveLength(1);
    expect(outlines[0]!.kind).toBe('path');
    expect(outlines[0]!.kind === 'path' && outlines[0]!.d).toMatch(/Q|A|C/);
  });

  it('Rundung an nur einer Seite bleibt glatt', () => {
    const root = mount('<div style="border-bottom: 1px solid black; border-radius: 4px"></div>');
    expect(collectHtmlOutlines(root, fakeMeasure).outlines).toHaveLength(0);
  });
});

describe('roughenSvg', () => {
  const svg = (inner: string) => {
    const root = mount(`<svg viewBox="0 0 100 100">${inner}</svg>`);
    return root.querySelector('svg')!;
  };

  it('Linie wird ersetzt: Original markiert, krummer Pfad folgt', () => {
    const el = svg('<line x1="0" y1="0" x2="50" y2="0" stroke="black" />');
    expect(roughenSvg(el, 'f1', 0)).toBe(1);
    expect(el.querySelector('line')!.hasAttribute(ROUGH_SOURCE)).toBe(true);
    expect(el.querySelectorAll(`[${ROUGH_GENERATED}] path`).length).toBeGreaterThan(0);
  });

  it('exakte und strichlose Elemente bleiben', () => {
    const el = svg(
      '<line data-ab-exact x1="0" y1="0" x2="50" y2="0" stroke="black" />' +
        '<rect x="0" y="0" width="5" height="5" stroke="none" />',
    );
    expect(roughenSvg(el, 'f1', 0)).toBe(0);
    expect(el.querySelector(`[${ROUGH_GENERATED}]`)).toBeNull();
  });

  it('aneinanderstoßende Kästchen teilen ihre Kante', () => {
    const el = svg(
      '<rect x="0" y="0" width="10" height="10" stroke="black" fill="none" />' +
        '<rect x="10" y="0" width="10" height="10" stroke="black" fill="none" />',
    );
    expect(roughenSvg(el, 'f1', 0)).toBe(5);
  });

  it('Pfade werden krumm, auch mit Bögen', () => {
    const el = svg('<path d="M 10 10 A 5 5 0 0 1 20 10" stroke="black" fill="none" />');
    expect(roughenSvg(el, 'f1', 0)).toBe(1);
  });

  it('clearRough stellt den Ausgangszustand her', () => {
    const html = '<line x1="0" y1="0" x2="50" y2="0" stroke="black"></line>';
    const el = svg(html);
    roughenSvg(el, 'f1', 0);
    clearRough(el);
    expect(el.innerHTML).toBe(html);
  });
});

describe('RoughOverlay', () => {
  it('ausgeschaltet zeichnet nichts', () => {
    const host = mount('');
    act(() => createRoot(host).render(<RoughOverlay enabled={false} seedKey="x" />));
    expect(host.innerHTML).toBe('');
  });

  it('eingeschaltet legt die Overlay-Zeichenfläche an und blendet Rahmen aus', () => {
    const host = mount('');
    host.style.position = 'relative';
    act(() =>
      createRoot(host).render(
        <>
          <div className="box" style={{ border: '1px solid black' }} />
          <RoughOverlay enabled seedKey="x" />
        </>,
      ),
    );
    expect(host.querySelector('svg.ab-rough-overlay')).not.toBeNull();
    expect(host.querySelector('.box')!.hasAttribute(ROUGH_SOURCE)).toBe(true);
    expect(host.querySelectorAll('svg.ab-rough-overlay path').length).toBeGreaterThan(0);
  });

  it('im Bearbeiten-Zustand keine krummen Linien', () => {
    const host = mount('');
    host.className = 'is-editing';
    act(() =>
      createRoot(host).render(
        <>
          <div className="box" style={{ border: '1px solid black' }} />
          <RoughOverlay enabled seedKey="x" />
        </>,
      ),
    );
    expect(host.querySelector('.box')!.hasAttribute(ROUGH_SOURCE)).toBe(false);
  });
});

describe('RoughOverlay und Schriften', () => {
  it('zeichnet neu, wenn eine Schrift nachgeladen ist', async () => {
    const fonts = new EventTarget();
    Object.defineProperty(document, 'fonts', { value: fonts, configurable: true });
    const passes = () => performance.getEntriesByName('ab-rough').length;
    const host = mount('');
    act(() =>
      createRoot(host).render(
        <>
          <div style={{ border: '1px solid black' }} />
          <RoughOverlay enabled seedKey="schrift" />
        </>,
      ),
    );
    const before = passes();
    fonts.dispatchEvent(new Event('loadingdone'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(passes()).toBe(before + 1);
    Reflect.deleteProperty(document, 'fonts');
  });
});

describe('roughSettled', () => {
  it('löst erst auf, wenn alle Durchgänge fertig sind', async () => {
    vi.useFakeTimers();
    const done = beginRough();
    let settled = false;
    void roughSettled().then(() => (settled = true));
    await vi.advanceTimersByTimeAsync(100);
    expect(settled).toBe(false);
    done();
    await vi.advanceTimersByTimeAsync(100);
    expect(settled).toBe(true);
    vi.useRealTimers();
  });
});
