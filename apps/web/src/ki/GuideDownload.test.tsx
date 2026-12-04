import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

const saved = vi.hoisted(() => [] as { blob: Blob; fileName: string }[]);
vi.mock('../api/client.js', () => ({
  saveBlob: (file: { blob: Blob; fileName: string }) => saved.push(file),
}));

import { GuideDownload } from './GuideDownload.js';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

it('lädt die Anleitung als Markdown-Datei herunter', async () => {
  const container = document.createElement('div');
  const root = createRoot(container);
  await act(async () => root.render(<GuideDownload />));
  const button = container.querySelector('button')!;
  expect(button.textContent).toBe('Anleitung herunterladen');
  await act(async () => button.click());
  await vi.waitFor(() => expect(saved).toHaveLength(1));
  expect(saved[0]!.fileName).toBe('abgen-ki-anleitung.md');
  expect(saved[0]!.blob.type).toBe('text/markdown;charset=utf-8');
  const text = await saved[0]!.blob.text();
  expect(text.startsWith('# abgen: Arbeitsblätter als `.ablatt` bauen')).toBe(true);
  expect(text).toContain('## Teil 2: Nachschlagen');
});
