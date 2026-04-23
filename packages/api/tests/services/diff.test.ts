import { describe, it, expect } from 'vitest';
import { computeManifestDiff } from '../../src/services/diff.js';

describe('Diff Service', () => {
  it('detects added files', () => {
    const old = [{ path: 'index.html', contentHash: 'aaa' }];
    const cur = [
      { path: 'index.html', contentHash: 'aaa' },
      { path: 'style.css', contentHash: 'bbb' },
    ];

    const diffs = computeManifestDiff(old, cur);
    expect(diffs.find((d) => d.path === 'style.css')?.status).toBe('added');
    expect(diffs.find((d) => d.path === 'index.html')?.status).toBe('unchanged');
  });

  it('detects removed files', () => {
    const old = [
      { path: 'index.html', contentHash: 'aaa' },
      { path: 'old.js', contentHash: 'bbb' },
    ];
    const cur = [{ path: 'index.html', contentHash: 'aaa' }];

    const diffs = computeManifestDiff(old, cur);
    expect(diffs.find((d) => d.path === 'old.js')?.status).toBe('removed');
  });

  it('detects modified files', () => {
    const old = [{ path: 'index.html', contentHash: 'aaa' }];
    const cur = [{ path: 'index.html', contentHash: 'bbb' }];

    const diffs = computeManifestDiff(old, cur);
    expect(diffs[0].status).toBe('modified');
  });

  it('detects unchanged files', () => {
    const manifest = [{ path: 'index.html', contentHash: 'aaa' }];

    const diffs = computeManifestDiff(manifest, manifest);
    expect(diffs[0].status).toBe('unchanged');
  });

  it('handles empty manifests', () => {
    expect(computeManifestDiff([], [])).toEqual([]);
    expect(computeManifestDiff([], [{ path: 'a.html', contentHash: 'x' }])).toEqual([
      { path: 'a.html', status: 'added' },
    ]);
  });
});
