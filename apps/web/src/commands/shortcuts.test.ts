import { describe, expect, it } from 'vitest';
import { formatShortcut, matchesShortcut, parseShortcut } from './shortcuts.js';

const event = (overrides: Partial<Parameters<typeof matchesShortcut>[0]> = {}) => ({
  key: 'z',
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  ...overrides,
});

describe('parseShortcut', () => {
  it('liest Modifikatoren und Taste', () => {
    expect(parseShortcut('Mod+Shift+Z')).toEqual({ mod: true, shift: true, alt: false, key: 'z' });
  });

  it('versteht das Plus als Taste', () => {
    expect(parseShortcut('+')).toMatchObject({ mod: false, key: '+' });
    expect(parseShortcut('Mod++')).toMatchObject({ mod: true, key: '+' });
  });
});

describe('matchesShortcut', () => {
  it('erkennt Strg-Kürzel unter Linux und Windows', () => {
    expect(matchesShortcut(event({ ctrlKey: true }), 'Mod+Z', false)).toBe(true);
    expect(matchesShortcut(event({ metaKey: true }), 'Mod+Z', false)).toBe(false);
  });

  it('erkennt Cmd-Kürzel auf Apple-Geräten', () => {
    expect(matchesShortcut(event({ metaKey: true }), 'Mod+Z', true)).toBe(true);
    expect(matchesShortcut(event({ ctrlKey: true }), 'Mod+Z', true)).toBe(false);
  });

  it('unterscheidet Umschalt', () => {
    expect(matchesShortcut(event({ ctrlKey: true, shiftKey: true }), 'Mod+Shift+Z', false)).toBe(
      true,
    );
    expect(matchesShortcut(event({ ctrlKey: true }), 'Mod+Shift+Z', false)).toBe(false);
  });

  it('ignoriert Umschalt bei Zeichen, die sie brauchen', () => {
    expect(matchesShortcut(event({ key: '+', shiftKey: true }), '+', false)).toBe(true);
    expect(matchesShortcut(event({ key: '+' }), '+', false)).toBe(true);
  });

  it('nimmt verschiedene Belegungen für Plus und Minus', () => {
    expect(matchesShortcut(event({ key: '=', ctrlKey: true }), 'Mod++', false)).toBe(true);
    expect(matchesShortcut(event({ key: '-', ctrlKey: true }), 'Mod+-', false)).toBe(true);
  });

  it('erkennt Funktions- und Pfeiltasten', () => {
    expect(matchesShortcut(event({ key: 'F1' }), 'F1', false)).toBe(true);
    expect(
      matchesShortcut(
        event({ key: 'ArrowUp', ctrlKey: true, shiftKey: true }),
        'Mod+Shift+ArrowUp',
        false,
      ),
    ).toBe(true);
  });
});

describe('formatShortcut', () => {
  it('schreibt die Tasten auf Deutsch', () => {
    expect(formatShortcut('Mod+Shift+Z', false)).toBe('Strg+Umschalt+Z');
    expect(formatShortcut('Delete', false)).toBe('Entf');
    expect(formatShortcut('Mod+Shift+ArrowUp', false)).toBe('Strg+Umschalt+↑');
  });

  it('nutzt Apple-Symbole auf dem Mac', () => {
    expect(formatShortcut('Mod+Shift+Z', true)).toBe('⌘⇧Z');
  });
});
