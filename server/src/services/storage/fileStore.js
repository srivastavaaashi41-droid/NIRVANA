import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

// Private local storage. Files get random names and are never served as static files.
export function createFileStore(directory) {
  const resolve = (key) => path.join(directory, path.basename(key));
  return {
    async save(buffer, extension) {
      await mkdir(directory, { recursive: true });
      const key = `${randomUUID()}.${extension}`;
      await writeFile(resolve(key), buffer, { mode: 0o600 });
      return key;
    },
    read: (key) => readFile(resolve(key)),
    remove: (key) => rm(resolve(key), { force: true }),
  };
}
