import { describe, expect, it } from 'vitest';
import {
  COMMAND_GROUP_LABEL,
  COMMANDS,
  commandById,
  commandsByGroup,
  contextMenuCommands,
  readCommandContext,
} from './commands.js';
import { formatShortcut, parseShortcut } from './shortcuts.js';
import { useEditorStore } from '../state/editorStore.js';

const EDITING_GROUPS = ['bearbeiten', 'anordnen', 'ausrichten'] as const;

describe('Befehlsliste', () => {
  it('hat eindeutige IDs', () => {
    const ids = COMMANDS.map((command) => command.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('nennt jede Gruppe auf Deutsch', () => {
    for (const command of COMMANDS) {
      expect(COMMAND_GROUP_LABEL[command.group], command.id).toBeTruthy();
    }
  });

  it('erreicht jeden Bearbeitungsbefehl per Tastatur und Kontextmenü (Phase 1.4)', () => {
    const inContext = new Set(contextMenuCommands().map((command) => command.id));
    for (const group of EDITING_GROUPS) {
      for (const command of commandsByGroup(group)) {
        expect(command.shortcut, `${command.id} braucht ein Kürzel`).toBeTruthy();
        if (command.id === 'edit.undo' || command.id === 'edit.redo') continue;
        if (command.id === 'edit.selectAll' || command.id === 'edit.deselect') continue;
        expect(inContext.has(command.id), `${command.id} fehlt im Kontextmenü`).toBe(true);
      }
    }
  });

  it('belegt kein Kürzel doppelt', () => {
    const seen = new Map<string, string>();
    for (const command of COMMANDS) {
      for (const shortcut of [command.shortcut, ...(command.aliases ?? [])]) {
        if (!shortcut) continue;
        const parsed = parseShortcut(shortcut);
        const key = `${parsed.mod}-${parsed.shift}-${parsed.alt}-${parsed.key}`;
        expect(seen.get(key), `${shortcut} doppelt: ${seen.get(key)} und ${command.id}`).toBe(
          undefined,
        );
        seen.set(key, command.id);
      }
    }
  });

  it('zeigt die Kürzel auf Deutsch an', () => {
    expect(formatShortcut(commandById('edit.duplicate')!.shortcut!, false)).toBe('Strg+D');
    expect(formatShortcut(commandById('edit.delete')!.shortcut!, false)).toBe('Entf');
  });

  it('sperrt Befehle ohne Auswahl', () => {
    const context = { ...readCommandContext(), selectionCount: 0, clipboard: 0 };
    expect(commandById('edit.delete')!.enabled(context)).toBe(false);
    expect(commandById('align.left')!.enabled(context)).toBe(false);
    expect(commandById('insert.text')!.enabled(context)).toBe(true);
    expect(commandById('insert.shape')!.enabled(context)).toBe(true);
  });

  it('gibt Befehle frei, sobald genug ausgewählt ist', () => {
    const context = { ...readCommandContext(), selectionCount: 3, clipboard: 1 };
    expect(commandById('align.left')!.enabled(context)).toBe(true);
    expect(commandById('align.distributeX')!.enabled(context)).toBe(true);
    expect(commandById('arrange.group')!.enabled(context)).toBe(true);
    expect(commandById('edit.paste')!.enabled(context)).toBe(true);
  });

  it('schaltet den handgezeichneten Stil ein und wieder aus', () => {
    const command = commandById('file.handDrawn')!;
    const handDrawn = () => useEditorStore.getState().document.setup.handDrawn;
    const before = handDrawn();
    command.run(readCommandContext());
    expect(handDrawn()).toBe(!before);
    command.run(readCommandContext());
    expect(handDrawn()).toBe(before);
  });
});
