import { describe, expect, it } from 'vitest';
import {
  alignItems,
  distributeItems,
  matchSize,
  moveInOrder,
  reorder,
  type Placed,
} from './arrange.js';

const items: Placed[] = [
  { id: 'a', rect: { x: 10, y: 10, width: 20, height: 10 } },
  { id: 'b', rect: { x: 40, y: 30, width: 30, height: 20 } },
  { id: 'c', rect: { x: 90, y: 60, width: 10, height: 30 } },
];

describe('Ausrichten', () => {
  it('richtet links an der Hülle aus', () => {
    expect(alignItems(items, 'left').map((item) => item.rect.x)).toEqual([10, 10, 10]);
  });

  it('richtet an der Mitte aus', () => {
    expect(alignItems(items, 'hcenter').map((item) => item.rect.x)).toEqual([45, 40, 50]);
  });

  it('richtet unten aus', () => {
    expect(alignItems(items, 'bottom').map((item) => item.rect.y)).toEqual([80, 70, 60]);
  });

  it('lässt ein einzelnes Feld unverändert', () => {
    expect(alignItems([items[0]!], 'right')).toEqual([items[0]]);
  });
});

describe('Verteilen', () => {
  const row: Placed[] = [
    { id: 'a', rect: { x: 0, y: 0, width: 10, height: 10 } },
    { id: 'b', rect: { x: 15, y: 0, width: 20, height: 10 } },
    { id: 'c', rect: { x: 100, y: 0, width: 10, height: 10 } },
  ];

  it('verteilt mit gleichen Lücken', () => {
    const result = distributeItems(row, 'x', 'gaps');
    expect(result.map((item) => item.rect.x)).toEqual([0, 45, 100]);
    // Lücken: 45 − 10 = 35 und 100 − 65 = 35
    expect(45 - 10).toBe(100 - (45 + 20));
  });

  it('verteilt mit gleichen Mittelabständen', () => {
    const result = distributeItems(row, 'x', 'centers');
    const centers = result.map((item) => item.rect.x + item.rect.width / 2);
    expect(centers[1]! - centers[0]!).toBeCloseTo(centers[2]! - centers[1]!, 6);
  });

  it('braucht mindestens drei Felder', () => {
    expect(distributeItems(row.slice(0, 2), 'x')).toEqual(row.slice(0, 2));
  });
});

describe('Größe angleichen', () => {
  it('übernimmt Breite und Höhe des Vorbilds', () => {
    const result = matchSize(items, 'both', 'b');
    expect(result.map((item) => [item.rect.width, item.rect.height])).toEqual([
      [30, 20],
      [30, 20],
      [30, 20],
    ]);
  });

  it('gleicht nur die Breite an', () => {
    const result = matchSize(items, 'width', 'a');
    expect(result.map((item) => item.rect.width)).toEqual([20, 20, 20]);
    expect(result.map((item) => item.rect.height)).toEqual([10, 20, 30]);
  });
});

describe('Ebenen', () => {
  const order = ['a', 'b', 'c', 'd'];

  it('schiebt nach vorne und nach hinten', () => {
    expect(reorder(order, ['b'], 'forward')).toEqual(['a', 'c', 'b', 'd']);
    expect(reorder(order, ['c'], 'backward')).toEqual(['a', 'c', 'b', 'd']);
  });

  it('schiebt ganz nach vorne und ganz nach hinten', () => {
    expect(reorder(order, ['a'], 'front')).toEqual(['b', 'c', 'd', 'a']);
    expect(reorder(order, ['d'], 'back')).toEqual(['d', 'a', 'b', 'c']);
  });

  it('behält die Reihenfolge innerhalb der Auswahl', () => {
    expect(reorder(order, ['a', 'b'], 'front')).toEqual(['c', 'd', 'a', 'b']);
    expect(reorder(order, ['a', 'b'], 'forward')).toEqual(['c', 'a', 'b', 'd']);
  });

  it('stößt am Rand nicht an', () => {
    expect(reorder(order, ['d'], 'forward')).toEqual(order);
    expect(reorder(order, ['a'], 'backward')).toEqual(order);
  });

  it('verschiebt Einträge der Ebenenliste', () => {
    expect(moveInOrder(order, 'a', 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveInOrder(order, 'd', 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(moveInOrder(order, 'x', 0)).toEqual(order);
  });
});
