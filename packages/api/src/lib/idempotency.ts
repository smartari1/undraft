import type { Context } from 'hono';

export const IDEMPOTENCY_HEADER = 'Idempotency-Key';
export const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;

export type IdempotencyRecord = {
  apiKeyId: string;
  key: string;
  method: string;
  path: string;
  status: number;
  responseBody: unknown;
  expiresAt: Date;
  createdAt?: Date;
};

/**
 * Look up a stored idempotent response. Returns null if no key header is present
 * or no record matches. Callers should check for a non-null result BEFORE doing
 * real work and return the cached response.
 */
export async function lookupIdempotent(c: Context): Promise<IdempotencyRecord | null> {
  const key = c.req.header(IDEMPOTENCY_HEADER);
  if (!key) return null;
  const apiKeyId = c.get('apiKeyId' as any) as string | undefined;
  if (!apiKeyId) return null;

  const getIdempotencyRecord = c.get('getIdempotencyRecord' as any) as
    | ((apiKeyId: string, key: string) => Promise<IdempotencyRecord | null>)
    | undefined;
  if (!getIdempotencyRecord) return null;

  return getIdempotencyRecord(apiKeyId, key);
}

/**
 * Persist a response body under the caller's Idempotency-Key for later retries.
 * Silently no-ops when the header is missing or the DI function isn't wired.
 */
export async function saveIdempotent(
  c: Context,
  response: { status: number; body: unknown }
): Promise<void> {
  const key = c.req.header(IDEMPOTENCY_HEADER);
  if (!key) return;
  const apiKeyId = c.get('apiKeyId' as any) as string | undefined;
  if (!apiKeyId) return;

  const saveIdempotencyRecord = c.get('saveIdempotencyRecord' as any) as
    | ((data: Omit<IdempotencyRecord, 'createdAt'>) => Promise<void>)
    | undefined;
  if (!saveIdempotencyRecord) return;

  await saveIdempotencyRecord({
    apiKeyId,
    key,
    method: c.req.method,
    path: new URL(c.req.url).pathname,
    status: response.status,
    responseBody: response.body,
    expiresAt: new Date(Date.now() + IDEMPOTENCY_TTL_MS),
  });
}
