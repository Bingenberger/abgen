/**
 * Nach `vite build --mode html`: Größe prüfen (höchstens 20 MB) und die Datei zusätzlich als
 * `abgen.html` zum Herunterladen ablegen.
 */
import { copyFile, readdir, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const MAX_BYTES = 20 * 1024 * 1024;
const dir = fileURLToPath(new URL('../dist-html/', import.meta.url));

const files = await readdir(dir);
const extra = files.filter((name) => name !== 'index.html' && name !== 'abgen.html');
if (extra.length > 0) {
  console.error(`Die HTML-Fassung ist nicht eine einzige Datei: ${extra.join(', ')}`);
  process.exit(1);
}
const { size } = await stat(`${dir}index.html`);
const mb = (size / 1024 / 1024).toFixed(1);
if (size > MAX_BYTES) {
  console.error(`abgen.html ist ${mb} MB groß – erlaubt sind höchstens 20 MB.`);
  process.exit(1);
}
await copyFile(`${dir}index.html`, `${dir}abgen.html`);
console.info(`abgen.html: ${mb} MB`);
