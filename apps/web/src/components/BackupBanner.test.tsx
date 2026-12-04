import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import type { BackupAccess, BackupDue } from '../backend/types.js';
import { BackupBanner } from './BackupBanner.js';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let cleanup: (() => Promise<void>) | null = null;
afterEach(async () => {
  await cleanup?.();
  cleanup = null;
});

async function show(backup: BackupAccess, onRestored = vi.fn()) {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(<BackupBanner backup={backup} onRestored={onRestored} />));
  cleanup = async () => {
    await act(async () => root.unmount());
    container.remove();
  };
  return container;
}

const access = (due: BackupDue): BackupAccess => ({
  write: vi.fn(async () => ({ blob: new Blob(['x']), fileName: 'abgen-sicherung-2026-12-04.zip' })),
  read: vi.fn(async () => ({ documents: 2, templates: 1, skipped: 0 })),
  due: vi.fn(async () => due),
});

it('sagt, wo die Blätter liegen, und bietet Sichern und Einlesen an', async () => {
  const view = await show(access(false));
  expect(view.textContent).toContain(
    'Deine Blätter liegen nur in diesem Browser. Sichere sie regelmäßig.',
  );
  expect(view.textContent).not.toContain('Letzte Sicherung vor über 14 Tagen.');
  const buttons = [...view.querySelectorAll('button')].map((button) => button.textContent);
  expect(buttons).toContain('Alle Blätter sichern');
  expect(view.querySelector('input[type="file"]')?.getAttribute('aria-label')).toBe(
    'Sicherung einlesen',
  );
});

it('erinnert, wenn die letzte Sicherung zu alt ist', async () => {
  const view = await show(access('stale'));
  expect(view.textContent).toContain('Letzte Sicherung vor über 14 Tagen.');
});

it('sagt ohne bisherige Sicherung nichts von einer alten Sicherung', async () => {
  const view = await show(access('never'));
  expect(view.textContent).toContain('Noch nicht gesichert.');
  expect(view.textContent).not.toContain('Letzte Sicherung');
});

it('sichert auf Knopfdruck', async () => {
  const backup = access('stale');
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
  const view = await show(backup);
  const button = [...view.querySelectorAll('button')].find(
    (entry) => entry.textContent === 'Alle Blätter sichern',
  )!;
  await act(async () => button.click());
  expect(backup.write).toHaveBeenCalledTimes(1);
  expect(view.textContent).not.toContain('Letzte Sicherung vor über 14 Tagen.');
});

it('liest eine Sicherung ein und meldet, was dazukam', async () => {
  const backup = access(false);
  const restored = vi.fn();
  const view = await show(backup, restored);
  const input = view.querySelector<HTMLInputElement>('input[type="file"]')!;
  const file = new File(['zip'], 'abgen-sicherung.zip');
  Object.defineProperty(input, 'files', { value: [file] });
  await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
  expect(backup.read).toHaveBeenCalledWith(file);
  expect(view.textContent).toContain('2 Blätter und 1 Vorlage eingelesen.');
  expect(restored).toHaveBeenCalled();
});
