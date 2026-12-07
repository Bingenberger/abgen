import { expect, it } from 'vitest';
import { CURRENT_FOLDER_KEY, readCurrentFolder, writeCurrentFolder } from './currentFolder.js';

function memory() {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}

it('merkt sich den offenen Ordner und vergisst ihn für die oberste Ebene', () => {
  const storage = memory();
  expect(readCurrentFolder(storage)).toBeNull();
  writeCurrentFolder('abc', storage);
  expect(storage.values.get(CURRENT_FOLDER_KEY)).toBe('abc');
  expect(readCurrentFolder(storage)).toBe('abc');
  writeCurrentFolder(null, storage);
  expect(readCurrentFolder(storage)).toBeNull();
});

it('kommt ohne nutzbaren Speicher aus', () => {
  const broken = {
    getItem: () => {
      throw new Error('gesperrt');
    },
    setItem: () => {
      throw new Error('gesperrt');
    },
    removeItem: () => {
      throw new Error('gesperrt');
    },
  };
  expect(readCurrentFolder(broken)).toBeNull();
  expect(() => writeCurrentFolder('abc', broken)).not.toThrow();
  expect(readCurrentFolder(undefined)).toBeNull();
});
