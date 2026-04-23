import { randomBytes, createHash } from 'crypto';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://www.googleapis.com/oauth2/v2/userinfo';

export interface GoogleProfile {
  email: string;
  name: string;
  picture?: string;
  id: string;
}

export interface AuthConfig {
  googleClientId: string;
  googleClientSecret: string;
  redirectUri: string;
  baseUrl: string;
}

export function getGoogleAuthUrl(config: AuthConfig, state: string): string {
  const params = new URLSearchParams({
    client_id: config.googleClientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    access_type: 'offline',
    prompt: 'consent',
  });
  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

export async function exchangeCodeForTokens(
  code: string,
  config: AuthConfig
): Promise<{ access_token: string }> {
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: config.googleClientId,
      client_secret: config.googleClientSecret,
      redirect_uri: config.redirectUri,
      grant_type: 'authorization_code',
    }),
  });

  if (!res.ok) {
    throw new Error(`Token exchange failed: ${res.statusText}`);
  }

  return res.json();
}

export async function getGoogleProfile(accessToken: string): Promise<GoogleProfile> {
  const res = await fetch(GOOGLE_USERINFO_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    throw new Error(`Failed to get Google profile: ${res.statusText}`);
  }

  return res.json();
}

const GOOGLE_TOKENINFO_URL = 'https://oauth2.googleapis.com/tokeninfo';

export interface GoogleIdTokenPayload {
  sub: string;
  email: string;
  name: string;
  picture?: string;
  email_verified: string;
  aud: string;
}

export async function verifyGoogleIdToken(
  idToken: string,
  expectedClientId: string
): Promise<GoogleIdTokenPayload> {
  const res = await fetch(
    `${GOOGLE_TOKENINFO_URL}?id_token=${encodeURIComponent(idToken)}`
  );

  if (!res.ok) {
    throw new Error(`ID token verification failed: ${res.statusText}`);
  }

  const payload: GoogleIdTokenPayload = await res.json();

  if (payload.aud !== expectedClientId) {
    throw new Error('Token audience mismatch');
  }

  if (payload.email_verified !== 'true') {
    throw new Error('Email not verified');
  }

  return payload;
}

export function generateSessionToken(): string {
  return randomBytes(32).toString('hex');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
