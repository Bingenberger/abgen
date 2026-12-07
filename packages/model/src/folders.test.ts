import { describe, expect, it } from 'vitest';
import {
  childFolders,
  cleanFolderName,
  folderDepth,
  FOLDER_MESSAGES,
  folderPath,
  placementProblem,
  type FolderNode,
} from './folders.js';

const tree: FolderNode[] = [
  { id: 'D', parentId: null, name: 'Deutsch' },
  { id: 'K2', parentId: 'D', name: 'K2' },
  { id: 'L', parentId: 'K2', name: 'Lesen' },
  { id: 'X', parentId: null, name: 'X' },
  { id: 'Y', parentId: 'X', name: 'Y' },
  { id: 'A', parentId: null, name: 'A' },
  { id: 'B', parentId: 'A', name: 'B' },
];

describe('Ordnernamen', () => {
  it('trimmt und akzeptiert gültige Namen', () => {
    expect(cleanFolderName('  Lesen ')).toEqual({ name: 'Lesen' });
  });

  it('lehnt leere, zu lange und Namen mit Schrägstrich ab', () => {
    expect(cleanFolderName('')).toEqual({ problem: FOLDER_MESSAGES.empty });
    expect(cleanFolderName('   ')).toEqual({ problem: FOLDER_MESSAGES.empty });
    expect(cleanFolderName('x'.repeat(61))).toEqual({ problem: FOLDER_MESSAGES.tooLong });
    expect(cleanFolderName('x'.repeat(60))).toEqual({ name: 'x'.repeat(60) });
    expect(cleanFolderName('a/b')).toEqual({ problem: FOLDER_MESSAGES.slash });
  });

  it('hat die vereinbarten Texte', () => {
    expect(FOLDER_MESSAGES.notEmpty).toBe('Der Ordner ist nicht leer.');
    expect(FOLDER_MESSAGES.tooDeep).toBe('Ordner dürfen höchstens drei Ebenen tief sein.');
  });
});

describe('Ordnerbaum', () => {
  it('kennt Tiefe und Pfad', () => {
    expect(folderDepth(tree, 'D')).toBe(1);
    expect(folderDepth(tree, 'L')).toBe(3);
    expect(folderPath(tree, 'L').map((f) => f.name)).toEqual(['Deutsch', 'K2', 'Lesen']);
    expect(folderPath(tree, null)).toEqual([]);
    expect(folderPath(tree, 'unbekannt')).toEqual([]);
  });

  it('sortiert Kinder deutsch nach Namen', () => {
    const folders: FolderNode[] = [
      { id: '1', parentId: null, name: 'Zebra' },
      { id: '2', parentId: null, name: 'Ölbild' },
      { id: '3', parentId: null, name: 'Apfel' },
      { id: '4', parentId: '3', name: 'Kind' },
    ];
    expect(childFolders(folders, null).map((f) => f.name)).toEqual(['Apfel', 'Ölbild', 'Zebra']);
    expect(childFolders(folders, '3').map((f) => f.name)).toEqual(['Kind']);
  });
});

describe('Ordner anlegen und verschieben', () => {
  it('erlaubt höchstens drei Ebenen', () => {
    expect(placementProblem(tree, { parentId: 'K2', name: 'Neu' })).toBeNull();
    expect(placementProblem(tree, { parentId: 'L', name: 'Neu' })).toBe(FOLDER_MESSAGES.tooDeep);
  });

  it('verbietet gleichnamige Geschwister ohne Rücksicht auf Groß-/Kleinschreibung', () => {
    expect(placementProblem(tree, { parentId: 'D', name: 'k2' })).toBe(FOLDER_MESSAGES.duplicate);
    expect(placementProblem(tree, { parentId: null, name: 'deutsch' })).toBe(
      FOLDER_MESSAGES.duplicate,
    );
  });

  it('meldet einen unbekannten übergeordneten Ordner', () => {
    expect(placementProblem(tree, { parentId: 'weg', name: 'Neu' })).toBe(FOLDER_MESSAGES.notFound);
  });

  it('rechnet beim Verschieben die Unterordner mit', () => {
    expect(placementProblem(tree, { id: 'A', parentId: 'Y', name: 'A' })).toBe(
      FOLDER_MESSAGES.tooDeep,
    );
    expect(placementProblem(tree, { id: 'A', parentId: 'X', name: 'A' })).toBeNull();
  });

  it('verhindert Ordner in sich selbst', () => {
    expect(placementProblem(tree, { id: 'D', parentId: 'L', name: 'Deutsch' })).toBe(
      FOLDER_MESSAGES.cycle,
    );
    expect(placementProblem(tree, { id: 'D', parentId: 'D', name: 'Deutsch' })).toBe(
      FOLDER_MESSAGES.cycle,
    );
  });

  it('erlaubt das Umbenennen in eine andere Schreibweise des eigenen Namens', () => {
    expect(placementProblem(tree, { id: 'K2', parentId: 'D', name: 'k2' })).toBeNull();
  });

  it('prüft beim Ändern auch den Namen', () => {
    expect(placementProblem(tree, { id: 'K2', parentId: 'D', name: ' ' })).toBe(
      FOLDER_MESSAGES.empty,
    );
  });
});
