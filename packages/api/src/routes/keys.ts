import { Hono } from 'hono';
import { requireAuth, type AuthUser } from '../middleware/auth.js';
import { generateApiKey, hashApiKey, keyDisplayPrefix } from '../services/api-keys.js';

export type ApiKeyPublic = {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: Date | null;
  createdAt: Date;
};

type KeysEnv = {
  Variables: {
    user: AuthUser;
    getSession: (hash: string) => Promise<AuthUser | null>;
    listApiKeys: (userId: string) => Promise<ApiKeyPublic[]>;
    createApiKey: (data: { userId: string; name: string; keyHash: string; keyPrefix: string }) => Promise<ApiKeyPublic>;
    revokeApiKey: (id: string, userId: string) => Promise<boolean>;
  };
};

const keys = new Hono<KeysEnv>();

// GET /api/keys — list caller's keys (never the raw value)
keys.get('/', requireAuth, async (c) => {
  const user = c.get('user');
  const listApiKeys = c.get('listApiKeys');
  const rows = await listApiKeys(user.id);
  return c.json({ keys: rows });
});

// POST /api/keys — create a new key; full key returned exactly once
keys.post('/', requireAuth, async (c) => {
  const user = c.get('user');
  let body: { name?: string } = {};
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Expected JSON body' }, 400);
  }

  const name = body.name?.trim();
  if (!name) return c.json({ error: 'Key name is required' }, 400);

  const rawKey = generateApiKey();
  const createApiKey = c.get('createApiKey');
  const row = await createApiKey({
    userId: user.id,
    name,
    keyHash: hashApiKey(rawKey),
    keyPrefix: keyDisplayPrefix(rawKey),
  });

  return c.json({
    key: {
      id: row.id,
      name: row.name,
      keyPrefix: row.keyPrefix,
      createdAt: row.createdAt,
    },
    token: rawKey,
  }, 201);
});

// DELETE /api/keys/:id — revoke
keys.delete('/:id', requireAuth, async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const revokeApiKey = c.get('revokeApiKey');
  const ok = await revokeApiKey(id, user.id);
  if (!ok) return c.json({ error: 'Key not found' }, 404);
  return c.json({ ok: true });
});

export { keys };
