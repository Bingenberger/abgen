import type { Capabilities } from '../backend/types.js';
import { commandById } from './commands.js';

/**
 * ☰-Menü der Kopfzeile: nur Befehle, die keinen anderen sichtbaren Platz
 * haben. Alle Befehle bleiben außerdem über Tastenkürzel erreichbar.
 */
export const MAIN_MENU: readonly (readonly string[])[] = [
  ['file.save', 'file.export', 'file.revisions', 'file.template'],
  ['file.print', 'file.board'],
  ['edit.cut', 'edit.copy', 'edit.paste', 'edit.selectAll'],
  ['help.shortcuts'],
];

/** Abweichende Beschriftung im Menü. */
export const MENU_LABEL: Readonly<Record<string, string>> = {
  'help.shortcuts': 'Tastenkürzel und Hilfe',
};

/**
 * Wo die übrigen Befehle sichtbar stehen – Grundlage des Abdeckungstests, damit
 * beim Aufräumen keine Funktion verschwindet.
 */
export const VISIBLE_ELSEWHERE: Readonly<Record<string, string>> = {
  'file.pageSetup': 'Seiten → Blatt',
  'file.frame': 'Seiten → Blatt',
  'file.handDrawn': 'Kopfzeile (Stift)',
  'file.printDialog': 'Kopfzeile (Drucken)',
  'file.share': 'Kopfzeile (Teilen)',
  'file.close': 'Kopfzeile (Logo)',
  'insert.library': 'Federmäppchen (Üben)',
  'insert.wordlists': 'Federmäppchen (Üben)',
  'edit.syllables': 'Kopfzeile (Prüfen)',
  'edit.undo': 'Kopfzeile',
  'edit.redo': 'Kopfzeile',
  'edit.duplicate': 'Karte am Feld',
  'edit.delete': 'Karte am Feld',
  'edit.deselect': 'Rechtsklick',
  'edit.lock': 'Karte am Feld',
  'edit.writeText': 'Rechtsklick',
  'insert.text': 'Federmäppchen (Schreiben)',
  'insert.bubble': 'Federmäppchen (Schreiben)',
  'insert.linedText': 'Federmäppchen (Schreiben)',
  'insert.grid': 'Federmäppchen (Schreiben)',
  'insert.table': 'Federmäppchen (Gestalten)',
  'insert.shape': 'Federmäppchen (Gestalten)',
  'insert.task': 'Federmäppchen (Üben)',
  'insert.numbering': 'Federmäppchen (Üben)',
  'task.reroll': 'Karte am Feld (Aufgabe)',
  'task.rerollSheet': 'Kopfzeile (Würfel)',
  'insert.page': 'Seiten',
  'insert.removePage': 'Seiten',
  'arrange.front': 'Rechtsklick',
  'arrange.forward': 'Karte am Feld',
  'arrange.backward': 'Karte am Feld',
  'arrange.back': 'Rechtsklick',
  'arrange.group': 'Karte am Feld (mehrere Felder)',
  'arrange.ungroup': 'Karte am Feld (mehrere Felder)',
  'align.left': 'Karte am Feld (mehrere Felder)',
  'align.hcenter': 'Karte am Feld (mehrere Felder)',
  'align.right': 'Karte am Feld (mehrere Felder)',
  'align.top': 'Karte am Feld (mehrere Felder)',
  'align.vcenter': 'Karte am Feld (mehrere Felder)',
  'align.bottom': 'Karte am Feld (mehrere Felder)',
  'align.distributeX': 'Karte am Feld (mehrere Felder)',
  'align.distributeY': 'Karte am Feld (mehrere Felder)',
  'align.matchWidth': 'Rechtsklick',
  'align.matchHeight': 'Rechtsklick',
  'align.matchBoth': 'Karte am Feld (mehrere Felder)',
  'view.zoomIn': 'Ecke unten rechts',
  'view.zoomOut': 'Ecke unten rechts',
  'view.zoom100': 'Ecke unten rechts (Zoomwert antippen)',
  'view.fitPage': 'Ecke unten rechts',
  'view.toggleSnap': 'Ecke unten links',
  'view.toggleLineatureSnap': 'Ecke unten links',
  'view.toggleGrid': 'Ecke unten links',
  'view.toggleGuides': 'Ecke unten links',
};

/** Das ☰-Menü ohne Befehle, die es in dieser Fassung nicht gibt. */
export function availableMenu(capabilities: Capabilities): string[][] {
  return MAIN_MENU.map((ids) =>
    ids.filter((id) => {
      const needed = commandById(id)?.requires;
      return !needed || capabilities[needed];
    }),
  ).filter((ids) => ids.length > 0);
}
