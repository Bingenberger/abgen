import { afterEach, expect, it, vi } from 'vitest';
import { exampleDocument, type WorksheetDocument } from '@abgen/model';
import { printInPage } from './printInPage.js';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

function twoPages(): WorksheetDocument {
  const document_ = exampleDocument();
  const page = document_.pages[0]!;
  return { ...document_, pages: [page, { ...page, id: `${page.id}-2` }] };
}

afterEach(() => {
  vi.restoreAllMocks();
  document.getElementById('print-root')?.remove();
});

it('druckt Arbeits- und Lösungsblatt beider Seiten im Fenster und räumt danach auf', async () => {
  let pagesAtPrint = 0;
  const print = vi.spyOn(window, 'print').mockImplementation(() => {
    pagesAtPrint = document.querySelectorAll('#print-root .ab-sheet').length;
    window.dispatchEvent(new Event('afterprint'));
  });

  await printInPage(twoPages(), { mode: 'both', variants: 1, reroll: false, bleed: false });

  expect(print).toHaveBeenCalledTimes(1);
  expect(pagesAtPrint).toBe(4);
  expect(document.getElementById('print-root')).toBeNull();
  expect(document.querySelector('style[data-abgen="browser-print"]')).toBeNull();
});

it('blendet beim Drucken alles außer den Blättern aus und setzt das Seitenformat', async () => {
  let css = '';
  vi.spyOn(window, 'print').mockImplementation(() => {
    css = [...document.querySelectorAll('style')].map((style) => style.textContent).join('\n');
    window.dispatchEvent(new Event('afterprint'));
  });

  await printInPage(exampleDocument(), {
    mode: 'worksheet',
    variants: 1,
    reroll: false,
    bleed: false,
  });

  expect(css).toContain('body > :not(#print-root)');
  expect(css).toMatch(/@page\s*{\s*size: 210mm 297mm/);
});
