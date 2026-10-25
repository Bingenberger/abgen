/**
 * Kopiert die Datendateien des Sprachpakets neben das kompilierte JavaScript.
 * TypeScript übernimmt nur `.ts`-Dateien; der Testkorpus (Phase 5.1) und die
 * Wortliste der Bibliothek (Phase 8.3) müssen mit.
 */
import { cp, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../packages/text/src/corpus', import.meta.url));
const target = fileURLToPath(new URL('../packages/text/dist/corpus', import.meta.url));

await mkdir(target, { recursive: true });
await cp(source, target, { recursive: true });
