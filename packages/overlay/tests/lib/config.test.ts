import { describe, it, expect, beforeEach } from 'vitest';
import { getConfig } from '../../src/lib/config.js';

describe('Config', () => {
  beforeEach(() => {
    delete (globalThis as any).__UNDRAFT__;
  });

  it('returns default config when __UNDRAFT__ is not set', () => {
    const config = getConfig();
    expect(config.projectId).toBe('');
  });

  it('reads config from window.__UNDRAFT__', () => {
    (globalThis as any).__UNDRAFT__ = {
      projectId: 'proj-1',
      projectSlug: 'my-project',
      versionNumber: 3,
      overlayUrl: '/overlay.js',
      apiUrl: '/api',
    };

    const config = getConfig();
    expect(config.projectId).toBe('proj-1');
    expect(config.versionNumber).toBe(3);
  });
});
