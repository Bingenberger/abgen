/// <reference lib="webworker" />
/**
 * Web Worker für die Rechtschreibprüfung: Der Aufbau des Wörterbuchs dauert
 * Sekunden und liefe sonst auf dem Hauptthread (die Seite fröre ein).
 */
import { createSpellEngine, type SpellRequest } from './spellEngine.js';

const scope = self as unknown as DedicatedWorkerGlobalScope;
const handle = createSpellEngine((reply) => scope.postMessage(reply));
scope.onmessage = (event: MessageEvent<SpellRequest>) => handle(event.data);
