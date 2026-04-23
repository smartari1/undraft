import { describe, it, expect } from 'vitest';
import { normalizeAllowedEmails, isUserAllowed, canComment, canUpload, canDownload } from '../../src/lib/permissions.js';

describe('normalizeAllowedEmails', () => {
  it('returns empty array for null/undefined', () => {
    expect(normalizeAllowedEmails(null)).toEqual([]);
    expect(normalizeAllowedEmails(undefined)).toEqual([]);
  });

  it('returns empty array for non-array', () => {
    expect(normalizeAllowedEmails('not-array')).toEqual([]);
    expect(normalizeAllowedEmails(42)).toEqual([]);
  });

  it('normalizes string[] to lowercase', () => {
    const result = normalizeAllowedEmails(['alice@example.com', 'BOB@example.com']);
    expect(result).toEqual(['alice@example.com', 'bob@example.com']);
  });

  it('extracts emails from legacy {email, role} objects', () => {
    const result = normalizeAllowedEmails([
      { email: 'alice@example.com', role: 'viewer' },
      { email: 'BOB@example.com', role: 'commenter' },
    ]);
    expect(result).toEqual(['alice@example.com', 'bob@example.com']);
  });

  it('handles mixed string and object entries', () => {
    const result = normalizeAllowedEmails([
      'legacy@example.com',
      { email: 'new@example.com', role: 'viewer' },
    ]);
    expect(result).toEqual(['legacy@example.com', 'new@example.com']);
  });

  it('filters out invalid entries', () => {
    const result = normalizeAllowedEmails([null, 42, {}, { email: 'valid@example.com' }]);
    expect(result).toEqual(['valid@example.com']);
  });
});

describe('isUserAllowed', () => {
  const emails = ['alice@example.com', 'bob@example.com'];

  it('finds exact match', () => {
    expect(isUserAllowed(emails, 'alice@example.com')).toBe(true);
    expect(isUserAllowed(emails, 'bob@example.com')).toBe(true);
  });

  it('finds case-insensitive match', () => {
    expect(isUserAllowed(emails, 'ALICE@EXAMPLE.COM')).toBe(true);
    expect(isUserAllowed(emails, 'Bob@Example.Com')).toBe(true);
  });

  it('returns false for not found', () => {
    expect(isUserAllowed(emails, 'unknown@example.com')).toBe(false);
  });

  it('returns false for empty list', () => {
    expect(isUserAllowed([], 'alice@example.com')).toBe(false);
  });
});

describe('canComment', () => {
  it('owner can always comment', () => {
    expect(canComment({ isOwner: true, visibility: 'restricted', isAllowed: false, isAuthenticated: true, accessRole: 'viewer' })).toBe(true);
    expect(canComment({ isOwner: true, visibility: 'public', isAllowed: false, isAuthenticated: true, accessRole: 'viewer' })).toBe(true);
  });

  it('public + commenter role: authenticated user can comment', () => {
    expect(canComment({ isOwner: false, visibility: 'public', isAllowed: false, isAuthenticated: true, accessRole: 'commenter' })).toBe(true);
  });

  it('public + commenter role: unauthenticated sees comment UI (login prompt handles auth)', () => {
    expect(canComment({ isOwner: false, visibility: 'public', isAllowed: false, isAuthenticated: false, accessRole: 'commenter' })).toBe(true);
  });

  it('public + viewer role: nobody can comment', () => {
    expect(canComment({ isOwner: false, visibility: 'public', isAllowed: false, isAuthenticated: true, accessRole: 'viewer' })).toBe(false);
  });

  it('restricted + commenter role: allowed user can comment', () => {
    expect(canComment({ isOwner: false, visibility: 'restricted', isAllowed: true, isAuthenticated: true, accessRole: 'commenter' })).toBe(true);
  });

  it('restricted + commenter role: non-allowed user cannot comment', () => {
    expect(canComment({ isOwner: false, visibility: 'restricted', isAllowed: false, isAuthenticated: true, accessRole: 'commenter' })).toBe(false);
  });

  it('restricted + viewer role: nobody can comment', () => {
    expect(canComment({ isOwner: false, visibility: 'restricted', isAllowed: true, isAuthenticated: true, accessRole: 'viewer' })).toBe(false);
  });

  it('editor role implies commenter', () => {
    expect(canComment({ isOwner: false, visibility: 'public', isAllowed: false, isAuthenticated: true, accessRole: 'editor' })).toBe(true);
    expect(canComment({ isOwner: false, visibility: 'restricted', isAllowed: true, isAuthenticated: true, accessRole: 'editor' })).toBe(true);
  });
});

describe('canUpload', () => {
  it('owner can always upload', () => {
    expect(canUpload({ isOwner: true, visibility: 'public', isAllowed: false, isAuthenticated: true, accessRole: 'viewer' })).toBe(true);
  });

  it('editor role: authenticated public user can upload', () => {
    expect(canUpload({ isOwner: false, visibility: 'public', isAllowed: false, isAuthenticated: true, accessRole: 'editor' })).toBe(true);
  });

  it('editor role: unauthenticated cannot upload', () => {
    expect(canUpload({ isOwner: false, visibility: 'public', isAllowed: false, isAuthenticated: false, accessRole: 'editor' })).toBe(false);
  });

  it('editor role: allowed restricted user can upload', () => {
    expect(canUpload({ isOwner: false, visibility: 'restricted', isAllowed: true, isAuthenticated: true, accessRole: 'editor' })).toBe(true);
  });

  it('editor role: non-allowed restricted user cannot upload', () => {
    expect(canUpload({ isOwner: false, visibility: 'restricted', isAllowed: false, isAuthenticated: true, accessRole: 'editor' })).toBe(false);
  });

  it('commenter role cannot upload', () => {
    expect(canUpload({ isOwner: false, visibility: 'public', isAllowed: false, isAuthenticated: true, accessRole: 'commenter' })).toBe(false);
  });

  it('viewer role cannot upload', () => {
    expect(canUpload({ isOwner: false, visibility: 'public', isAllowed: false, isAuthenticated: true, accessRole: 'viewer' })).toBe(false);
  });
});

describe('canDownload', () => {
  it('owner can always download', () => {
    expect(canDownload({ isOwner: true, visibility: 'public', isAllowed: false, isAuthenticated: true, accessRole: 'viewer' })).toBe(true);
  });

  it('editor role: authenticated public user can download', () => {
    expect(canDownload({ isOwner: false, visibility: 'public', isAllowed: false, isAuthenticated: true, accessRole: 'editor' })).toBe(true);
  });

  it('editor role: allowed restricted user can download', () => {
    expect(canDownload({ isOwner: false, visibility: 'restricted', isAllowed: true, isAuthenticated: true, accessRole: 'editor' })).toBe(true);
  });

  it('commenter role cannot download', () => {
    expect(canDownload({ isOwner: false, visibility: 'public', isAllowed: false, isAuthenticated: true, accessRole: 'commenter' })).toBe(false);
  });

  it('viewer role cannot download', () => {
    expect(canDownload({ isOwner: false, visibility: 'public', isAllowed: false, isAuthenticated: true, accessRole: 'viewer' })).toBe(false);
  });
});
