import { create } from 'zustand';
import { createDocument, type WorksheetDocument } from '@abgen/model';

export interface DocumentState {
  document: WorksheetDocument;
  /** Index der angezeigten Seite. */
  currentPage: number;
  setTitle(title: string): void;
  selectPage(index: number): void;
  replaceDocument(document: WorksheetDocument): void;
}

/**
 * Hält das offene Dokument. Undo/Redo über Immer-Patches folgt in Phase 1.5,
 * Speichern und Laden in Phase 1.7.
 */
export const useDocumentStore = create<DocumentState>((set) => ({
  document: createDocument(),
  currentPage: 0,
  setTitle: (title) =>
    set((state) => ({
      document: {
        ...state.document,
        meta: { ...state.document.meta, title, updatedAt: new Date().toISOString() },
      },
    })),
  selectPage: (index) => set({ currentPage: index }),
  replaceDocument: (document) => set({ document, currentPage: 0 }),
}));
