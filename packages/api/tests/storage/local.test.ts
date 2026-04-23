import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { rm } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import { LocalStorage } from '../../src/storage/local.js';
import { sha256 } from '../../src/lib/hash.js';

describe('LocalStorage', () => {
  let storage: LocalStorage;
  let testDir: string;

  beforeEach(() => {
    testDir = join(tmpdir(), `undraft-test-${Date.now()}`);
    storage = new LocalStorage(testDir);
  });

  afterEach(async () => {
    await rm(testDir, { recursive: true, force: true });
  });

  it('stores and retrieves a file by key', async () => {
    const data = Buffer.from('<html><body>Hello</body></html>');
    const key = sha256(data);

    await storage.put(key, data, 'text/html');
    const result = await storage.get(key);

    expect(result).not.toBeNull();
    expect(result!.data).toEqual(data);
    expect(result!.mimeType).toBe('text/html');
  });

  it('returns null for non-existent key', async () => {
    const result = await storage.get('nonexistent');
    expect(result).toBeNull();
  });

  it('deletes a file', async () => {
    const data = Buffer.from('test');
    const key = 'delete-test';

    await storage.put(key, data, 'text/plain');
    expect(await storage.exists(key)).toBe(true);

    await storage.delete(key);
    expect(await storage.exists(key)).toBe(false);
  });

  it('checks existence', async () => {
    expect(await storage.exists('missing')).toBe(false);

    await storage.put('exists-test', Buffer.from('data'), 'text/plain');
    expect(await storage.exists('exists-test')).toBe(true);
  });

  it('delete on non-existent key does not throw', async () => {
    await expect(storage.delete('nonexistent')).resolves.not.toThrow();
  });
});

describe('sha256', () => {
  it('produces consistent hash for same input', () => {
    const data = Buffer.from('hello world');
    expect(sha256(data)).toBe(sha256(data));
  });

  it('produces different hash for different input', () => {
    const a = Buffer.from('hello');
    const b = Buffer.from('world');
    expect(sha256(a)).not.toBe(sha256(b));
  });

  it('produces a 64-character hex string', () => {
    const hash = sha256(Buffer.from('test'));
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
  });
});
