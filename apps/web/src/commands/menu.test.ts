import { describe, expect, it } from 'vitest';
import { COMMANDS, commandById } from './commands.js';
import type { Capabilities } from '../backend/types.js';
import { availableMenu, MAIN_MENU, VISIBLE_ELSEWHERE } from './menu.js';

describe('☰-Menü', () => {
  it('das ☰-Menü enthält nur seine elf Befehle', () => {
    expect(MAIN_MENU.flat()).toEqual([
      'file.save',
      'file.export',
      'file.revisions',
      'file.template',
      'file.print',
      'file.board',
      'edit.cut',
      'edit.copy',
      'edit.paste',
      'edit.selectAll',
      'help.shortcuts',
    ]);
  });

  it('jeder Befehl steht im Menü oder an einem genannten Platz', () => {
    for (const command of COMMANDS)
      expect(
        MAIN_MENU.flat().includes(command.id) || command.id in VISIBLE_ELSEWHERE,
        command.id,
      ).toBe(true);
  });

  it('kein Befehl steht doppelt im Menü und an anderem Platz', () => {
    for (const id of MAIN_MENU.flat()) expect(VISIBLE_ELSEWHERE, id).not.toHaveProperty(id);
  });

  it('was „Rechtsklick“ als Platz nennt, steht im Rechtsklick-Menü', () => {
    for (const [id, place] of Object.entries(VISIBLE_ELSEWHERE))
      if (place.startsWith('Rechtsklick')) expect(commandById(id)?.context, id).toBe(true);
  });

  it('nennt nur Befehle, die es gibt', () => {
    for (const id of [...MAIN_MENU.flat(), ...Object.keys(VISIBLE_ELSEWHERE)])
      expect(commandById(id), id).toBeDefined();
  });
});

describe('☰-Menü je Fassung', () => {
  const all: Capabilities = {
    accounts: true,
    share: true,
    schoolLibrary: true,
    collaboration: true,
    phoneUpload: true,
    revisions: true,
    schoolGallery: true,
    pdfService: true,
    localBackup: false,
    directImageSearch: false,
  };
  const html: Capabilities = {
    accounts: false,
    share: false,
    schoolLibrary: false,
    collaboration: false,
    phoneUpload: false,
    revisions: false,
    schoolGallery: false,
    pdfService: false,
    localBackup: true,
    directImageSearch: true,
  };

  it('zeigt in der Server-Fassung alles', () => {
    expect(availableMenu(all)).toEqual(MAIN_MENU);
  });

  it('lässt in der HTML-Fassung die Fassungen weg, sonst bleibt alles', () => {
    const ids = availableMenu(html).flat();
    expect(ids).not.toContain('file.revisions');
    expect(ids).toEqual(MAIN_MENU.flat().filter((id) => id !== 'file.revisions'));
  });
});
