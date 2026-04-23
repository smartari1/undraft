import { createMiddleware } from 'hono/factory';
import { getCookie } from 'hono/cookie';
import { hashToken } from '../services/auth.js';

export const SESSION_COOKIE = 'undraft_session';

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  plan: string;
};

type AuthEnv = {
  Variables: {
    user: AuthUser;
    sessionId: string;
  };
};

// Auth middleware that requires authentication
// In production, this queries the DB. For now, we expose the interface.
export const requireAuth = createMiddleware<AuthEnv>(async (c, next) => {
  const token = getCookie(c, SESSION_COOKIE);

  if (!token) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  const tokenHash = hashToken(token);

  // DB lookup will be injected via context in production
  const getSession = c.get('getSession' as any) as
    | ((hash: string) => Promise<AuthUser | null>)
    | undefined;

  if (!getSession) {
    // Fallback: if no session resolver configured, reject
    return c.json({ error: 'Auth not configured' }, 500);
  }

  const user = await getSession(tokenHash);
  if (!user) {
    return c.json({ error: 'Invalid session' }, 401);
  }

  c.set('user', user);
  c.set('sessionId', tokenHash);
  await next();
});

// Optional auth - sets user if present, but doesn't require it
export const optionalAuth = createMiddleware<AuthEnv>(async (c, next) => {
  const token = getCookie(c, SESSION_COOKIE);

  if (token) {
    const tokenHash = hashToken(token);
    const getSession = c.get('getSession' as any) as
      | ((hash: string) => Promise<AuthUser | null>)
      | undefined;

    if (getSession) {
      const user = await getSession(tokenHash);
      if (user) {
        c.set('user', user);
        c.set('sessionId', tokenHash);
      }
    }
  }

  await next();
});
