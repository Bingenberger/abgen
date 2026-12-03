/**
 * Kopiert die Datendateien des Sprachpakets neben das kompilierte JavaScript.
 * TypeScript übernimmt nur `.ts`-Dateien; der Testkorpus (Phase 5.1) und die
 * eingebauten Wortlisten und die Textbibliothek (Dezember 2026, nur `.json`) müssen mit.
 */
import { cp, mkdir, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const path = (name) => fileURLToPath(new URL(`../packages/text/${name}`, import.meta.url));

await mkdir(path('dist/corpus'), { recursive: true });
await cp(path('src/corpus'), path('dist/corpus'), { recursive: true });

await mkdir(path('dist/wordlists'), { recursive: true });
for (const name of await readdir(path('src/wordlists'))) {
  if (name.endsWith('.json'))
    await cp(path(`src/wordlists/${name}`), path(`dist/wordlists/${name}`));
}

await mkdir(path('dist/texts'), { recursive: true });
for (const name of await readdir(path('src/texts'))) {
  if (name.endsWith('.json')) await cp(path(`src/texts/${name}`), path(`dist/texts/${name}`));
}
