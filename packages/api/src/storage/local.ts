import { mkdir, readFile, writeFile, unlink, stat } from 'fs/promises';
import { join } from 'path';
import type { StorageAdapter } from './interface.js';

export class LocalStorage implements StorageAdapter {
  private basePath: string;

  constructor(basePath: string) {
    this.basePath = basePath;
  }

  private keyPath(key: string): string {
    return join(this.basePath, key);
  }

  private metaPath(key: string): string {
    return join(this.basePath, `${key}.meta`);
  }

  async put(key: string, data: Buffer, mimeType: string): Promise<void> {
    await mkdir(this.basePath, { recursive: true });
    await writeFile(this.keyPath(key), data);
    await writeFile(this.metaPath(key), mimeType, 'utf-8');
  }

  async get(key: string): Promise<{ data: Buffer; mimeType: string } | null> {
    try {
      const data = await readFile(this.keyPath(key));
      const mimeType = await readFile(this.metaPath(key), 'utf-8');
      return { data, mimeType };
    } catch {
      return null;
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await unlink(this.keyPath(key));
      await unlink(this.metaPath(key));
    } catch {
      // Ignore if not found
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      await stat(this.keyPath(key));
      return true;
    } catch {
      return false;
    }
  }
}
