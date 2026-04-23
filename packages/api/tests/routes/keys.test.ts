import { describe, it, expect } from 'vitest';
import { Hono } from 'hono';
import { keys, type ApiKeyPublic } from '../../src/routes/keys.js';
import { hashToken } from '../../src/services/auth.js';
import { SESSION_COOKIE } from '../../src/middleware/auth.js';

const testUser = {
  id: 'user-1',
  email: 'me@example.com',
  name: 'Me',
  avatarUrl: null,
  plan: 'free',
};

const token = 'test-session-token-abc123def456ghi789jkl012mno345pq';
const tokenHash = hashToken(token);

function createApp() {
  type Row = ApiKeyPublic & { userId: string; keyHash: string };
  const store: Row[] = [];
  const app = new Hono();

  app.use('*', async (c, next) => {
    c.set('getSession' as any, async (h: string) => (h === tokenHash ? testUser : null));
    c.set('listApiKeys' as any, async (userId: string) =>
      store
        .filter((r) => r.userId === userId)
        .map(({ userId: _u, keyHash: _k, ...rest }) => rest)
    );
    c.set('createApiKey' as any, async (data: { userId: string; name: string; keyHash: string; keyPrefix: string }) => {
      const row: Row = {
        id: `key-${store.length + 1}`,
        userId: data.userId,
        name: data.name,
        keyHash: data.keyHash,
        keyPrefix: data.keyPrefix,
        lastUsedAt: null,
        createdAt: new Date(),
      };
      store.push(row);
      const { userId: _u, keyHash: _k, ...rest } = row;
      return rest;
    });
    c.set('revokeApiKey' as any, async (id: string, userId: string) => {
      const idx = store.findIndex((r) => r.id === id && r.userId === userId);
      if (idx < 0) return false;
      store.splice(idx, 1);
      return true;
    });
    await next();
  });

  app.route('/keys', keys);
  return { app, store };
}

const authHeader = () => ({ Cookie: `${SESSION_COOKIE}=${token}` });

describe('/api/keys', () => {
  it('POST creates a key and returns the raw token exactly once', async () => {
    const { app, store } = createApp();
    const res = await app.request('/keys', {
      method: 'POST',
      headers: { ...authHeader(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'laptop' }),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.token.startsWith('undraft_')).toBe(true);
    expect(body.key.name).toBe('laptop');
    expect(body.key.keyPrefix.length).toBe(12);
    expect(store).toHaveLength(1);
    // store only the hash
    expect(store[0].keyHash).not.toBe(body.token);
  });

  it('POST requires name', async () => {
    const { app } = createApp();
    const res = await app.request('/keys', {
      method: 'POST',
      headers: { ...authHeader(), 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(res.status).toBe(400);
  });

  it('POST requires auth', async () => {
    const { app } = createApp();
    const res = await app.request('/keys', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'x' }),
    });
    expect(res.status).toBe(401);
  });

  it('GET lists keys without the raw token', async () => {
    const { app } = createApp();
    await app.request('/keys', {
      method: 'POST',
      headers: { ...authHeader(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'one' }),
    });
    const res = await app.request('/keys', { headers: authHeader() });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.keys).toHaveLength(1);
    expect((body.keys[0] as any).keyHash).toBeUndefined();
    expect(body.keys[0].name).toBe('one');
  });

  it('DELETE revokes', async () => {
    const { app, store } = createApp();
    const postRes = await app.request('/keys', {
      method: 'POST',
      headers: { ...authHeader(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'tmp' }),
    });
    const { key } = await postRes.json();
    const delRes = await app.request(`/keys/${key.id}`, {
      method: 'DELETE',
      headers: authHeader(),
    });
    expect(delRes.status).toBe(200);
    expect(store).toHaveLength(0);
  });

  it('DELETE missing key returns 404', async () => {
    const { app } = createApp();
    const res = await app.request('/keys/nope', { method: 'DELETE', headers: authHeader() });
    expect(res.status).toBe(404);
  });
});
