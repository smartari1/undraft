import { Hono } from 'hono';
import { setCookie, deleteCookie } from 'hono/cookie';
import {
  getGoogleAuthUrl,
  exchangeCodeForTokens,
  getGoogleProfile,
  verifyGoogleIdToken,
  generateSessionToken,
  hashToken,
  type AuthConfig,
} from '../services/auth.js';
import { requireAuth, SESSION_COOKIE, type AuthUser } from '../middleware/auth.js';

type AuthEnv = {
  Variables: {
    user: AuthUser;
    authConfig: AuthConfig;
    createOrUpdateUser: (profile: { email: string; name: string; avatarUrl?: string; googleId: string }) => Promise<AuthUser>;
    createSession: (userId: string, tokenHash: string, expiresAt: Date) => Promise<void>;
    deleteSession: (tokenHash: string) => Promise<void>;
    getSession: (tokenHash: string) => Promise<AuthUser | null>;
  };
};

const auth = new Hono<AuthEnv>();

// Redirect to Google OAuth consent screen
auth.get('/google', (c) => {
  const config = c.get('authConfig');
  const redirect = c.req.query('redirect') || '';
  // Encode redirect URL in OAuth state (base64 JSON)
  const nonce = Math.random().toString(36).substring(2);
  const statePayload = JSON.stringify({ nonce, redirect });
  const state = Buffer.from(statePayload).toString('base64url');
  const url = getGoogleAuthUrl(config, state);
  return c.redirect(url);
});

// Handle OAuth callback
auth.get('/google/callback', async (c) => {
  const config = c.get('authConfig');
  const code = c.req.query('code');

  if (!code) {
    return c.json({ error: 'Missing authorization code' }, 400);
  }

  try {
    const tokens = await exchangeCodeForTokens(code, config);
    const profile = await getGoogleProfile(tokens.access_token);

    // Create or update user
    const createOrUpdateUser = c.get('createOrUpdateUser');
    const user = await createOrUpdateUser({
      email: profile.email,
      name: profile.name,
      avatarUrl: profile.picture,
      googleId: profile.id,
    });

    // Create session
    const sessionToken = generateSessionToken();
    const tokenHash = hashToken(sessionToken);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days

    const createSession = c.get('createSession');
    await createSession(user.id, tokenHash, expiresAt);

    // Set cookie
    setCookie(c, SESSION_COOKIE, sessionToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
      path: '/',
      maxAge: 30 * 24 * 60 * 60, // 30 days
    });

    // Extract redirect URL from OAuth state
    let redirectTo = config.baseUrl;
    const stateParam = c.req.query('state');
    if (stateParam) {
      try {
        const decoded = JSON.parse(Buffer.from(stateParam, 'base64url').toString());
        if (decoded.redirect && typeof decoded.redirect === 'string' && decoded.redirect.startsWith('/')) {
          redirectTo = config.baseUrl.replace(/\/$/, '') + decoded.redirect;
        }
      } catch {
        // Invalid state, fall back to baseUrl
      }
    }

    return c.redirect(redirectTo);
  } catch (error) {
    console.error('OAuth callback error:', error);
    return c.json({ error: 'Authentication failed' }, 500);
  }
});

// Handle Google One Tap / ID token login
auth.post('/google/one-tap', async (c) => {
  const config = c.get('authConfig');
  const body = await c.req.json<{ credential: string }>();

  if (!body.credential) {
    return c.json({ error: 'Missing credential' }, 400);
  }

  try {
    const payload = await verifyGoogleIdToken(body.credential, config.googleClientId);

    const createOrUpdateUser = c.get('createOrUpdateUser');
    const user = await createOrUpdateUser({
      email: payload.email,
      name: payload.name,
      avatarUrl: payload.picture,
      googleId: payload.sub,
    });

    const sessionToken = generateSessionToken();
    const tokenHash = hashToken(sessionToken);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const createSession = c.get('createSession');
    await createSession(user.id, tokenHash, expiresAt);

    setCookie(c, SESSION_COOKIE, sessionToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
      path: '/',
      maxAge: 30 * 24 * 60 * 60,
    });

    return c.json({ user });
  } catch (error) {
    console.error('One Tap auth error:', error);
    return c.json({ error: 'Authentication failed' }, 401);
  }
});

// Logout
auth.post('/logout', requireAuth, async (c) => {
  const sessionId = c.get('sessionId');
  const deleteSession = c.get('deleteSession');
  await deleteSession(sessionId);
  deleteCookie(c, SESSION_COOKIE);
  return c.json({ ok: true });
});

// Get current user
auth.get('/me', requireAuth, (c) => {
  const user = c.get('user');
  return c.json({ user });
});

export { auth };
