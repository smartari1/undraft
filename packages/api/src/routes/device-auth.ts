import { Hono } from 'hono';
import { randomBytes } from 'crypto';
import { requireAuth, type AuthUser } from '../middleware/auth.js';
import { generateApiKey, hashApiKey, keyDisplayPrefix } from '../services/api-keys.js';

const DEVICE_CODE_TTL_MS = 10 * 60 * 1000;
const POLL_INTERVAL_SECONDS = 2;

type DeviceCodeRow = {
  id: string;
  deviceCode: string;
  userCode: string;
  apiKeyId: string | null;
  userId: string | null;
  expiresAt: Date;
  approvedAt: Date | null;
  lastPolledAt: Date | null;
  createdAt: Date;
};

type DeviceAuthEnv = {
  Variables: {
    user: AuthUser;
    getSession: (hash: string) => Promise<AuthUser | null>;
    createDeviceCode: (data: { deviceCode: string; userCode: string; expiresAt: Date }) => Promise<DeviceCodeRow>;
    getDeviceCodeByDevice: (deviceCode: string) => Promise<DeviceCodeRow | null>;
    getDeviceCodeByUser: (userCode: string) => Promise<DeviceCodeRow | null>;
    approveDeviceCode: (id: string, userId: string, apiKeyId: string) => Promise<DeviceCodeRow>;
    touchDeviceCodePoll: (id: string) => Promise<void>;
    createApiKey: (data: { userId: string; name: string; keyHash: string; keyPrefix: string }) => Promise<{ id: string }>;
  };
};

const deviceAuth = new Hono<DeviceAuthEnv>();

function userFacingBase(): string {
  return process.env.PUBLIC_DASHBOARD_URL || process.env.PUBLIC_BASE_URL || 'https://undraft.page';
}

// Readable code, minus easily-confused glyphs (0/O, 1/I/L). Example: ABCD-2345
function generateUserCode(): string {
  const alphabet = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
  const bytes = randomBytes(8);
  let out = '';
  for (let i = 0; i < 8; i++) {
    if (i === 4) out += '-';
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

function generateDeviceCode(): string {
  return `dc_${randomBytes(24).toString('hex')}`;
}

/**
 * Pending-token cache. When the human approves a code in the dashboard, we mint
 * an API key and stash the raw token here until the CLI's next poll reads it.
 * The apiKeys table only stores the hash, by design — so the token has to live
 * somewhere between approval and first poll.
 *
 * Trade-off: if the approval lands on a different Cloud Run instance than the
 * poller, the CLI gets at most one extra `authorization_pending` response before
 * sticky routing or instance scaling lines them up. At min=0/max=3 this is fine.
 */
const pendingTokens = new Map<string, { token: string; expiresAt: number }>();

function cachePendingToken(deviceCode: string, token: string) {
  pendingTokens.set(deviceCode, { token, expiresAt: Date.now() + DEVICE_CODE_TTL_MS });
}

function drainPendingToken(deviceCode: string): string | null {
  const entry = pendingTokens.get(deviceCode);
  if (!entry) return null;
  pendingTokens.delete(deviceCode);
  if (entry.expiresAt < Date.now()) return null;
  return entry.token;
}

// ── POST /auth/device/code ── CLI starts the flow
deviceAuth.post('/code', async (c) => {
  const createDeviceCode = c.get('createDeviceCode');

  let row: DeviceCodeRow | null = null;
  let lastErr: unknown = null;
  for (let i = 0; i < 5 && !row; i++) {
    try {
      row = await createDeviceCode({
        deviceCode: generateDeviceCode(),
        userCode: generateUserCode(),
        expiresAt: new Date(Date.now() + DEVICE_CODE_TTL_MS),
      });
    } catch (err) {
      lastErr = err;
    }
  }
  if (!row) {
    console.error('Failed to mint device code', lastErr);
    return c.json({ error: 'server_error' }, 500);
  }

  const base = userFacingBase();
  return c.json({
    device_code: row.deviceCode,
    user_code: row.userCode,
    verification_uri: `${base}/device`,
    verification_uri_complete: `${base}/device?code=${row.userCode}`,
    expires_in: Math.floor(DEVICE_CODE_TTL_MS / 1000),
    interval: POLL_INTERVAL_SECONDS,
  });
});

// ── POST /auth/device/token ── CLI polls
deviceAuth.post('/token', async (c) => {
  let body: { device_code?: string } = {};
  try { body = await c.req.json(); } catch {}
  const deviceCode = body.device_code;
  if (!deviceCode) return c.json({ error: 'invalid_request' }, 400);

  const getDeviceCodeByDevice = c.get('getDeviceCodeByDevice');
  const row = await getDeviceCodeByDevice(deviceCode);
  if (!row) return c.json({ error: 'invalid_grant' }, 400);
  if (row.expiresAt.getTime() < Date.now()) return c.json({ error: 'expired_token' }, 400);

  if (row.lastPolledAt && Date.now() - row.lastPolledAt.getTime() < (POLL_INTERVAL_SECONDS * 1000) - 200) {
    return c.json({ error: 'slow_down' }, 400);
  }
  const touchDeviceCodePoll = c.get('touchDeviceCodePoll');
  void touchDeviceCodePoll(row.id).catch(() => {});

  if (!row.approvedAt) return c.json({ error: 'authorization_pending' }, 400);

  const token = drainPendingToken(row.deviceCode);
  if (!token) return c.json({ error: 'authorization_pending' }, 400);

  return c.json({ token });
});

// ── POST /auth/device/approve ── dashboard calls after human clicks Authorize
deviceAuth.post('/approve', requireAuth, async (c) => {
  const user = c.get('user');
  let body: { user_code?: string } = {};
  try { body = await c.req.json(); } catch {}
  const userCode = body.user_code?.trim().toUpperCase();
  if (!userCode) return c.json({ error: 'user_code required' }, 400);

  const getDeviceCodeByUser = c.get('getDeviceCodeByUser');
  const row = await getDeviceCodeByUser(userCode);
  if (!row) return c.json({ error: 'Code not found' }, 404);
  if (row.expiresAt.getTime() < Date.now()) return c.json({ error: 'Code expired' }, 400);
  if (row.approvedAt) return c.json({ error: 'Code already used' }, 400);

  const rawKey = generateApiKey();
  const createApiKey = c.get('createApiKey');
  const apiKey = await createApiKey({
    userId: user.id,
    name: `CLI (${new Date().toISOString().slice(0, 10)})`,
    keyHash: hashApiKey(rawKey),
    keyPrefix: keyDisplayPrefix(rawKey),
  });

  const approveDeviceCode = c.get('approveDeviceCode');
  await approveDeviceCode(row.id, user.id, apiKey.id);

  cachePendingToken(row.deviceCode, rawKey);

  return c.json({ ok: true });
});

// ── GET /auth/device/lookup ── dashboard calls to show who's requesting
// (optional, makes the approval UI less scary)
deviceAuth.get('/lookup', requireAuth, async (c) => {
  const userCode = c.req.query('user_code')?.trim().toUpperCase();
  if (!userCode) return c.json({ error: 'user_code required' }, 400);
  const getDeviceCodeByUser = c.get('getDeviceCodeByUser');
  const row = await getDeviceCodeByUser(userCode);
  if (!row) return c.json({ error: 'not_found' }, 404);
  return c.json({
    expiresAt: row.expiresAt,
    approved: !!row.approvedAt,
    expired: row.expiresAt.getTime() < Date.now(),
  });
});

export { deviceAuth };
