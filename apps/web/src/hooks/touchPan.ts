/** Rechnungen zum Scrollen mit dem Finger: Geschwindigkeit und Nachgleiten. */

export interface PanSample {
  /** Zeit in ms. */
  t: number;
  x: number;
  y: number;
}

/** Nur so junge Messpunkte zählen für die Geschwindigkeit beim Loslassen. */
const WINDOW_MS = 100;
/** Abbremsen je 16 ms (ein Bild bei 60 Hz). */
const FRICTION = 0.95;
/** Darunter steht die Ansicht (px/ms). */
const STOP_SPEED = 0.05;

/** Geschwindigkeit des Fingers in px/ms aus den Messpunkten der letzten 100 ms. */
export function velocityOf(samples: readonly PanSample[], now: number): { x: number; y: number } {
  const recent = samples.filter((sample) => sample.t >= now - WINDOW_MS);
  const first = recent[0];
  const last = recent.at(-1);
  if (!first || !last || last.t === first.t) return { x: 0, y: 0 };
  const dt = last.t - first.t;
  return { x: (last.x - first.x) / dt, y: (last.y - first.y) / dt };
}

/** Ein Schritt des Nachgleitens: Weg in px, gebremste Geschwindigkeit, fertig? */
export function glideStep(
  velocity: { x: number; y: number },
  dt: number,
): { move: { x: number; y: number }; velocity: { x: number; y: number }; done: boolean } {
  const move = { x: velocity.x * dt, y: velocity.y * dt };
  const factor = FRICTION ** (dt / 16);
  const next = { x: velocity.x * factor, y: velocity.y * factor };
  return { move, velocity: next, done: Math.hypot(next.x, next.y) < STOP_SPEED };
}
