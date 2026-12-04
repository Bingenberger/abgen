/**
 * Drucken im Browser (HTML-Fassung ohne PDF-Dienst): Die Blätter kommen in einen eigenen
 * Bereich der Seite, alles andere wird für den Druck ausgeblendet, dann öffnet der
 * Druckdialog des Browsers. Ein PDF entsteht dort über „Als PDF speichern“.
 */
import type { WorksheetDocument } from '@abgen/model';
import { PRINT_CSS } from '@abgen/render';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { PrintOptions } from '../api/types.js';
import { PrintSheets } from '../views/PrintView.js';

const ROOT_ID = 'print-root';

/** Nur beim Drucken sichtbar; auf dem Bildschirm bleibt der Editor stehen. */
const PAGE_CSS = `
@media screen {
  #${ROOT_ID} { display: none; }
}
@media print {
  body > :not(#${ROOT_ID}) { display: none !important; }
}
${PRINT_CSS}`;

const IMAGE_WAIT_MS = 5000;

/** Warten, bis alle Bilder im Druckbereich geladen sind (oder es nicht schaffen). */
function imagesLoaded(root: HTMLElement): Promise<void> {
  const pending = [...root.querySelectorAll('img')].filter((image) => !image.complete);
  if (!pending.length) return Promise.resolve();
  const loads = pending.map(
    (image) =>
      new Promise<void>((resolve) => {
        image.addEventListener('load', () => resolve(), { once: true });
        image.addEventListener('error', () => resolve(), { once: true });
      }),
  );
  return Promise.race([
    Promise.all(loads).then(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, IMAGE_WAIT_MS)),
  ]);
}

const nextFrame = () =>
  new Promise<void>((resolve) =>
    typeof requestAnimationFrame === 'function'
      ? requestAnimationFrame(() => resolve())
      : setTimeout(resolve, 0),
  );

export async function printInPage(
  document_: WorksheetDocument,
  options: PrintOptions,
): Promise<void> {
  document.getElementById(ROOT_ID)?.remove();
  const style = document.createElement('style');
  style.dataset.abgen = 'browser-print';
  style.textContent = PAGE_CSS;
  document.head.append(style);
  const container = document.createElement('div');
  container.id = ROOT_ID;
  document.body.append(container);
  const root = createRoot(container);
  const title = document.title;

  const cleanup = () => {
    root.unmount();
    container.remove();
    style.remove();
    document.title = title;
  };

  try {
    flushSync(() =>
      root.render(
        <PrintSheets
          document={document_}
          mode={options.mode}
          variants={options.variants}
          jobSeed={options.reroll ? (options.jobSeed ?? 1) : 0}
          bleed={options.bleed && !options.twoUp}
          {...(options.level ? { level: options.level } : {})}
          stars={options.stars !== false}
          {...(options.twoUp ? { twoUp: options.twoUp } : {})}
        />,
      ),
    );
    await (document as Document & { fonts?: FontFaceSet }).fonts?.ready;
    await imagesLoaded(container);
    await nextFrame();
  } catch (cause) {
    cleanup();
    throw cause;
  }

  // Der Dateiname beim „Als PDF speichern“ kommt aus dem Titel.
  document.title = document_.meta.title || title;
  await new Promise<void>((resolve) => {
    window.addEventListener(
      'afterprint',
      () => {
        cleanup();
        resolve();
      },
      { once: true },
    );
    window.print();
  });
}
