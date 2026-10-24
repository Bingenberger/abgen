import { beforeEach, describe, expect, it } from 'vitest';
import type { Cell } from '@abgen/model';
import {
  clearGenerators,
  generatorVersion,
  getGenerator,
  registerGenerator,
  registeredKinds,
  requireGenerator,
  type TaskGenerator,
} from './index.js';

const dummy: TaskGenerator = {
  kind: 'numberWall',
  version: '1.0.0',
  generate: (): Cell[] => [{ slot: 'r0c0', value: 1, role: 'given' }],
  validate: () => [],
};

describe('Generator-Registry', () => {
  beforeEach(() => clearGenerators());

  it('registriert und findet Generatoren', () => {
    registerGenerator(dummy);
    expect(getGenerator('numberWall')).toBe(dummy);
    expect(registeredKinds()).toEqual(['numberWall']);
    expect(generatorVersion(dummy)).toBe('numberWall@1.0.0');
  });

  it('verhindert doppelte Registrierung', () => {
    registerGenerator(dummy);
    expect(() => registerGenerator(dummy)).toThrow(/bereits ein Generator/);
  });

  it('meldet fehlende Generatoren verständlich', () => {
    expect(getGenerator('clock')).toBeUndefined();
    expect(() => requireGenerator('clock')).toThrow(/noch keinen Generator/);
  });
});
