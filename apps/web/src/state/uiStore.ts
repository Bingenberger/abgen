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
  /** Gewählter Reiter im Seiten-Panel. */
  pagesTab: 'seiten' | 'ebenen' | 'blatt';
  setPagesTab(tab: 'seiten' | 'ebenen' | 'blatt'): void;
  /** Prüfliste (Rechtschreibung im ganzen Blatt). */
  spellOpen: boolean;
  setSpellOpen(open: boolean): void;
}

const STORAGE_KEY = 'abgen.ui';

interface Persisted {
  pagesPinned?: boolean;
  settingsOpen?: boolean;
}

function read(): Persisted {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Persisted;
  } catch {
    return {};
  }
}

/** Vorlieben bleiben über Sitzungen erhalten (wer die Leiste offen mag, findet sie offen). */
function persist(patch: Persisted): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...read(), ...patch }));
  } catch {
    // Privater Modus: nur für diese Sitzung.
  }
}

const stored = read();

export const useUiStore = create<UiState>((set) => ({
  tray: null,
  openTray: (tray) => set({ tray }),
  settingsOpen: stored.settingsOpen === true,
  setSettingsOpen: (settingsOpen) => {
    persist({ settingsOpen });
    set({ settingsOpen });
  },
  pagesPinned: stored.pagesPinned === true,
  setPagesPinned: (pagesPinned) => {
    persist({ pagesPinned });
    set({ pagesPinned });
  },
  pagesTab: 'seiten',
  setPagesTab: (pagesTab) => set({ pagesTab }),
  spellOpen: false,
  setSpellOpen: (spellOpen) => set({ spellOpen }),
}));
