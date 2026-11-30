import { afterEach, describe, expect, it } from 'vitest';
import { canTakeFocus } from './textFocus.js';

afterEach(() => {
  document.body.innerHTML = '';
});

function add(html: string): HTMLElement {
  const host = document.createElement('div');
  host.innerHTML = html;
  document.body.append(host);
  return host.firstElementChild as HTMLElement;
}

describe('Fokus für ein neues Textfeld', () => {
  it('nimmt ihn, wenn nichts oder ein Knopf den Fokus hat', () => {
    expect(canTakeFocus(null)).toBe(true);
    expect(canTakeFocus(document.body)).toBe(true);
    expect(canTakeFocus(add('<button>Text</button>'))).toBe(true);
  });

  it('nimmt ihn nicht, wenn inzwischen in ein Eingabefeld geschrieben wird', () => {
    expect(canTakeFocus(add('<input aria-label="X in mm" />'))).toBe(false);
    expect(canTakeFocus(add('<select><option>a</option></select>'))).toBe(false);
    expect(canTakeFocus(add('<textarea></textarea>'))).toBe(false);
    expect(canTakeFocus(add('<div contenteditable="true"></div>'))).toBe(false);
  });
});
