import { describe, expect, it } from 'vitest';
import {
  applyMove,
  applyResize,
  arrowStep,
  constrainToAxis,
  dominantAxis,
  handlePosition,
  MIN_ITEM_SIZE,
  pointerAngle,
  rotateHandlePosition,
  rotationFromPointer,
  rotateVector,
} from './transform.js';

const rect = { x: 20, y: 30, width: 40, height: 20 };

describe('Verschieben', () => {
  it('addiert die Zeigerbewegung und rundet auf 0,1 mm', () => {
    expect(applyMove(rect, { x: 1.25, y: -0.04 })).toEqual({
      x: 21.3,
      y: 30,
      width: 40,
      height: 20,
    });
  });

  it('beschränkt auf eine Achse', () => {
    expect(constrainToAxis({ x: 3, y: 5 }, 'x')).toEqual({ x: 3, y: 0 });
    expect(constrainToAxis({ x: 3, y: 5 }, null)).toEqual({ x: 3, y: 5 });
    expect(dominantAxis({ x: 3, y: 5 })).toBe('y');
  });

  it('nutzt 1 mm bzw. 5 mm für die Pfeiltasten', () => {
    expect(arrowStep(false)).toBe(1);
    expect(arrowStep(true)).toBe(5);
  });
});

describe('Skalieren', () => {
  it('zieht die rechte Kante und lässt die linke stehen', () => {
    expect(applyResize(rect, 'e', { x: 10, y: 0 })).toEqual({
      x: 20,
      y: 30,
      width: 50,
      height: 20,
    });
  });

  it('zieht die linke Kante und lässt die rechte stehen', () => {
    const result = applyResize(rect, 'w', { x: -10, y: 0 });
    expect(result).toEqual({ x: 10, y: 30, width: 50, height: 20 });
    expect(result.x + result.width).toBe(rect.x + rect.width);
  });

  it('skaliert über die Ecke in beide Richtungen', () => {
    expect(applyResize(rect, 'se', { x: 5, y: 5 })).toEqual({
      x: 20,
      y: 30,
      width: 45,
      height: 25,
    });
  });

  it('hält das Seitenverhältnis mit Umschalt', () => {
    const result = applyResize(rect, 'se', { x: 20, y: 0 }, 0, { keepAspect: true });
    expect(result.width / result.height).toBeCloseTo(rect.width / rect.height, 3);
    expect(result.width).toBe(60);
  });

  it('skaliert mit Strg symmetrisch um die Mitte', () => {
    const result = applyResize(rect, 'e', { x: 5, y: 0 }, 0, { fromCenter: true });
    expect(result).toEqual({ x: 15, y: 30, width: 50, height: 20 });
  });

  it('unterschreitet die Mindestgröße nicht', () => {
    const result = applyResize(rect, 'e', { x: -100, y: 0 });
    expect(result.width).toBe(MIN_ITEM_SIZE);
  });

  it('hält bei gedrehten Feldern die gegenüberliegende Ecke fest', () => {
    const rotation = 90;
    const before = handlePosition(rect, 'nw', rotation);
    const result = applyResize(rect, 'se', { x: 0, y: 10 }, rotation);
    // Bei 90° wirkt eine Bewegung nach unten auf die lokale Breite.
    expect(result.width).toBeCloseTo(50, 1);
    expect(result.height).toBeCloseTo(20, 1);
    const after = handlePosition(result, 'nw', rotation);
    expect(after.x).toBeCloseTo(before.x, 1);
    expect(after.y).toBeCloseTo(before.y, 1);
  });

  it('dreht Vektoren in die lokalen Achsen', () => {
    const rotated = rotateVector({ x: 1, y: 0 }, 90);
    expect(rotated.x).toBeCloseTo(0, 6);
    expect(rotated.y).toBeCloseTo(1, 6);
  });
});

describe('Drehen', () => {
  it('misst den Zeigerwinkel ab der Senkrechten', () => {
    expect(pointerAngle({ x: 0, y: 0 }, { x: 0, y: -10 })).toBeCloseTo(0, 6);
    expect(pointerAngle({ x: 0, y: 0 }, { x: 10, y: 0 })).toBeCloseTo(90, 6);
  });

  it('rechnet die Drehung relativ zum Greifpunkt', () => {
    const center = { x: 0, y: 0 };
    const start = pointerAngle(center, { x: 0, y: -10 });
    expect(rotationFromPointer(center, { x: 10, y: 0 }, start, 30)).toBeCloseTo(120, 6);
  });

  it('setzt den Dreh-Griff über die Oberkante', () => {
    expect(rotateHandlePosition(rect, 0, 8)).toEqual({ x: 40, y: 22 });
  });
});

describe('Anfasser', () => {
  it('liegt an den Ecken und Kantenmitten', () => {
    expect(handlePosition(rect, 'nw')).toEqual({ x: 20, y: 30 });
    expect(handlePosition(rect, 'se')).toEqual({ x: 60, y: 50 });
    expect(handlePosition(rect, 'n')).toEqual({ x: 40, y: 30 });
    expect(handlePosition(rect, 'w')).toEqual({ x: 20, y: 40 });
  });

  it('folgt der Drehung des Feldes', () => {
    const handle = handlePosition(rect, 'nw', 180);
    expect(handle.x).toBeCloseTo(60, 6);
    expect(handle.y).toBeCloseTo(50, 6);
  });
});
