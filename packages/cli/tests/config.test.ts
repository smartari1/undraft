import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import {
  readGlobalConfig,
  writeGlobalConfig,
  deleteGlobalConfig,
  readProjectPin,
  writeProjectPin,
  resolveApiUrl,
} from '../src/lib/config.js';

describe('global config', () => {
  let home: string;
  let originalHome: string | undefined;

  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), 'undraft-cli-home-'));
    originalHome = process.env.UNDRAFT_CONFIG_HOME;
    process.env.UNDRAFT_CONFIG_HOME = home;
  });
  afterEach(() => {
    if (originalHome !== undefined) process.env.UNDRAFT_CONFIG_HOME = originalHome;
    else delete process.env.UNDRAFT_CONFIG_HOME;
    rmSync(home, { recursive: true, force: true });
  });

  it('returns null when missing', () => {
    expect(readGlobalConfig()).toBeNull();
  });

  it('round-trips a config with 0600 perms', () => {
    writeGlobalConfig({ token: 'undraft_abc', email: 'a@b.com', apiUrl: 'https://u.p' });
    const cfg = readGlobalConfig();
    expect(cfg?.token).toBe('undraft_abc');
    expect(cfg?.email).toBe('a@b.com');

    // Perms check: skipped on Windows (mode bits differ). Unix/macOS should be 0600.
    if (process.platform !== 'win32') {
      const mode = statSync(join(home, 'config.json')).mode & 0o777;
      expect(mode).toBe(0o600);
    }
  });

  it('delete removes the file', () => {
    writeGlobalConfig({ token: 'x', apiUrl: 'https://u.p' });
    deleteGlobalConfig();
    expect(readGlobalConfig()).toBeNull();
  });
});

describe('project pin', () => {
  let cwd: string;

  beforeEach(() => {
    cwd = mkdtempSync(join(tmpdir(), 'undraft-cli-proj-'));
  });
  afterEach(() => {
    rmSync(cwd, { recursive: true, force: true });
  });

  it('returns null when no pin', () => {
    expect(readProjectPin(cwd)).toBeNull();
  });

  it('round-trips a pin', () => {
    writeProjectPin({ slug: 'my-site', projectId: 'p1', apiUrl: 'https://u.p' }, cwd);
    expect(readProjectPin(cwd)).toEqual({ slug: 'my-site', projectId: 'p1', apiUrl: 'https://u.p' });
    // Visible, human-readable file:
    const raw = readFileSync(join(cwd, '.undraft', 'project'), 'utf-8');
    expect(raw).toContain('my-site');
  });
});

describe('resolveApiUrl', () => {
  const OLD_ENV = process.env.UNDRAFT_API_URL;
  afterEach(() => {
    if (OLD_ENV === undefined) delete process.env.UNDRAFT_API_URL;
    else process.env.UNDRAFT_API_URL = OLD_ENV;
  });

  it('flag beats everything', () => {
    process.env.UNDRAFT_API_URL = 'https://env';
    expect(resolveApiUrl('https://flag', { slug: 's', projectId: 'p', apiUrl: 'https://pin' }, {
      token: 't', apiUrl: 'https://cfg',
    })).toBe('https://flag');
  });

  it('env beats pin and config', () => {
    process.env.UNDRAFT_API_URL = 'https://env';
    expect(resolveApiUrl(undefined, { slug: 's', projectId: 'p', apiUrl: 'https://pin' }, {
      token: 't', apiUrl: 'https://cfg',
    })).toBe('https://env');
  });

  it('pin beats config', () => {
    delete process.env.UNDRAFT_API_URL;
    expect(resolveApiUrl(undefined, { slug: 's', projectId: 'p', apiUrl: 'https://pin' }, {
      token: 't', apiUrl: 'https://cfg',
    })).toBe('https://pin');
  });

  it('falls back to config, then default', () => {
    delete process.env.UNDRAFT_API_URL;
    expect(resolveApiUrl(undefined, null, { token: 't', apiUrl: 'https://cfg' })).toBe('https://cfg');
    expect(resolveApiUrl(undefined, null, null)).toBe('https://undraft.page');
  });
});
