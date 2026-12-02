import { useEffect, useState } from 'react';
import { roughSettled as renderRoughSettled } from '@abgen/render';

export interface PrintReadyMarkerProps {
  /** Austauschbar für Tests. */
  fontsReady?: () => Promise<unknown>;
  roughSettled?: () => Promise<void>;
}

/**
 * Marke für den PDF-Dienst: erscheint erst, wenn Schriften geladen und die
 * krummen Linien des handgezeichneten Stils gezeichnet sind.
 */
export function PrintReadyMarker({
  fontsReady = () => window.document.fonts?.ready ?? Promise.resolve(),
  roughSettled = renderRoughSettled,
}: PrintReadyMarkerProps) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    void (async () => {
      await fontsReady();
      await roughSettled();
      if (active) setReady(true);
    })();
    return () => {
      active = false;
    };
    // Nur beim ersten Zeichnen.
  }, []);
  return ready ? <span data-print-ready="true" hidden /> : null;
}
