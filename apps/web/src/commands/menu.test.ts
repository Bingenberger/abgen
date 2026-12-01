import { describe, expect, it } from 'vitest';
import { COMMANDS, commandsByGroup } from './commands.js';
import { MAIN_MENU_GROUPS, PAGES_PANEL_COMMANDS } from './menu.js';
import { entriesFor } from '../palette/palette.js';

describe('☰-Menü', () => {
  it('jeder Befehl außer „Einfügen“ steht im ☰-Menü', () => {
    for (const command of COMMANDS.filter((c) => c.group !== 'einfuegen'))
      expect(MAIN_MENU_GROUPS, command.id).toContain(command.group);
  });

  it('jeder Einfügen-Befehl ist im Federmäppchen oder im Seiten-Panel erreichbar', () => {
    const palette = (['schreiben', 'ueben', 'gestalten', 'bilder'] as const)
      .flatMap((theme) => entriesFor(theme))
      .map((e) => e.commandId);
    for (const command of commandsByGroup('einfuegen'))
      expect([...palette, ...PAGES_PANEL_COMMANDS], command.id).toContain(command.id);
  });
});
