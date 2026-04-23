import { createMiddleware } from 'hono/factory';
import { hashApiKey, parseBearer } from '../services/api-keys.js';
import type { AuthUser } from './auth.js';

export type ApiKeyRow = {
  id: string;
  userId: string;
  revokedAt: Date | null;
};

type ApiKeyEnv = {
  Variables: {
    user: AuthUser;
    apiKeyId: string;
    getApiKeyByHash: (hash: string) => Promise<(ApiKeyRow & { user: AuthUser }) | null>;
    updateApiKeyLastUsed?: (id: string) => Promise<void>;
  };
};

export const requireApiKey = createMiddleware<ApiKeyEnv>(async (c, next) => {
  const token = parseBearer(c.req.header('Authorization'));
  if (!token) {
    return c.json({ error: 'Missing or malformed Authorization header' }, 401);
  }

  const getApiKeyByHash = c.get('getApiKeyByHash' as any) as
    | ((hash: string) => Promise<(ApiKeyRow & { user: AuthUser }) | null>)
    | undefined;

  if (!getApiKeyByHash) {
    return c.json({ error: 'API keys not configured' }, 500);
  }

  const row = await getApiKeyByHash(hashApiKey(token));
  if (!row || row.revokedAt) {
    return c.json({ error: 'Invalid API key' }, 401);
  }

  c.set('user', row.user);
  c.set('apiKeyId', row.id);

  const updateApiKeyLastUsed = c.get('updateApiKeyLastUsed' as any) as
    | ((id: string) => Promise<void>)
    | undefined;
  if (updateApiKeyLastUsed) {
    void updateApiKeyLastUsed(row.id).catch(() => {});
  }

  await next();
});
