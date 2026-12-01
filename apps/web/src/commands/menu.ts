import type { CommandGroup } from './commands.js';

/** Gruppen im ☰-Menü der Kopfzeile. „Einfügen“ steckt im Federmäppchen. */
export const MAIN_MENU_GROUPS: CommandGroup[] = [
  'datei',
  'bearbeiten',
  'anordnen',
  'ausrichten',
  'ansicht',
  'hilfe',
];

/** Einfügen-Befehle, die das Seiten-Panel anbietet. */
export const PAGES_PANEL_COMMANDS: readonly string[] = ['insert.page', 'insert.removePage'];
