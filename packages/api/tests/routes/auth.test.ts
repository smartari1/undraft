import { describe, it, expect } from 'vitest';
import { Hono } from 'hono';
import { auth } from '../../src/routes/auth.js';

describe('Auth Routes', () => {
  it('GET /google redirects to Google OAuth', async () => {
    const app = new Hono();
    app.use('*', async (c, next) => {
      c.set('authConfig' as any, {
        googleClientId: 'test-id',
        googleClientSecret: 'test-secret',
        redirectUri: 'http://localhost:3000/api/auth/google/callback',
        baseUrl: 'http://localhost:3000',
      });
      await next();
    });
    app.route('/auth', auth);

    const res = await app.request('/auth/google');
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toContain('accounts.google.com');
  });

  it('GET /google/callback returns 400 without code', async () => {
    const app = new Hono();
    app.use('*', async (c, next) => {
      c.set('authConfig' as any, {
        googleClientId: 'test-id',
        googleClientSecret: 'test-secret',
        redirectUri: 'http://localhost:3000/api/auth/google/callback',
        baseUrl: 'http://localhost:3000',
      });
      await next();
    });
    app.route('/auth', auth);

    const res = await app.request('/auth/google/callback');
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain('Missing authorization code');
  });

  it('GET /me returns 401 without session', async () => {
    const app = new Hono();
    app.route('/auth', auth);

    const res = await app.request('/auth/me');
    expect(res.status).toBe(401);
  });

  it('POST /logout returns 401 without session', async () => {
    const app = new Hono();
    app.route('/auth', auth);

    const res = await app.request('/auth/logout', { method: 'POST' });
    expect(res.status).toBe(401);
  });
});
