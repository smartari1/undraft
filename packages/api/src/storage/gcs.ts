import { Storage } from '@google-cloud/storage';
import type { StorageAdapter } from './interface.js';

export class GCSStorage implements StorageAdapter {
  private bucket;

  constructor(bucketName: string) {
    const storage = new Storage();
    this.bucket = storage.bucket(bucketName);
  }

  async put(key: string, data: Buffer, mimeType: string): Promise<void> {
    const file = this.bucket.file(key);
    await file.save(data, {
      contentType: mimeType,
      metadata: { cacheControl: 'public, max-age=31536000, immutable' },
    });
  }

  async get(key: string): Promise<{ data: Buffer; mimeType: string } | null> {
    const file = this.bucket.file(key);
    try {
      const [exists] = await file.exists();
      if (!exists) return null;

      const [data] = await file.download();
      const [metadata] = await file.getMetadata();
      return { data: Buffer.from(data), mimeType: metadata.contentType || 'application/octet-stream' };
    } catch {
      return null;
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await this.bucket.file(key).delete();
    } catch {
      // File may not exist
    }
  }

  async exists(key: string): Promise<boolean> {
    const [exists] = await this.bucket.file(key).exists();
    return exists;
  }
}
