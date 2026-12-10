// Vor dem Hochladen: konfig.json vollständig? Gibt das rsync-Ziel aus oder bricht mit Meldung ab.
// Aufruf: node konfig-pruefen.mjs <konfig.json>
import { fileURLToPath } from 'node:url';
import { ladeKonfig, offenePlatzhalter } from './rechtliches.mjs';

export function zielAusKonfig(konfig) {
  const offen = offenePlatzhalter(konfig);
  if (offen.length) throw new Error(`Platzhalter offen in konfig.json: ${offen.join(', ')}`);
  const ziel = konfig.hochladen?.ziel;
  if (!ziel)
    throw new Error('hochladen.ziel fehlt in konfig.json, z. B. "nutzer@server:/var/www/abgen/"');
  if (!ziel.endsWith('/'))
    throw new Error('hochladen.ziel muss mit / enden, sonst legt rsync einen Unterordner an');
  return ziel;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    console.info(zielAusKonfig(ladeKonfig(process.argv[2])));
  } catch (fehler) {
    console.error(fehler.message);
    process.exit(1);
  }
}
