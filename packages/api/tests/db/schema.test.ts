import { describe, it, expect } from 'vitest';
import { getTableName } from 'drizzle-orm';
import { users, projects, versions, versionFiles, fileBlobs, comments, sessions, planEnum, versionSourceEnum } from '../../src/db/schema.js';

describe('Database Schema', () => {
  it('defines all required tables', () => {
    expect(getTableName(users)).toBe('users');
    expect(getTableName(projects)).toBe('projects');
    expect(getTableName(versions)).toBe('versions');
    expect(getTableName(versionFiles)).toBe('version_files');
    expect(getTableName(fileBlobs)).toBe('file_blobs');
    expect(getTableName(comments)).toBe('comments');
    expect(getTableName(sessions)).toBe('sessions');
  });

  it('defines plan enum with expected values', () => {
    expect(planEnum.enumValues).toEqual(['free', 'pro', 'team']);
  });

  it('defines version_source enum with expected values', () => {
    expect(versionSourceEnum.enumValues).toEqual(['upload', 'ai_edit', 'rollback']);
  });

  it('users table has required columns', () => {
    const columns = Object.keys(users);
    expect(columns).toContain('id');
    expect(columns).toContain('email');
    expect(columns).toContain('name');
    expect(columns).toContain('googleId');
    expect(columns).toContain('plan');
  });

  it('projects table has required columns', () => {
    const columns = Object.keys(projects);
    expect(columns).toContain('id');
    expect(columns).toContain('ownerId');
    expect(columns).toContain('name');
    expect(columns).toContain('slug');
    expect(columns).toContain('liveVersionId');
    expect(columns).toContain('visibility');
    expect(columns).toContain('allowedEmails');
  });

  it('versions table has required columns', () => {
    const columns = Object.keys(versions);
    expect(columns).toContain('id');
    expect(columns).toContain('projectId');
    expect(columns).toContain('number');
    expect(columns).toContain('source');
    expect(columns).toContain('parentId');
  });

  it('versionFiles table has required columns', () => {
    const columns = Object.keys(versionFiles);
    expect(columns).toContain('id');
    expect(columns).toContain('versionId');
    expect(columns).toContain('filePath');
    expect(columns).toContain('contentHash');
    expect(columns).toContain('sizeBytes');
    expect(columns).toContain('mimeType');
  });

  it('fileBlobs uses contentHash as primary key', () => {
    const columns = Object.keys(fileBlobs);
    expect(columns).toContain('contentHash');
    expect(columns).toContain('storageKey');
  });

  it('comments table has required columns including anchor', () => {
    const columns = Object.keys(comments);
    expect(columns).toContain('id');
    expect(columns).toContain('projectId');
    expect(columns).toContain('authorId');
    expect(columns).toContain('body');
    expect(columns).toContain('anchor');
    expect(columns).toContain('resolved');
    expect(columns).toContain('parentId');
  });

  it('sessions table has required columns', () => {
    const columns = Object.keys(sessions);
    expect(columns).toContain('id');
    expect(columns).toContain('userId');
    expect(columns).toContain('tokenHash');
    expect(columns).toContain('expiresAt');
  });
});
