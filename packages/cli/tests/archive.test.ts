import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdirSync, writeFileSync, rmSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import JSZip from 'jszip';
import { archiveDirectory, _internal } from '../src/lib/archive.js';

describe('archiveDirectory', () => {
  let testDir: string;

  beforeEach(() => {
    testDir = join(tmpdir(), `undraft-cli-${Date.now()}-${Math.random()}`);
    mkdirSync(testDir, { recursive: true });
  });
  afterEach(() => {
    rmSync(testDir, { recursive: true, force: true });
  });

  it('archives files in a directory', async () => {
    writeFileSync(join(testDir, 'index.html'), '<h1>hi</h1>');
    writeFileSync(join(testDir, 'style.css'), 'body{}');
    const archive = await archiveDirectory(testDir);
    expect(archive.fileCount).toBe(2);
    expect(archive.totalBytes).toBeGreaterThan(0);

    const zip = await JSZip.loadAsync(archive.buffer);
    expect(zip.file('index.html')).not.toBeNull();
    expect(zip.file('style.css')).not.toBeNull();
  });

  it('skips .git, node_modules, .DS_Store, .undraft', async () => {
    writeFileSync(join(testDir, 'keep.html'), 'x');
    mkdirSync(join(testDir, '.git'));
    writeFileSync(join(testDir, '.git', 'HEAD'), 'ref: ...');
    mkdirSync(join(testDir, 'node_modules', 'foo'), { recursive: true });
    writeFileSync(join(testDir, 'node_modules', 'foo', 'index.js'), 'x');
    writeFileSync(join(testDir, '.DS_Store'), 'x');
    mkdirSync(join(testDir, '.undraft'));
    writeFileSync(join(testDir, '.undraft', 'project'), 'x');

    const archive = await archiveDirectory(testDir);
    expect(archive.fileCount).toBe(1);
    const zip = await JSZip.loadAsync(archive.buffer);
    expect(Object.keys(zip.files).filter((k) => !zip.files[k].dir)).toEqual(['keep.html']);
  });

  it('respects .undraftignore patterns', async () => {
    writeFileSync(join(testDir, 'keep.html'), 'x');
    writeFileSync(join(testDir, 'skip.log'), 'x');
    mkdirSync(join(testDir, 'dist'));
    writeFileSync(join(testDir, 'dist', 'a.js'), 'x');
    writeFileSync(join(testDir, '.undraftignore'), '*.log\ndist/\n');

    const archive = await archiveDirectory(testDir);
    const zip = await JSZip.loadAsync(archive.buffer);
    const names = Object.keys(zip.files).filter((k) => !zip.files[k].dir);
    expect(names).toContain('keep.html');
    expect(names).not.toContain('skip.log');
    expect(names.some((n) => n.startsWith('dist/'))).toBe(false);
  });

  it('throws on empty directory', async () => {
    await expect(archiveDirectory(testDir)).rejects.toThrow(/No files/);
  });
});

describe('_internal.matchesPattern', () => {
  it('matches leaf filenames', () => {
    expect(_internal.matchesPattern('foo/bar.log', '*.log')).toBe(true);
    expect(_internal.matchesPattern('foo/bar.txt', '*.log')).toBe(false);
  });
  it('matches directory prefixes', () => {
    expect(_internal.matchesPattern('dist/js/app.js', 'dist/')).toBe(true);
  });
  it('matches exact paths', () => {
    expect(_internal.matchesPattern('a/b/c', 'a/b/c')).toBe(true);
    expect(_internal.matchesPattern('a/b/d', 'a/b/c')).toBe(false);
  });
});
