import { describe, it, expect } from 'vitest';
import { Hono } from 'hono';
import { deviceAuth } from '../../src/routes/device-auth.js';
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

function createApp() {
  const deviceCodes: DeviceCodeRow[] = [];
  const apiKeys: any[] = [];
  const app = new Hono();

  app.use('*', async (c, next) => {
    c.set('getSession' as any, async (h: string) => (h === tokenHash ? testUser : null));

    c.set('createDeviceCode' as any, async (data: any) => {
      const row: DeviceCodeRow = {
        id: `dcrow-${deviceCodes.length + 1}`,
        deviceCode: data.deviceCode,
        userCode: data.userCode,
        apiKeyId: null,
        userId: null,
        expiresAt: data.expiresAt,
        approvedAt: null,
        lastPolledAt: null,
        createdAt: new Date(),
      };
      deviceCodes.push(row);
      return row;
    });

    c.set('getDeviceCodeByDevice' as any, async (dc: string) =>
      deviceCodes.find((r) => r.deviceCode === dc) ?? null
    );
    c.set('getDeviceCodeByUser' as any, async (uc: string) =>
      deviceCodes.find((r) => r.userCode === uc.toUpperCase()) ?? null
    );
    c.set('approveDeviceCode' as any, async (id: string, userId: string, apiKeyId: string) => {
      const row = deviceCodes.find((r) => r.id === id);
      if (!row) throw new Error('not found');
      row.userId = userId;
      row.apiKeyId = apiKeyId;
      row.approvedAt = new Date();
      return row;
    });
    c.set('touchDeviceCodePoll' as any, async (id: string) => {
      const row = deviceCodes.find((r) => r.id === id);
      if (row) row.lastPolledAt = new Date();
    });
    c.set('createApiKey' as any, async (data: any) => {
      const row = { id: `key-${apiKeys.length + 1}`, ...data };
      apiKeys.push(row);
      return row;
    });
    await next();
  });

  app.route('/auth/device', deviceAuth);
  return { app, deviceCodes, apiKeys };
}

const authCookie = () => ({ Cookie: `${SESSION_COOKIE}=${token}` });

describe('device-code auth flow', () => {
  it('POST /code issues a user_code and device_code', async () => {
    const { app } = createApp();
    const res = await app.request('/auth/device/code', { method: 'POST' });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.device_code).toMatch(/^dc_/);
    expect(body.user_code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(body.verification_uri).toContain('/device');
    expect(body.verification_uri_complete).toContain(body.user_code);
    expect(body.expires_in).toBe(600);
    expect(body.interval).toBe(2);
  });

  it('POST /token before approval returns authorization_pending', async () => {
    const { app } = createApp();
    const codeRes = await app.request('/auth/device/code', { method: 'POST' });
    const { device_code } = await codeRes.json();

    const res = await app.request('/auth/device/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device_code }),
    });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe('authorization_pending');
  });

  it('POST /token for unknown device_code returns invalid_grant', async () => {
    const { app } = createApp();
    const res = await app.request('/auth/device/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device_code: 'dc_nonsense' }),
    });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('invalid_grant');
  });

  it('POST /approve requires auth', async () => {
    const { app } = createApp();
    const res = await app.request('/auth/device/approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_code: 'ABCD-1234' }),
    });
    expect(res.status).toBe(401);
  });

  it('POST /approve with unknown user_code returns 404', async () => {
    const { app } = createApp();
    const res = await app.request('/auth/device/approve', {
      method: 'POST',
      headers: { ...authCookie(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_code: 'ZZZZ-9999' }),
    });
    expect(res.status).toBe(404);
  });

  it('full flow: code → approve → token returns undraft_ key', async () => {
    const { app, apiKeys, deviceCodes } = createApp();
    const codeRes = await app.request('/auth/device/code', { method: 'POST' });
    const { device_code, user_code } = await codeRes.json();

    // Approve via cookie-auth
    const approveRes = await app.request('/auth/device/approve', {
      method: 'POST',
      headers: { ...authCookie(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_code }),
    });
    expect(approveRes.status).toBe(200);
    expect(apiKeys).toHaveLength(1);
    expect(deviceCodes[0].approvedAt).not.toBeNull();

    // Poll gets the token (wait past slow_down window)
    await new Promise((r) => setTimeout(r, 2000));
    const tokenRes = await app.request('/auth/device/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device_code }),
    });
    expect(tokenRes.status).toBe(200);
    const body = await tokenRes.json();
    expect(body.token).toMatch(/^undraft_/);

    // Second poll: token already drained (wait past slow_down window)
    await new Promise((r) => setTimeout(r, 2000));
    const tokenRes2 = await app.request('/auth/device/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device_code }),
    });
    expect(tokenRes2.status).toBe(400);
    expect((await tokenRes2.json()).error).toBe('authorization_pending');
  }, 10000);

  it('approving the same code twice is rejected', async () => {
    const { app } = createApp();
    const codeRes = await app.request('/auth/device/code', { method: 'POST' });
    const { user_code } = await codeRes.json();

    await app.request('/auth/device/approve', {
      method: 'POST',
      headers: { ...authCookie(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_code }),
    });
    const res2 = await app.request('/auth/device/approve', {
      method: 'POST',
      headers: { ...authCookie(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_code }),
    });
    expect(res2.status).toBe(400);
  });
});
