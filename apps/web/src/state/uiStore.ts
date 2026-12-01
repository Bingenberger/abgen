import { create } from 'zustand';
import type { ThemeId } from '../palette/palette.js';

/** Zustand der Bedienoberfläche des Editors (keine Dokumentdaten). */
export interface UiState {
  /** Offenes Thema im Federmäppchen. */
  tray: ThemeId | null;
  openTray(id: ThemeId | null): void;
  /** Seitenleiste „Alle Einstellungen“. */
  settingsOpen: boolean;
  setSettingsOpen(open: boolean): void;
  /** Seiten-Panel angeheftet. */
  pagesPinned: boolean;
  setPagesPinned(pinned: boolean): void;
  /** Prüfliste (Rechtschreibung im ganzen Blatt). */
  spellOpen: boolean;
  setSpellOpen(open: boolean): void;
}

const STORAGE_KEY = 'abgen.ui';

function readPinned(): boolean {
  try {
    return (
      (JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as { pagesPinned?: boolean })
        .pagesPinned === true
    );
  } catch {
    return false;
  }
}

export const useUiStore = create<UiState>((set) => ({
  tray: null,
  openTray: (tray) => set({ tray }),
  settingsOpen: false,
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  pagesPinned: readPinned(),
  setPagesPinned: (pagesPinned) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ pagesPinned }));
    } catch {
      // Privater Modus: nur für diese Sitzung.
    }
    set({ pagesPinned });
  },
  spellOpen: false,
  setSpellOpen: (spellOpen) => set({ spellOpen }),
}));
