import { randomBytes } from 'crypto';
import { hashToken } from './auth.js';

export const API_KEY_PREFIX = 'undraft_';
export const API_KEY_DISPLAY_PREFIX_LENGTH = 12;

export function generateApiKey(): string {
  return `${API_KEY_PREFIX}${randomBytes(20).toString('hex')}`;
}

export function hashApiKey(key: string): string {
  return hashToken(key);
}

export function keyDisplayPrefix(key: string): string {
  return key.slice(0, API_KEY_DISPLAY_PREFIX_LENGTH);
}

export function parseBearer(authHeader: string | undefined | null): string | null {
  if (!authHeader) return null;
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token.startsWith(API_KEY_PREFIX)) return null;
  return token;
}
