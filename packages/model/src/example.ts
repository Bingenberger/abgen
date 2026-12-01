import type { WorksheetDocument } from './document.js';
import { parseDocument } from './validate.js';

/**
 * Beispieldokument aus Anhang A.9 des Arbeitsauftrags: eine Seite mit
 * Titel und einer dreistöckigen Zahlenmauer bis 20.
 */
export const EXAMPLE_DOCUMENT_JSON = {
  schemaVersion: 4,
  id: 'doc-01',
  seed: 48211,
  meta: {
    title: 'Zahlenmauern bis 20',
    subject: 'mathematik',
    grades: [1],
    tags: ['Addition'],
    authorId: 'u-01',
    createdAt: '2026-10-23T15:00:00Z',
    updatedAt: '2026-10-23T15:00:00Z',
  },
  language: { syllableOverrides: {} },
  setup: {
    output: 'paper',
    size: { width: 210, height: 297 },
    orientation: 'portrait',
    margins: { top: 15, right: 15, bottom: 15, left: 15 },
    duplex: false,
    lineWeight: 1,
    solutionColor: 'solution',
    placeValueColors: null,
    locale: 'de-DE',
    handDrawn: false,
    grid: { step: 5, visible: false },
  },
  styles: {
    defaultFont: { family: 'playwrite-de-grund' },
    defaultFontSize: 16,
    textColor: '#1a1a1a',
  },
  frames: {
    'fr-01': {
      id: 'fr-01',
      name: 'Standard',
      header: [
        {
          blocks: [
            { kind: 'name', label: 'Name:' },
            { kind: 'date', label: 'Datum:' },
          ],
        },
      ],
      footer: [{ blocks: [{ kind: 'selfAssessment', style: 'smileys' }] }],
      taskBlocks: 1,
      pointsColumn: { enabled: false, sumInFooter: false },
      lines: [],
      font: { family: 'grundschrift' },
      fontSize: 12,
    },
  },
  assets: {},
  groups: {},
  pages: [
    {
      id: 'p-01',
      frameId: 'fr-01',
      guides: [],
      items: [
        {
          id: 'it-01',
          type: 'text',
          x: 0,
          y: 0,
          width: 180,
          height: 15,
          rotation: 0,
          locked: false,
          content: {
            type: 'doc',
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    text: 'Zahlenmauern',
                    marks: [{ type: 'size', attrs: { pt: 24 } }],
                  },
                ],
              },
            ],
          },
          effects: [{ type: 'syllableColors', palette: ['#1f5fbf', '#c0392b'] }],
        },
        {
          id: 'it-02',
          type: 'task',
          kind: 'numberWall',
          mode: 'generated',
          x: 0,
          y: 25,
          width: 60,
          height: 45,
          rotation: 0,
          locked: false,
          config: { range: { min: 0, max: 20 }, taskType: 'base', levels: 3, operation: 'add' },
          generator: { version: 'numberWall@1.0.0', reseed: 0 },
          display: { cellWidth: 20, cellHeight: 15 },
          resolved: [
            { slot: 'r0c0', value: 3, role: 'given' },
            { slot: 'r0c1', value: 5, role: 'given' },
            { slot: 'r0c2', value: 4, role: 'given' },
            { slot: 'r1c0', value: 8, role: 'solution' },
            { slot: 'r1c1', value: 9, role: 'solution' },
            { slot: 'r2c0', value: 17, role: 'solution' },
          ],
        },
      ],
    },
  ],
} as const;

/** Das geprüfte Beispieldokument. */
export function exampleDocument(): WorksheetDocument {
  return parseDocument(structuredClone(EXAMPLE_DOCUMENT_JSON));
}
