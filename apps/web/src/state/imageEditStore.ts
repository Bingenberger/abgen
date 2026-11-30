import { create } from 'zustand';

interface ImageEditState {
  /** Bildfeld, das gerade im Bildeditor ist. */
  itemId: string | null;
  open(itemId: string): void;
  close(): void;
}

/** Welches Bild der Bildeditor gerade bearbeitet. */
export const useImageEditStore = create<ImageEditState>((set) => ({
  itemId: null,
  open: (itemId) => set({ itemId }),
  close: () => set({ itemId: null }),
}));
