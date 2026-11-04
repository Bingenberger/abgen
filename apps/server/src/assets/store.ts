import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, open, rename, unlink } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Asset-Dateien, adressiert über ihren SHA-256 (Anhang A.8). */
export interface FileStore {
  write(hash: string, data: Buffer): Promise<void>;
  read(hash: string): Promise<Buffer | null>;
  exists(hash: string): Promise<boolean>;
}

export function sha256(data: Buffer): string {
  return createHash('sha256').update(data).digest('hex');
}

const HASH = /^[0-9a-f]{64}$/;

export function createFileStore(directory: string): FileStore {
  const root = resolve(directory);
  const pathOf = (hash: string) => {
    if (!HASH.test(hash)) throw new Error('Ungültiger Dateiname');
    // Zwei Ebenen, damit die Verzeichnisse nicht zu groß werden.
    return join(root, hash.slice(0, 2), hash);
  };

  return {
    write: async (hash, data) => {
      const file = pathOf(hash);
      // Publish complete immutable content only after it is durable.
      const parent = join(root, hash.slice(0, 2));
      await mkdir(parent, { recursive: true });
      const temporary = join(parent, '.' + randomUUID() + '.tmp');
      try {
        const handle = await open(temporary, 'wx', 0o600);
        try {
          await handle.writeFile(data);
          await handle.sync();
        } finally {
          await handle.close();
        }
        await rename(temporary, file);
        const directoryHandle = await open(parent, 'r');
        try {
          await directoryHandle.sync();
        } finally {
          await directoryHandle.close();
        }
      } finally {
        await unlink(temporary).catch(() => undefined);
      }
    },
    read: async (hash) => {
      const file = pathOf(hash);
      if (!existsSync(file)) return null;
      return readFile(file);
    },
    exists: async (hash) => existsSync(pathOf(hash)),
  };
}

/** Dateien im Arbeitsspeicher – für Tests und `STORAGE=memory`. */
export function createMemoryFileStore(): FileStore {
  const files = new Map<string, Buffer>();
  return {
    write: async (hash, data) => {
      files.set(hash, data);
    },
    read: async (hash) => files.get(hash) ?? null,
    exists: async (hash) => files.has(hash),
  };
}
