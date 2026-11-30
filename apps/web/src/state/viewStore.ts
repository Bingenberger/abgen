import { create } from 'zustand';
import type { Differentiation, PageSetup } from '@abgen/model';
import {
  clampZoom,
  DEFAULT_SNAP_SETTINGS,
  fitZoom,
  nextZoomStep,
  type SnapSettings,
} from '@abgen/render';

const STORAGE_KEY = 'abgen.view';

export interface ViewState {
  zoom: number;
  /** Größe der Zeichenfläche in Pixeln; von der Ansicht gemeldet. */
  viewport: { width: number; height: number } | null;
  /** Raster sichtbar (Dokumentangabe `setup.grid.visible` bleibt unberührt). */
  showGrid: boolean;
  /** Layoutlinien anzeigen. */
  showGuides: boolean;
  /** Niveau-Vorschau (Phase 8.2); `none` zeigt alle Felder. */
  level: Differentiation;
  snap: SnapSettings;
  /**
   * Mitte des sichtbaren Teils der aktuellen Seite in Feldkoordinaten (mm);
   * von der Zeichenfläche gemeldet, damit neue Felder nicht außer Sicht landen.
   */
  visibleCenter: (() => { x: number; y: number } | null) | null;
  setVisibleCenter(provider: (() => { x: number; y: number } | null) | null): void;
  setZoom(zoom: number): void;
  setViewport(size: { width: number; height: number }): void;
  /** Zoom so setzen, dass das Blatt vollständig sichtbar ist. */
  fitPage(setup: PageSetup): void;
  zoomBy(direction: 1 | -1): void;
  setSnap(snap: Partial<SnapSettings>): void;
  toggleSnap(): void;
  setGrid(options: { visible?: boolean; step?: number; snap?: boolean }): void;
  toggleGuides(): void;
  setLevel(level: Differentiation): void;
}

interface Persisted {
  zoom: number;
  showGrid: boolean;
  showGuides: boolean;
  snap: SnapSettings;
}

function read(): Partial<Persisted> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Partial<Persisted>) : {};
  } catch {
    return {};
  }
}

function write(state: Persisted): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Privater Modus o. ä. – Einstellungen gelten dann nur für diese Sitzung.
  }
}

const stored = read();

/**
 * Ansicht und Einrast-Einstellungen sind Benutzereinstellungen, keine
 * Dokumentdaten (Phase 1.3).
 */
export const useViewStore = create<ViewState>((set, get) => {
  const persist = () => {
    const { zoom, showGrid, showGuides, snap } = get();
    write({ zoom, showGrid, showGuides, snap });
  };

  return {
    zoom: clampZoom(stored.zoom ?? 1),
    viewport: null,
    showGrid: stored.showGrid ?? false,
    showGuides: stored.showGuides ?? true,
    level: 'none',
    snap: { ...DEFAULT_SNAP_SETTINGS, ...stored.snap },
    visibleCenter: null,

    setVisibleCenter: (provider) => set({ visibleCenter: provider }),

    setZoom: (zoom) => {
      set({ zoom: clampZoom(zoom) });
      persist();
    },

    setViewport: (size) => set({ viewport: size }),

    fitPage: (setup) => {
      const size =
        get().viewport ??
        (typeof window === 'undefined'
          ? { width: 800, height: 600 }
          : { width: window.innerWidth * 0.6, height: window.innerHeight * 0.8 });
      set({ zoom: clampZoom(fitZoom(setup, size)) });
      persist();
    },

    zoomBy: (direction) => {
      set((state) => ({ zoom: nextZoomStep(state.zoom, direction) }));
      persist();
    },

    setSnap: (snap) => {
      set((state) => ({ snap: { ...state.snap, ...snap } }));
      persist();
    },

    toggleSnap: () => {
      set((state) => ({ snap: { ...state.snap, enabled: !state.snap.enabled } }));
      persist();
    },

    setGrid: ({ visible, step, snap }) => {
      set((state) => ({
        showGrid: visible ?? state.showGrid,
        snap: {
          ...state.snap,
          grid: {
            enabled: snap ?? state.snap.grid.enabled,
            step: step ?? state.snap.grid.step,
          },
        },
      }));
      persist();
    },

    setLevel: (level) => set({ level }),
    toggleGuides: () => {
      set((state) => ({ showGuides: !state.showGuides }));
      persist();
    },
  };
});
