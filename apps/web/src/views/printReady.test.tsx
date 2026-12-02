import { describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { PrintReadyMarker } from './printReady.js';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => (resolve = done));
  return { promise, resolve };
}

describe('Druckansicht meldet sich erst fertig, wenn alles gezeichnet ist', () => {
  it('wartet auf Schriften und krumme Linien', async () => {
    const fonts = deferred();
    const rough = deferred();
    const host = document.createElement('div');
    await act(async () =>
      createRoot(host).render(
        <PrintReadyMarker fontsReady={() => fonts.promise} roughSettled={() => rough.promise} />,
      ),
    );
    expect(host.querySelector('[data-print-ready]')).toBeNull();
    await act(async () => fonts.resolve());
    expect(host.querySelector('[data-print-ready]')).toBeNull();
    await act(async () => rough.resolve());
    expect(host.querySelector('[data-print-ready]')).not.toBeNull();
  });
});
