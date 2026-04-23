import { describe, it, expect } from 'vitest';
import {
  getGoogleAuthUrl,
  generateSessionToken,
  hashToken,
  type AuthConfig,
} from '../../src/services/auth.js';

const mockConfig: AuthConfig = {
  googleClientId: 'test-client-id',
  googleClientSecret: 'test-secret',
  redirectUri: 'http://localhost:3000/api/auth/google/callback',
  baseUrl: 'http://localhost:3000',
};

describe('Auth Service', () => {
  describe('getGoogleAuthUrl', () => {
    it('generates a valid Google OAuth URL', () => {
      const url = getGoogleAuthUrl(mockConfig, 'test-state');
      expect(url).toContain('accounts.google.com');
      expect(url).toContain('client_id=test-client-id');
      expect(url).toContain('state=test-state');
      expect(url).toContain('scope=openid+email+profile');
    });
  });

  describe('generateSessionToken', () => {
    it('generates a 64-character hex string', () => {
      const token = generateSessionToken();
      expect(token).toMatch(/^[a-f0-9]{64}$/);
    });

    it('generates unique tokens', () => {
      const a = generateSessionToken();
      const b = generateSessionToken();
      expect(a).not.toBe(b);
    });
  });

  describe('hashToken', () => {
    it('produces consistent hash for same input', () => {
      const token = 'test-token';
      expect(hashToken(token)).toBe(hashToken(token));
    });

    it('produces a 64-character hex string', () => {
      const hash = hashToken('test');
      expect(hash).toMatch(/^[a-f0-9]{64}$/);
    });

    it('produces different hashes for different tokens', () => {
      expect(hashToken('token-a')).not.toBe(hashToken('token-b'));
    });
  });
});
