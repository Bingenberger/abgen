import { create } from 'zustand';
import type { Rect, SnapLine, SpacingLabel } from '@abgen/render';

export type Interaction = 'idle' | 'move' | 'resize' | 'rotate' | 'marquee';

/**
 * Flüchtige Anzeigen während einer Zeigeraktion: Hilfslinien, Abstandsmaße und
 * Auswahlrechteck. Nichts davon gehört ins Dokument oder in die Historie.
 */
export interface OverlayState {
  interaction: Interaction;
  guides: SnapLine[];
  spacing: SpacingLabel[];
  marquee: Rect | null;
  /** Anzeige während des Drehens, z. B. „45°“. */
  rotationHint: number | null;
  begin(interaction: Interaction): void;
  setGuides(guides: SnapLine[], spacing?: SpacingLabel[]): void;
  setMarquee(marquee: Rect | null): void;
  setRotationHint(value: number | null): void;
  end(): void;
}

export const useOverlayStore = create<OverlayState>((set) => ({
  interaction: 'idle',
  guides: [],
  spacing: [],
  marquee: null,
  rotationHint: null,
  begin: (interaction) => set({ interaction, guides: [], spacing: [] }),
  setGuides: (guides, spacing = []) => set({ guides, spacing }),
  setMarquee: (marquee) => set({ marquee }),
  setRotationHint: (rotationHint) => set({ rotationHint }),
  end: () =>
    set({
      interaction: 'idle',
      guides: [],
      spacing: [],
      marquee: null,
      rotationHint: null,
    }),
}));
