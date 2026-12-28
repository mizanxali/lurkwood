import { mkdir, open, readFile, rename, rm } from 'node:fs/promises';
import { dirname } from 'node:path';

/**
 * A save in one file. `write` resolves only once the bytes are on disk, and a
 * kill at any moment leaves either the old save or the new one, never half.
 */
export class FileVault {
  constructor(path) {
    this.path = path;
  }

  async read() {
    try {
      return await readFile(this.path, 'utf8');
    } catch (e) {
      if (e.code === 'ENOENT') return null;
      throw e;
    }
  }

  async write(text) {
    await mkdir(dirname(this.path), { recursive: true });
    const tmp = `${this.path}.new`;
    const file = await open(tmp, 'w');
    try {
      await file.writeFile(text);
      await file.sync();
    } finally {
      await file.close();
    }
    await rename(tmp, this.path);
    const dir = await open(dirname(this.path), 'r');
    try {
      await dir.sync();
    } finally {
      await dir.close();
    }
  }

  async clear() {
    await rm(this.path, { force: true });
  }
}
