/**
 * Offene Durchgänge des handgezeichneten Stils. Die Druckansicht meldet sich
 * erst „fertig“, wenn keiner mehr aussteht – sonst druckt der PDF-Dienst
 * glatte oder falsch liegende Linien.
 */
let pending = 0;
let waiters: (() => void)[] = [];

/** Meldet einen Durchgang an; die Rückgabe meldet ihn ab (mehrfach unschädlich). */
export function beginRough(): () => void {
  pending += 1;
  let done = false;
  return () => {
    if (done) return;
    done = true;
    pending -= 1;
    if (pending === 0) {
      const ready = waiters;
      waiters = [];
      for (const resolve of ready) resolve();
    }
  };
}

const nextFrame = () =>
  new Promise<void>((resolve) => {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => resolve());
    else setTimeout(resolve, 16);
  });

/** Löst auf, wenn zwei Frames lang kein Durchgang aussteht. */
export async function roughSettled(): Promise<void> {
  for (;;) {
    if (pending > 0) await new Promise<void>((resolve) => waiters.push(resolve));
    await nextFrame();
    await nextFrame();
    if (pending === 0) return;
  }
}
