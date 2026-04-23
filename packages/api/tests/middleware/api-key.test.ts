import { describe, it, expect } from 'vitest';
import { Hono } from 'hono';
import { requireApiKey } from '../../src/middleware/api-key.js';
import { generateApiKey, hashApiKey, keyDisplayPrefix } from '../../src/services/api-keys.js';

const testUser = {
  id: 'user-1',
  email: 'api@example.com',
  name: 'Api User',
  avatarUrl: null,
  plan: 'free',
};

function createApp(overrides?: { revokedAt?: Date | null }) {
  const key = generateApiKey();
  const hash = hashApiKey(key);
  const lastUsedCalls: string[] = [];

  const app = new Hono();
  app.use('*', async (c, next) => {
    c.set('getApiKeyByHash' as any, async (h: string) => {
      if (h !== hash) return null;
      return {
        id: 'key-1',
        userId: testUser.id,
        revokedAt: overrides?.revokedAt ?? null,
        user: testUser,
      };
    });
    c.set('updateApiKeyLastUsed' as any, async (id: string) => {
      lastUsedCalls.push(id);
    });
    await next();
  });
  app.get('/protected', requireApiKey, (c) => {
    const user = c.get('user' as any);
    const apiKeyId = c.get('apiKeyId' as any);
    return c.json({ user, apiKeyId });
  });
  return { app, key, lastUsedCalls };
}

describe('requireApiKey middleware', () => {
  it('allows request with a valid Bearer key and attaches user', async () => {
    const { app, key } = createApp();
    const res = await app.request('/protected', {
      headers: { Authorization: `Bearer ${key}` },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.user.id).toBe('user-1');
    expect(body.apiKeyId).toBe('key-1');
  });

  it('rejects missing Authorization header', async () => {
    const { app } = createApp();
    const res = await app.request('/protected');
    expect(res.status).toBe(401);
  });

  it('rejects non-Bearer scheme', async () => {
    const { app } = createApp();
    const res = await app.request('/protected', {
      headers: { Authorization: 'Basic abc' },
    });
    expect(res.status).toBe(401);
  });

  it('rejects bearer token without undraft_ prefix', async () => {
    const { app } = createApp();
    const res = await app.request('/protected', {
      headers: { Authorization: 'Bearer abc123' },
    });
    expect(res.status).toBe(401);
  });

  it('rejects unknown key', async () => {
    const { app } = createApp();
    const res = await app.request('/protected', {
      headers: { Authorization: `Bearer ${generateApiKey()}` },
    });
    expect(res.status).toBe(401);
  });

  it('rejects revoked key', async () => {
    const { app, key } = createApp({ revokedAt: new Date() });
    const res = await app.request('/protected', {
      headers: { Authorization: `Bearer ${key}` },
    });
    expect(res.status).toBe(401);
  });

  it('fires updateApiKeyLastUsed but does not await it', async () => {
    const { app, key, lastUsedCalls } = createApp();
    const res = await app.request('/protected', {
      headers: { Authorization: `Bearer ${key}` },
    });
    expect(res.status).toBe(200);
    // Give the fire-and-forget a tick
    await new Promise((r) => setTimeout(r, 10));
    expect(lastUsedCalls).toContain('key-1');
  });
});

describe('api-keys helpers', () => {
  it('generates a key with the undraft_ prefix', () => {
    const key = generateApiKey();
    expect(key.startsWith('undraft_')).toBe(true);
    expect(key.length).toBeGreaterThan(40);
  });

  it('keyDisplayPrefix returns first 12 chars', () => {
    const prefix = keyDisplayPrefix('undraft_abcdef1234567890');
    expect(prefix).toBe('undraft_abcd');
    expect(prefix.length).toBe(12);
  });

  it('hashApiKey is stable sha256', () => {
    expect(hashApiKey('undraft_abc')).toBe(hashApiKey('undraft_abc'));
    expect(hashApiKey('undraft_abc')).not.toBe(hashApiKey('undraft_abd'));
  });
});
