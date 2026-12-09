import { describe, expect, it } from 'vitest';
import { glideStep, velocityOf } from './touchPan.js';

describe('Wischen mit dem Finger', () => {
  it('misst die Geschwindigkeit über die letzten 100 ms', () => {
    const samples = [
      { t: 0, x: 0, y: 500 }, // zu alt
      { t: 200, x: 0, y: 400 },
      { t: 250, x: 10, y: 300 },
      { t: 300, x: 20, y: 200 },
    ];
    expect(velocityOf(samples, 300)).toEqual({ x: 0.2, y: -2 });
  });

  it('gleitet nicht nach, wenn der Finger vor dem Loslassen still lag', () => {
    const samples = [
      { t: 0, x: 0, y: 0 },
      { t: 50, x: 0, y: 100 },
    ];
    expect(velocityOf(samples, 400)).toEqual({ x: 0, y: 0 });
    expect(velocityOf([], 10)).toEqual({ x: 0, y: 0 });
  });

  it('bremst ab und hält an', () => {
    const first = glideStep({ x: 0, y: 2 }, 16);
    expect(first.move.y).toBeCloseTo(32, 5);
    expect(first.velocity.y).toBeLessThan(2);
    expect(first.done).toBe(false);
    let state = { velocity: { x: 0, y: 2 }, done: false };
    let frames = 0;
    while (!state.done && frames < 1000) {
      state = glideStep(state.velocity, 16);
      frames += 1;
    }
    expect(state.done).toBe(true);
    expect(frames).toBeLessThan(200);
  });
});
